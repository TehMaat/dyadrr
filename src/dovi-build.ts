import { createHash } from 'node:crypto';
import { readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  MKVMERGE_COMMON,
  SPACE_MARGIN_BYTES,
  assertInputsUnchanged,
  checkBuildTarget,
  commitBuild,
  createJobDir,
  discardBuild,
  lostFieldOrder,
  mkvmergeOutcome,
  statfsFree,
  type ExistingOutput,
} from './build.js';
import { DyadrrError } from './codes.js';
import {
  checkDoviInputs,
  extractRpu,
  measureDovi,
  meanLight,
  readWindow,
  rpuSummary,
  runOk,
  type DoviCheckName,
  type DoviInputs,
  type DoviMeasurement,
  type DoviOptions,
  type DoviPhase,
  type DoviSection,
  type Level6,
} from './dovi.js';
import * as explain from './explain.js';
import { readInput, type InputFile } from './inputs.js';
import { isTextSubtitle } from './plan.js';
import { runTool, runToolPiped, runToolStreaming, type ToolName } from './tools.js';
import { OutputUnreadable, TIMESTAMP_ROUNDING_MS, countPackets, probeFile, sameVideoField, type Probed } from './verify.js';

// Costruzione e verifiche di `dyadrr dovi` (docs/STUDIO-DOLBY-VISION.md, §4 e
// §6): la RPU preparata per il video da tenere, iniettata nel suo flusso con
// dovi_tool e rimessa nel contenitore con mkvmerge, con i tempi di prima e
// tutte le altre tracce, i capitoli e i tag dell'originale. Il file esce dalla
// cartella di lavoro solo se ogni verifica passa: slice, tempi e HDR10+
// identici, RPU riletta identica a quella iniettata.

export interface DoviRequest extends DoviInputs {
  /** File finale: non deve esistere, salvo quello di `replace`. */
  output: string;
  tempDir?: string;
  replace?: ExistingOutput;
  /** Spazio libero in byte sul disco di una cartella; per default da `statfs`. */
  freeSpace?: (dir: string) => Promise<number>;
}

export interface DoviResult {
  output: string;
  sizeBytes: number;
  durationMs: number | null;
}

const failed = (why: string) => new DyadrrError('MERGE_FAILED', why);

/**
 * Unisce i due file: controlli, misura, costruzione, verifiche e rinomina.
 * Riempie `section`, che resta com'è arrivata anche se qualcosa fallisce. La
 * cartella di lavoro si elimina sempre.
 *
 * Errori: `DoviRefusedError` (rifiuti), quelli di `buildMerge` e
 * `VERIFY_FAILED`; con `signal` interrotto, l'errore dell'annullamento.
 */
export async function joinDovi(request: DoviRequest, section: DoviSection, o: DoviOptions): Promise<DoviResult> {
  const { video, source } = request;
  checkDoviInputs(request);
  const { output, outDir, tempDir } = await checkBuildTarget(request.output, request.tempDir, request.replace);

  // Al massimo ci sono insieme il video estratto e quello con la RPU, o quest'ultimo e il file (studio DV §8).
  const videoBytes = video.tracks.find((t) => t.id === video.video.trackId)?.statistics?.bytes ?? video.fingerprint.size;
  const requiredBytes = videoBytes + Math.max(videoBytes, video.fingerprint.size) + SPACE_MARGIN_BYTES;
  const availableBytes = await (request.freeSpace ?? statfsFree)(outDir);
  section.space = { requiredBytes, availableBytes };
  if (availableBytes < requiredBytes) {
    throw new DyadrrError('NO_SPACE', `${outDir}: ${availableBytes} bytes free, ${requiredBytes} needed (twice the video, ${SPACE_MARGIN_BYTES} bytes of margin)`);
  }

  const job = {
    output,
    file: '',
    jobDir: await createJobDir(tempDir),
    tempDir,
    defaultTempDir: request.tempDir === undefined,
    replace: request.replace ?? null,
    replaced: false,
  };
  try {
    const measurement = await measureDovi(request, job.jobDir, section, o);
    await assertInputsUnchanged([video, source]);
    const rpu = await prepareRpu(video, measurement, job.jobDir, o);
    job.file = await build(video, measurement, rpu, job.jobDir, basename(output), section, o);
    o.onProgress?.({ phase: 'verify' });
    const durationMs = await verify(video, job.file, rpu, measurement, job.jobDir, section, o);
    o.signal?.throwIfAborted();
    await commitBuild(job);
    return { output, sizeBytes: (await stat(output)).size, durationMs };
  } catch (e) {
    if (e instanceof OutputUnreadable) throw new DyadrrError('VERIFY_FAILED', `${job.file}: the final file cannot be read: ${e.message}`);
    throw e;
  } finally {
    await discardBuild(job);
  }
}

