import { open } from 'node:fs/promises';

// Lettura della coda di un MKV (studio §4.8). Dyadrr riconosce da sé gli
// ultimi cluster, senza ffmpeg: un file troncato ha perso l'indice (Cues), e
// ffmpeg cercherebbe la fine leggendo tutto il file. Da ogni cluster servono
// solo i timestamp e la durata dei blocchi, non il contenuto.

const ID = {
  cluster: 0x1f43b675,
  timestamp: 0xe7,
  simpleBlock: 0xa3,
  blockGroup: 0xa0,
  block: 0xa1,
  blockDuration: 0x9b,
  crc32: 0xbf,
  void: 0xec,
} as const;

// Elementi di primo livello: chiudono un cluster di dimensione sconosciuta.
const LEVEL_1: ReadonlySet<number> = new Set([
  0x1f43b675, // Cluster
  0x1c53bb6b, // Cues
  0x1254c367, // Tags
  0x1941a469, // Attachments
  0x1043a770, // Chapters
  0x114d9b74, // SeekHead
  0x1549a966, // Info
  0x1654ae6b, // Tracks
  0x18538067, // Segment
]);

const CLUSTER_SIGNATURE = Buffer.from([0x1f, 0x43, 0xb6, 0x75]);

interface Vint {
  value: number;
  length: number;
  /** Dimensione "sconosciuta" (tutti i bit a 1), ammessa solo per i cluster. */
  unknown: boolean;
}

/** ID EBML: 1–4 byte, con il bit di lunghezza compreso nel valore. */
function readId(buf: Buffer, pos: number): { id: number; length: number } | null {
  const first = buf[pos];
  if (first === undefined || first === 0) return null;
  let length = 1;
  while (length <= 4 && !(first & (0x80 >> (length - 1)))) length++;
  if (length > 4 || pos + length > buf.length) return null;
  let id = 0;
  for (let i = 0; i < length; i++) id = id * 256 + buf[pos + i]!;
  return { id, length };
}

/** Intero a lunghezza variabile EBML (dimensioni e numeri di traccia). */
function readVint(buf: Buffer, pos: number): Vint | null {
  const first = buf[pos];
  if (first === undefined || first === 0) return null;
  let length = 1;
  while (!(first & (0x80 >> (length - 1)))) length++;
  if (pos + length > buf.length) return null;
  const marker = 0x80 >> (length - 1);
  let value = first & (marker - 1);
  let allOnes = value === marker - 1;
  for (let i = 1; i < length; i++) {
    const b = buf[pos + i]!;
    allOnes &&= b === 0xff;
    value = value * 256 + b;
  }
  return { value, length, unknown: allOnes };
}

function readUint(buf: Buffer, pos: number, length: number): number {
  let value = 0;
  for (let i = 0; i < length; i++) value = value * 256 + buf[pos + i]!;
  return value;
}

/** Un blocco: traccia, inizio e durata in tick della scala dei timestamp. */
export interface ScannedBlock {
  track: number;
  startTicks: number;
  /** BlockDuration, se il blocco ne ha una. */
  durationTicks: number | null;
  /** Fotogrammi nel blocco (più di uno con il lacing). */
  frames: number;
}

export interface ScannedCluster {
  /** Posizione nel buffer. */
  offset: number;
  timestampTicks: number;
  blocks: ScannedBlock[];
}

/** Intestazione di un Block o SimpleBlock: traccia, timestamp relativo, fotogrammi. */
function blockHeader(buf: Buffer, pos: number, end: number): { track: number; relative: number; frames: number } | null {
  const track = readVint(buf, pos);
  if (!track || track.unknown) return null;
  const p = pos + track.length;
  if (p + 3 > end) return null;
  const relative = buf.readInt16BE(p);
  const lacing = (buf[p + 2]! >> 1) & 0x03;
  if (lacing === 0) return { track: track.value, relative, frames: 1 };
  if (p + 4 > end) return null;
  return { track: track.value, relative, frames: buf[p + 3]! + 1 };
}

