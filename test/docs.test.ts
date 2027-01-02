// Tiene la documentazione allineata al codice (CONTRIBUTING.md, "Documentazione").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative as systemRelative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ERROR_CODES, REFUSAL_CODES, WARNING_CODES, exitCodeFor } from '../src/codes.js';
import { CHOICES, CHOICE_NAMES } from '../src/choices.js';
import { CALIBRATION_LIMITS, CALIBRATION_NAMES, loadCalibration } from '../src/calibration.js';
import { ADVICE_CODES, EXPLANATION_KINDS, SUMMARY_KINDS } from '../src/explain.js';
import { PROGRESS_PHASES, REPORT_FIELDS, REPORT_FORMAT } from '../src/report.js';
import { INPUTS_OPTION } from '../src/cli.js';
import { RUNNER } from '../src/runner.js';
import { VIDEO_CHECK } from '../src/video.js';
import { PAIR_CATEGORIES, PAIR_KEYS, PHASE1_CATEGORIES, SUMMARY_FIELDS, VERDICTS } from '../src/pairs.js';

/** Come nei documenti: con / anche su Windows. */
const relative = (from: string, to: string) => systemRelative(from, to).replaceAll('\\', '/');

// I test girano da build/test/.
const ROOT = resolve(__dirname, '..', '..');
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8');

/** Le variabili d'ambiente della riga di comando; quella del runner è `RUNNER.jobsEnv`. */
const PROGRAM_ENVS = [
  ...CHOICE_NAMES.flatMap((n): string[] => { const env: string | null = CHOICES[n].env; return env === null ? [] : [env]; }),
  INPUTS_OPTION.env,
  VIDEO_CHECK.env,
];

/** Tutti i file sotto una cartella, ricorsivamente. */
function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]);
}

/** I documenti Markdown: i due README, CONTRIBUTING, CLAUDE e docs/. */
function markdownFiles(): string[] {
  const docs = listFiles(join(ROOT, 'docs')).filter((f) => f.endsWith('.md') && statSync(f).isFile()).map((f) => relative(ROOT, f));
  return ['README.md', 'README.it.md', 'CONTRIBUTING.md', 'CLAUDE.md', ...docs.sort()];
}

/** Le due lingue delle docs (#47) e i titoli delle sezioni che i test leggono in ciascuna. */
const LANGS = ['it', 'en'] as const;
const H = {
  it: {
    refusals: 'Rifiuti', warnings: 'Avvisi', cancellation: 'Annullamento', errors: 'Errori', tests: 'Test', planned: 'previsto: ',
    choices: 'Scelte', inputs: 'Ingressi dopo il merge', video: 'Controllo del video', variables: 'Variabili della riga di comando',
    parameters: 'Parametri', yes: 'sì', formatVersion: 'Versione del formato', fields: 'Campi', progress: 'Avanzamento', phase: 'Fase',
    modules: 'Moduli', pairList: 'Elenco delle coppie', categories: 'Categorie', point3: '§15, punto 3', verdicts: 'Verdetti', summary: 'Riassunto',
    explanations: 'Spiegazioni',
  },
  en: {
    refusals: 'Refusals', warnings: 'Warnings', cancellation: 'Cancellation', errors: 'Errors', tests: 'Tests', planned: 'planned: ',
    choices: 'Choices', inputs: 'Inputs after the merge', video: 'Video check', variables: 'Command-line variables',
    parameters: 'Parameters', yes: 'yes', formatVersion: 'Format version', fields: 'Fields', progress: 'Progress', phase: 'Phase',
    modules: 'Modules', pairList: 'Pair list', categories: 'Categories', point3: '§15, point 3', verdicts: 'Verdicts', summary: 'Summary',
    explanations: 'Explanations',
  },
} as const;

/** Il testo senza blocchi di codice e codice in linea: lì non ci sono link. */
const withoutCode = (markdown: string) => markdown.replace(/^```[\s\S]*?^```/gm, '').replace(/`[^`\n]*`/g, '');

/** Le ancore dei titoli di un documento, come le calcola GitHub. */
function headingSlugs(markdown: string): Set<string> {
  const slugs = new Set<string>();
  const seen = new Map<string, number>();
  for (const line of markdown.replace(/^```[\s\S]*?^```/gm, '').split('\n')) {
    const m = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const base = m[1]!.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/ /g, '-');
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    slugs.add(n === 0 ? base : `${base}-${n}`);
  }
  return slugs;
}

/** Righe delle tabelle di una sezione `## titolo`, come celle senza bordi. */
function tableRows(markdown: string, heading: string): string[][] {
  const lines = markdown.split('\n');
  const start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `section "## ${heading}" missing`);
  const rows: string[][] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break;
    if (!line.startsWith('|') || /^\|[-| ]+\|$/.test(line)) continue;
    rows.push(line.slice(1, -1).split('|').map((c) => c.trim()));
  }
  return rows;
}

