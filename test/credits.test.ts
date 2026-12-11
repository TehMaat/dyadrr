import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCalibration, parseCalibration, type Calibration } from '../src/calibration.js';
import {
  audioSignal,
  chapterSignal,
  creditsAgreement,
  creditsLimitMs,
  endingVerdict,
  measureCredits,
  NO_VIDEO_SIGNAL,
  parseCreditsStart,
  parseCreditsFrames,
  readVideoBackwards,
  subtitleSignal,
  tailProbeIsCredits,
  videoSignal,
  videoVerdict,
  type CreditsAudioSample,
  type CreditsFrame,
} from '../src/credits.js';
import { readInput } from '../src/inputs.js';
import { readCueEnds, scanBlockEnds } from '../src/matroska.js';
import { mkvmerge, run, settle, tempDir } from './helpers/mkv.js';

// Titoli di coda (studio §4.11, TehMaat/dyadrr#69): i quattro segnali, l'accordo
// e la misura su un MKV con titoli finti (testo su nero, solo musica, un
// sottotitolo che finisce prima, l'ultimo capitolo sui titoli).

const cal = loadCalibration();
const MIN = 60_000;
/** I titoli veri del film di prova degli esempi: 1:58:30 su 2:05:00. */
const CREDITS = 7_110_000;
const FILM_END = 7_500_000;
const WINDOW = FILM_END - creditsLimitMs(0, FILM_END, cal);

test('durata massima dei titoli: 15 minuti o il 15% del film, la minore', () => {
  assert.equal(creditsLimitMs(0, 120 * MIN, cal), 15 * MIN);
  assert.equal(creditsLimitMs(0, 80 * MIN, cal), 12 * MIN);
});

test('segnale dei sottotitoli: la fine del gruppo più numeroso, senza le tracce che continuano sui titoli', () => {
  const end = (endMs: number, file: 'reference' | 'donor' = 'reference', trackId = 1) => ({ file, trackId, endMs, source: 'index' as const });
  // Due tracce finiscono con l'ultima battuta, una (per non udenti) continua sulle canzoni dei titoli.
  assert.equal(subtitleSignal([end(7_105_000), end(7_100_000, 'donor'), end(7_400_000, 'reference', 3)], WINDOW, FILM_END, cal), 7_105_000);
  // A parità di tracce, il gruppo più tardo.
  assert.equal(subtitleSignal([end(6_900_000), end(7_105_000, 'donor')], WINDOW, FILM_END, cal), 7_105_000);
  // Fuori dalla finestra dei titoli non conta.
  assert.equal(subtitleSignal([end(5_000_000)], WINDOW, FILM_END, cal), null);
  assert.equal(subtitleSignal([], WINDOW, FILM_END, cal), null);
});

test('segnale dei capitoli: l\'ultimo, se cade nella finestra dei titoli e non prima dell\'ultimo dialogo', () => {
  assert.equal(chapterSignal(7_100_000, WINDOW, FILM_END, 7_105_000, cal), 7_100_000);
  assert.equal(chapterSignal(7_100_000, WINDOW, FILM_END, null, cal), 7_100_000);
  // Molto prima dell'ultimo dialogo: un capitolo del film, non dei titoli.
  assert.equal(chapterSignal(6_700_000, WINDOW, FILM_END, 7_105_000, cal), null);
  assert.equal(chapterSignal(3_000_000, WINDOW, FILM_END, null, cal), null);
  assert.equal(chapterSignal(null, WINDOW, FILM_END, null, cal), null);
});

