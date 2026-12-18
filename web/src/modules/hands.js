// El kontrolü: MediaPipe Tasks Vision HandLandmarker (tarayıcıda, anahtarsız).
// - İşaret parmağı ucu = imleç; kartın üstüne gelince vurgulanır.
// - Başparmak + işaret parmağı çimdik = tıklama (imlecin altındaki düğme, yoksa kartın ana düğmesi).
// - İki elle "L" (başparmak açık, orta parmak kapalı) çerçeve kurup ~0,7 sn tutmak = o alanı "tara".
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

// Önce yerel kopya (web/scripts/copy-mediapipe.mjs), yoksa resmi CDN / Google depolaması.
const WASM_LOCAL = '/mediapipe/wasm';
const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm';
const MODEL_LOCAL = '/mediapipe/hand_landmarker.task';
const MODEL_CDN = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

async function available(url) {
  try {
    const r = await fetch(url, { method: 'HEAD' });
    return r.ok && !(r.headers.get('content-type') || '').includes('text/html');
  } catch { return false; }
}

const TIP = { thumb: 4, index: 8, middle: 12 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function createHandControl({ video, canvas, scanLayer, onStatus, onScan }) {
  const ctx = canvas.getContext('2d');
  let landmarker = null;
  let running = false;
  let lastVideoTime = -1;
  let raf = 0;
  let cursor = null;
  let pinched = false;
  let lastClick = 0;
  let hovered = null;
  let frameSince = 0;
  let lastScan = 0;
  let preview = null;

  async function load() {
    if (landmarker) return landmarker;
    onStatus?.('el modeli yükleniyor…');
    const wasm = (await available(`${WASM_LOCAL}/vision_wasm_internal.js`)) ? WASM_LOCAL : WASM_CDN;
    const model = (await available(MODEL_LOCAL)) ? MODEL_LOCAL : MODEL_CDN;
    const files = await FilesetResolver.forVisionTasks(wasm);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: model, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
    try { landmarker = await HandLandmarker.createFromOptions(files, opts('GPU')); }
    catch { landmarker = await HandLandmarker.createFromOptions(files, opts('CPU')); }
    return landmarker;
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Kamera koordinatını ekrana çevir (ayna + kenarlara kolay ulaşmak için %10 pay)
  const toScreen = (p) => ({
    x: clamp01((1 - p.x - 0.1) / 0.8) * innerWidth,
    y: clamp01((p.y - 0.1) / 0.8) * innerHeight,
  });

  function handInfo(lm) {
    const size = dist(lm[0], lm[9]) || 1e-6;
    const pinchRatio = dist(lm[TIP.thumb], lm[TIP.index]) / size;
    const middleFold = dist(lm[TIP.middle], lm[0]) / size;
    return { lm, size, pinchRatio, isL: pinchRatio > 0.75 && middleFold < 1.45, tip: toScreen(lm[TIP.index]) };
  }

  function setHover(card) {
    if (hovered === card) return;
    hovered?.classList.remove('hand-hover');
    hovered = card;
    hovered?.classList.add('hand-hover');
  }

  function click(at) {
    const now = performance.now();
    if (now - lastClick < 650) return;
    lastClick = now;
    const el = document.elementFromPoint(at.x, at.y);
    const card = el?.closest('.card');
    const target = el?.closest('button') || card?.querySelector('[data-primary]');
    if (!target) return;
    card?.classList.add('hand-press');
    setTimeout(() => card?.classList.remove('hand-press'), 220);
    target.click();
  }

  function showPreview(r) {
    if (!preview) { preview = document.createElement('div'); preview.className = 'scan-preview'; scanLayer.appendChild(preview); }
    Object.assign(preview.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  }
  function hidePreview() { preview?.remove(); preview = null; }

  function scan(r) {
    hidePreview();
    const box = document.createElement('div');
    box.className = 'scan-box';
    Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    box.innerHTML = '<span>TARAMA</span>';
    scanLayer.appendChild(box);
    setTimeout(() => box.remove(), 1900);
    const cards = [...document.querySelectorAll('.card')].filter((c) => {
      const b = c.getBoundingClientRect();
      return b.right > r.x && b.left < r.x + r.w && b.bottom > r.y && b.top < r.y + r.h;
    }).map((c) => c.querySelector('h2')?.textContent?.trim()).filter(Boolean);
    onScan?.({ rect: r, cards });
  }

  function draw(hands) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const h of hands) {
      ctx.fillStyle = 'rgba(127, 214, 168, 0.45)';
      for (const p of h.lm) { const s = toScreen(p); ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); }
    }
    if (cursor) {
      ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cursor.x, cursor.y, pinched ? 8 : 14, 0, Math.PI * 2); ctx.stroke();
      if (pinched) { ctx.fillStyle = 'rgba(255,181,71,0.5)'; ctx.fill(); }
      ctx.beginPath();
      ctx.moveTo(cursor.x - 22, cursor.y); ctx.lineTo(cursor.x - 16, cursor.y);
      ctx.moveTo(cursor.x + 16, cursor.y); ctx.lineTo(cursor.x + 22, cursor.y);
      ctx.moveTo(cursor.x, cursor.y - 22); ctx.lineTo(cursor.x, cursor.y - 16);
      ctx.moveTo(cursor.x, cursor.y + 16); ctx.lineTo(cursor.x, cursor.y + 22);
      ctx.stroke();
    }
  }

  function step() {
    if (!running) return;
    raf = requestAnimationFrame(step);
    if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    const res = landmarker.detectForVideo(video, performance.now());
    const hands = (res.landmarks || []).map(handInfo);
    const now = performance.now();

    if (hands.length === 2 && hands.every((h) => h.isL)) {
      // İki elle çerçeve
      cursor = null; setHover(null);
      const [a, b] = hands.map((h) => h.tip);
      const r = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
      if (r.w > 120 && r.h > 80 && now - lastScan > 2500) {
        showPreview(r);
        if (!frameSince) frameSince = now;
        if (now - frameSince > 700) { lastScan = now; frameSince = 0; scan(r); }
      } else { frameSince = 0; hidePreview(); }
    } else {
      frameSince = 0; hidePreview();
      const h = hands[0];
      if (h) {
        cursor = cursor ? { x: cursor.x * 0.55 + h.tip.x * 0.45, y: cursor.y * 0.55 + h.tip.y * 0.45 } : h.tip;
        const wasPinched = pinched;
        pinched = wasPinched ? h.pinchRatio < 0.45 : h.pinchRatio < 0.32;
        setHover(document.elementFromPoint(cursor.x, cursor.y)?.closest('.card') || null);
        if (pinched && !wasPinched) click(cursor);
      } else { cursor = null; pinched = false; setHover(null); }
    }
    draw(hands);
  }

  async function start() {
    await load();
    resize();
    addEventListener('resize', resize);
    running = true;
    onStatus?.('el kontrolü açık: işaret parmağı = imleç, çimdik = tıkla, iki elle L = tara');
    step();
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    setHover(null); hidePreview(); cursor = null;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    onStatus?.('');
  }

  return { start, stop, get running() { return running; } };
}