/** Le righe della prima tabella di una sezione, senza l'intestazione. */
function firstTable(markdown: string, heading: string): string[][] {
  const lines = markdown.split('\n');
  const start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `section "## ${heading}" missing`);
  const from = lines.findIndex((l, i) => i > start && l.startsWith('|'));
  const end = lines.findIndex((l, i) => i > from && !l.startsWith('|'));
  return lines.slice(from + 2, end === -1 ? undefined : end).map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
}

/** Codici nella prima colonna delle righe di una sezione, con le righe. */
function codeRows(markdown: string, heading: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const row of tableRows(markdown, heading)) {
    const m = /^`([A-Z0-9_]+)`$/.exec(row[0] ?? '');
    if (m?.[1]) {
      assert.ok(!map.has(m[1]), `${m[1]} listed twice`);
      map.set(m[1], row);
    }
  }
  return map;
}

test('codes.md elenca esattamente i codici di src/codes.ts, nelle due lingue', () => {
  for (const lang of LANGS) {
    const h = H[lang];
    const doc = read(`docs/${lang}/codes.md`);
    assert.deepEqual([...codeRows(doc, h.refusals).keys()].sort(), [...REFUSAL_CODES].sort());
    assert.deepEqual([...codeRows(doc, h.warnings).keys()].sort(), [...WARNING_CODES].sort());
    assert.deepEqual([...codeRows(doc, h.cancellation).keys()], ['CANCELLED']);

    const errors = codeRows(doc, h.errors);
    assert.deepEqual([...errors.keys()].sort(), [...ERROR_CODES].sort());
    for (const code of ERROR_CODES) {
      assert.equal(errors.get(code)?.[1], String(exitCodeFor('error', code)), `${lang}: exit code of ${code}`);
    }
    assert.equal(codeRows(doc, h.cancellation).get('CANCELLED')?.[1], String(exitCodeFor('cancelled')));
  }
});

