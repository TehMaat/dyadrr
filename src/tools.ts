import { execFile, spawn, type ChildProcessByStdio } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { DyadrrError } from './codes.js';

// Programmi esterni (studio §13): mkvmerge, ffprobe e ffmpeg si lanciano come
// processi, mai come librerie. Un programma che manca è `TOOL_MISSING`; un
// mkvmerge più vecchio di v57 o un ffmpeg più vecchio di 6.1 è `TOOL_TOO_OLD`.
// mkvextract e dovi_tool servono solo a `dyadrr dovi`: `analyze` e `merge` non
// li cercano. mkvpropedit serve sempre a `dovi`; a `merge` solo se il
// riferimento dichiara l'ordine dei campi (#107), e allora si scopre lì se manca.

export type ToolName = 'mkvmerge' | 'ffprobe' | 'ffmpeg' | 'mkvextract' | 'mkvpropedit' | 'dovi_tool';

/** Percorso o nome di ogni programma; per default si cercano nel PATH. */
export type ToolPaths = Readonly<Record<ToolName, string>>;

export const DEFAULT_TOOLS: ToolPaths = {
  mkvmerge: 'mkvmerge',
  ffprobe: 'ffprobe',
  ffmpeg: 'ffmpeg',
  mkvextract: 'mkvextract',
  mkvpropedit: 'mkvpropedit',
  dovi_tool: 'dovi_tool',
};

/** Versione minima di mkvmerge (studio §13–14). */
export const MIN_MKVMERGE_MAJOR = 57;

/**
 * Versione minima di ffmpeg (studio §13): quella su cui è provato il metodo di
 * lettura delle finestre (§4.3, §18). Per le build da git, senza numero di
 * versione, vale la versione di libavformat di ffmpeg 6.1.
 */
export const MIN_FFMPEG_VERSION = { major: 6, minor: 1 } as const;
export const MIN_LIBAVFORMAT_VERSION = { major: 60, minor: 16 } as const;

/** Versione minima di dovi_tool: quella su cui è provato il metodo (studio sul Dolby Vision, §12), la stessa dell'immagine. */
export const MIN_DOVI_TOOL_VERSION = [2, 3, 4] as const;

export interface ToolResult {
  stdout: string;
  stderr: string;
  /** Codice di uscita; `null` se il processo è stato terminato da un segnale. */
  exitCode: number | null;
}

export interface RunOptions {
  /** Interrompe il programma: il processo riceve SIGTERM e la promessa fallisce con l'errore dell'annullamento. */
  signal?: AbortSignal;
}

/**
 * Lancia un programma e ne raccoglie l'uscita. Un codice di uscita diverso da
 * zero non è un'eccezione: lo valuta chi chiama (mkvmerge esce con 1 per gli
 * avvisi e con 2 per gli errori). Un programma che non si può lanciare è
 * `TOOL_MISSING`.
 */
export function runTool(paths: ToolPaths, tool: ToolName, args: readonly string[], options: RunOptions = {}): Promise<ToolResult> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(options.signal.reason);
      return;
    }
    execFile(paths[tool], args, { maxBuffer: 256 * 1024 * 1024, encoding: 'utf8', signal: options.signal }, (error, stdout, stderr) => {
      if (options.signal?.aborted) {
        reject(options.signal.reason);
        return;
      }
      if (error && typeof error.code === 'string') {
        // ENOENT, EACCES…: il programma non c'è o non si può eseguire.
        reject(spawnError(paths, tool, error.code));
        return;
      }
      const exitCode = error ? (typeof error.code === 'number' ? error.code : null) : 0;
      resolve({ stdout, stderr, exitCode });
    });
  });
}

const spawnError = (paths: ToolPaths, tool: ToolName, code: string) =>
  new DyadrrError('TOOL_MISSING', `${tool} could not be started (${paths[tool]}): ${code}`);

export interface StreamingOptions extends RunOptions {
  /** Ogni riga di stdout, appena arriva (per mkvmerge `--gui-mode`, l'avanzamento). */
  onLine?: (line: string) => void;
  /** Variabili d'ambiente in più. */
  env?: Readonly<Record<string, string>>;
}