/**
 * Legge un cluster che inizia in `pos`. Restituisce `null` se a quella
 * posizione non c'è un cluster valido: i quattro byte dell'ID possono
 * comparire per caso dentro i dati, quindi si chiede che il Timestamp venga
 * prima di ogni blocco e che le dimensioni dei figli tornino. Un cluster
 * tagliato dalla fine del buffer dà solo i blocchi completi.
 */
export function parseCluster(buf: Buffer, pos: number): (ScannedCluster & { end: number }) | null {
  const id = readId(buf, pos);
  if (!id || id.id !== ID.cluster) return null;
  const size = readVint(buf, pos + id.length);
  if (!size) return null;
  const dataStart = pos + id.length + size.length;
  const declaredEnd = size.unknown ? Infinity : dataStart + size.value;
  const limit = Math.min(declaredEnd, buf.length);

  let timestamp: number | null = null;
  const blocks: ScannedBlock[] = [];
  let p = dataStart;
  while (p < limit) {
    const child = readId(buf, p);
    if (!child) break;
    if (size.unknown && LEVEL_1.has(child.id)) break;
    const childSize = readVint(buf, p + child.length);
    if (!childSize || childSize.unknown) {
      if (timestamp === null) return null;
      break;
    }
    const childStart = p + child.length + childSize.length;
    const childEnd = childStart + childSize.value;
    if (childEnd > declaredEnd) {
      if (timestamp === null) return null;
      break;
    }
    if (childEnd > buf.length) break; // tagliato dalla fine del file

    if (child.id === ID.timestamp) {
      if (childSize.value < 1 || childSize.value > 8) return null;
      timestamp = readUint(buf, childStart, childSize.value);
    } else if (child.id === ID.simpleBlock || child.id === ID.blockGroup) {
      if (timestamp === null) return null;
      const block = child.id === ID.simpleBlock
        ? simpleBlock(buf, childStart, childEnd, timestamp)
        : blockGroup(buf, childStart, childEnd, timestamp);
      if (!block) return null;
      blocks.push(block);
    } else if (timestamp === null && child.id !== ID.crc32 && child.id !== ID.void) {
      return null;
    }
    p = childEnd;
  }
  if (timestamp === null) return null;
  return { offset: pos, timestampTicks: timestamp, blocks, end: p };
}

function simpleBlock(buf: Buffer, start: number, end: number, clusterTicks: number): ScannedBlock | null {
  const header = blockHeader(buf, start, end);
  if (!header) return null;
  return { track: header.track, startTicks: clusterTicks + header.relative, durationTicks: null, frames: header.frames };
}

function blockGroup(buf: Buffer, start: number, end: number, clusterTicks: number): ScannedBlock | null {
  let header: ReturnType<typeof blockHeader> = null;
  let durationTicks: number | null = null;
  let p = start;
  while (p < end) {
    const child = readId(buf, p);
    const childSize = child && readVint(buf, p + child.length);
    if (!child || !childSize || childSize.unknown) return null;
    const childStart = p + child.length + childSize.length;
    const childEnd = childStart + childSize.value;
    if (childEnd > end) return null;
    if (child.id === ID.block) header = blockHeader(buf, childStart, childEnd);
    else if (child.id === ID.blockDuration && childSize.value <= 8) durationTicks = readUint(buf, childStart, childSize.value);
    p = childEnd;
  }
  if (!header) return null;
  return { track: header.track, startTicks: clusterTicks + header.relative, durationTicks, frames: header.frames };
}

/** Tutti i cluster validi del buffer, in ordine. */
export function findClusters(buf: Buffer): ScannedCluster[] {
  const clusters: ScannedCluster[] = [];
  let from = 0;
  for (;;) {
    const pos = buf.indexOf(CLUSTER_SIGNATURE, from);
    if (pos === -1) break;
    const cluster = parseCluster(buf, pos);
    if (cluster) {
      const { end, ...rest } = cluster;
      clusters.push(rest);
      // Le firme dentro un cluster valido sono dati, non cluster.
      from = Math.max(end, pos + 1);
    } else {
      from = pos + 1;
    }
  }
  return clusters;
}

