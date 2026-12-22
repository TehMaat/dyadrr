import { DyadrrError } from './codes.js';
import type { InputFile, InputTrack } from './inputs.js';
import { isItalian } from './languages.js';
import { isPgs, isTextSubtitle, type Plan } from './plan.js';

// Tracce del merge scelte una per una (studio §8.1): `--donor-tracks` e
// `--reference-tracks`. Qui la lettura degli elenchi, il controllo degli ID
// contro i file e le tracce del riferimento tolte; il piano (`plan.ts`) dice
// inizio, fine e tagli delle tracce in più.

/**
 * Gli elenchi completi delle tracce audio e dei sottotitoli, con gli ID di
 * mkvmerge -J: da prendere dal donatore e da tenere del riferimento. `null`
 * se l'opzione manca: per quel file vale il comportamento di sempre.
 */
export interface TrackSelection {
  donor: number[] | null;
  reference: number[] | null;
}

export const NO_SELECTION: TrackSelection = { donor: null, reference: null };

const bad = (message: string) => new DyadrrError('BAD_ARGUMENTS', message);

/** Un elenco di ID separati da virgole; `none` (elenco vuoto) solo se `allowNone`. */
export function parseTrackList(option: string, value: string, allowNone = false): number[] {
  if (allowNone && value.trim() === 'none') return [];
  const parts = value.split(',').map((x) => x.trim());
  if (!parts.every((x) => /^\d{1,6}$/.test(x))) {
    throw bad(`${option} "${value}" is not valid (expected track IDs separated by commas${allowNone ? ', or none' : ''})`);
  }
  const ids = parts.map(Number);
  const twice = ids.find((id, i) => ids.indexOf(id) !== i);
  if (twice !== undefined) throw bad(`${option}: track ${twice} is given more than once`);
  return ids;
}

/**
 * Gli ID contro i file, appena si conoscono i ruoli e prima di misurare: sono
 * `BAD_ARGUMENTS` una traccia che non c'è, una traccia video, un sottotitolo
 * del donatore né PGS né di testo, un donatore senza audio italiano.
 */
export function checkSelection(
  selection: TrackSelection,
  reference: Pick<InputFile, 'path' | 'tracks'>,
  donor: Pick<InputFile, 'path' | 'tracks'>,
): void {
  const find = (option: string, role: string, file: Pick<InputFile, 'path' | 'tracks'>, ids: readonly number[]): InputTrack[] =>
    ids.map((id) => {
      const t = file.tracks.find((x) => x.id === id);
      if (!t) throw bad(`${option}: the ${role} ${file.path} has no track ${id}`);
      if (t.type === 'video') throw bad(`${option}: track ${id} of the ${role} is video: only audio and subtitles are listed`);
      return t;
    });
  if (selection.reference) find('--reference-tracks', 'reference', reference, selection.reference);
  if (selection.donor) {
    const tracks = find('--donor-tracks', 'donor', donor, selection.donor);
    const other = tracks.find((t) => t.type === 'subtitles' && !isPgs(t) && !isTextSubtitle(t));
    if (other) throw bad(`--donor-tracks: subtitle track ${other.id} of the donor is neither PGS nor text (${other.codec})`);
    if (!tracks.some((t) => t.type === 'audio' && isItalian(t))) throw bad('--donor-tracks: at least one Italian audio track is needed');
  }
}

/**
 * Le tracce del riferimento che non vanno nel file finale: quelle che
 * `--reference-tracks` non elenca, o i PGS italiani scartati con
 * `--reference-italian-subs drop`. Lo usano la costruzione e le verifiche.
 */
export function droppedReference(plan: Pick<Plan, 'selection' | 'referenceItalianSubtitles'>): number[] {
  if (plan.selection?.reference) return plan.selection.referenceDropped;
  return plan.referenceItalianSubtitles.filter((s) => s.kept === false).map((s) => s.id);
}