test('segnale dell\'audio: la musica dopo l\'ultimo tratto di dialogo sul centrale', () => {
  const sample = (positionMs: number, dialogue: boolean): CreditsAudioSample =>
    ({ positionMs, centerDbfs: dialogue ? -24 : -45, leftRightDbfs: -26 });
  const at = (i: number) => WINDOW + i * 15_000;
  // Dialogo fino al campione 10, una battuta isolata sui titoli (14), poi musica.
  const samples = Array.from({ length: 30 }, (_, i) => sample(at(i), i <= 10 || i === 14));
  assert.equal(audioSignal(samples, cal), at(11));
  // Un campione muto non è dialogo.
  const silent = samples.map((s, i) => (i > 10 ? { ...s, centerDbfs: -90, leftRightDbfs: -90 } : s));
  assert.equal(audioSignal(silent, cal), at(11));
  // Tutta musica (o tutto dialogo fino in fondo): non si sa dove cominciano i titoli.
  assert.equal(audioSignal(samples.map((s) => ({ ...s, centerDbfs: -45 })), cal), null);
  assert.equal(audioSignal(samples.map((s) => ({ ...s, centerDbfs: -24 })), cal), null);
  // TehMaat/dyadrr#81: la musica dei titoli forte sul centrale sembra dialogo fino in fondo, e
  // l'ultimo campione è quasi muto. Un campione solo dopo l'ultimo dialogo non è l'inizio dei titoli.
  const fading = samples.map((s, i) => (i < 29 ? { ...s, centerDbfs: -24 } : { ...s, centerDbfs: -52, leftRightDbfs: -58 }));
  assert.equal(audioSignal(fading, cal), null);
  // Due bastano.
  const two = samples.map((s, i) => (i < 28 ? { ...s, centerDbfs: -24 } : { ...s, centerDbfs: -52, leftRightDbfs: -58 }));
  assert.equal(audioSignal(two, cal), at(28));
});

test('segnale del video: testo su nero con pochi tagli dopo l\'ultimo tratto chiaro', () => {
  const frames = (from: number, to: number, luma: (t: number) => number, scene: (t: number) => number = () => 0.01): CreditsFrame[] =>
    Array.from({ length: Math.floor((to - from) / 1000) }, (_, i) => ({ timeMs: from + i * 1000, luma: luma(from + i * 1000), scene: scene(from + i * 1000) }));
  const end = CREDITS + 120_000;
  // Il film chiaro con tanti tagli, una scena scura di un minuto, il film chiaro, poi i titoli.
  const film = (t: number) => (t >= CREDITS ? 18 : t >= CREDITS - 180_000 && t < CREDITS - 120_000 ? 25 : 110);
  const cuts = (t: number) => (t < CREDITS && t % 4000 === 0 ? 0.6 : 0.01);
  assert.equal(videoSignal(frames(CREDITS - 240_000, end, film, cuts), end, cal), CREDITS);
  // Titoli a cartelli che cambiano spesso: troppi tagli.
  assert.equal(videoSignal(frames(CREDITS - 240_000, end, film, (t) => (t % 10_000 === 0 ? 0.6 : 0.01)), end, cal), null);
  // Il tratto letto finisce troppo presto dopo l'inizio, o è tutto scuro (l'inizio è prima).
  assert.equal(videoSignal(frames(CREDITS - 240_000, CREDITS + 20_000, film), CREDITS + 20_000, cal), null);
  assert.equal(videoSignal(frames(CREDITS, end, () => 18), end, cal), null);
  // Il motivo dice quale condizione manca (TehMaat/dyadrr#81).
  assert.match(videoVerdict(frames(CREDITS, end, () => 18), end, cal).reason!, /dark throughout/);
  assert.equal(videoVerdict(frames(CREDITS, end, () => 18), end, cal).darkThroughout, true);
  assert.match(videoVerdict(frames(CREDITS - 240_000, end, () => 110), end, cal).reason!, /bright up to the end/);
  assert.match(videoVerdict(frames(CREDITS - 240_000, CREDITS + 20_000, film), CREDITS + 20_000, cal).reason!, /last 20 s, less than 30 s/);
  assert.match(videoVerdict(frames(CREDITS - 240_000, end, film, (t) => (t % 10_000 === 0 ? 0.6 : 0.01)), end, cal).reason!, /cuts per minute, not text on black/);
  assert.deepEqual(videoVerdict(frames(CREDITS - 240_000, end, film, cuts), end, cal), { atMs: CREDITS, reason: null, darkThroughout: false });
  // Le prove della coda: scure, o una scena dopo i titoli.
  assert.equal(tailProbeIsCredits(frames(0, 20_000, () => 18), cal), true);
  assert.equal(tailProbeIsCredits(frames(0, 20_000, () => 110), cal), false);
});

