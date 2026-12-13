import { afterEach, expect, it, vi } from 'vitest';
import { GET as health } from '../api/health.js';
import { POST as transcribe } from '../api/stt.js';
import { POST as readBack } from '../api/tts.js';

function post(body, type) {
  return new Request('https://example.test/api', { method: 'POST', headers: { 'Content-Type': type }, body });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('rejects unsupported or oversized inputs before calling the provider', async () => {
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);
  expect((await transcribe(post('x', 'text/plain'))).status).toBe(415);
  expect((await transcribe(post('', 'audio/wav'))).status).toBe(400);
  expect((await transcribe(post(new Uint8Array(2 * 1024 * 1024 + 1), 'audio/mp4'))).status).toBe(413);
  for (const input of ['null', '{', JSON.stringify({ lang: 'hi-IN', text: 'a'.repeat(1201) })]) {
    expect((await readBack(post(input, 'application/json'))).status).toBe(400);
  }
  expect(upstream).not.toHaveBeenCalled();
});

it('returns the detected language, marks responses private and hides provider errors', async () => {
  vi.stubEnv('SARVAM_API_KEY', 'test');
  expect(await health().json()).toEqual({ ok: true, keySet: true });
  const speech = { transcript: 'a synthetic visit', language_code: 'en-IN' };
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(Response.json(speech))
    .mockResolvedValueOnce(Response.json({ audios: ['test'] }))
    .mockResolvedValueOnce(Response.json({ detail: 'private upstream details' }, { status: 502 })));
  const followUp = post('sample', 'audio/mp4;codecs=mp4a.40.2');
  followUp.headers.set('x-visit-language', 'hi-IN');
  const response = await transcribe(followUp);
  expect(fetch.mock.calls[0][1].body.get('language_code')).toBe('hi-IN');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toEqual(speech);
  const request = () => post(JSON.stringify({ text: 'test', lang: 'hi-IN' }), 'application/json');
  expect(await (await readBack(request())).json()).toEqual({ audios: ['test'] });
  const error = await readBack(request());
  expect(error.status).toBe(503);
  expect(await error.text()).toBe('Read-back unavailable');
});
