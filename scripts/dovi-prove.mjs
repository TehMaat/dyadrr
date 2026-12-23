#!/usr/bin/env node
/**
 * Le prove a mano dello studio sul Dolby Vision (docs/STUDIO-DOLBY-VISION.md, §9), su file veri:
 *
 *   node dovi-prove.mjs p7 <film.mkv>                P7 → 8.1, un file
 *   node dovi-prove.mjs ibrido <video.mkv> <dv.mkv>  il Dolby Vision del secondo nel video del primo
 *
 *   --out <cartella>     dove scrivere (predefinita ./prove-dv): serve spazio per due volte il film
 *   --solo-misura        ibrido: si ferma prima di scrivere il file
 *   --finestre <n>       ibrido: finestre di controllo sul video (8)
 *   --secondi <n>        ibrido: durata di ogni finestra (60)
 *   --nome <testo>       etichetta della prova nel resoconto
 *
 * Non è parte di Dyadrr: serve a decidere come farlo. Vuole ffmpeg, mkvtoolnix e dovi_tool nel PATH
 * (hdr10plus_tool solo quando il file con il Dolby Vision ha anche l'HDR10+). Non tocca mai gli
 * ingressi. Il resoconto non contiene nomi né percorsi dei file: si può incollare in una issue.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'prove-dv' },
    'solo-misura': { type: 'boolean', default: false },
    finestre: { type: 'string', default: '8' },
    secondi: { type: 'string', default: '60' },
    nome: { type: 'string', default: '' },
  },
});
const [caso, ...file] = positionals;
if (!(caso === 'p7' && file.length === 1) && !(caso === 'ibrido' && file.length === 2)) {
  console.error('Uso: node dovi-prove.mjs p7 <film.mkv> | ibrido <video.mkv> <dv.mkv> [--out cartella] [--solo-misura] [--finestre n] [--secondi n] [--nome testo]');
  process.exit(2);
}

// --- Resoconto, tempi, programmi

const righe = [];
const scrivi = (testo = '') => {
  righe.push(testo);
  console.log(testo);
};
const basta = (motivo) => {
  scrivi(`\n**Esito: fermata.** ${motivo}`);
  fine(1);
};
const lavoro = (() => {
  mkdirSync(opt.out, { recursive: true });
  return mkdtempSync(path.join(opt.out, '.lavoro-'));
})();
const tmp = (nome) => path.join(lavoro, nome);
let resoconto;
function fine(codice) {
  for (let n = 1; !resoconto || existsSync(resoconto); n++) resoconto = path.join(opt.out, `resoconto-${caso}-${n}.md`);
  writeFileSync(resoconto, righe.join('\n') + '\n');
  rmSync(lavoro, { recursive: true, force: true });
  console.log(`\nResoconto: ${resoconto}`);
  process.exit(codice);
}
process.on('SIGINT', () => {
  rmSync(lavoro, { recursive: true, force: true });
  process.exit(130);
});

/** Un programma fino in fondo: la sua uscita, o la prova si ferma con quello che ha detto. */
const esegui = (programma, argomenti, { ok = [0], ...altro } = {}) => {
  const r = spawnSync(programma, argomenti, { encoding: 'utf8', maxBuffer: 1 << 30, ...altro });
  if (r.error) basta(`${programma}: ${r.error.code === 'ENOENT' ? 'non trovato nel PATH' : r.error.message}`);
  // Solo la coda dell'errore, senza i percorsi
  if (!ok.includes(r.status)) basta(`${programma} è uscito con ${r.status}: ${pulito((r.stderr || r.stdout || '').trim().slice(-400))}`);
  return r.stdout ?? '';
};
const pulito = (testo) => file.reduce((t, f, i) => t.replaceAll(f, `<file ${i + 1}>`).replaceAll(path.basename(f), `<file ${i + 1}>`), testo.replaceAll(lavoro, '<lavoro>'));
/**
 * Il video grezzo di un MKV dentro un programma, senza scriverlo su disco. Passa da una FIFO e non da
 * `ffmpeg -bsf hevc_mp4toannexb`, che ripete VPS, SPS e PPS prima di ogni fotogramma chiave.
 */