test('video letto all\'indietro: un tratto tutto scuro vuol dire titoli cominciati prima', async () => {
  // Il film chiaro fino a CREDITS, poi testo su nero; un solo segnale tardo, 5 minuti dopo.
  const luma = (t: number) => (t >= CREDITS ? 18 : 110);
  const read = async (fromMs: number, toMs: number) => ({
    frames: Array.from({ length: Math.floor((toMs - fromMs) / 1000) }, (_, i) => ({ timeMs: fromMs + i * 1000, luma: luma(fromMs + i * 1000), scene: 0.01 })),
    bytesRead: 10,
  });
  const late = CREDITS + 5 * MIN;
  const found = await readVideoBackwards(read, late - 120_000, FILM_END, WINDOW, cal);
  assert.equal(found.verdict.atMs, CREDITS);
  // Il tratto letto (da 3 minuti dopo CREDITS) è tutto scuro: una lettura indietro di 4 minuti.
  assert.deepEqual(found.stretches.map((s) => s.startMs), [late - 120_000 - 240_000, late - 120_000]);
  assert.equal(found.bytesRead, 20);
  // Scuro dall'inizio della finestra: niente segnale, e il motivo lo dice.
  const darkRead = async (a: number, b: number) => {
    const r = await read(a, b);
    return { ...r, frames: r.frames.map((f) => ({ ...f, luma: 18 })) };
  };
  const dark = await readVideoBackwards(darkRead, late - 120_000, FILM_END, WINDOW, cal);
  assert.equal(dark.verdict.atMs, null);
  assert.equal(dark.stretches[0]!.startMs, WINDOW);
  assert.equal(dark.verdict.reason, `${NO_VIDEO_SIGNAL}: the video is dark from the start of the credits window`);
  // Con un tratto chiaro nel primo tratto letto non si legge altro.
  const near = await readVideoBackwards(read, CREDITS - 120_000, FILM_END, WINDOW, cal);
  assert.equal(near.stretches.length, 1);
});

test('fotogrammi chiave dall\'uscita di metadata=print', () => {
  const stderr = [
    '[Parsed_metadata_5 @ 0x1] frame:0    pts:5000    pts_time:5',
    '[Parsed_metadata_5 @ 0x1] lavfi.signalstats.YAVG=128.082',
    '[Parsed_metadata_5 @ 0x1] lavfi.scene_score=0.000000',
    '[Parsed_metadata_5 @ 0x1] frame:1    pts:6000    pts_time:6.001',
    '[Parsed_metadata_5 @ 0x1] lavfi.signalstats.YAVG=17.5',
    '[Parsed_metadata_5 @ 0x1] lavfi.scene_score=0.078242',
  ].join('\n');
  assert.deepEqual(parseCreditsFrames(stderr), [
    { timeMs: 5000, luma: 128.082, scene: 0 },
    { timeMs: 6001, luma: 17.5, scene: 0.078242 },
  ]);
});

test('accordo: video sempre tra i segnali, l\'inizio è il più tardo di quelli che concordano', () => {
  const at = (h: number, m: number, s: number) => ((h * 60 + m) * 60 + s) * 1000;
  // Gli esempi della domanda 1 di TehMaat/dyadrr#69, titoli veri a 1:58:30.
  const a = creditsAgreement({ subtitles: at(1, 58, 25), chapters: at(1, 58, 20), audio: at(1, 58, 35), video: at(1, 58, 30) }, 0, FILM_END, cal);
  assert.deepEqual([a.startMs, a.agreeing], [at(1, 58, 35), ['subtitles', 'chapters', 'audio', 'video']]);
  // Finale muto: sottotitoli e audio 4 minuti prima non concordano con il video.
  const b = creditsAgreement({ subtitles: at(1, 54, 0), chapters: at(1, 58, 20), audio: at(1, 54, 10), video: at(1, 58, 30) }, 0, FILM_END, cal);
  assert.deepEqual([b.startMs, b.agreeing], [at(1, 58, 30), ['chapters', 'video']]);
  // Titoli sopra le immagini: niente video, niente riconoscimento.
  const c = creditsAgreement({ subtitles: at(1, 58, 25), chapters: at(1, 58, 20), audio: at(1, 58, 35), video: null }, 0, FILM_END, cal);
  assert.equal(c.startMs, null);
  assert.match(c.reason!, /no video signal/);
  // Il video da solo non basta.
  const alone = creditsAgreement({ subtitles: null, chapters: null, audio: at(1, 40, 0), video: at(1, 58, 30) }, 0, FILM_END, cal);
  assert.equal(alone.startMs, null);
  // Titoli più lunghi della durata massima non valgono.
  const long = creditsAgreement({ subtitles: at(1, 45, 0), chapters: null, audio: null, video: at(1, 45, 20) }, 0, FILM_END, cal);
  assert.equal(long.startMs, null);
  assert.match(long.reason!, /more than 15 min/);
});