export interface TrackTiming {
  /** Scala dei timestamp del segmento, in ns per tick (di norma 1 000 000). */
  timestampScaleNs: number;
  /** Durata predefinita di un fotogramma per numero di traccia, in ns. */
  defaultDurationNs: ReadonlyMap<number, number>;
}

export interface TailScan {
  /** Byte letti dalla fine del file. */
  bytesRead: number;
  /** Vero se il tratto letto è tutto il file. */
  wholeFile: boolean;
  clusters: number;
  /** Timestamp del primo cluster letto: da lì alla fine del file i blocchi sono tutti visti. */
  firstClusterMs: number | null;
  /** Fine più alta di un blocco (timestamp + durata). */
  maxEndMs: number | null;
  /** Fine più alta per numero di traccia. */
  trackEndMs: Map<number, number>;
}

const nsToMs = (ns: number) => Math.round(ns / 1000) / 1000;

/** Riassume i cluster: inizio del tratto, fine più alta, fine di ogni traccia. */
export function summarizeClusters(
  clusters: readonly ScannedCluster[],
  timing: TrackTiming,
  bytesRead: number,
  wholeFile: boolean,
): TailScan {
  const scale = timing.timestampScaleNs;
  const trackEndNs = new Map<number, number>();
  let maxEndNs: number | null = null;
  let firstNs: number | null = null;
  for (const cluster of clusters) {
    const clusterNs = cluster.timestampTicks * scale;
    if (firstNs === null || clusterNs < firstNs) firstNs = clusterNs;
    for (const b of cluster.blocks) {
      const duration = b.durationTicks !== null
        ? b.durationTicks * scale
        : b.frames * (timing.defaultDurationNs.get(b.track) ?? 0);
      const end = b.startTicks * scale + duration;
      trackEndNs.set(b.track, Math.max(trackEndNs.get(b.track) ?? -Infinity, end));
      if (maxEndNs === null || end > maxEndNs) maxEndNs = end;
    }
  }
  return {
    bytesRead,
    wholeFile,
    clusters: clusters.length,
    firstClusterMs: firstNs === null ? null : nsToMs(firstNs),
    maxEndMs: maxEndNs === null ? null : nsToMs(maxEndNs),
    trackEndMs: new Map([...trackEndNs].map(([track, ns]) => [track, nsToMs(ns)])),
  };
}

/** Si parte dagli ultimi 8 MiB e si raddoppia fino a 256 MiB (§4.8). */
export const TAIL_INITIAL_BYTES = 8 * 1024 * 1024;
export const TAIL_MAX_BYTES = 256 * 1024 * 1024;

/**
 * Legge la coda del file a finestre crescenti, finché `enough` è soddisfatto,
 * il tratto letto è tutto il file o si arriva a `TAIL_MAX_BYTES`.
 */
export async function scanTail(
  path: string,
  size: number,
  timing: TrackTiming,
  enough: (scan: TailScan) => boolean,
): Promise<TailScan> {
  const handle = await open(path, 'r');
  try {
    let window = TAIL_INITIAL_BYTES;
    for (;;) {
      const length = Math.min(window, size);
      const buf = Buffer.alloc(length);
      let read = 0;
      while (read < length) {
        const { bytesRead } = await handle.read(buf, read, length - read, size - length + read);
        if (bytesRead === 0) break;
        read += bytesRead;
      }
      const wholeFile = length === size;
      const scan = summarizeClusters(findClusters(buf.subarray(0, read)), timing, read, wholeFile);
      if (enough(scan) || wholeFile || window >= TAIL_MAX_BYTES) return scan;
      window *= 2;
    }
  } finally {
    await handle.close();
  }
}