let fifo = 0;
const conPipe = (f, id, b) =>
  new Promise((resolve) => {
    const tubo = tmp(`tubo-${fifo++}`);
    esegui('mkfifo', [tubo]);
    const sorgente = spawn('mkvextract', ['-q', f, 'tracks', `${id}:${tubo}`], { stdio: 'ignore' });
    const arrivo = spawn('sh', ['-c', 'f=$1; shift; exec "$@" < "$f"', 'sh', tubo, ...b], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    let finiti = 0;
    arrivo.stderr.on('data', (d) => (err += d));
    const chiuso = (nome, altro) => (codice) => {
      if (codice !== 0) {
        // Chi resta aspetterebbe per sempre l'altro capo della FIFO
        altro.kill();
        basta(`${nome} non è riuscito (${codice}): ${pulito(err.slice(-400))}`);
      }
      if (++finiti === 2) resolve();
    };
    sorgente.on('error', () => chiuso('mkvextract', arrivo)('non trovato nel PATH'));
    sorgente.on('close', chiuso('mkvextract', arrivo));
    arrivo.on('close', chiuso(b[0], sorgente));
  });
const tempi = [];
const passo = async (nome, fn, scritto) => {
  const inizio = Date.now();
  process.stderr.write(`… ${nome}\n`);
  const valore = await fn();
  tempi.push({ nome, s: (Date.now() - inizio) / 1000, gb: scritto && existsSync(scritto) ? statSync(scritto).size / 1e9 : null });
  return valore;
};

// --- Lettura dei file

const rapporto = (v) => {
  const [a, b = '1'] = String(v ?? '').split('/');
  return Number(a) / Number(b);
};
const leggi = (f) => {
  const j = JSON.parse(esegui('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-read_intervals', '%+#1', '-show_streams', '-show_frames', '-show_format', '-of', 'json', f]));
  const s = j.streams?.[0];
  if (!s || s.codec_name !== 'hevc') basta('Un ingresso non ha un video HEVC.');
  const lati = [...(s.side_data_list ?? []), ...(j.frames?.[0]?.side_data_list ?? [])];
  const cerca = (re) => lati.find((d) => re.test(d.side_data_type));
  const master = cerca(/Mastering display/);
  const luce = cerca(/Content light/);
  return {
    w: s.width,
    h: s.height,
    fps: rapporto(s.r_frame_rate),
    durata: Number(j.format.duration),
    trc: s.color_transfer ?? '?',
    dv: cerca(/DOVI configuration/)?.dv_profile ?? null,
    compat: cerca(/DOVI configuration/)?.dv_bl_signal_compatibility_id ?? null,
    hdr10plus: Boolean(cerca(/2094-40/)),
    gb: statSync(f).size / 1e9,
    l6: master && {
      max_display_mastering_luminance: Math.round(rapporto(master.max_luminance)),
      min_display_mastering_luminance: Math.round(rapporto(master.min_luminance) * 10000),
      max_content_light_level: Number(luce?.max_content ?? 0),
      max_frame_average_light_level: Number(luce?.max_average ?? 0),
    },
  };
};
const descrivi = (v) =>
  `${v.w}×${v.h}, ${v.fps.toFixed(3)} fps, ${v.trc}, Dolby Vision ${v.dv === null ? 'no' : `P${v.dv}${v.compat ? `.${v.compat}` : ''}`}, HDR10+ ${v.hdr10plus ? 'sì' : 'no'}, ` +
  `mastering ${v.l6 ? `${v.l6.min_display_mastering_luminance / 10000}/${v.l6.max_display_mastering_luminance} nit, MaxCLL ${v.l6.max_content_light_level}, MaxFALL ${v.l6.max_frame_average_light_level}` : 'non dichiarato'}, ` +
  `${Math.round(v.durata / 60)} min, ${v.gb.toFixed(1)} GB`;
