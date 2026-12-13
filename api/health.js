export function GET() {
  return Response.json({ ok: true, keySet: Boolean(process.env.SARVAM_API_KEY) }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