test('verdetto del finale: i minuti di film senza italiano prima dei titoli', () => {
  assert.deepEqual(endingVerdict(CREDITS, CREDITS - 300_000, cal), { ok: false, missingMs: 300_000 });
  assert.deepEqual(endingVerdict(CREDITS, CREDITS - 60_000, cal), { ok: true, missingMs: 60_000 });
  assert.deepEqual(endingVerdict(CREDITS, CREDITS + 60_000, cal), { ok: true, missingMs: 0 });
});

// ---------------------------------------------------------------- file

const dir = tempDir();

test('indice del MKV: la fine dell\'ultimo sottotitolo di ogni traccia, con la sua durata', () => {
  const video = join(dir, 'cues-video.mkv');
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=24', '-t', '60', '-c:v', 'libx264', '-preset', 'ultrafast', video]);
  const srt = join(dir, 'cues.srt');
  writeFileSync(srt, '1\n00:00:05,000 --> 00:00:07,000\nuno\n\n2\n00:00:50,000 --> 00:00:52,500\ndue\n');
  const out = mkvmerge(join(dir, 'cues.mkv'), [video, srt]);
  return readCueEnds(out).then((cues) => {
    assert.ok(cues);
    // Traccia 2 di Matroska: il sottotitolo; finisce a 52,5 s.
    assert.equal(cues.ends.get(2), 52_500);
    assert.ok(cues.bytesRead > 0);
  });
});

test('blocchi dai cluster: la fine dell\'ultimo sottotitolo di una traccia che l\'indice non ha', async () => {
  const video = join(dir, 'blocks-video.mkv');
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=160x120:rate=24', '-t', '60', '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '48', video]);
  const srt = join(dir, 'blocks.srt');
  writeFileSync(srt, '1\n00:00:05,000 --> 00:00:07,000\nuno\n\n2\n00:00:50,000 --> 00:00:52,500\ndue\n');
  // Come un rip di MakeMKV: nell'indice solo il video.
  const out = mkvmerge(join(dir, 'blocks.mkv'), [video, '--cues', '0:none', srt]);
  const cues = await readCueEnds(out);
  assert.ok(cues);
  assert.equal(cues.ends.has(2), false);
  for (const fromMs of [0, 30_000]) {
    const scan = await scanBlockEnds(out, new Set([2]), fromMs);
    assert.ok(scan);
    assert.equal(scan.ends.get(2), 52_500);
    assert.equal(scan.ends.has(1), false);
    assert.ok(scan.bytesRead > 0);
  }
});

/**
 * Un film di 200 s: 160 s di film (video chiaro, dialogo sul centrale, un
 * sottotitolo fino a 158 s), poi 40 s di titoli (testo su nero, solo musica su
 * L e R) con l'ultimo capitolo a 160 s.
 */
async function creditsFilm(options: { subtitleCues?: boolean } = {}): Promise<string> {
  const raw = join(dir, 'credits-raw.mkv');
  run('ffmpeg', [
    '-v', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=24:duration=160',
    '-f', 'lavfi', '-i', 'color=c=black:size=320x240:rate=24:duration=40',
    '-f', 'lavfi', '-i', 'sine=f=440:sample_rate=48000:duration=200',
    '-f', 'lavfi', '-i', 'sine=f=1000:sample_rate=48000:duration=160',
    '-filter_complex',
    '[1:v]drawbox=x=100:y=100:w=120:h=12:color=white:t=fill[cred];[0:v][cred]concat=n=2:v=1:a=0[v];' +
    '[2:a]asplit=2[l][r];[3:a]apad=whole_dur=200[c];anullsrc=r=48000:cl=mono,atrim=0:200,asplit=3[lfe][bl][br];' +
    '[l][r][c][lfe][bl][br]join=inputs=6:channel_layout=5.1:map=0.0-FL|1.0-FR|2.0-FC|3.0-LFE|4.0-BL|5.0-BR[a]',
    '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '24', '-c:a', 'ac3', raw,
  ]);
  const srt = join(dir, 'credits.srt');
  writeFileSync(srt, '1\n00:00:10,000 --> 00:00:12,000\nuno\n\n2\n00:02:36,000 --> 00:02:38,000\nultima battuta\n');
  const chapters = join(dir, 'chapters.txt');
  writeFileSync(chapters, 'CHAPTER01=00:00:00.000\nCHAPTER01NAME=Film\nCHAPTER02=00:02:40.000\nCHAPTER02NAME=Titoli\n');
  const name = options.subtitleCues === false ? 'credits-nocues.mkv' : 'credits.mkv';
  const cues = options.subtitleCues === false ? ['--cues', '0:none'] : [];
  return settle(mkvmerge(join(dir, name), ['--language', '1:eng', '--chapters', chapters, raw, '--language', '0:eng', ...cues, srt]));
}