// ---------------------------------------------------------------- indice (Cues)

// L'indice del file (Cues) dice dove comincia ogni evento indicizzato, per
// traccia, senza leggere i cluster: mkvmerge vi mette ogni sottotitolo, con la
// sua durata (CueDuration); MakeMKV solo il video (più sotto, i blocchi dai
// cluster). Serve ai titoli di coda (§4.11): la fine dell'ultimo sottotitolo
// di ogni traccia costa qualche centinaio di KiB letti.

const CUES_ID = {
  ebml: 0x1a45dfa3,
  segment: 0x18538067,
  seekHead: 0x114d9b74,
  seek: 0x4dbb,
  seekId: 0x53ab,
  seekPosition: 0x53ac,
  info: 0x1549a966,
  timestampScale: 0x2ad7b1,
  cues: 0x1c53bb6b,
  cuePoint: 0xbb,
  cueTime: 0xb3,
  cueTrackPositions: 0xb7,
  cueTrack: 0xf7,
  cueDuration: 0xb2,
  cueClusterPosition: 0xf1,
} as const;

/** Un indice più grande di così non si legge: un film ne ha qualche MiB al più. */
export const CUES_MAX_BYTES = 64 * 1024 * 1024;

/** Quanto si legge dell'inizio del file per trovare il Segment e il SeekHead. */
const HEAD_BYTES = 64 * 1024;

interface Element {
  id: number;
  dataStart: number;
  end: number;
}

/** Gli elementi figli tra `start` e `end` (dimensioni note). */
function children(buf: Buffer, start: number, end: number): Element[] {
  const out: Element[] = [];
  let pos = start;
  while (pos < end) {
    const id = readId(buf, pos);
    if (!id) break;
    const size = readVint(buf, pos + id.length);
    if (!size || size.unknown) break;
    const dataStart = pos + id.length + size.length;
    const elEnd = dataStart + size.value;
    if (elEnd > end) break;
    out.push({ id: id.id, dataStart, end: elEnd });
    pos = elEnd;
  }
  return out;
}

async function readAt(handle: Awaited<ReturnType<typeof open>>, position: number, length: number): Promise<Buffer> {
  const buf = Buffer.alloc(length);
  let read = 0;
  while (read < length) {
    const { bytesRead } = await handle.read(buf, read, length - read, position + read);
    if (bytesRead === 0) break;
    read += bytesRead;
  }
  return buf.subarray(0, read);
}

type Handle = Awaited<ReturnType<typeof open>>;

/** Dove stanno le parti del file: dati del Segment, posizioni del SeekHead, scala dei timestamp. */
interface Layout {
  /** Inizio dei dati del Segment: le posizioni del SeekHead e dell'indice contano da qui. */
  segmentData: number;
  /** Fine del Segment (la fine del file se la dimensione è sconosciuta). */
  segmentEnd: number;
  positions: Map<number, number>;
  scaleNs: number;
  bytesRead: number;
}

