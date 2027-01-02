import { rename, rm } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

// Su Windows un file ancora aperto non si cancella e non si sostituisce: un
// programma appena fermato lo chiude un attimo dopo, e l'antivirus tiene
// aperti i file nuovi. Lì si riprova per qualche secondo; altrove no.

const WINDOWS = process.platform === 'win32';
const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY']);

/** Le attese tra un tentativo e l'altro, circa 5 s in tutto. */
const WAITS_MS: readonly number[] = WINDOWS ? [20, 50, 100, 200, 400, 800, 1500, 2000] : [];

/** Ripete un'operazione sui file finché il file è in uso. */
async function whileBusy(operation: () => Promise<void>): Promise<void> {
  for (const wait of WAITS_MS) {
    try {
      return await operation();
    } catch (e) {
      if (!BUSY.has((e as NodeJS.ErrnoException).code ?? '')) throw e;
    }
    await sleep(wait);
  }
  return operation();
}

/** `rename` che sostituisce la destinazione. */
export const replaceFile = (from: string, to: string): Promise<void> => whileBusy(() => rename(from, to));

/** Elimina un file o una cartella con tutto il contenuto; se non c'è va bene. */
export const removeAll = (path: string): Promise<void> => whileBusy(() => rm(path, { recursive: true, force: true }));