/**
 * Come `runTool`, ma legge stdout riga per riga mentre il programma lavora e
 * si può interrompere: serve per mkvmerge e ffmpeg nella costruzione, che
 * durano minuti.
 */
export function runToolStreaming(
  paths: ToolPaths,
  tool: ToolName,
  args: readonly string[],
  options: StreamingOptions = {},
): Promise<ToolResult> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(options.signal.reason);
      return;
    }
    const child = spawn(paths[tool], args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: options.env ? { ...process.env, ...options.env } : process.env,
      signal: options.signal,
    });
    const stdout: string[] = [];
    const stderr: Buffer[] = [];
    let pending = '';
    child.stdout!.setEncoding('utf8');
    child.stdout!.on('data', (d: string) => {
      stdout.push(d);
      const lines = (pending + d).split(/\r?\n|\r/);
      pending = lines.pop()!;
      for (const line of lines) options.onLine?.(line);
    });
    child.stderr!.on('data', (d: Buffer) => stderr.push(d));
    child.on('error', (error: NodeJS.ErrnoException) => {
      if (options.signal?.aborted) reject(options.signal.reason);
      else reject(spawnError(paths, tool, error.code ?? String(error)));
    });
    child.on('close', (code) => {
      if (options.signal?.aborted) return;
      if (pending !== '') options.onLine?.(pending);
      resolve({ stdout: stdout.join(''), stderr: Buffer.concat(stderr).toString('utf8'), exitCode: code });
    });
  });
}

export interface ExitedTool {
  stderr: string;
  exitCode: number | null;
}

export interface PipedToolResult extends ExitedTool {
  /** Quello che il programma ha scritto sui descrittori 3, 4, … */
  outputs: Buffer[];
}

/**
 * Come `runTool`, ma raccoglie anche `outputs` uscite binarie sui descrittori
 * 3, 4, … (per ffmpeg `pipe:3`, `pipe:4`, …): così una sola lettura dà più
 * flussi separati. stdout non si legge. Si può interrompere come `runTool`.
 */
export async function runToolPiped(
  paths: ToolPaths,
  tool: ToolName,
  args: readonly string[],
  outputs: number,
  options: RunOptions = {},
): Promise<PipedToolResult> {
  const chunks: Buffer[][] = Array.from({ length: outputs }, () => []);
  const result = await runToolChunks(paths, tool, args, chunks.map((list) => (d) => list.push(d)), options);
  return { ...result, outputs: chunks.map((list) => Buffer.concat(list)) };
}

/** Come `runToolPiped`, ma ogni uscita va a chi la legge man mano: per flussi troppo grandi per la memoria. */
export function runToolChunks(
  paths: ToolPaths,
  tool: ToolName,
  args: readonly string[],
  outputs: readonly ((chunk: Buffer) => void)[],
  options: RunOptions = {},
): Promise<ExitedTool> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(options.signal.reason);
      return;
    }
    const child = spawn(paths[tool], args, {
      stdio: ['ignore', 'ignore', 'pipe', ...outputs.map(() => 'pipe' as const)],
      signal: options.signal,
    });
    const stderr: Buffer[] = [];
    child.stderr!.on('data', (d: Buffer) => stderr.push(d));
    outputs.forEach((read, i) => child.stdio[3 + i]!.on('data', read));
    child.on('error', (error: NodeJS.ErrnoException) => {
      if (options.signal?.aborted) reject(options.signal.reason);
      else reject(spawnError(paths, tool, error.code ?? String(error)));
    });
    child.on('close', (code) => {
      if (options.signal?.aborted) return;
      resolve({ stderr: Buffer.concat(stderr).toString('utf8'), exitCode: code });
    });
  });
}

/** L'avanzamento in una riga di mkvtoolnix con `--gui-mode`; `null` se dice altro. */
export function guiPercent(line: string): number | null {
  const m = /^#GUI#progress (\d{1,3})%/.exec(line);
  return m ? Number(m[1]) : null;
}

