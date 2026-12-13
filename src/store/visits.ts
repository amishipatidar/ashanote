import { extract } from '../nlu/extract';
import type { Lang, VisitRecord } from '../nlu/types';
import { evaluateDanger, type DangerFlag } from '../safety/dangerRules';

export interface SavedVisit {
  id: string;
  createdAt: string;
  record: VisitRecord;
  flags: DangerFlag[];
  lang: Lang;
  /** Captured in Demo Mode (pre-scripted speech). */
  demo: boolean;
  /** Seeded sample data, not a real visit. */
  sample?: boolean;
  /** Local-only referral status toggled by the worker. */
  referralStatus?: 'pending' | 'referred';
}

const KEY = 'ashanote:visits:v1';

function seed(): SavedVisit[] {
  const now = Date.now();
  const mk = (text: string, minsAgo: number): SavedVisit => {
    const record = extract(text);
    return {
      id: `sample-${minsAgo}`,
      createdAt: new Date(now - minsAgo * 60000).toISOString(),
      record,
      flags: evaluateDanger(record),
      lang: 'hi',
      demo: true,
      sample: true,
    };
  };
  return [
    mk('Lata, elderly, cough for 2 days', 95),
    mk('Meera has a newborn baby, 10 days old, yellow palms and soles', 140),
    mk('Anita is 8 months pregnant, no fever, mild weakness', 200),
  ];
}

function readVisits(): SavedVisit[] {
  const raw = localStorage.getItem(KEY);
  if (raw === null) {
    const samples = seed();
    localStorage.setItem(KEY, JSON.stringify(samples));
    return samples;
  }
  const visits = JSON.parse(raw);
  if (!Array.isArray(visits)) throw new Error('Unreadable visit history');
  return visits;
}

export function loadVisits(): SavedVisit[] {
  try {
    return readVisits();
  } catch {
    return [];
  }
}

/** Re-read under the lock so a stale tab cannot replace a newer visit history. */
export async function updateVisits(change: ((visits: SavedVisit[]) => SavedVisit[]) | 'clear'): Promise<SavedVisit[]> {
  const write = () => {
    const next = change === 'clear' ? [] : change(readVisits());
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  };
  return navigator.locks ? navigator.locks.request(KEY, write) : write();
}

/** Flagged first, then newest first. */
export function sortVisits(v: SavedVisit[]): SavedVisit[] {
  return [...v].sort((a, b) => {
    const fa = a.flags.length > 0 ? 1 : 0;
    const fb = b.flags.length > 0 ? 1 : 0;
    if (fa !== fb) return fb - fa;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function newId(): string {
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
