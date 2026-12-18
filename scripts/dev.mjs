// Sunucu ve arayüzü birlikte geliştirme modunda başlatır (Windows/Mac/Linux).
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const procs = [
  ['sunucu', 'server'],
  ['arayüz', 'web'],
].map(([label, dir]) => {
  const p = spawn('npm', ['run', 'dev'], { cwd: join(root, dir), stdio: 'inherit', shell: true });
  p.on('exit', (code) => {
    console.log(`[${label}] kapandı (kod ${code}).`);
    shutdown(code ?? 0);
  });
  return p;
});

let closing = false;
function shutdown(code) {
  if (closing) return;
  closing = true;
  for (const p of procs) { try { p.kill(); } catch {} }
  process.exit(code);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
