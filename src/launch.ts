import { spawn, type ChildProcess } from 'node:child_process';
import { CancelledError } from './codes.js';

// Il processo `dyadrr` lanciato dal runner e da `dyadrr-pairs`, e il modo di
// fermarlo (studio §14.1). Dove ci sono i segnali è un SIGTERM. Su Windows
// `kill` chiude il processo di colpo, senza pulizia e con ffmpeg o mkvmerge
// ancora accesi: lo stop è allora un messaggio sul canale tra i due processi
// Node. Se chi ha lanciato Dyadrr muore il canale si chiude, e vale uno stop.

/** Il messaggio di stop sul canale. */
const STOP_MESSAGE = 'dyadrr:stop';

const WINDOWS = process.platform === 'win32';

export interface LaunchOptions {
  cwd: string;
  env: NodeJS.ProcessEnv;
  /** In un gruppo di processi proprio, dove ci sono i segnali. */
  detached?: boolean;
  /** Ferma con un messaggio invece che con SIGTERM; per default solo su Windows. */
  stopChannel?: boolean | undefined;
}

export interface LaunchedDyadrr {
  child: ChildProcess;
  /** Ferma Dyadrr, una volta sola e solo se lavora ancora. */
  stop: () => void;
}

/** Lancia Dyadrr con lo stderr da leggere. */
export function launchDyadrr(command: readonly string[], o: LaunchOptions): LaunchedDyadrr {
  const channel = o.stopChannel ?? WINDOWS;
  const [program, ...args] = command;
  const child = spawn(program!, args, {
    cwd: o.cwd,
    env: o.env,
    stdio: ['ignore', 'ignore', 'pipe', ...(channel ? ['ipc' as const] : [])],
    detached: o.detached === true && !channel,
    windowsHide: true,
  });
  let stopped = false;
  const stop = () => {
    if (stopped || child.exitCode !== null || child.signalCode !== null) return;
    stopped = true;
    if (!channel) child.kill('SIGTERM');
    // Il canale già chiuso vuol dire che Dyadrr sta uscendo o non ha mai ascoltato.
    else if (child.connected) child.send(STOP_MESSAGE, (e) => e && child.kill());
    else child.kill();
  };
  return { child, stop };
}

/**
 * Dal lato di Dyadrr: con un canale, chiama `stop` al messaggio e alla sua
 * chiusura. Dice se il canale c'è. Non tiene acceso il processo.
 */
export function onStopMessage(stop: (error: CancelledError) => void): boolean {
  if (!process.send) return false;
  process.on('message', (m) => {
    if (m === STOP_MESSAGE) stop(new CancelledError('received a stop request'));
  });
  process.on('disconnect', () => stop(new CancelledError('the process that started dyadrr is gone')));
  process.channel?.unref();
  return true;
}
