import { transcribeWithSarvam } from '../server/sarvam-proxy.mjs';

const formats = new Map([
  ['audio/webm', 'webm'], ['audio/mp4', 'm4a'], ['audio/ogg', 'ogg'],
  ['audio/wav', 'wav'], ['audio/mpeg', 'mp3'],
]);
const maxBytes = 2 * 1024 * 1024;

export async function POST(request) {
  const mime = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const ext = formats.get(mime);
  if (!ext) return new Response('Unsupported audio format', { status: 415 });
  if (Number(request.headers.get('content-length')) > maxBytes) return new Response(null, { status: 413 });
  const audio = await request.arrayBuffer();
  if (!audio.byteLength) return new Response('Empty recording', { status: 400 });
  if (audio.byteLength > maxBytes) return new Response(null, { status: 413 });
  try {
    const result = await transcribeWithSarvam(audio, `visit.${ext}`, { mime, language_code: request.headers.get('x-visit-language') });
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response('Transcription unavailable', { status: 503 });
  }
}
