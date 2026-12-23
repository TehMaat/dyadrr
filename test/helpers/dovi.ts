// Coppie sintetiche per `dyadrr dovi`: scene di grigio uniforme, con la RPU che le descrive.
import { execFileSync } from 'node:child_process';
import { utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCalibration, type Calibration } from '../../src/calibration.js';
import { runAsync } from './mkv.js';

export const FPS = 24000 / 1001;
export const SIZE = { width: 320, height: 180 } as const;

/** dovi_tool non è nei pacchetti delle distribuzioni: chi non l'ha salta le prove su file. In CI c'è (e un test lo controlla). */
export const hasDoviTool = (() => {
  try {
    execFileSync('dovi_tool', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

/** La taratura delle prove: finestre più corte, per video di mezzo minuto. */
export function shortCalibration(): Calibration {
  const cal = loadCalibration();
  return { ...cal, values: { ...cal.values, videoWindowMs: 10_000, doviWindows: 4, doviMinWindows: 2, maxOffsetMs: 10_000 } };
}

export interface Shot {
  frames: number;
  /** Luminosità, da 0 a 1 (codice PQ). */
  light: number;
  /** Bande solo in questa scena, al posto di quelle del video. */
  bars?: number;
}

/** Scene di durata e luminosità sempre diverse, le stesse per lo stesso seme. */
export function shots(seed: number, count = 32): Shot[] {
  let s = seed;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  random();
  let light = 0;
  return Array.from({ length: count }, () => {
    // Un salto netto tra una scena e la successiva: un taglio che si vede.
    light = light > 0.45 ? 0.2 + random() * 0.15 : 0.55 + random() * 0.15;
    return { frames: 14 + Math.floor(random() * 20), light };
  });
}

export const frameCount = (list: readonly Shot[]) => list.reduce((n, x) => n + x.frames, 0);

export interface VideoOptions {
  /** Bande nere sopra e sotto, in pixel. */
  bars?: number;
  size?: { width: number; height: number };
  crf?: number;
  /** Mastering (max, min in unità x265) e MaxCLL/MaxFALL. */
  mastering?: { max: number; min: number; cll: number; fall: number };
  sdr?: boolean;
}

/** Il flusso HEVC HDR10 delle scene. */
async function encode(dir: string, name: string, list: readonly Shot[], o: VideoOptions = {}): Promise<string> {
  const { width, height } = o.size ?? SIZE;
  const m = o.mastering ?? { max: 10_000_000, min: 1, cll: 800, fall: 200 };
  const filter = join(dir, `${name}.filter`);
  writeFileSync(filter, `${list.map((x, i) => {
    const c = Math.round(x.light * 255).toString(16).padStart(2, '0');
    const bars = x.bars ?? o.bars ?? 0;
    return `color=c=0x${c}${c}${c}:s=${width}x${height - 2 * bars}:r=24000/1001,trim=end_frame=${x.frames},pad=${width}:${height}:0:${bars}:black[s${i}]`;
  }).join(';')};${list.map((_, i) => `[s${i}]`).join('')}concat=n=${list.length}:v=1,format=yuv420p10le[v]`);
  const path = join(dir, `${name}.mkv`);
  const hdr = o.sdr ? '' : ':colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:hdr10=1' +
    `:master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(${m.max},${m.min}):max-cll=${m.cll},${m.fall}`;
  await runAsync('ffmpeg', [
    '-v', 'error', '-y', '-filter_complex_script', filter, '-map', '[v]', '-c:v', 'libx265', '-preset', 'ultrafast',
    '-x265-params', `log-level=error:keyint=48:scenecut=0:crf=${o.crf ?? 22}${hdr}`, path,
  ]);
  return path;
}

const old = (path: string) => {
  const t = new Date(Date.now() - 3_600_000);
  utimesSync(path, t, t);
  return path;
};

/** Il primo file: video HDR10, audio inglese, sottotitoli forced, titolo e capitoli. */
export async function hdr10File(dir: string, name: string, list: readonly Shot[], o: VideoOptions = {}): Promise<string> {
  const video = await encode(dir, `${name}-video`, list, o);
  const seconds = (frameCount(list) / FPS).toFixed(3);
  const audio = join(dir, `${name}-eng.mka`);
  await runAsync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=440:sample_rate=48000', '-t', seconds, '-c:a', 'ac3', audio]);
  const subs = join(dir, `${name}.srt`);
  writeFileSync(subs, '1\n00:00:01,000 --> 00:00:03,000\nuno\n');
  const chapters = join(dir, `${name}-chapters.txt`);
  writeFileSync(chapters, 'CHAPTER01=00:00:00.000\nCHAPTER01NAME=Uno\nCHAPTER02=00:00:10.000\nCHAPTER02NAME=Due\n');
  const path = join(dir, `${name}.mkv`);
  await runAsync('mkvmerge', [
    '-q', '-o', path, '--title', 'Episodio di prova', '--chapters', chapters, '--track-name', '0:Video di prova', '--default-duration', '0:24000/1001p', video,
    '--language', '0:eng', audio, '--language', '0:eng', '--forced-display-flag', '0:1', subs,
  ]);
  return old(path);
}

export interface RpuOptions {
  /** Luminosità dichiarata più di quella vera (codice PQ su 4095). */
  brighter?: number;
  /** Bande dichiarate in L5, sopra e sotto. */
  level5?: number;
  /** Correzioni L2, come in un Dolby Vision fatto a mano. */
  trims?: boolean;
}

/** Il secondo file: lo stesso film in P5, con l'audio inglese e un italiano che il primo non ha. */
export async function doviFile(dir: string, name: string, list: readonly Shot[], o: VideoOptions & RpuOptions = {}): Promise<string> {
  const video = await encode(dir, `${name}-video`, list, { crf: 28, ...o });
  const file = (ext: string) => join(dir, `${name}${ext}`);
  const total = frameCount(list);
  let start = 0;
  const pq = (light: number) => Math.min(4095, Math.round(light * 4095) + (o.brighter ?? 0));
  writeFileSync(file('.json'), JSON.stringify({
    cm_version: 'V40',
    length: total,
    level5: { active_area_left_offset: 0, active_area_right_offset: 0, active_area_top_offset: o.level5 ?? 0, active_area_bottom_offset: o.level5 ?? 0 },
    level6: { max_display_mastering_luminance: 1000, min_display_mastering_luminance: 1, max_content_light_level: 800, max_frame_average_light_level: 200 },
    shots: list.map((x) => {
      const shot = {
        start,
        duration: x.frames,
        metadata_blocks: [
          { Level1: { min_pq: 0, max_pq: pq(x.light), avg_pq: Math.max(819, pq(x.light)) } },
          ...(o.trims ? [{ Level2: { target_max_pq: 2081, trim_slope: 2100, trim_offset: 2048, trim_power: 2000, trim_chroma_weight: 2048, trim_saturation_gain: 2048, ms_weight: 2048 } }] : []),
        ],
      };
      start += x.frames;
      return shot;
    }),
  }));
  await runAsync('dovi_tool', ['generate', '-p', '5', '-j', file('.json'), '-o', file('.rpu')]);
  await runAsync('mkvextract', ['-q', video, 'tracks', `0:${file('.hevc')}`]);
  await runAsync('dovi_tool', ['inject-rpu', '-i', file('.hevc'), '--rpu-in', file('.rpu'), '-o', file('-dv.hevc')]);
  for (const [lang, codec] of [['eng', 'ac3'], ['ita', 'eac3']] as const) {
    await runAsync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=f=440:sample_rate=48000', '-t', (total / FPS).toFixed(3), '-c:a', codec, file(`-${lang}.mka`)]);
  }
  await runAsync('mkvmerge', [
    '-q', '-o', file('.mkv'), '--default-duration', '0:24000/1001p', file('-dv.hevc'),
    '--language', '0:eng', file('-eng.mka'), '--language', '0:ita', file('-ita.mka'),
  ]);
  return old(file('.mkv'));
}
