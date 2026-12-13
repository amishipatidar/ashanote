/**
 * Minimal server-side proxy for Sarvam AI Speech-to-Text (`saaras:v4`).
 * Reads SARVAM_API_KEY from `.env` or process.env — never bundled into the browser.
 *
 * Usage: node server/sarvam-proxy.mjs
 */
import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadDotEnv(dir = process.cwd()) {
  const p = join(dir, '.env');
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

export const supportedLanguages = ['hi-IN', 'en-IN', 'mr-IN', 'ta-IN'];

export async function transcribeWithSarvam(audioBuffer, filename = 'clip.wav', opts = {}) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY not set in .env');

  const form = new FormData();
  form.append('file', new Blob([audioBuffer], { type: opts.mime || 'audio/wav' }), filename);
  form.append('model', opts.model || 'saaras:v4');
  form.append('mode', opts.mode || 'codemix');
  form.append('language_code', supportedLanguages.includes(opts.language_code) ? opts.language_code : 'unknown');

  const res = await fetch('https://api.sarvam.ai/speech-to-text', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'api-subscription-key': key },
    body: form,
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Sarvam ${res.status}: ${JSON.stringify(body)}`);
  return body;
}

export async function synthesizeWithSarvam(text, languageCode = 'hi-IN') {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error('SARVAM_API_KEY not set in .env');

  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      'api-subscription-key': key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text,
      target_language_code: languageCode,
      model: 'bulbul:v3',
      output_audio_codec: 'mp3',
    }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Sarvam TTS ${res.status}: ${JSON.stringify(body)}`);
  return body;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  loadDotEnv();
  const PORT = Number(process.env.SARVAM_PROXY_PORT || 8787);
  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/api/health')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, keySet: Boolean(process.env.SARVAM_API_KEY) }));
      return;
    }
    if (req.method === 'POST' && req.url?.startsWith('/api/stt')) {
      try {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const buf = Buffer.concat(chunks);
        const mime = (req.headers['content-type'] || 'audio/webm').split(';')[0].trim();
        const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
        const out = await transcribeWithSarvam(buf, `audio.${ext}`, { mime, language_code: req.headers['x-visit-language'] });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: String(err.message || err) }));
      }
      return;
    }
    if (req.method === 'POST' && req.url?.startsWith('/api/tts')) {
      try {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const { text, lang } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        const out = await synthesizeWithSarvam(text, lang || 'hi-IN');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: String(err.message || err) }));
      }
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Sarvam proxy listening on http://127.0.0.1:${PORT} (keySet=${Boolean(process.env.SARVAM_API_KEY)})`);
  });
}