/** L'intestazione del file: EBML, Segment, SeekHead e Info. `null` se non è un MKV con un SeekHead. */
async function readLayout(handle: Handle): Promise<Layout | null> {
  const head = await readAt(handle, 0, HEAD_BYTES);
  let bytesRead = head.length;
  // EBML, poi il Segment: le posizioni del SeekHead contano dai suoi dati.
  const ebml = readId(head, 0);
  if (!ebml || ebml.id !== CUES_ID.ebml) return null;
  const ebmlSize = readVint(head, ebml.length);
  if (!ebmlSize || ebmlSize.unknown) return null;
  const segPos = ebml.length + ebmlSize.length + ebmlSize.value;
  const seg = readId(head, segPos);
  if (!seg || seg.id !== CUES_ID.segment) return null;
  const segSize = readVint(head, segPos + seg.length);
  if (!segSize) return null;
  const segmentData = segPos + seg.length + segSize.length;
  const segmentEnd = segSize.unknown ? Infinity : segmentData + segSize.value;
  // Il primo figlio del Segment è di solito il SeekHead (a volte dopo un Void).
  let seekHead: Element | undefined;
  let pos = segmentData;
  for (let i = 0; i < 4 && !seekHead; i++) {
    const id = readId(head, pos);
    const size = id && readVint(head, pos + id.length);
    if (!id || !size || size.unknown) return null;
    const dataStart = pos + id.length + size.length;
    if (id.id === CUES_ID.seekHead) seekHead = { id: id.id, dataStart, end: Math.min(dataStart + size.value, head.length) };
    pos = dataStart + size.value;
  }
  if (!seekHead) return null;
  const positions = new Map<number, number>();
  for (const seek of children(head, seekHead.dataStart, seekHead.end).filter((e) => e.id === CUES_ID.seek)) {
    const fields = children(head, seek.dataStart, seek.end);
    const idField = fields.find((f) => f.id === CUES_ID.seekId);
    const posField = fields.find((f) => f.id === CUES_ID.seekPosition);
    if (!idField || !posField) continue;
    positions.set(readUint(head, idField.dataStart, idField.end - idField.dataStart), readUint(head, posField.dataStart, posField.end - posField.dataStart));
  }

  // La scala dei timestamp (Info), 1 ms se manca.
  let scaleNs = 1_000_000;
  const infoAt = positions.get(CUES_ID.info);
  if (infoAt !== undefined) {
    const info = await readAt(handle, segmentData + infoAt, 4096);
    bytesRead += info.length;
    const el = children(info, 0, info.length)[0];
    if (el?.id === CUES_ID.info) {
      const scale = children(info, el.dataStart, el.end).find((f) => f.id === CUES_ID.timestampScale);
      if (scale) scaleNs = readUint(info, scale.dataStart, scale.end - scale.dataStart);
    }
  }
  return { segmentData, segmentEnd, positions, scaleNs, bytesRead };
}

/** Una voce dell'indice: istante, traccia, durata e cluster, se ci sono. */
interface CuePoint {
  timeTicks: number;
  track: number;
  durationTicks: number | null;
  /** Posizione del cluster dai dati del Segment. */
  clusterPosition: number | null;
}

/** Le voci dell'indice, con i byte letti; `null` se il file non ha un indice raggiungibile dal SeekHead. */
async function readCuePoints(handle: Handle, layout: Layout): Promise<{ points: CuePoint[]; bytesRead: number } | null> {
  const cuesAt = layout.positions.get(CUES_ID.cues);
  if (cuesAt === undefined) return null;
  // L'indice: intestazione, poi tutto il contenuto.
  const header = await readAt(handle, layout.segmentData + cuesAt, 16);
  const id = readId(header, 0);
  const size = id && readVint(header, id.length);
  if (!id || id.id !== CUES_ID.cues || !size || size.unknown || size.value > CUES_MAX_BYTES) return null;
  const cues = await readAt(handle, layout.segmentData + cuesAt + id.length + size.length, size.value);
  const points: CuePoint[] = [];
  for (const point of children(cues, 0, cues.length).filter((e) => e.id === CUES_ID.cuePoint)) {
    const fields = children(cues, point.dataStart, point.end);
    const time = fields.find((f) => f.id === CUES_ID.cueTime);
    if (!time) continue;
    const timeTicks = readUint(cues, time.dataStart, time.end - time.dataStart);
    for (const tp of fields.filter((f) => f.id === CUES_ID.cueTrackPositions)) {
      const tf = children(cues, tp.dataStart, tp.end);
      const track = tf.find((f) => f.id === CUES_ID.cueTrack);
      if (!track) continue;
      const duration = tf.find((f) => f.id === CUES_ID.cueDuration);
      const cluster = tf.find((f) => f.id === CUES_ID.cueClusterPosition);
      points.push({
        timeTicks,
        track: readUint(cues, track.dataStart, track.end - track.dataStart),
        durationTicks: duration ? readUint(cues, duration.dataStart, duration.end - duration.dataStart) : null,
        clusterPosition: cluster ? readUint(cues, cluster.dataStart, cluster.end - cluster.dataStart) : null,
      });
    }
  }
  return { points, bytesRead: header.length + cues.length };
}

