// Riscrive un MKV con i fotogrammi di una traccia raggruppati nei blocchi
// (lacing Xiph), senza durata dei blocchi: come certi remux di altri
// programmi. mkvmerge e ffmpeg non scrivono mai il TrueHD così, quindi i test
// lo costruiscono a mano. Toglie SeekHead e Cues, che punterebbero alle
// posizioni di prima.
import { readFileSync, writeFileSync } from 'node:fs';

const SEGMENT = 0x18538067;
const CLUSTER = 0x1f43b675;
const SIMPLE_BLOCK = 0xa3;
const DROPPED = new Set([0x114d9b74 /* SeekHead */, 0x1c53bb6b /* Cues */, 0xec /* Void */]);

interface Element {
  id: number;
  /** I byte dell'ID, come nel file. */
  idBytes: Buffer;
  data: Buffer;
}

function vint(buf: Buffer, pos: number): { value: number; length: number } {
  const first = buf[pos]!;
  let length = 1;
  while (!(first & (0x80 >> (length - 1)))) length++;
  let value = first & ((0x80 >> (length - 1)) - 1);
  for (let i = 1; i < length; i++) value = value * 256 + buf[pos + i]!;
  return { value, length };
}

function children(buf: Buffer): Element[] {
  const out: Element[] = [];
  let p = 0;
  while (p < buf.length) {
    const first = buf[p]!;
    let idLength = 1;
    while (!(first & (0x80 >> (idLength - 1)))) idLength++;
    const idBytes = buf.subarray(p, p + idLength);
    const size = vint(buf, p + idLength);
    const start = p + idLength + size.length;
    out.push({ id: idBytes.readUIntBE(0, idLength), idBytes, data: buf.subarray(start, start + size.value) });
    p = start + size.value;
  }
  return out;
}

/** Un elemento con la dimensione su 8 byte: sempre valida, e più semplice da scrivere. */
function element(idBytes: Buffer, data: Buffer): Buffer {
  const size = Buffer.alloc(8);
  size.writeUIntBE(data.length, 2, 6);
  size[0] = 0x01;
  return Buffer.concat([idBytes, size, data]);
}

/** Un SimpleBlock con più fotogrammi, con il lacing Xiph. */
function lacedBlock(header: Buffer, flags: number, frames: Buffer[]): Buffer {
  if (frames.length === 1) return Buffer.concat([header, Buffer.from([flags & ~0x06]), frames[0]!]);
  const sizes: number[] = [];
  for (const f of frames.slice(0, -1)) {
    for (let n = f.length; ; n -= 255) {
      sizes.push(Math.min(n, 255));
      if (n < 255) break;
    }
  }
  return Buffer.concat([header, Buffer.from([(flags & ~0x06) | 0x02, frames.length - 1, ...sizes]), ...frames]);
}

/**
 * Riscrive `src` in `dst` raggruppando i blocchi della traccia `trackNumber`
 * (numero Matroska, l'ID di mkvmerge più uno) a gruppi di `perBlock`, dentro
 * ogni cluster. Il blocco di un gruppo prende il timestamp e i flag del suo
 * primo fotogramma.
 */
export function laceTrack(src: string, dst: string, trackNumber: number, perBlock: number): string {
  const file = readFileSync(src);
  const top = children(file);
  const out: Buffer[] = [];
  for (const el of top) {
    if (el.id !== SEGMENT) {
      out.push(element(el.idBytes, el.data));
      continue;
    }
    const segment: Buffer[] = [];
    for (const child of children(el.data)) {
      if (DROPPED.has(child.id)) continue;
      if (child.id !== CLUSTER) {
        segment.push(element(child.idBytes, child.data));
        continue;
      }
      const cluster: Buffer[] = [];
      let group: { header: Buffer; flags: number; frames: Buffer[]; slot: number } | null = null;
      const flush = () => {
        if (group) cluster[group.slot] = element(Buffer.from([SIMPLE_BLOCK]), lacedBlock(group.header, group.flags, group.frames));
        group = null;
      };
      for (const c of children(child.data)) {
        const track = c.id === SIMPLE_BLOCK ? vint(c.data, 0) : null;
        if (!track || track.value !== trackNumber) {
          cluster.push(element(c.idBytes, c.data));
          continue;
        }
        const flags = c.data[track.length + 2]!;
        if ((flags & 0x06) !== 0) throw new Error('laceTrack: the source block is already laced');
        const frame = c.data.subarray(track.length + 3);
        if (!group) {
          group = { header: c.data.subarray(0, track.length + 2), flags, frames: [], slot: cluster.length };
          cluster.push(Buffer.alloc(0));
        }
        group.frames.push(frame);
        if (group.frames.length === perBlock) flush();
      }
      flush();
      segment.push(element(child.idBytes, Buffer.concat(cluster)));
    }
    out.push(element(el.idBytes, Buffer.concat(segment)));
  }
  writeFileSync(dst, Buffer.concat(out));
  return dst;
}