// ---------------------------------------------------------------- RPU

interface SideData {
  side_data_type?: string;
  max_luminance?: string;
  min_luminance?: string;
  max_content?: number;
  max_average?: number;
}

const ratio = (v: string | undefined) => {
  const [a, b = '1'] = (v ?? '').split('/');
  return Number(a) / Number(b);
};

/** I valori statici HDR10 del video da tenere, per L6; `null` se non dichiara il monitor di mastering. */
async function readLevel6(video: InputFile, o: DoviOptions): Promise<Level6 | null> {
  const stream = video.tracks.find((t) => t.id === video.video.trackId)?.streamIndex ?? 'v:0';
  const text = await runOk(o, 'ffprobe', [
    '-v', 'error', '-select_streams', String(stream), '-read_intervals', '%+#1',
    '-show_streams', '-show_frames', '-of', 'json', video.path,
  ], (why) => new DyadrrError('INPUT_UNREADABLE', `${video.path}: ${why}`));
  const json = JSON.parse(text) as { streams?: { side_data_list?: SideData[] }[]; frames?: { side_data_list?: SideData[] }[] };
  const list = [...(json.streams?.[0]?.side_data_list ?? []), ...(json.frames?.[0]?.side_data_list ?? [])];
  const find = (type: RegExp, field: keyof SideData) => list.find((d) => type.test(d.side_data_type ?? '') && d[field] !== undefined);
  const mastering = find(/Mastering display/, 'max_luminance');
  if (!mastering) return null;
  const light = find(/Content light/, 'max_content');
  return {
    max_display_mastering_luminance: Math.round(ratio(mastering.max_luminance)),
    min_display_mastering_luminance: Math.round(ratio(mastering.min_luminance) * 10_000),
    max_content_light_level: light?.max_content ?? 0,
    max_frame_average_light_level: light?.max_average ?? 0,
  };
}

/** Il valore medio minimo di L1 che CM v4.0 ammette. */
const MIN_AVG_PQ_V40 = 819;

/**
 * La RPU del video da tenere: quella del secondo file senza i fotogrammi che
 * il video non ha, con i valori statici (L6) del video e, se le sue non le
 * descrivono già, le bande (L5), più una RPU fatta apposta per i fotogrammi che
 * il secondo file non ha.
 */
async function prepareRpu(video: InputFile, m: DoviMeasurement, dir: string, o: DoviOptions): Promise<string> {
  const file = (name: string) => join(dir, name);
  const level6 = await readLevel6(video, o);
  const { left, right, top, bottom } = m.bars;
  const remove = [
    ...(m.removed.start > 0 ? [`0-${m.removed.start - 1}`] : []),
    ...(m.removed.end > 0 ? [`${m.rpuFrames - m.removed.end}-${m.rpuFrames - 1}`] : []),
  ];
  await writeFile(file('edit.json'), JSON.stringify({
    ...(remove.length > 0 ? { remove } : {}),
    ...(m.keepLevel5 ? {} : { active_area: { presets: [{ id: 0, left, right, top, bottom }], edits: { all: 0 } } }),
    ...(level6 ? { level6 } : {}),
  }));
  await runOk(o, 'dovi_tool', ['editor', '-i', m.rpu, '-j', file('edit.json'), '-o', file('body.rpu')], failed);

  const own = async (name: string, frames: number, fromMs: number): Promise<Buffer> => {
    if (frames === 0) return Buffer.alloc(0);
    const { frames: read } = await readWindow(o, video, fromMs, (frames / video.video.fps) * 1000);
    const peak = Math.max(0, ...read.map((f) => f.peak));
    const mean = read.reduce((s, f) => s + meanLight(f, m.bars, video), 0) / Math.max(1, read.length);
    const level1 = {
      min_pq: 0,
      max_pq: Math.round((peak / 1023) * 4095),
      avg_pq: Math.max(m.cmVersion === '4.0' ? MIN_AVG_PQ_V40 : 0, Math.round(mean)),
    };
    await writeFile(file(`${name}.json`), JSON.stringify({
      cm_version: m.cmVersion === '4.0' ? 'V40' : 'V29',
      length: frames,
      level5: { active_area_left_offset: left, active_area_right_offset: right, active_area_top_offset: top, active_area_bottom_offset: bottom },
      level6: level6 ?? { max_display_mastering_luminance: 1000, min_display_mastering_luminance: 1, max_content_light_level: 0, max_frame_average_light_level: 0 },
      shots: [{ start: 0, duration: frames, metadata_blocks: [{ Level1: level1 }] }],
    }));
    await runOk(o, 'dovi_tool', ['generate', '-p', '8.1', '-j', file(`${name}.json`), '-o', file(`${name}.rpu`)], failed);
    return readFile(file(`${name}.rpu`));
  };
  const frames = m.timesMs.length;
  const rpu = file('final.rpu');
  await writeFile(rpu, Buffer.concat([
    await own('start', m.added.start, m.timesMs[0] ?? 0),
    await readFile(file('body.rpu')),
    await own('end', m.added.end, m.timesMs[frames - m.added.end] ?? 0),
  ]));
  const prepared = (await rpuSummary(o, rpu)).frames;
  if (prepared !== frames) throw failed(`the prepared Dolby Vision has ${prepared} frames, the video ${frames}`);
  return rpu;
}

