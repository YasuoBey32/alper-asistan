// Ses: Web Speech API ile tr-TR tanıma (bas-konuş + "Alper" uyanık modu) ve speechSynthesis ile okuma.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);
export const canSpeak = 'speechSynthesis' in window;

const WAKE = /\balper\b[\s,.!?:]*/i;

export function createVoice({ onFinal, onState, onInterim }) {
  let rec = null;
  let mode = null; // 'ptt' | 'wake' | null
  let pttBuffer = '';
  let wakeArmedUntil = 0;
  let speaking = false;
  let wakeWanted = false;

  function build(continuous) {
    const r = new Recognition();
    r.lang = 'tr-TR';
    r.continuous = continuous;
    r.interimResults = true;
    r.maxAlternatives = 1;
    return r;
  }

  function stopRec() {
    if (rec) { try { rec.onend = null; rec.abort(); } catch {} }
    rec = null;
  }

  // ── Bas-konuş ───────────────────────────────
  function startPTT() {
    if (!canListen || mode === 'ptt') return;
    stopRec();
    cancelSpeech();
    mode = 'ptt';
    pttBuffer = '';
    rec = build(true);
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) pttBuffer += r[0].transcript + ' ';
        else interim += r[0].transcript;
      }
      onInterim?.((pttBuffer + interim).trim());
    };
    rec.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') onState?.('hata', micError(e.error)); };
    rec.onend = () => finishPTT();
    try { rec.start(); onState?.('dinliyor'); } catch {}
  }
  function stopPTT() {
    if (mode !== 'ptt' || !rec) return;
    try { rec.stop(); } catch {} // onend → finishPTT
  }
  function finishPTT() {
    const text = pttBuffer.trim().replace(WAKE, '').trim();
    rec = null;
    mode = null;
    onInterim?.('');
    onState?.('hazir');
    if (text) onFinal(text);
    if (wakeWanted) setTimeout(startWake, 300);
  }

  // ── Uyanık mod: sürekli dinle, "Alper" ile başlayanlara cevap ver ──
  function startWake() {
    wakeWanted = true;
    if (!canListen || speaking || mode === 'ptt') return;
    stopRec();
    mode = 'wake';
    rec = build(true);
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (!r.isFinal) continue;
        const said = r[0].transcript.trim();
        const m = said.match(WAKE);
        if (m) {
          const cmd = said.slice(m.index + m[0].length).trim();
          if (cmd) onFinal(cmd);
          else { wakeArmedUntil = Date.now() + 7000; onFinal(null); }
        } else if (Date.now() < wakeArmedUntil && said) {
          wakeArmedUntil = 0;
          onFinal(said);
        }
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wakeWanted = false; onState?.('hata', micError(e.error));
      }
    };
    rec.onend = () => { rec = null; mode = null; if (wakeWanted && !speaking) setTimeout(startWake, 250); };
    try { rec.start(); } catch {}
  }
  function stopWake() { wakeWanted = false; if (mode === 'wake') { stopRec(); mode = null; } }

  // ── Okuma ──────────────────────────────────
  let voice = null;
  function pickVoice() {
    const voices = speechSynthesis.getVoices();
    voice = voices.find((v) => v.lang?.toLowerCase().startsWith('tr') && /google|yelda|natural|online/i.test(v.name))
      || voices.find((v) => v.lang?.toLowerCase().startsWith('tr')) || null;
  }
  if (canSpeak) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }

  function speak(text) {
    if (!canSpeak || !text) return Promise.resolve();
    cancelSpeech();
    const clean = String(text).replace(/[*_#`>\[\]]/g, '').replace(/https?:\/\/\S+/g, 'bağlantı').slice(0, 1200);
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'tr-TR';
      if (voice) u.voice = voice;
      u.rate = 1.04;
      u.onstart = () => {
        speaking = true; onState?.('konusuyor');
        if (mode === 'wake') stopRec(); // kendi sesini duymasın
      };
      const done = () => {
        speaking = false; onState?.('hazir');
        if (wakeWanted) setTimeout(startWake, 300);
        resolve();
      };
      u.onend = done; u.onerror = done;
      speechSynthesis.speak(u);
    });
  }
  function cancelSpeech() { if (canSpeak && speechSynthesis.speaking) speechSynthesis.cancel(); }

  return { startPTT, stopPTT, startWake, stopWake, speak, cancelSpeech, get listening() { return mode === 'ptt'; } };
}

function micError(code) {
  return {
    'not-allowed': 'Mikrofon izni verilmedi.',
    'service-not-allowed': 'Tarayıcı ses tanımaya izin vermiyor.',
    'audio-capture': 'Mikrofon bulunamadı.',
    network: 'Ses tanıma için internet gerekiyor.',
  }[code] || `Ses tanıma hatası: ${code}`;
}
