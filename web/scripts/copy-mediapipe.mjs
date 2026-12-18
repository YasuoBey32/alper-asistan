// MediaPipe WASM dosyalarını public/mediapipe/ altına kopyalar; el modeli yoksa bir kez indirmeyi dener.
// Böylece el kontrolü CDN'e bağımlı kalmadan yerelden yüklenir.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(web, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const out = join(web, 'public', 'mediapipe');
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

mkdirSync(out, { recursive: true });
if (existsSync(src)) cpSync(src, join(out, 'wasm'), { recursive: true });
else console.warn('! @mediapipe/tasks-vision bulunamadı; önce npm install çalıştır.');

const model = join(out, 'hand_landmarker.task');
if (!existsSync(model)) {
  try {
    const res = await fetch(MODEL_URL, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(model, Buffer.from(await res.arrayBuffer()));
    console.log('▸ El modeli indirildi (public/mediapipe/hand_landmarker.task).');
  } catch (e) {
    console.warn(`! El modeli indirilemedi (${e.message}); tarayıcı ilk kullanımda internetten yükleyecek.`);
  }
}