// ---------------------------------------------------------------- costruzione

/** Le proprietà del video che stanno nel contenitore: mkvmerge non le ritrova nel flusso estratto. */
const CONTAINER_PROPERTIES: readonly (readonly [property: string, option: string])[] = [
  ['track_name', '--track-name'],
  ['cropping', '--cropping'],
  ['stereo_mode', '--stereo-mode'],
  ['color_matrix_coefficients', '--colour-matrix'],
  ['color_bits_per_channel', '--colour-bits-per-channel'],
  ['chroma_subsample', '--chroma-subsample'],
  ['cb_subsample', '--cb-subsample'],
  ['chroma_siting', '--chroma-siting'],
  ['color_range', '--colour-range'],
  ['color_transfer_characteristics', '--colour-transfer-characteristics'],
  ['color_primaries', '--colour-primaries'],
  ['max_content_light', '--max-content-light'],
  ['max_frame_light', '--max-frame-light'],
  ['chromaticity_coordinates', '--chromaticity-coordinates'],
  ['white_color_coordinates', '--white-colour-coordinates'],
  ['max_luminance', '--max-luminance'],
  ['min_luminance', '--min-luminance'],
];

async function videoProperties(video: InputFile, o: DoviOptions): Promise<Record<string, unknown>> {
  // mkvmerge -J esce con 1 per un avviso: conta solo che il JSON ci sia.
  const { stdout } = await runTool(o.tools, 'mkvmerge', ['-J', video.path], o);
  const json = JSON.parse(stdout) as { tracks?: { id: number; properties?: Record<string, unknown> }[] };
  return json.tracks?.find((t) => t.id === video.video.trackId)?.properties ?? {};
}

/** Gli argomenti di mkvmerge: il video nuovo con i tempi di prima al posto del vecchio, il resto dall'originale. */
export function remuxArguments(video: InputFile, properties: Readonly<Record<string, unknown>>, hevc: string, timesFile: string, output: string): string[] {
  const track = video.tracks.find((t) => t.id === video.video.trackId)!;
  const args = [...MKVMERGE_COMMON, '-o', output, '--timestamps', `0:${timesFile}`];
  args.push('--language', `0:${track.languageIetf ?? track.language ?? 'und'}`);
  args.push('--default-track-flag', `0:${track.default ? 1 : 0}`, '--forced-display-flag', `0:${track.forced ? 1 : 0}`);
  for (const [property, option] of CONTAINER_PROPERTIES) {
    const value = properties[property];
    if (value !== undefined && value !== '') args.push(option, `0:${String(value)}`);
  }
  // Pixel quadrati è già il caso normale; altre unità non sono pixel.
  if (properties.display_dimensions !== undefined && properties.display_dimensions !== properties.pixel_dimensions && !properties.display_unit) {
    args.push('--display-dimensions', `0:${String(properties.display_dimensions)}`);
  }
  args.push(hevc);
  for (const t of video.tracks) {
    if (t.type === 'subtitles' && (t.compression === null || isTextSubtitle(t))) args.push('--compression', `${t.id}:none`);
  }
  const otherVideos = video.tracks.filter((t) => t.type === 'video' && t.id !== track.id);
  args.push(...(otherVideos.length > 0 ? ['--video-tracks', otherVideos.map((t) => t.id).join(',')] : ['--no-video']));
  args.push(video.path, '--track-order', video.tracks.map((t) => (t.id === track.id ? '0:0' : `1:${t.id}`)).join(','));
  return args;
}