test('titoli di coda su un MKV: i quattro segnali concordano, l\'inizio è il più tardo', async () => {
  // Un film di prova di 200 s: la durata massima dei titoli al 30% (60 s), il massimo dei limiti.
  const short: Calibration = parseCalibration({ ...cal, values: { ...cal.values, creditsMaxFraction: 0.3 } });
  const file = await readInput(await creditsFilm(), { calibration: short });
  const credits = await measureCredits(file, file, 0, file.audio[0]!, short);
  assert.ok(Math.abs(credits.filmEndMs - credits.windowStartMs - 60_000) < 1, String(credits.windowStartMs));
  assert.deepEqual(credits.subtitles.map((s) => [s.endMs, s.source]), [[158_000, 'index'], [158_000, 'index']]);
  assert.equal(credits.signals.subtitles, 158_000);
  assert.equal(credits.signals.chapters, 160_000);
  // Il video dal primo fotogramma chiave scuro; l'audio al primo campione di musica (uno ogni 15 s).
  assert.ok(Math.abs(credits.signals.video! - 160_000) <= 1000, String(credits.signals.video));
  assert.ok(credits.signals.audio! >= 160_000 && credits.signals.audio! <= 175_000, String(credits.signals.audio));
  assert.deepEqual(credits.agreeing, ['subtitles', 'chapters', 'audio', 'video']);
  assert.equal(credits.startMs, credits.signals.audio);
  assert.deepEqual([credits.origin, credits.measuredStartMs], ['measured', credits.startMs]);
  assert.equal(credits.reason, null);
  assert.ok(credits.bytesRead.reference > 0);
  assert.equal(credits.video[0]!.kind, 'stretch');
});

test('titoli di coda su un MKV senza i sottotitoli nell\'indice: la fine dai blocchi', async () => {
  const short: Calibration = parseCalibration({ ...cal, values: { ...cal.values, creditsMaxFraction: 0.3 } });
  const file = await readInput(await creditsFilm({ subtitleCues: false }), { calibration: short });
  const credits = await measureCredits(file, file, 0, file.audio[0]!, short);
  assert.deepEqual(credits.subtitles.map((s) => [s.endMs, s.source]), [[158_000, 'blocks'], [158_000, 'blocks']]);
  assert.equal(credits.signals.subtitles, 158_000);
  assert.deepEqual(credits.agreeing, ['subtitles', 'chapters', 'audio', 'video']);
  // Con --credits-start (#83) l'inizio è quello dato; i segnali e l'inizio riconosciuto restano.
  const given = await measureCredits(file, file, 0, file.audio[0]!, short, { startMs: 150_000 });
  assert.deepEqual([given.startMs, given.origin, given.measuredStartMs], [150_000, 'option', credits.startMs]);
  assert.deepEqual(given.signals, credits.signals);
});

test('--credits-start: h:mm:ss, mm:ss con i decimali dei secondi, o millisecondi (#83)', () => {
  assert.equal(parseCreditsStart('1:58:30'), 7_110_000);
  assert.equal(parseCreditsStart('1:58:30.5'), 7_110_500);
  assert.equal(parseCreditsStart('58:30'), 3_510_000);
  assert.equal(parseCreditsStart('0:50'), 50_000);
  assert.equal(parseCreditsStart('7110000'), 7_110_000);
  assert.equal(parseCreditsStart('1:58'), 118_000);
  for (const bad of ['', '1h58', '1:60:00', '-5000', '1:58:30,5', '1:58:30.5000']) {
    assert.throws(() => parseCreditsStart(bad), /--credits-start ".*" is not valid/, bad);
  }
});