const ticksToMs = (ticks: number, scaleNs: number) => Math.round((ticks * scaleNs) / 1000) / 1000;

/**
 * La fine dell'ultimo evento indicizzato di ogni traccia, in ms (inizio più
 * CueDuration, o il solo inizio se manca), per numero di traccia di
 * Matroska; con i byte letti. `null` se il file non ha un indice raggiungibile
 * dal SeekHead: allora non si sa niente, e chi chiama lo tratta come un
 * segnale mancante.
 */
export async function readCueEnds(path: string): Promise<{ ends: Map<number, number>; bytesRead: number } | null> {
  const handle = await open(path, 'r');
  try {
    const layout = await readLayout(handle);
    if (!layout) return null;
    const cues = await readCuePoints(handle, layout);
    if (!cues) return null;
    const ends = new Map<number, number>();
    for (const p of cues.points) {
      const ms = ticksToMs(p.timeTicks + (p.durationTicks ?? 0), layout.scaleNs);
      ends.set(p.track, Math.max(ends.get(p.track) ?? -Infinity, ms));
    }
    return { ends, bytesRead: layout.bytesRead + cues.bytesRead };
  } finally {
    await handle.close();
  }
}

// ---------------------------------------------------------------- blocchi dai cluster

// Non tutti i programmi indicizzano i sottotitoli: MakeMKV mette nell'indice
// solo il video (TehMaat/dyadrr#81). Allora la fine dell'ultimo sottotitolo si
// cerca nei cluster, da un istante alla fine del file (§4.11): di ogni blocco
// si legge solo l'intestazione (traccia, istante, durata) e si salta il
// contenuto. Il cluster da cui partire viene dall'indice del video.

/** Quanto si legge alla volta: le intestazioni vicine stanno in una lettura sola. */
export const SCAN_CHUNK_BYTES = 16 * 1024;

/** Un BlockGroup di una traccia cercata più grande di così non si legge (i sottotitoli sono piccoli). */
const SCAN_GROUP_MAX_BYTES = 4 * 1024 * 1024;

/** Letture a pezzi di `SCAN_CHUNK_BYTES`, con il conto dei byte letti. */
class ChunkReader {
  private buf: Buffer = Buffer.alloc(0);
  private at = 0;
  bytesRead = 0;

  constructor(private readonly handle: Handle, private readonly end: number) {}

  /** I byte da `pos`, al più `length`: meno alla fine del tratto. */
  async get(pos: number, length: number): Promise<Buffer> {
    if (pos >= this.at && pos + length <= this.at + this.buf.length) return this.buf.subarray(pos - this.at, pos - this.at + length);
    const n = Math.max(0, Math.min(Math.max(length, SCAN_CHUNK_BYTES), this.end - pos));
    this.buf = await readAt(this.handle, pos, n);
    this.at = pos;
    this.bytesRead += this.buf.length;
    return this.buf.subarray(0, Math.min(length, this.buf.length));
  }
}

/**
 * La fine dell'ultimo blocco di ogni traccia di `tracks` da `fromMs` alla fine
 * del file, in ms (inizio più BlockDuration, o il solo inizio se manca, come
 * nell'indice), per numero di traccia di Matroska; con i byte letti. `null`
 * se il file non ha un indice con le posizioni dei cluster: allora non si sa
 * da dove partire.
 */
