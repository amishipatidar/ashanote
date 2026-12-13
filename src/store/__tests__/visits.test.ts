import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadVisits, updateVisits } from '../visits';

describe('local visit history', () => {
  const storage = new Map<string, string>();
  const setItem = vi.fn((key: string, value: string) => { storage.set(key, value); });
  beforeEach(() => {
    storage.clear();
    setItem.mockClear();
    vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem });
    vi.stubGlobal('navigator', {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('rejects a failed write and preserves the previous history for retry', async () => {
    const before = loadVisits();
    const visit = { ...before[0], id: 'retry' };
    setItem.mockImplementationOnce(() => { throw new Error('quota'); });
    await expect(updateVisits(v => [visit, ...v])).rejects.toThrow('quota');
    expect(loadVisits()).toEqual(before);
    await updateVisits(v => [visit, ...v]);
    expect(loadVisits()).toEqual([visit, ...before]);
  });

  it('edits the latest persisted history and preserves unreadable data on save', async () => {
    const [sample] = loadVisits();
    await updateVisits(() => [{ ...sample, id: 'other-tab' }]);
    await updateVisits(v => [{ ...sample, id: 'this-tab' }, ...v]);
    expect(loadVisits().map(v => v.id)).toEqual(['this-tab', 'other-tab']);
    const [key] = storage.keys();
    storage.set(key, 'broken');
    await expect(updateVisits(v => [sample, ...v])).rejects.toThrow();
    expect(storage.get(key)).toBe('broken');
  });
});