/** Estrazione, iniezione e remux. Restituisce il file, ancora nella cartella di lavoro. */
async function build(
  video: InputFile,
  m: DoviMeasurement,
  rpu: string,
  dir: string,
  outputName: string,
  section: DoviSection,
  o: DoviOptions,
): Promise<string> {
  const raw = join(dir, 'video.hevc');
  const injected = join(dir, 'video-dv.hevc');
  // In una cartella a parte: il nome finale non si scontra con i file di lavoro.
  const output = join(dir, `final-${outputName}`);
  const step = async (phase: DoviPhase, tool: ToolName, args: string[]) => {
    o.onProgress?.({ phase, percent: null });
    const r = await runToolStreaming(o.tools, tool, args, {
      signal: o.signal,
      env: { LC_ALL: 'C.UTF-8' },
      onLine: (line) => {
        const p = /^#GUI#progress (\d{1,3})%/.exec(line);
        if (p) o.onProgress?.({ phase, percent: Number(p[1]) });
      },
    });
    // I programmi di mkvtoolnix escono con 1 per un avviso; dovi_tool no.
    const outcome = mkvmergeOutcome(r);
    const ok = tool === 'dovi_tool' ? r.exitCode === 0 : outcome.ok;
    section.commands.push({ tool, args, exitCode: r.exitCode, warnings: outcome.warnings, errors: outcome.errors });
    for (const w of outcome.warnings) section.warnings.push({ code: 'MKVMERGE_WARNING', message: w, explanation: explain.mkvmergeWarning() });
    if (!ok) {
      const why = outcome.errors.join('; ') || r.stderr.trim() || r.stdout.trim().slice(-500);
      throw new DyadrrError(/no space left|ENOSPC|disk full/i.test(why) ? 'NO_SPACE' : 'MERGE_FAILED', `${tool} failed (exit code ${r.exitCode}): ${why}`);
    }
    return `${r.stdout}\n${r.stderr}`;
  };

  await step('extract', 'mkvextract', ['--gui-mode', video.path, 'tracks', `${video.video.trackId}:${raw}`]);
  const said = await step('inject', 'dovi_tool', ['inject-rpu', '--no-add-aud', '-i', raw, '--rpu-in', rpu, '-o', injected]);
  // Se i fotogrammi non tornano dovi_tool avvisa soltanto, e allunga o taglia la RPU da solo.
  if (/mismatched/i.test(said)) throw failed(`dovi_tool: ${/[^\n]*mismatched[^\n]*/i.exec(said)![0].trim()}`);
  await rm(raw);

  const properties = await videoProperties(video, o);
  await step('merge', 'mkvmerge', remuxArguments(video, properties, injected, m.timesFile, output));
  await rm(injected);
  // Con --timestamps mkvmerge ricava la durata di un fotogramma dai tempi, arrotondati al ms: si rimette quella dichiarata.
  const lost = [
    ...(typeof properties.default_duration === 'number' ? [`default-duration=${properties.default_duration}`] : []),
    ...(await lostFieldOrder(video, output, { tools: o.tools, signal: o.signal })),
  ];
  if (lost.length > 0) await step('merge', 'mkvpropedit', [output, '--edit', 'track:v1', ...lost.flatMap((p) => ['--set', p])]);
  return output;
}

// ---------------------------------------------------------------- verifiche

/** Le NAL di intestazione (VPS, SPS, PPS), AUD, fine sequenza e riempimento; quelle del Dolby Vision; e le SEI. */
const HEADERS = '32-38';
const DOLBY_VISION = '62-63';
const NOT_SLICES = '32-63';