export async function scanBlockEnds(
  path: string,
  tracks: ReadonlySet<number>,
  fromMs: number,
  signal?: AbortSignal,
): Promise<{ ends: Map<number, number>; bytesRead: number } | null> {
  const handle = await open(path, 'r');
  try {
    const layout = await readLayout(handle);
    if (!layout) return null;
    const cues = await readCuePoints(handle, layout);
    if (!cues) return null;
    const placed = cues.points.filter((p) => p.clusterPosition !== null).sort((a, b) => a.timeTicks - b.timeTicks);
    if (placed.length === 0) return null;
    // L'ultimo cluster indicizzato che comincia non dopo `fromMs`: i blocchi da lì in poi.
    const fromTicks = (fromMs * 1_000_000) / layout.scaleNs;
    const start = placed.filter((p) => p.timeTicks <= fromTicks).pop() ?? placed[0]!;
    const fileSize = (await handle.stat()).size;
    const end = Math.min(fileSize, layout.segmentEnd);
    const reader = new ChunkReader(handle, end);
    const endTicks = new Map<number, number>();
    const record = (track: number, ticks: number) => endTicks.set(track, Math.max(endTicks.get(track) ?? -Infinity, ticks));

    let pos = layout.segmentData + start.clusterPosition!;
    while (pos < end) {
      signal?.throwIfAborted();
      const head = await reader.get(pos, 12);
      const id = readId(head, 0);
      const size = id && readVint(head, id.length);
      if (!id || !size) break;
      const dataStart = pos + id.length + size.length;
      if (id.id !== ID.cluster) {
        // Indice, tag, Void tra i cluster: si salta; altro vuol dire che il file è finito o rovinato.
        if (size.unknown || !(LEVEL_1.has(id.id) || id.id === ID.void || id.id === ID.crc32)) break;
        pos = dataStart + size.value;
        continue;
      }
      const clusterEnd = size.unknown ? end : Math.min(end, dataStart + size.value);
      let clusterTicks: number | null = null;
      let p = dataStart;
      while (p < clusterEnd) {
        const ch = await reader.get(p, 12);
        const cid = readId(ch, 0);
        const csize = cid && readVint(ch, cid.length);
        if (!cid || !csize || csize.unknown) {
          p = clusterEnd;
          break;
        }
        if (size.unknown && LEVEL_1.has(cid.id)) break;
        const childStart = p + cid.length + csize.length;
        if (cid.id === ID.timestamp && csize.value >= 1 && csize.value <= 8) {
          clusterTicks = readUint(await reader.get(childStart, csize.value), 0, csize.value);
        } else if (clusterTicks !== null && cid.id === ID.simpleBlock) {
          const b = await reader.get(childStart, Math.min(8, csize.value));
          const header = blockHeader(b, 0, b.length);
          if (header && tracks.has(header.track)) record(header.track, clusterTicks + header.relative);
        } else if (clusterTicks !== null && cid.id === ID.blockGroup) {
          // Di solito il Block è il primo figlio: la traccia si legge da lì, il resto solo se serve.
          const first = await reader.get(childStart, Math.min(24, csize.value));
          const bid = readId(first, 0);
          const bsize = bid && readVint(first, bid.length);
          const track = bid?.id === ID.block && bsize ? blockHeader(first, bid.length + bsize.length, first.length)?.track ?? null : null;
          if ((track === null || tracks.has(track)) && csize.value <= SCAN_GROUP_MAX_BYTES) {
            const group = await reader.get(childStart, csize.value);
            const block = blockGroup(group, 0, group.length, clusterTicks);
            if (block && tracks.has(block.track)) record(block.track, block.startTicks + (block.durationTicks ?? 0));
          }
        }
        p = childStart + csize.value;
      }
      pos = size.unknown ? p : dataStart + size.value;
    }
    const ends = new Map([...endTicks].map(([track, ticks]) => [track, ticksToMs(ticks, layout.scaleNs)]));
    return { ends, bytesRead: layout.bytesRead + cues.bytesRead + reader.bytesRead };
  } finally {
    await handle.close();
  }
}
