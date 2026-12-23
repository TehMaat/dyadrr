// Piccoli MKV generati al volo con ffmpeg e mkvmerge per i test degli ingressi.
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const tempDir = () => mkdtempSync(join(tmpdir(), 'dyadrr-test-'));

export function run(cmd: string, args: readonly string[]): string {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

/** Come `run`, senza bloccare: così più file si generano in parallelo. */
export function runAsync(cmd: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error(`${cmd} ${args.join(' ')}: ${stderr || error.message}`));
      else resolve(stdout);
    });
  });
}

export interface SourceAudio {
  frequency: number;
  channels: number;
  /** Secondi; per default quanto il video. */
  seconds?: number;
}

/** Un MKV con video di prova e toni sinusoidali in AC3, scritto da ffmpeg. */
export function ffmpegSource(
  path: string,
  video: { size: string; seconds: number; lossless?: boolean; hevcHdr10?: boolean },
  audio: readonly SourceAudio[],
): string {
  const args = ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=${video.size}:rate=24000/1001`];
  for (const a of audio) {
    const duration = a.seconds === undefined ? '' : `:duration=${a.seconds}`;
    args.push('-f', 'lavfi', '-i', `sine=f=${a.frequency}:sample_rate=48000${duration}`);
  }
  args.push('-t', String(video.seconds), '-map', '0');
  audio.forEach((a, i) => args.push('-map', String(i + 1), `-ac:a:${i}`, String(a.channels)));
  if (video.hevcHdr10) {
    args.push(
      '-c:v', 'libx265', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p10le',
      '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc',
      '-x265-params', 'hdr10=1:max-cll=1000,400:log-level=error',
    );
  } else {
    args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-g', '24', ...(video.lossless ? ['-qp', '0'] : []));
  }
  args.push('-c:a', 'ac3', path);
  run('ffmpeg', args);
  return path;
}

export function mkvmerge(out: string, args: readonly string[]): string {
  run('mkvmerge', ['-q', '-o', out, ...args]);
  return out;
}

/** Porta la data di modifica a un'ora fa: un file appena scritto è `INPUT_BUSY`. */
export function settle(path: string): string {
  const past = new Date(Date.now() - 3_600_000);
  utimesSync(path, past, past);
  return path;
}

/** Timestamp dei pacchetti audio di un file, in ms. */
export function packetTimes(path: string): number[] {
  return run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', path])
    .trim().split('\n').map((l) => Number(l) * 1000);
}

/**
 * Lo spostamento vero tra due file, dai loro timestamp: la differenza media
 * tra gli ultimi pacchetti audio, che sono gli stessi nei due file. Con un
 * --sync negativo mkvmerge scarta i pacchetti prima dello zero e, per TrueHD,
 * ricalcola i timestamp: lo spostamento vero può differire da quello
 * richiesto per l'arrotondamento al millisecondo (§15, 1a).
 */
export function realShift(original: string, shifted: string): number {
  const a = packetTimes(original);
  const b = packetTimes(shifted);
  const n = Math.min(a.length, b.length);
  const last = (list: number[]) => list.slice(list.length - n);
  const [x, y] = [last(a), last(b)];
  return y.reduce((sum, t, i) => sum + t - x[i]!, 0) / n;
}

/**
 * Un MKV scritto da ffmpeg (#107) dal primo video di `video` e dalle altre
 * tracce di `others`: dichiara il video progressivo, e il monitor di mastering
 * in doppia precisione. Il passaggio in MP4 rende esatti i valori che
 * mkvmerge ha arrotondato.
 */
export async function writtenByFfmpeg(video: string, others: readonly string[], output: string): Promise<string> {
  const mastered = `${output}.mastered.mkv`;
  const mp4 = `${output}.mp4`;
  await runAsync('mkvmerge', [
    '-q', '-o', mastered, '--max-content-light', '0:1000', '--max-frame-light', '0:400',
    '--chromaticity-coordinates', '0:0.68,0.32,0.265,0.69,0.15,0.06', '--white-colour-coordinates', '0:0.3127,0.329',
    '--max-luminance', '0:1000', '--min-luminance', '0:0.005', video,
  ]);
  await runAsync('ffmpeg', ['-v', 'error', '-y', '-i', mastered, '-map', '0:v:0', '-c', 'copy', mp4]);
  await runAsync('ffmpeg', [
    '-v', 'error', '-y', ...[mp4, ...others].flatMap((f) => ['-i', f]), '-map', '0:v', ...others.flatMap((_, i) => ['-map', String(i + 1)]),
    '-c', 'copy', '-field_order:v', 'progressive', ...others.flatMap((_, i) => [`-metadata:s:${i + 1}`, 'language=eng']), output,
  ]);
  return settle(output);
}