/** Le due impronte di un video, fotogramma per fotogramma con il suo tempo: le sole slice, e tutto tranne intestazioni e Dolby Vision. */
async function videoPrints(path: string, stream: number | string, o: DoviOptions, fail: (why: string) => Error): Promise<{ frames: number; slices: string; rest: string }> {
  const branch = (remove: string, fd: number) => [
    '-map', `0:${stream}`, '-c', 'copy', '-bsf:v', `filter_units=remove_types=${remove}`, '-f', 'framemd5', `pipe:${fd}`,
  ];
  const r = await runToolPiped(o.tools, 'ffmpeg', [
    '-v', 'error', '-nostdin', '-i', path, ...branch(NOT_SLICES, 3), ...branch(`${HEADERS}|${DOLBY_VISION}`, 4),
  ], 2, o);
  if (r.exitCode !== 0) throw fail(`ffmpeg failed (exit code ${r.exitCode}): ${r.stderr.trim().slice(-500)}`);
  const print = (out: Buffer) => {
    const hash = createHash('sha256');
    let frames = 0;
    for (const line of out.toString('latin1').split('\n')) {
      if (line === '' || line.startsWith('#')) continue;
      const fields = line.split(',');
      hash.update(`${fields[2]!.trim()} ${fields[5]!.trim()}\n`);
      frames++;
    }
    return { frames, print: hash.digest('hex') };
  };
  const [slices, rest] = r.outputs.map(print);
  return { frames: slices!.frames, slices: slices!.print, rest: rest!.print };
}

/**
 * VPS, SPS e PPS di un video, senza doppioni: quelli del contenitore e quelli
 * nel flusso. mkvextract li ripete a ogni fotogramma chiave anche quando
 * l'originale li ha solo nel contenitore: contano i valori, non quante volte ci sono.
 */