test('codes.md elenca i tipi delle spiegazioni, i consigli e i riepiloghi di src/explain.ts, nelle due lingue', () => {
  const codes = new Set<string>([...REFUSAL_CODES, ...WARNING_CODES]);
  for (const lang of LANGS) {
    const rows = tableRows(read(`docs/${lang}/codes.md`), H[lang].explanations);
    const named = (list: readonly string[]) => rows.filter((r) => list.includes(r[0]!.replace(/`/g, '')));
    const kinds = named(EXPLANATION_KINDS);
    assert.deepEqual(kinds.map((r) => r[0]!.replace(/`/g, '')), [...EXPLANATION_KINDS], `${lang}: explanation kinds, in order`);
    for (const r of kinds) assert.ok(codes.has(r[1]!.replace(/`/g, '')), `${lang}: ${r[0]} with an unknown code ${r[1]}`);
    for (const r of kinds) {
      const advice = r[3]!.match(/`[a-z-]+`/g)?.map((x) => x.replace(/`/g, '')) ?? [];
      for (const a of advice) assert.ok((ADVICE_CODES as readonly string[]).includes(a), `${lang}: ${r[0]} with an unknown advice ${a}`);
    }
    assert.deepEqual(named(ADVICE_CODES).map((r) => r[0]!.replace(/`/g, '')), [...ADVICE_CODES], `${lang}: advice codes`);
    assert.deepEqual(named(SUMMARY_KINDS).map((r) => r[0]!.replace(/`/g, '')), [...SUMMARY_KINDS], `${lang}: summary kinds`);
    // Ogni rifiuto e ogni avviso ha almeno un tipo di spiegazione.
    assert.deepEqual([...new Set(kinds.map((r) => r[1]!.replace(/`/g, '')))].sort(), [...codes].sort(), `${lang}: codes without an explanation`);
  }
});

test('cli.md riporta ogni scelta con opzione, variabile d\'ambiente e valori, nelle due lingue', () => {
  for (const lang of LANGS) {
  const doc = read(`docs/${lang}/cli.md`);
  const rows = tableRows(doc, H[lang].choices);
  for (const name of CHOICE_NAMES) {
    const { option, env, values } = CHOICES[name];
    const row = rows.find((r) => r[1] === `\`${option}\``);
    assert.ok(row, `${option} missing from the choices table`);
    assert.equal(row[2], env === null ? '—' : `\`${env}\``, `environment variable of ${option}`);
    for (const value of values) {
      assert.ok(row[3]?.includes(`\`${value}\``), `value ${value} of ${option}`);
    }
  }
  assert.equal(rows.length - 1, CHOICE_NAMES.length, 'one row per choice (plus the header)');

  // `--inputs` non è una scelta di §10.1, ma ha la sua variabile (studio §10.2).
  const inputs = tableRows(doc, H[lang].inputs).find((r) => r[0] === `\`${INPUTS_OPTION.option}\``);
  assert.ok(inputs, `${INPUTS_OPTION.option} missing from ${lang}/cli.md`);
  assert.equal(inputs[1], `\`${INPUTS_OPTION.env}\``, `environment variable of ${INPUTS_OPTION.option}`);
  for (const value of INPUTS_OPTION.values) assert.ok(inputs[2]?.includes(`\`${value}\``), `value ${value} of ${INPUTS_OPTION.option}`);
  // Nemmeno `--video-check` (studio §4.10), che ha la sua sezione.
  const video = tableRows(doc, H[lang].video).find((r) => r[0] === `\`${VIDEO_CHECK.option}\``);
  assert.ok(video, `${VIDEO_CHECK.option} missing from ${lang}/cli.md`);
  assert.equal(video[1], `\`${VIDEO_CHECK.env}\``, `environment variable of ${VIDEO_CHECK.option}`);
  for (const value of VIDEO_CHECK.values) assert.ok(video[2]?.includes(`\`${value}\``), `value ${value} of ${VIDEO_CHECK.option}`);
  }

  // Le variabili del codice, più quelle del Compose di CONTAINER.md (`${DYADRR_TAG:-latest}`).
  const compose = [...read('docs/it/container.md').matchAll(/\$\{(DYADRR_[A-Z_]+):-/g)].map((m) => m[1]!);
  const envs = new Set<string>([...PROGRAM_ENVS, RUNNER.jobsEnv, ...compose]);
  for (const doc of markdownFiles().filter((f) => f !== 'CHANGELOG.md')) {
    for (const [, name] of read(doc).matchAll(/\b(DYADRR_[A-Z_]+)\b/g)) {
      assert.ok(envs.has(name!), `${doc} mentions ${name}, which does not exist`);
    }
  }
});

test('installation.md: la tabella delle variabili elenca esattamente le variabili DYADRR_* del codice, nelle due lingue', () => {
  for (const lang of LANGS) {
  const rows = firstTable(read(`docs/${lang}/installation.md`), H[lang].variables);
  const options = new Map<string, { option: string; values: readonly string[] }>([
    ...CHOICE_NAMES.flatMap((n) => { const c = CHOICES[n]; return c.env === null ? [] : [[c.env as string, c] as const]; }),
    [INPUTS_OPTION.env, INPUTS_OPTION],
    [VIDEO_CHECK.env, VIDEO_CHECK],
  ]);
  const listed = rows.map((r) => /^`(DYADRR_[A-Z_]+)`$/.exec(r[0] ?? '')?.[1]);
  assert.deepEqual([...listed].sort(), [...PROGRAM_ENVS].sort());
  for (const row of rows) {
    const env = /^`(DYADRR_[A-Z_]+)`$/.exec(row[0] ?? '')![1]!;
    const o = options.get(env)!;
    assert.equal(row[1], `\`${o.option}\``, `option of ${env}`);
    for (const value of o.values) assert.ok(row[2]?.includes(`\`${value}\``), `value ${value} of ${env}`);
  }
  }
});

test('Full Vibe Coded: la dicitura è nei README, negli indici dei documenti e in CONTRIBUTING.md', () => {
  for (const doc of ['README.md', 'README.it.md', 'docs/it/README.md', 'docs/en/README.md', 'CONTRIBUTING.md']) {
    assert.ok(read(doc).includes('Full Vibe Coded'), `${doc} does not say Full Vibe Coded`);
  }
  for (const lang of LANGS) assert.ok(read(`docs/${lang}/how-its-made.md`).includes('## Full Vibe Coded'), `${lang}/how-its-made.md section`);
});

test('documenti: link relativi, ancore e immagini esistono; ogni immagine di docs/img è usata', () => {
  const used = new Set<string>();
  for (const doc of markdownFiles()) {
    const text = withoutCode(read(doc));
    const targets = [
      ...[...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]!),
      ...[...text.matchAll(/\b(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]!),
    ];
    for (const target of targets) {
      if (/^[a-z]+:/i.test(target)) continue;
      const [path, anchor] = target.split('#') as [string, string | undefined];
      const file = path === '' ? doc : relative(ROOT, resolve(ROOT, dirname(doc), decodeURI(path)));
      assert.ok(existsSync(join(ROOT, file)), `${doc}: link to ${target}, which does not exist`);
      if (file.startsWith('docs/img/')) used.add(file);
      if (anchor !== undefined && anchor !== '' && file.endsWith('.md')) {
        assert.ok(headingSlugs(read(file)).has(decodeURI(anchor)), `${doc}: link to ${target}, which has no such heading`);
      }
    }
  }
  const images = listFiles(join(ROOT, 'docs', 'img')).map((f) => relative(ROOT, f)).sort();
  assert.ok(images.length > 0, 'docs/img is empty');
  // Logo e anteprima del link servono agli strumenti dello standard (banner, Settings), non alle pagine.
  const tooling = new Set(['docs/img/logo.svg', 'docs/img/social-preview.jpg']);
  assert.deepEqual(images.filter((f) => !used.has(f) && !tooling.has(f)), [], 'images not used in any document');
});

test('diagrammi: immagini e non ASCII; ogni SVG rigenerato dal suo sorgente Mermaid', async () => {
  for (const doc of markdownFiles()) {
    const box = /[─-╿]/.exec(read(doc));
    assert.equal(box, null, `${doc} contains box-drawing characters: draw diagrams in docs/diagrams/`);
  }
  const diagrams = await import(pathToFileURL(join(ROOT, 'scripts', 'docs-diagrams.mjs')).href) as {
    diagramNames: (dir: string) => string[];
    stale: (root: string) => string[];
  };
  assert.ok(diagrams.diagramNames(join(ROOT, 'docs', 'diagrams')).length > 0);
  assert.deepEqual(diagrams.stale(ROOT), [], 'diagrams out of date: run npm run docs:diagrams');
});

// I titoli veri dei film delle prove, come SHA-256 (i primi 16 caratteri) delle
// parole in minuscolo: l'elenco non li rivela, il test li riconosce. Per
// aggiungerne uno: sha256 di "parola parola" in minuscolo, senza punteggiatura.
const REAL_TITLES = new Set([
  '7d445240c97cb8b3', 'ac3160b0a933ac03', '166597eb357f6280', '9c195fecd40c7522', '8a88c3240eb64ff7',
  '6455f18775732b32', '4cf465fe2a25f794', '1dd31cd072fdd30f', '2d32d516dffba016', '68bb98e1f0a9191e',
  'e5139ade5ef31c37', '0500f31a80abe431', '15aafd7c8f5ad23c', 'eb5a94c02b629734', '0b14b8bdf574ff15',
  'd2b8c1c0fdea9b1d', 'fee6cad068a1d83b', '2e45a036ce5d7594', 'a76792a4c64af0b0', 'c63c9f498f727242',
  'e7a61ba423f6be8e', '0075870f97c892ba', '7cbb8c9525a8cf84', '1f87857ddc18452f', '7ca071b989380f2a',
  '59eec9b5b7c840f7', 'ed1712d8189adcea', 'ed43467213ec5222',
]);

test('nomi inventati: niente titoli veri dei film delle prove né percorsi personali', () => {
  const files = [
    ...markdownFiles(),
    ...['src', 'test', 'scripts', join('docs', 'diagrams'), '.github']
      .flatMap((d) => listFiles(join(ROOT, d)))
      .map((f) => relative(ROOT, f))
      .filter((f) => /\.(ts|mjs|mmd|json|yml)$/.test(f)),
  ];
  const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
  for (const file of files) {
    const text = read(file);
    assert.equal(/(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)\w/.exec(text), null, `${file} contains a personal path`);
    const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    for (let i = 0; i < words.length; i++) {
      for (let n = 1; n <= 3 && i + n <= words.length; n++) {
        const term = words.slice(i, i + n).join(' ');
        assert.ok(!REAL_TITLES.has(hash(term)), `${file} contains a real film title ("${term}"): use an invented one`);
      }
    }
  }
});

test('codes.md collega ogni codice al test che lo produce, nelle due lingue', () => {
  const all = [...REFUSAL_CODES, ...ERROR_CODES, ...WARNING_CODES, 'CANCELLED'];
  for (const lang of LANGS) {
  const rows = codeRows(read(`docs/${lang}/codes.md`), H[lang].tests);
  assert.deepEqual([...rows.keys()].sort(), [...all].sort());

  for (const [code, row] of rows) {
    const cell = row[1] ?? '';
    if (cell.startsWith(H[lang].planned)) continue;
    for (const ref of cell.split('<br>')) {
      const m = /^`(test\/[\w.-]+\.test\.ts)` › (.+)$/.exec(ref);
      assert.ok(m?.[1] && m[2], `${code}: "${ref}" is neither a test nor "previsto: <modulo>"`);
      const source = read(m[1]);
      const start = source.indexOf(`test('${m[2].replace(/'/g, "\\'")}',`);
      assert.notEqual(start, -1, `${code}: test "${m[2]}" not found in ${m[1]}`);
      const next = source.indexOf('\ntest(', start + 1);
      const body = source.slice(start, next === -1 ? undefined : next);
      assert.ok(body.includes(`'${code}'`), `${code}: test "${m[2]}" does not use ${code}`);
    }
  }
  }
});

test('calibration.md riporta ogni parametro con valore, limiti e stato, nelle due lingue', () => {
  const cal = loadCalibration();
  for (const lang of LANGS) {
  const rows = tableRows(read(`docs/${lang}/calibration.md`), H[lang].parameters);
  for (const name of CALIBRATION_NAMES) {
    const row = rows.find((r) => r[1] === `\`${name}\``);
    assert.ok(row, `${name} missing from TARATURA.md`);
    const { min, max } = CALIBRATION_LIMITS[name];
    assert.equal(row[2], `\`${cal.values[name]}\``, `value of ${name}`);
    assert.equal(row[3], `\`${min}\` – \`${max}\``, `limits of ${name}`);
    assert.equal(row[4], cal.provisional.includes(name) ? H[lang].yes : 'no', `provisional flag of ${name}`);
  }
  assert.equal(rows.length - 1, CALIBRATION_NAMES.length, 'one row per parameter (plus the header)');
  }
});

test('report.md riporta la versione del formato, i campi e le fasi dell\'avanzamento, in ordine, nelle due lingue', () => {
  for (const lang of LANGS) {
    const h = H[lang];
    const doc = read(`docs/${lang}/report.md`);
    assert.ok(doc.includes(`${h.formatVersion}: **${REPORT_FORMAT}**`), `${lang}: format version`);
    const first = (rows: string[][]) => rows.map((r) => /^`([\w-]+)`$/.exec(r[0] ?? '')?.[1]).filter((c): c is string => c !== undefined);
    assert.deepEqual(first(tableRows(doc, h.fields)), [...REPORT_FIELDS]);
    const progress = tableRows(doc, h.progress);
    const phases = progress.slice(progress.findIndex((r) => r[0] === h.phase) + 1);
    assert.deepEqual(first(phases), [...PROGRESS_PHASES]);
  }
});

test('architecture.md elenca esattamente i file di src/, nelle due lingue', () => {
  const listFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? listFiles(join(dir, e.name)) : [relative(ROOT, join(dir, e.name))]);
  const files = listFiles(join(ROOT, 'src')).filter((f) => /\.(ts|json)$/.test(f)).sort();

  for (const lang of LANGS) {
    const doc = read(`docs/${lang}/architecture.md`);
    const documented = tableRows(doc, H[lang].modules)
      .map((r) => /^`(src\/[^`]+)`$/.exec(r[0] ?? '')?.[1])
      .filter((f): f is string => f !== undefined)
      .sort();
    assert.deepEqual(documented, files, `${lang}/architecture.md`);
  }
});

test('CHANGELOG.md ha Unreleased in cima e poi la sezione della versione di package.json', () => {
  const { version } = JSON.parse(read('package.json')) as { version: string };
  const headings = read('CHANGELOG.md').split('\n').filter((l) => l.startsWith('## ['));
  assert.equal(headings[0], '## [Unreleased]');
  assert.match(headings[1] ?? '', new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\] - \\d{4}-\\d{2}-\\d{2}$`));
});

test('pairs.md riporta chiavi dell\'elenco, categorie, verdetti e campi del riassunto, in ordine, nelle due lingue', () => {
  for (const lang of LANGS) {
    const h = H[lang];
    const doc = read(`docs/${lang}/pairs.md`);
    const first = (rows: string[][]) => rows.map((r) => /^`([\w-]+)`$/.exec(r[0] ?? '')?.[1] ?? r[0]);
    assert.deepEqual(first(firstTable(doc, h.pairList)), [...PAIR_KEYS]);
    const categories = firstTable(doc, h.categories);
    assert.deepEqual(first(categories), Object.keys(PAIR_CATEGORIES));
    assert.deepEqual(first(categories.filter((r) => r[2] === h.point3)), [...PHASE1_CATEGORIES]);
    assert.deepEqual(first(firstTable(doc, h.verdicts)), [...VERDICTS]);
    assert.deepEqual(first(firstTable(doc, h.summary)), [...SUMMARY_FIELDS]);
  }
});