/** Legge gli avanzamenti da un flusso a pezzi. */
function guiPercents(onPercent: (percent: number) => void) {
  let pending = '';
  return (chunk: Buffer) => {
    const lines = (pending + chunk.toString('latin1')).split(/\r?\n|\r/);
    pending = lines.pop()!;
    for (const line of lines) {
      const percent = guiPercent(line);
      if (percent !== null) onPercent(percent);
    }
  };
}

/** Il testo di mkvtoolnix con `--gui-mode` per un messaggio d'errore: senza avanzamento e senza prefissi. */
export const withoutGuiLines = (text: string): string =>
  text.split(/\r?\n|\r/).filter((l) => !/^#GUI#(progress|begin_|end_)/.test(l)).map((l) => l.replace(/^#GUI#(error|warning) /, '')).join('\n');

/**
 * Il video grezzo di un MKV (`mkvextract`) sull'ingresso di un altro
 * programma, senza scriverlo su disco. Passa da una FIFO nella cartella
 * temporanea del sistema (una cartella di rete può non averne), o su Windows
 * da una named pipe (`runOnPipe`): `mkvextract`
 * non scrive su stdout, e `ffmpeg -bsf hevc_mp4toannexb` ripeterebbe VPS, SPS
 * e PPS prima di ogni fotogramma chiave. Restituisce l'esito dei due; con
 * `onPercent`, dice anche quanto file ha letto mkvextract.
 */
export async function runToolOnTrack(
  paths: ToolPaths,
  file: string,
  trackId: number,
  tool: ToolName,
  args: readonly string[],
  options: RunOptions & { onPercent?: ((percent: number) => void) | undefined } = {},
): Promise<{ extract: ExitedTool; tool: ExitedTool }> {
  options.signal?.throwIfAborted();
  if (process.platform === 'win32') return runOnPipe(paths, file, trackId, tool, args, options);
  const dir = await mkdtemp(join(tmpdir(), 'dyadrr-'));
  const fifo = join(dir, 'video');
  try {
    await new Promise<void>((resolve, reject) => {
      execFile('mkfifo', [fifo], (error) => (error ? reject(new DyadrrError('TOOL_MISSING', `mkfifo failed: ${error.message}`)) : resolve()));
    });
    return await bothEnds(paths, tool, [
      spawn(paths.mkvextract, extractArguments(file, trackId, fifo, options), { stdio: ['ignore', 'pipe', 'pipe'], signal: options.signal }),
      // Il lettore apre la FIFO da una shell: aperta qui bloccherebbe Node finché non c'è chi scrive.
      spawn('sh', ['-c', 'f=$1; shift; exec "$@" < "$f"', 'sh', fifo, paths[tool], ...args], { stdio: ['ignore', 'pipe', 'pipe'], signal: options.signal }),
    ], options);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

type TrackOptions = RunOptions & { onPercent?: ((percent: number) => void) | undefined };
type TrackResult = { extract: ExitedTool; tool: ExitedTool };

const extractArguments = (file: string, trackId: number, to: string, options: TrackOptions): string[] =>
  [options.onPercent ? '--gui-mode' : '-q', file, 'tracks', `${trackId}:${to}`];

/** `runToolOnTrack` su Windows: mkvextract scrive su una named pipe, e Node la passa all'altro programma. */
async function runOnPipe(
  paths: ToolPaths,
  file: string,
  trackId: number,
  tool: ToolName,
  args: readonly string[],
  options: TrackOptions,
): Promise<TrackResult> {
  const pipe = `\\\\.\\pipe\\dyadrr-${randomUUID()}`;
  const server = createServer();
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(pipe, resolve));
  try {
    const reader = spawn(paths[tool], args, { stdio: ['pipe', 'pipe', 'pipe'], signal: options.signal, windowsHide: true });
    // Un programma che esce prima della fine: lo dice il suo codice di uscita.
    reader.stdin.on('error', () => {});
    let connected = false;
    server.on('connection', (socket) => {
      connected = true;
      socket.on('error', () => reader.stdin.end());
      socket.pipe(reader.stdin);
    });
    const extract = spawn(paths.mkvextract, extractArguments(file, trackId, pipe, options), { stdio: ['ignore', 'pipe', 'pipe'], signal: options.signal, windowsHide: true });
    // Se non ha mai scritto, chi legge aspetterebbe per sempre.
    extract.on('close', () => connected || reader.stdin.end());
    return await bothEnds(paths, tool, [extract, reader], options);
  } finally {
    server.close();
  }
}

/** Aspetta mkvextract e il programma che legge da lui, e ne raccoglie gli esiti. */
function bothEnds(paths: ToolPaths, tool: ToolName, children: readonly [TrackChild, TrackChild], options: TrackOptions): Promise<TrackResult> {
  return new Promise((resolve, reject) => {
    const names = ['mkvextract', tool] as const;
    const results: (ExitedTool | null)[] = [null, null];
    children.forEach((child, i) => {
      const text: Buffer[] = [];
      // mkvextract scrive gli errori su stdout
      child.stdout.on('data', (d: Buffer) => text.push(d));
      child.stderr.on('data', (d: Buffer) => text.push(d));
      if (i === 0 && options.onPercent) child.stdout.on('data', guiPercents(options.onPercent));
      const other = children[1 - i]!;
      child.on('error', (error: NodeJS.ErrnoException) => {
        other.kill();
        reject(options.signal?.aborted ? options.signal.reason : spawnError(paths, names[i]!, error.code ?? String(error)));
      });
      child.on('close', (code) => {
        if (options.signal?.aborted) return;
        const said = Buffer.concat(text).toString('utf8');
        results[i] = { stderr: i === 0 && options.onPercent ? withoutGuiLines(said) : said, exitCode: code };
        // Chi resta aspetterebbe per sempre l'altro capo.
        if (code !== 0) other.kill();
        if (results[0] && results[1]) resolve({ extract: results[0], tool: results[1] });
      });
    });
  });
}

type TrackChild = ChildProcessByStdio<Writable | null, Readable, Readable>;

export interface MkvmergeVersion {
  major: number;
  minor: number;
  patch: number;
}

/** Legge la versione da `mkvmerge --version` ("mkvmerge v82.0 ('…') 64-bit"). */
export function parseMkvmergeVersion(text: string): MkvmergeVersion | null {
  const m = /\bmkvmerge v(\d+)\.(\d+)(?:\.(\d+))?/.exec(text);
  if (!m) return null;
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3] ?? 0) };
}