async function videoHeaders(path: string, stream: number | string, o: DoviOptions, fail: (why: string) => Error): Promise<string> {
  const r = await runToolPiped(o.tools, 'ffmpeg', [
    '-v', 'error', '-nostdin', '-i', path, '-map', `0:${stream}`, '-c', 'copy', '-bsf:v', 'hevc_mp4toannexb,filter_units=pass_types=32-34', '-f', 'hevc', 'pipe:3',
  ], 1, o);
  if (r.exitCode !== 0) throw fail(`ffmpeg failed (exit code ${r.exitCode}): ${r.stderr.trim().slice(-500)}`);
  const units = r.outputs[0]!.toString('latin1').split(/\0*\0\0\x01/).map((u) => u.replace(/\0+$/, '')).filter((u) => u !== '');
  return [...new Set(units)].sort().join('\0\0\x01');
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const show = (x: unknown) => (x === null || x === undefined ? 'none' : JSON.stringify(x));

/**
 * I dati del video che devono restare identici: tutti, tranne il record del
 * Dolby Vision. Quelli del primo fotogramma sono nel flusso, che si confronta intero.
 */
function withoutDolbyVision({ first_frame_side_data_list: _frame, side_data_list: list, ...rest }: Probed['video']): Record<string, unknown> {
  const kept = ((list ?? []) as SideData[]).filter((d) => !/DOVI|Dolby Vision/i.test(d.side_data_type ?? ''));
  return { ...rest, side_data_list: kept };
}

/** Le verifiche del file finale, tutte bloccanti. Restituisce la durata dichiarata; se una fallisce, `VERIFY_FAILED`. */
async function verify(
  video: InputFile,
  path: string,
  rpu: string,
  m: DoviMeasurement,
  dir: string,
  section: DoviSection,
  o: DoviOptions,
): Promise<number | null> {
  const outputFail = (why: string) => new OutputUnreadable(why);
  const inputFail = (why: string) => new DyadrrError('INPUT_UNREADABLE', `${video.path}: ${why}`);
  const run = { tools: o.tools, signal: o.signal };
  const out = await readInput(path, { calibration: o.calibration, tools: o.tools, ownOutput: true, signal: o.signal }).catch((e: unknown) => {
    throw e instanceof DyadrrError && e.code !== 'TOOL_MISSING' ? outputFail(e.message) : e;
  });
  const track = (f: InputFile) => f.tracks.find((t) => t.id === f.video.trackId)!;
  const [was, is] = await Promise.all([
    probeFile(video, track(video), run, inputFail),
    probeFile(out, track(out), run, outputFail),
  ]);
  const add = (name: DoviCheckName, details: string[]) => section.checks.push({ name, result: details.length > 0 ? 'fail' : 'pass', details });

  // 1. Le tracce, il titolo e i capitoli del primo file.
  const layout: string[] = [];
  if (out.tracks.length !== video.tracks.length) layout.push(`${out.tracks.length} tracks, ${video.tracks.length} expected`);
  video.tracks.forEach((t, i) => {
    const f = out.tracks[i];
    if (!f) return;
    for (const field of ['type', 'codec', 'language', 'name', 'default', 'forced', 'commentary', 'visualImpaired'] as const) {
      if (!same(f[field], t[field])) layout.push(`track ${f.id}: ${field} ${show(f[field])}, expected ${show(t[field])}`);
    }
  });
  if (was.title !== is.title) layout.push(`title ${show(is.title)}, expected ${show(was.title)}`);
  if (!same(was.chapters, is.chapters)) layout.push('the chapters differ from those of the first file');
  add('layout', layout);

  // 2. Il video: slice e tempi, intestazioni, HDR10+ e altre SEI, metadati; in più solo il Dolby Vision 8.1.
  const picture: string[] = [];
  const [streamWas, streamIs] = [track(video).streamIndex ?? 'v:0', track(out).streamIndex ?? 'v:0'];
  const [printsWas, printsIs, headersWas, headersIs] = await Promise.all([
    videoPrints(video.path, streamWas, o, inputFail),
    videoPrints(path, streamIs, o, outputFail),
    videoHeaders(video.path, streamWas, o, inputFail),
    videoHeaders(path, streamIs, o, outputFail),
  ]);
  if (printsWas.slices !== printsIs.slices) picture.push(`the picture or its timestamps changed (${printsIs.frames} frames, expected ${printsWas.frames})`);
  if (printsWas.rest !== printsIs.rest) picture.push('the metadata inside the video (HDR10+, SEI) changed');
  if (headersWas !== headersIs) picture.push('the headers of the video (VPS, SPS, PPS) changed');
  const [fieldsWas, fieldsIs] = [withoutDolbyVision(was.video), withoutDolbyVision(is.video)];
  for (const [field, wanted] of Object.entries(fieldsWas)) {
    if (!sameVideoField(fieldsIs[field], wanted)) picture.push(`${field} ${show(fieldsIs[field])}, expected ${show(wanted)}`);
  }
  if (out.video.hdr !== 'DV' || out.video.dvProfile !== 8) picture.push(`the video is ${out.video.hdr} (profile ${show(out.video.dvProfile)}), expected Dolby Vision profile 8`);
  add('video', picture);

  // 3. La RPU riletta dal file finale è quella iniettata, byte per byte.
  const read = join(dir, 'reread.rpu');
  await extractRpu(o, path, out.video.trackId, read, null, outputFail);
  const [wanted, found] = await Promise.all([readFile(rpu), readFile(read)]);
  add('rpu', wanted.equals(found) ? [] : [`the Dolby Vision read from the final file is not the injected one (${found.length} bytes, expected ${wanted.length} for ${m.timesMs.length} frames)`]);

  // 4. Le altre tracce: lo stesso numero di pacchetti.
  const others: string[] = [];
  const pairs = video.tracks.flatMap((t, i) => (t.id === video.video.trackId || !out.tracks[i] ? [] : [[t, out.tracks[i]!] as const]));
  const counted = pairs.every(([a, b]) => a.statistics?.frames != null && b.statistics?.frames != null)
    ? null
    : await Promise.all([countPackets(video, run, inputFail), countPackets(out, run, outputFail)]);
  for (const [a, b] of pairs) {
    const [n, k] = counted
      ? [counted[0].get(a.streamIndex ?? -1) ?? null, counted[1].get(b.streamIndex ?? -1) ?? null]
      : [a.statistics!.frames, b.statistics!.frames];
    if (n === null || n !== k) others.push(`track ${b.id}: ${show(k)} packets, expected ${show(n)}`);
  }
  add('other-tracks', others);

  // 5. La durata, entro un fotogramma.
  const tolerance = 1000 / video.video.fps + TIMESTAMP_ROUNDING_MS;
  const [a, b] = [video.durationMs, out.durationMs];
  add('duration', a !== null && b !== null && Math.abs(a - b) <= tolerance ? [] : [`declared duration ${show(b)} ms, expected ${show(a)} ms`]);

  const bad = section.checks.filter((c) => c.result === 'fail');
  if (bad.length > 0) {
    throw new DyadrrError('VERIFY_FAILED', `the final file is not the planned one: ${bad.map((c) => `${c.name} (${c.details.join('; ')})`).join('; ')}`);
  }
  return out.durationMs;
}