const riassuntoRpu = (rpu) => esegui('dovi_tool', ['info', '-s', rpu]).split('\n').filter((r) => /^ {2}\S/.test(r));
const campo = (riassunto, nome) => riassunto.find((r) => r.trim().startsWith(nome))?.split(': ').slice(1).join(': ').trim() ?? '';
const tracciaVideo = (f) => {
  const t = JSON.parse(esegui('mkvmerge', ['-J', f])).tracks?.find((x) => x.type === 'video');
  if (!t) basta('Un ingresso non è un MKV con un video.');
  return t;
};
/** I tempi dei fotogrammi in ordine di visione, dal contenitore, in ms. L'ultima riga di mkvextract è la fine dell'ultimo. */
const tempiFotogrammi = (f, id, uscita) => {
  esegui('mkvextract', ['-q', f, 'timestamps_v2', `${id}:${uscita}`]);
  return readFileSync(uscita, 'utf8').split('\n').slice(1).filter(Boolean).map(Number).slice(0, -1);
};

/** Le slice, con i loro tempi: identiche prima e dopo, o il livello base è cambiato. */
const improntaSlice = (f, tolti) =>
  new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:v:0', '-c', 'copy', '-bsf:v', `filter_units=remove_types=${tolti}`, '-f', 'framemd5', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const h = createHash('md5');
    let n = 0;
    createInterface({ input: p.stdout }).on('line', (r) => {
      if (r.startsWith('#')) return;
      const c = r.split(',');
      h.update(`${c[2].trim()} ${c[5].trim()}\n`);
      n++;
    });
    p.on('close', () => resolve({ n, md5: h.digest('hex') }));
  });

/**
 * Le intestazioni del video (VPS, SPS, PPS), senza doppioni: quelle del contenitore e quelle dentro il
 * flusso. mkvextract le ripete a ogni fotogramma chiave anche quando l'originale le ha solo nel
 * contenitore: contano i valori, non quante volte ci sono.
 */
const intestazioniVideo = (f) => {
  const flusso = esegui('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:v:0', '-c', 'copy', '-bsf:v', 'hevc_mp4toannexb,filter_units=pass_types=32-34', '-f', 'hevc', '-'], { encoding: 'latin1' });
  return [...new Set(flusso.split(/\0*\0\0\x01/).map((x) => x.replace(/\0+$/, '')).filter(Boolean))].sort().join('\0\0\x01');
};

/** Il file finale: il video nuovo con i tempi di quello vecchio, tutto il resto dall'originale. */
const rimetti = (hevc, tempiFile, originale, traccia, uscita) => {
  const p = traccia.properties;
  esegui(
    'mkvmerge',
    ['-q', '-o', uscita, '--timestamps', `0:${tempiFile}`, '--language', `0:${p.language_ietf || p.language || 'und'}`, ...(p.track_name ? ['--track-name', `0:${p.track_name}`] : []), ...(p.cropping ? ['--cropping', `0:${p.cropping}`] : []), hevc, '-D', originale, '--track-order', '0:0'],
    { ok: [0, 1] }
  );
  // Con --timestamps mkvmerge ricava la durata di un fotogramma dai tempi, arrotondati al ms: si rimette quella dichiarata
  if (p.default_duration) esegui('mkvpropedit', ['-q', uscita, '--edit', 'track:v1', '--set', `default-duration=${p.default_duration}`]);
};
const verifica = async (originale, finale, attesa) => {
  const [[a, b], [c, d]] = await Promise.all(['32-63', '32-35|62-63'].map((tolti) => Promise.all([originale, finale].map((f) => improntaSlice(f, tolti)))));
  scrivi(`- Slice del livello base e tempi: ${a.md5 === b.md5 ? '**identici**' : '**DIVERSI**'} (${a.n} e ${b.n} fotogrammi).`);
  scrivi(`- Intestazioni del video (VPS, SPS, PPS): ${intestazioniVideo(originale) === intestazioniVideo(finale) ? 'identiche' : '**DIVERSE**'}.`);
  scrivi(`- Tutto il resto del video, tranne Dolby Vision e AUD: ${c.md5 === d.md5 ? 'identico' : 'diverso (atteso solo se si è aggiunto l\'HDR10+)'}.`);
  await conPipe(finale, 0, ['dovi_tool', 'extract-rpu', '-', '-o', tmp('riletta.rpu')]);
  if (attesa) scrivi(`- RPU riletta dal file finale: ${readFileSync(tmp('riletta.rpu')).equals(readFileSync(attesa)) ? '**identica** a' : '**DIVERSA** da'} quella iniettata.`);
  const v = leggi(finale);
  scrivi(`- File finale: ${descrivi(v)}.`);
};
const chiudi = (nome) => {
  scrivi('\n### Tempi e spazio\n');
  scrivi('| Passo | Secondi | GB scritti |\n|---|---|---|');
  for (const t of tempi) scrivi(`| ${t.nome} | ${t.s.toFixed(0)} | ${t.gb === null ? '–' : t.gb.toFixed(1)} |`);
  scrivi(`| **Totale** | **${tempi.reduce((s, t) => s + t.s, 0).toFixed(0)}** | |`);
  if (nome) console.log(`\nFile da guardare sul lettore: ${nome}`);
  fine(0);
};
const libero = (base) => {
  let n = 1;
  while (existsSync(path.join(opt.out, `${base}-${n}.mkv`))) n++;
  return path.join(opt.out, `${base}-${n}.mkv`);
};