/** Prima riga di `ffmpeg -version` o `ffprobe -version`, senza il copyright. */
export function parseFfmpegVersion(tool: 'ffmpeg' | 'ffprobe', text: string): string | null {
  const m = new RegExp(`^${tool} version (\\S+)`, 'm').exec(text);
  return m?.[1] ?? null;
}

export interface FfmpegRelease {
  major: number;
  minor: number;
}

/**
 * Versione di ffmpeg confrontabile con il minimo: dal numero di versione
 * ("6.1.1-3ubuntu5", "n7.0.2", "7.0.2-static"), oppure, per le build da git
 * ("N-112345-g…"), da libavformat. `null` se non si legge né l'uno né l'altra.
 */
export function ffmpegRelease(text: string): { release: FfmpegRelease; from: 'version' | 'libavformat' } | null {
  const version = /^ffmpeg version n?(\d+)\.(\d+)/m.exec(text);
  if (version) return { release: { major: Number(version[1]), minor: Number(version[2]) }, from: 'version' };
  const lavf = /^\s*libavformat\s+(\d+)\.\s*(\d+)\./m.exec(text);
  if (lavf) return { release: { major: Number(lavf[1]), minor: Number(lavf[2]) }, from: 'libavformat' };
  return null;
}

const atLeast = (v: FfmpegRelease, min: FfmpegRelease) => v.major > min.major || (v.major === min.major && v.minor >= min.minor);

/** Versioni dei programmi, per l'intestazione del report (§11.2). */
export interface ToolVersions {
  mkvmerge: string;
  ffprobe: string;
  ffmpeg: string;
  /** Solo per `dyadrr dovi`. */
  dovi_tool?: string;
}

