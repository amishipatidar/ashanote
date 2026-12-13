import { synthesizeWithSarvam } from '../server/sarvam-proxy.mjs';

const supportedLanguages = ['hi-IN', 'en-IN', 'mr-IN', 'ta-IN'];

export async function POST(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return new Response('Expected JSON', { status: 415 });
  }
  const maxBytes = 8192;
  if (Number(request.headers.get('content-length')) > maxBytes) return new Response(null, { status: 413 });
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxBytes) return new Response(null, { status: 413 });
  let input;
  try {
    input = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }
  const text = typeof input?.text === 'string' ? input.text.trim() : '';
  if (!text || text.length > 1200 || !supportedLanguages.includes(input?.lang)) {
    return new Response('Invalid read-back text or language', { status: 400 });
  }
  try {
    const result = await synthesizeWithSarvam(text, input.lang);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response('Read-back unavailable', { status: 503 });
  }
}