// --- Le prove

const intestazione = (titolo) => {
  const versione = (p, a) => esegui(p, a).split('\n')[0].replace(/ Copyright.*/, '');
  scrivi(`## ${titolo}${opt.nome ? `: ${opt.nome}` : ''}\n`);
  scrivi(`${versione('dovi_tool', ['--version'])}, ${versione('mkvmerge', ['--version'])}, ${versione('ffmpeg', ['-version'])}, ${os.cpus().length} CPU.\n`);
};

const provaP7 = async (film) => {
  intestazione('P7 → 8.1');
  const v = leggi(film);
  scrivi(`- File: ${descrivi(v)}.`);
  if (v.dv !== 7) basta('Non è un profilo 7.');
  const traccia = tracciaVideo(film);
  await passo('estrazione della RPU', () => conPipe(film, traccia.id, ['dovi_tool', 'extract-rpu', '-', '-o', tmp('p7.rpu')]));
  scrivi(`- RPU: ${riassuntoRpu(tmp('p7.rpu')).map((r) => r.trim()).join(' · ')}`);
  await passo('conversione, senza il livello di miglioramento', () => conPipe(film, traccia.id, ['dovi_tool', '-m', '2', 'convert', '--discard', '-', '-o', tmp('p81.hevc')]), tmp('p81.hevc'));
  await passo('tempi dei fotogrammi', () => tempiFotogrammi(film, traccia.id, tmp('tempi.txt')));
  const uscita = libero('p7-in-81');
  await passo('remux', () => rimetti(tmp('p81.hevc'), tmp('tempi.txt'), film, traccia, uscita), uscita);
  rmSync(tmp('p81.hevc'));
  await passo('verifica', () => verifica(film, uscita));
  chiudi(uscita);
};

