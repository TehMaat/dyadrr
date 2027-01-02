// Finti programmi per i test: uno script Node che si lancia come un
// eseguibile, con ogni argomento e con lo stdin di chi lo chiama. Su Windows,
// che esegue solo file .exe, accanto allo script c'è un piccolo programma che
// lo passa a Node: lo compila csc, che Windows ha già.
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const WINDOWS = process.platform === 'win32';

const LAUNCHER = `
using System; using System.Diagnostics; using System.Reflection;
class P { static int Main() {
  string line = Environment.CommandLine;
  int end = line.StartsWith("\\"") ? line.IndexOf('"', 1) + 1 : line.IndexOf(' ');
  string rest = end < 0 || end >= line.Length ? "" : line.Substring(end);
  var info = new ProcessStartInfo(@"${process.execPath}", "\\"" + Assembly.GetExecutingAssembly().Location + ".cjs\\"" + rest);
  info.UseShellExecute = false;
  using (var p = Process.Start(info)) { p.WaitForExit(); return p.ExitCode; }
} }`;

let launcher: string | null = null;

function windowsLauncher(): string {
  if (launcher && existsSync(launcher)) return launcher;
  const dir = mkdtempSync(join(tmpdir(), 'dyadrr-launcher-'));
  writeFileSync(join(dir, 'launcher.cs'), LAUNCHER);
  launcher = join(dir, 'launcher.exe');
  execFileSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'), ['/nologo', `/out:${launcher}`, join(dir, 'launcher.cs')]);
  return launcher;
}

/** Nelle prove: `args` e `real(programma, argomenti)`, che lancia quello vero e ne dà il codice di uscita. */
const PRELUDE = `const args = process.argv.slice(2);
const real = (program, a = args) => require('child_process').spawnSync(program, a, { stdio: 'inherit' }).status;
`;

/** Scrive il finto programma e ne dà il percorso. */
export function fakeProgram(dir: string, name: string, script: string): string {
  if (!WINDOWS) {
    const path = join(dir, name);
    // Il collegamento con `env` non basta: il PATH dei test può non avere questo Node.
    writeFileSync(path, `#!${process.execPath}\n${PRELUDE}${script}`);
    chmodSync(path, 0o755);
    return path;
  }
  const path = join(dir, `${name}.exe`);
  copyFileSync(windowsLauncher(), path);
  writeFileSync(`${path}.cjs`, PRELUDE + script);
  return path;
}
