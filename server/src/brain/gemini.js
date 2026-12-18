// Gemini beyni: REST generateContent + function calling döngüsü.
// Dokümantasyon: https://ai.google.dev/api/generate-content
import { config } from '../config.js';
import { functionDeclarations, runTool } from '../tools/index.js';
import { systemPrompt } from './persona.js';

const API = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '') + '/models';
const MAX_TOOL_ROUNDS = 4;

export class BrainError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function generate(contents, { withTools = true } = {}) {
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt() }] },
    contents,
    generationConfig: { temperature: 0.6, maxOutputTokens: 1024 },
  };
  if (withTools) body.tools = [{ functionDeclarations }];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 45000);
  let res;
  try {
    res = await fetch(`${API}/${encodeURIComponent(config.geminiModel)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': config.geminiKey },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    throw new BrainError(e.name === 'AbortError' ? 'Gemini zaman aşımına uğradı.' : `Gemini'ye ulaşılamadı: ${e.message}`, 504);
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    const hint = res.status === 429 ? ' (Ücretsiz katman kotası doldu; biraz bekleyip tekrar dene.)'
      : res.status === 404 ? ` (GEMINI_MODEL="${config.geminiModel}" bulunamadı; server/.env içinden güncel bir model adı yaz.)`
      : res.status === 400 || res.status === 403 ? ' (Anahtarı ve modeli kontrol et.)' : '';
    throw new BrainError(`Gemini hatası: ${msg}${hint}`, res.status === 429 ? 429 : 502);
  }
  return data;
}

// history: [{ role: 'user'|'assistant', text }], image: { mimeType, data(base64) } | null
export async function askGemini(history, image) {
  const contents = history.slice(-12).map((m, i, arr) => {
    const parts = [{ text: m.text || '' }];
    if (image && i === arr.length - 1 && m.role === 'user') {
      parts.unshift({ inlineData: { mimeType: image.mimeType, data: image.data } });
    }
    return { role: m.role === 'assistant' ? 'model' : 'user', parts };
  });

  const used = [];
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const data = await generate(contents, { withTools: round < MAX_TOOL_ROUNDS });
    const cand = data?.candidates?.[0];
    const parts = cand?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) {
      const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
      if (!text) {
        const reason = cand?.finishReason || data?.promptFeedback?.blockReason || 'boş yanıt';
        return { reply: `Bir cevap üretemedim (${reason}).`, tools: used };
      }
      return { reply: text, tools: used };
    }
    // Modelin içeriğini olduğu gibi geri ekle (thoughtSignature dahil), sonra araç sonuçlarını gönder.
    contents.push(cand.content);
    const responses = [];
    for (const p of calls) {
      const { name, args, id } = p.functionCall;
      const result = await runTool(name, args);
      const { spoken, ...forModel } = result || {};
      used.push({ name, args: args || {}, result });
      responses.push({ functionResponse: { name, ...(id ? { id } : {}), response: { result: forModel } } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  return { reply: 'Araç zinciri çok uzadı, durdum.', tools: used };
}