const mediana = (l) => (l.length ? [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] : NaN);
const correlazione = (a, b) => {
  const [ma, mb] = [a, b].map((l) => l.reduce((s, x) => s + x, 0) / l.length);
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((x, i) => {
    ab += (x - ma) * (b[i] - mb);
    aa += (x - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  });
  return ab / Math.sqrt(aa * bb);
};

/** Una finestra del video: tagli di scena, bande nere e luminosità di ogni fotogramma. */
const [LW, LH] = [320, 180];
const finestra = (f, inizio, durata) =>
  new Promise((resolve) => {
    const meta = tmp('finestra.txt');
    const filtro =
      `[0:v:0]cropdetect=limit=${80 / 1023}:round=2:reset=0,split[a][b];` +
      `[a]scale=320:-2,select='gte(scene\\,0)',metadata=print:file='${meta}'[m];` +
      `[b]scale=${LW}:${LH}:flags=area:in_color_matrix=bt2020:in_range=tv:out_range=pc,format=gbrp10le[l]`;
    const p = spawn('ffmpeg', ['-v', 'error', '-ss', String(inizio), '-copyts', '-t', String(durata), '-i', f, '-filter_complex', filtro, '-map', '[m]', '-f', 'null', '-', '-map', '[l]', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] });
    // Per ogni fotogramma il massimo tra R, G e B di ogni punto, com'è fatto L1: media per riga e massimo
    const luci = [];
    const passoF = LW * LH * 2 * 3;
    let resto = Buffer.alloc(0);
    p.stdout.on('data', (d) => {
      resto = Buffer.concat([resto, d]);
      while (resto.length >= passoF) {
        const righeF = new Float64Array(LH);
        let massimo = 0;
        const n = LW * LH;
        const punti = new Uint16Array(resto.buffer.slice(resto.byteOffset, resto.byteOffset + passoF));
        for (let y = 0; y < LH; y++) {
          for (let x = 0; x < LW; x++) {
            const i = y * LW + x;
            const m = Math.max(punti[i], punti[n + i], punti[2 * n + i]);
            righeF[y] += m;
            if (m > massimo) massimo = m;
          }
          righeF[y] /= LW;
        }
        luci.push({ righeF, massimo });
        resto = resto.subarray(passoF);
      }
    });
    p.on('close', () => {
      const fotogrammi = [];
      for (const r of readFileSync(meta, 'utf8').split('\n')) {
        const t = /pts_time:(\S+)/.exec(r);
        if (t) fotogrammi.push({ t: Number(t[1]) * 1000, scena: 0, bande: null, crop: {} });
        const m = /^lavfi\.(cropdetect\.(x1|x2|y1|y2)|scene_score)=(.*)/.exec(r);
        if (!m) continue;
        const ultimo = fotogrammi.at(-1);
        if (m[2]) ultimo.crop[m[2]] = Number(m[3]);
        else ultimo.scena = Number(m[3]);
      }
      fotogrammi.forEach((x, i) => Object.assign(x, luci[i]));
      resolve(fotogrammi.filter((x) => x.righeF));
    });
  });

