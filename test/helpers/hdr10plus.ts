// Un video HDR10+ senza hdr10plus_tool: il messaggio si scrive a mano nel flusso HEVC.
import { readFileSync, writeFileSync } from 'node:fs';
import { runAsync } from './mkv.js';

/** Un messaggio SEI HDR10+ (SMPTE 2094-40, un'area, niente curve), pronto per il flusso. */
function message(targetNits: number): Buffer {
  const bits: number[] = [];
  const put = (value: number, size: number) => {
    for (let i = size - 1; i >= 0; i--) bits.push(Math.floor(value / 2 ** i) % 2);
  };
  put(1, 2); // aree
  put(targetNits, 27);
  put(0, 1); // niente picco del monitor di destinazione
  for (const light of [17830, 16895, 14252]) put(light, 17);
  put(1000, 17); // media
  put(1, 4); // percentili
  put(50, 7);
  put(1036, 17);
  put(0, 10); // pixel luminosi
  put(0, 1); // niente picco del monitor di mastering
  put(0, 1); // niente curva
  put(0, 1); // niente saturazione
  while (bits.length % 8 !== 0) bits.push(0);
  const body = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => n * 2 + b, 0));
  // Stati Uniti, Samsung, HDR10+, versione 1.
  const payload = [0xb5, 0x00, 0x3c, 0x00, 0x01, 0x04, 0x01, ...body];
  const raw = [4, payload.length, ...payload, 0x80];
  // Dopo due zeri un byte fino a 3 vuole il 3 di protezione.
  const safe: number[] = [];
  for (const b of raw) {
    if (b <= 3 && safe.at(-1) === 0 && safe.at(-2) === 0) safe.push(3);
    safe.push(b);
  }
  return Buffer.from([0, 0, 0, 1, 0x4e, 0x01, ...safe]);
}

/** Copia in `output` il video HEVC di `input`, con lo stesso messaggio HDR10+ in ogni fotogramma. */
export async function addHdr10Plus(input: string, output: string, targetNits = 400): Promise<void> {
  const raw = `${output}.hevc`;
  await runAsync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-map', '0:v:0', '-c', 'copy', '-f', 'hevc', raw]);
  const stream = readFileSync(raw);
  const sei = message(targetNits);
  const parts: Buffer[] = [];
  let from = 0;
  for (let at = stream.indexOf('\0\0\x01', 0, 'latin1'); at !== -1; at = stream.indexOf('\0\0\x01', at + 3, 'latin1')) {
    const type = (stream[at + 3]! >> 1) & 0x3f;
    // La prima slice di un fotogramma: il messaggio va subito prima.
    if (type < 32 && (stream[at + 5]! & 0x80) !== 0) {
      const start = at > 0 && stream[at - 1] === 0 ? at - 1 : at;
      parts.push(stream.subarray(from, start), sei);
      from = start;
    }
  }
  parts.push(stream.subarray(from));
  writeFileSync(raw, Buffer.concat(parts));
  await runAsync('mkvmerge', ['-q', '-o', output, '--default-duration', '0:24000/1001p', raw]);
}