/**
 * Controlla che i programmi ci siano e che mkvmerge (almeno v57) e ffmpeg
 * (almeno 6.1) siano abbastanza recenti (§13). Per ffprobe basta che ci sia.
 */
export async function checkTools(paths: ToolPaths = DEFAULT_TOOLS): Promise<ToolVersions> {
  const mkvmerge = await runTool(paths, 'mkvmerge', ['--version']);
  const version = parseMkvmergeVersion(mkvmerge.stdout);
  if (mkvmerge.exitCode !== 0 || version === null) {
    throw new DyadrrError('TOOL_MISSING', `${paths.mkvmerge} --version did not identify itself as mkvmerge`);
  }
  const mkvmergeVersion = `${version.major}.${version.minor}.${version.patch}`;
  if (version.major < MIN_MKVMERGE_MAJOR) {
    throw new DyadrrError(
      'TOOL_TOO_OLD',
      `mkvmerge v${mkvmergeVersion} is too old: at least v${MIN_MKVMERGE_MAJOR} is required`,
    );
  }

  const ffVersion = async (tool: 'ffmpeg' | 'ffprobe') => {
    const result = await runTool(paths, tool, ['-version']);
    const v = parseFfmpegVersion(tool, result.stdout);
    if (result.exitCode !== 0 || v === null) {
      throw new DyadrrError('TOOL_MISSING', `${paths[tool]} -version did not identify itself as ${tool}`);
    }
    return { version: v, text: result.stdout };
  };
  const ffprobe = await ffVersion('ffprobe');
  const ffmpeg = await ffVersion('ffmpeg');
  const release = ffmpegRelease(ffmpeg.text);
  const min = release?.from === 'libavformat' ? MIN_LIBAVFORMAT_VERSION : MIN_FFMPEG_VERSION;
  if (release === null || !atLeast(release.release, min)) {
    const found = release === null
      ? `ffmpeg ${ffmpeg.version}: cannot determine its version`
      : `ffmpeg ${ffmpeg.version} is too old`;
    throw new DyadrrError(
      'TOOL_TOO_OLD',
      `${found}: at least ${MIN_FFMPEG_VERSION.major}.${MIN_FFMPEG_VERSION.minor} is required`,
    );
  }
  return { mkvmerge: mkvmergeVersion, ffprobe: ffprobe.version, ffmpeg: ffmpeg.version };
}

/** Legge la versione da `dovi_tool --version` ("dovi_tool 2.3.4"). */
export function parseDoviToolVersion(text: string): number[] | null {
  const m = /^dovi_tool (\d+)\.(\d+)\.(\d+)/m.exec(text);
  return m && m.slice(1).map(Number);
}

/** I programmi in più che servono a `dyadrr dovi`: mkvextract, mkvpropedit e dovi_tool. Restituisce la versione di dovi_tool. */
export async function checkDoviTools(paths: ToolPaths = DEFAULT_TOOLS): Promise<string> {
  for (const tool of ['mkvextract', 'mkvpropedit'] as const) {
    const { stdout } = await runTool(paths, tool, ['--version']);
    if (!stdout.startsWith(`${tool} v`)) throw new DyadrrError('TOOL_MISSING', `${paths[tool]} --version did not identify itself as ${tool}`);
  }
  const { stdout } = await runTool(paths, 'dovi_tool', ['--version']);
  const version = parseDoviToolVersion(stdout);
  if (version === null) throw new DyadrrError('TOOL_MISSING', `${paths.dovi_tool} --version did not identify itself as dovi_tool`);
  const differs = version.findIndex((n, i) => n !== MIN_DOVI_TOOL_VERSION[i]);
  if (differs !== -1 && version[differs]! < MIN_DOVI_TOOL_VERSION[differs]!) {
    throw new DyadrrError('TOOL_TOO_OLD', `dovi_tool ${version.join('.')} is too old: at least ${MIN_DOVI_TOOL_VERSION.join('.')} is required`);
  }
  return version.join('.');
}