const provaIbrido = async (video, web) => {
  intestazione('Ibrido');
  const [v, w] = [leggi(video), leggi(web)];
  scrivi(`- Video da tenere: ${descrivi(v)}.\n- File con il Dolby Vision: ${descrivi(w)}.`);
  if (v.trc !== 'smpte2084' || v.dv === 5) basta('Il video da tenere non ha un livello base HDR10 (PQ): non può diventare 8.1.');
  if (w.dv === null) basta('Il secondo file non ha il Dolby Vision.');
  // Si lavora per numero di fotogramma: 23,976 contro 24 non è un impedimento, ma va detto
  if (Math.abs(v.fps - w.fps) > 0.001) scrivi('- **Framerate dichiarati diversi.**');
  const traccia = tracciaVideo(video);
  const tracciaWeb = tracciaVideo(web);

  // La RPU, già in 8.1, e i tempi del video da tenere
  await passo('estrazione e conversione della RPU', () => conPipe(web, tracciaWeb.id, ['dovi_tool', '-m', w.dv === 5 ? '3' : '2', 'extract-rpu', '-', '-o', tmp('web.rpu')]));
  const riassunto = riassuntoRpu(tmp('web.rpu'));
  scrivi(`- RPU: ${riassunto.map((r) => r.trim()).join(' · ')}`);
  const nRpu = parseInt(campo(riassunto, 'Frames'), 10);
  const t = await passo('tempi dei fotogrammi', () => tempiFotogrammi(video, traccia.id, tmp('tempi.txt')));
  esegui('dovi_tool', ['export', '-i', tmp('web.rpu'), '-d', `scenes=${tmp('scene.txt')}`, '-l', `level1=${tmp('l1.csv')},level5=${tmp('l5.csv')}`]);
  const scene = readFileSync(tmp('scene.txt'), 'utf8').split(/\s+/).filter(Boolean).map(Number);
  const inizi = new Set(scene);
  const csv = (f) => {
    const [testa, ...dati] = readFileSync(f, 'utf8').trim().split('\n').map((r) => r.split(','));
    return dati.map((d) => Object.fromEntries(d.map((x, i) => [testa[i].trim(), Number(x)])));
  };
  const l1 = csv(tmp('l1.csv'));
  scrivi(`- Fotogrammi: ${t.length} nel video, ${nRpu} nella RPU (${t.length - nRpu >= 0 ? '+' : ''}${t.length - nRpu}).`);

  // Le finestre: lo spostamento dai cambi di scena della RPU sui tagli del video, senza audio
  const n = Number(opt.finestre);
  const secondi = Number(opt.secondi);
  const indice = (ms) => {
    let [a, b] = [0, t.length - 1];
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (t[m] <= ms + 5) a = m;
      else b = m - 1;
    }
    return a;
  };
  const lette = [];
  await passo(`${n} finestre da ${secondi} s`, async () => {
    for (let k = 0; k < n; k++) {
      const inizio = t[0] / 1000 + (v.durata - secondi) * (n === 1 ? 0.5 : 0.03 + (0.88 * k) / (n - 1));
      const f = await finestra(video, inizio, secondi);
      f.forEach((x) => (x.i = indice(x.t)));
      const tagli = f.slice(1).filter((x) => x.scena > 0.12).map((x) => x.i);
      const cerca = Math.round(v.fps * 300);
      let [meglio, secondo] = [{ d: 0, q: -1 }, { d: 0, q: -1 }];
      for (let d = -cerca; d <= cerca; d++) {
        let q = 0;
        for (const c of tagli) if (inizi.has(c - d)) q++;
        if (q > meglio.q) [meglio, secondo] = [{ d, q }, meglio];
        else if (q > secondo.q) secondo = { d, q };
      }
      lette.push({ inizio, f, tagli: tagli.length, ...meglio, secondo: secondo.q });
    }
  });
  const crop = lette.flatMap((l) => l.f.slice(-1).map((x) => x.crop)).filter((c) => c.y2 > c.y1);
  const bordi = { top: Math.min(...crop.map((c) => c.y1)), bottom: v.h - 1 - Math.max(...crop.map((c) => c.y2)), left: Math.min(...crop.map((c) => c.x1)), right: v.w - 1 - Math.max(...crop.map((c) => c.x2)) };
  scrivi('\n### Allineamento\n\n| Finestra | Tagli del video | Sui cambi di scena della RPU | Secondo migliore | Spostamento (fotogrammi) | Bande (alto, basso, sinistra, destra) |\n|---|---|---|---|---|---|');
  for (const l of lette) {
    const c = l.f.at(-1)?.crop ?? {};
    scrivi(`| ${Math.floor(l.inizio / 60)}:${String(Math.floor(l.inizio % 60)).padStart(2, '0')} | ${l.tagli} | ${l.q} | ${l.secondo} | ${l.d} | ${c.y1}, ${v.h - 1 - c.y2}, ${c.x1}, ${v.w - 1 - c.x2} |`);
  }
  const valide = lette.filter((l) => l.q >= 3 && l.q >= 2 * l.secondo);
  if (!valide.length) basta('Nessuna finestra dà uno spostamento sicuro: montaggi diversi, o cambi di scena della RPU non affidabili.');
  const d = mediana(valide.map((l) => l.d));
  const costante = valide.every((l) => l.d === d);
  scrivi(`\n- Spostamento: **${d} fotogrammi**, ${costante ? 'lo stesso' : '**DIVERSO**'} nelle ${valide.length} finestre valide su ${lette.length}.`);

  // Stesso master? L1 contro la luminosità misurata, scena per scena, solo dentro l'immagine
  const alto = Math.ceil((bordi.top / v.h) * LH);
  const basso = LH - Math.ceil((bordi.bottom / v.h) * LH);
  const media = (x) => {
    let s = 0;
    for (let y = alto; y < basso; y++) s += x.righeF[y];
    return ((s / (basso - alto)) / 1023) * 4095;
  };
  const colonna = (nome) => Object.keys(l1[0]).find((k) => k.includes(nome));
  const [cAvg, cMax] = [colonna('avg'), colonna('max')];
  const coppie = [];
  for (const l of valide) {
    for (let k = 0; k + 1 < scene.length; k++) {
      const [a, b] = [scene[k] + l.d, scene[k + 1] + l.d];
      const dentro = l.f.filter((x) => x.i >= a && x.i < b);
      if (dentro.length !== b - a) continue;
      coppie.push({ rpu: l1[scene[k]][cAvg], mis: dentro.reduce((s, x) => s + media(x), 0) / dentro.length, rpuMax: l1[scene[k]][cMax], misMax: (Math.max(...dentro.map((x) => x.massimo)) / 1023) * 4095 });
    }
  }
  if (coppie.length > 2) {
    const diff = coppie.map((c) => c.mis - c.rpu);
    const centro = mediana(diff);
    scrivi(
      `- L1 contro il video, ${coppie.length} scene (unità PQ su 4095): media, scarto mediano ${centro.toFixed(0)}, dispersione ${mediana(diff.map((x) => Math.abs(x - centro))).toFixed(0)}, ` +
        `correlazione ${correlazione(coppie.map((c) => c.rpu), coppie.map((c) => c.mis)).toFixed(3)}; massimo, scarto mediano ${mediana(coppie.map((c) => c.misMax - c.rpuMax)).toFixed(0)}.`
    );
  }
  const l5 = csv(tmp('l5.csv'));
  const area = (r) => Object.values(r).slice(-4).join('/');
  scrivi(`- L5 della RPU: ${[...new Set(l5.map(area))].slice(0, 6).join(', ') || 'assente'}. Bande misurate nel video: ${bordi.left}/${bordi.right}/${bordi.top}/${bordi.bottom} (sinistra/destra/alto/basso). Immagine: ${v.w - bordi.left - bordi.right}×${v.h - bordi.top - bordi.bottom}.`);
  if (opt['solo-misura']) chiudi();
  if (!costante) basta('Lo spostamento cambia lungo il film: fotogrammi in più o in meno a metà.');

  // La RPU lunga quanto il video: i fotogrammi in più del video hanno una RPU loro, misurata
  const testa = Math.max(0, d);
  const coda = Math.max(0, t.length - (d + nRpu));
  const togli = [...(d < 0 ? [`0-${-d - 1}`] : []), ...(d + nRpu > t.length ? [`${t.length - d}-${nRpu - 1}`] : [])];
  scrivi(`- Fotogrammi del video senza RPU: ${testa} all'inizio, ${coda} alla fine; RPU in più tolte: ${togli.join(', ') || 'nessuna'}.`);
  const preset = { id: 0, left: bordi.left, right: bordi.right, top: bordi.top, bottom: bordi.bottom };
  const modifica = { ...(togli.length ? { remove: togli } : {}), active_area: { presets: [preset], edits: { all: 0 } }, ...(v.l6 ? { level6: v.l6 } : {}) };
  writeFileSync(tmp('modifica.json'), JSON.stringify(modifica));
  esegui('dovi_tool', ['editor', '-i', tmp('web.rpu'), '-j', tmp('modifica.json'), '-o', tmp('centro.rpu')]);
  const cm = campo(riassunto, 'DM version').includes('4.0') ? 'V40' : 'V29';
  const aggiunta = async (quanti, inizioMs, nome) => {
    if (!quanti) return Buffer.alloc(0);
    const f = await finestra(video, inizioMs / 1000, Math.min(120, quanti / v.fps));
    const L1 = { min_pq: 0, max_pq: Math.round((Math.max(0, ...f.map((x) => x.massimo)) / 1023) * 4095), avg_pq: Math.max(cm === 'V40' ? 819 : 0, Math.round(f.reduce((s, x) => s + media(x), 0) / (f.length || 1))) };
    writeFileSync(
      tmp(`${nome}.json`),
      JSON.stringify({ cm_version: cm, length: quanti, level5: { active_area_left_offset: bordi.left, active_area_right_offset: bordi.right, active_area_top_offset: bordi.top, active_area_bottom_offset: bordi.bottom }, level6: v.l6 ?? { max_display_mastering_luminance: 1000, min_display_mastering_luminance: 1, max_content_light_level: 0, max_frame_average_light_level: 0 }, shots: [{ start: 0, duration: quanti, metadata_blocks: [{ Level1: L1 }] }] })
    );
    esegui('dovi_tool', ['generate', '-p', '8.1', '-j', tmp(`${nome}.json`), '-o', tmp(`${nome}.rpu`)]);
    return readFileSync(tmp(`${nome}.rpu`));
  };
  await passo("RPU dei fotogrammi in più", async () => {
    writeFileSync(tmp('finale.rpu'), Buffer.concat([await aggiunta(testa, t[0], 'testa'), readFileSync(tmp('centro.rpu')), await aggiunta(coda, t[t.length - coda] ?? 0, 'coda')]));
  });
  const nFinale = parseInt(campo(riassuntoRpu(tmp('finale.rpu')), 'Frames'), 10);
  if (nFinale !== t.length) basta(`La RPU preparata ha ${nFinale} fotogrammi, il video ${t.length}.`);

  // Iniezione e remux: prima l'HDR10+ del WEB-DL, se il video non ce l'ha, poi la RPU
  let grezzo = tmp('video.hevc');
  await passo('estrazione del video', () => esegui('mkvextract', ['-q', video, 'tracks', `${traccia.id}:${grezzo}`]), grezzo);
  if (w.hdr10plus && !v.hdr10plus) {
    await conPipe(web, tracciaWeb.id, ['hdr10plus_tool', 'extract', '-', '-o', tmp('web10p.json')]);
    const ultimo = nRpu - 1;
    writeFileSync(tmp('mod10p.json'), JSON.stringify({ ...(togli.length ? { remove: togli } : {}), duplicate: [...(testa ? [{ source: 0, offset: 0, length: testa }] : []), ...(coda ? [{ source: ultimo - (togli.length && d < 0 ? -d : 0), offset: ultimo + 1 - (d < 0 ? -d : 0), length: coda }] : [])] }));
    esegui('hdr10plus_tool', ['editor', '-i', tmp('web10p.json'), '-j', tmp('mod10p.json'), '-o', tmp('fin10p.json')]);
    await passo('HDR10+ del WEB-DL', () => esegui('hdr10plus_tool', ['inject', '-i', grezzo, '-j', tmp('fin10p.json'), '-o', tmp('con10p.hevc')]), tmp('con10p.hevc'));
    rmSync(grezzo);
    grezzo = tmp('con10p.hevc');
  }
  const detto = await passo('iniezione della RPU', () => esegui('dovi_tool', ['inject-rpu', '--no-add-aud', '-i', grezzo, '--rpu-in', tmp('finale.rpu'), '-o', tmp('ibrido.hevc')]), tmp('ibrido.hevc'));
  // dovi_tool avvisa soltanto, e allunga o taglia la RPU da solo
  if (/mismatched/i.test(detto)) basta(`Il conto dei fotogrammi non torna: ${/video \d+, RPU \d+/i.exec(detto)?.[0] ?? detto.trim()}.`);
  rmSync(grezzo);
  const uscita = libero('ibrido');
  await passo('remux', () => rimetti(tmp('ibrido.hevc'), tmp('tempi.txt'), video, traccia, uscita), uscita);
  rmSync(tmp('ibrido.hevc'));
  await passo('verifica', () => verifica(video, uscita, tmp('finale.rpu')));
  chiudi(uscita);
};

await (caso === 'p7' ? provaP7(file[0]) : provaIbrido(file[0], file[1]));
