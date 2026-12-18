// ALPER kurulum betiği: bağımlılıkları kurar ve .env dosyasını hazırlar.
import { spawnSync } from 'node:child_process';
import { existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const major = Number(process.versions.node.split('.')[0]);
const minor = Number(process.versions.node.split('.')[1]);
if (major < 20 || (major === 20 && minor < 19)) {
  console.error(`✖ Node.js 20.19 veya üstü gerekli (önerilen: 22 LTS) (sende ${process.versions.node}). https://nodejs.org`);
  process.exit(1);
}

function npmInstall(dir) {
  console.log(`\n▸ ${dir}/ bağımlılıkları kuruluyor...`);
  const r = spawnSync('npm', ['install', '--no-fund', '--no-audit'], {
    cwd: join(root, dir), stdio: 'inherit', shell: true,
  });
  if (r.status !== 0) { console.error(`✖ ${dir} kurulumu başarısız.`); process.exit(r.status ?? 1); }
}

npmInstall('server');
npmInstall('web');

const env = join(root, 'server', '.env');
const example = join(root, 'server', '.env.example');
if (!existsSync(env)) {
  copyFileSync(example, env);
  console.log('\n▸ server/.env oluşturuldu (server/.env.example kopyası).');
} else {
  console.log('\n▸ server/.env zaten var, dokunulmadı.');
}

console.log(`
✔ Kurulum tamam.
  1) Gemini anahtarın varsa server/.env içindeki GEMINI_API_KEY satırına yaz (yoksa DEMO modunda çalışır).
  2) Geliştirme:  npm run dev    → http://localhost:5173
  3) Tek port:    npm start      → http://localhost:3001
`);
