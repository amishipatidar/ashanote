/**
 * Isolated Sarvam STT check (`saaras:v4`, `mode: codemix`).
 * Sends 10 test audio clips through the server-side proxy (`server/sarvam-proxy.mjs`)
 * and evaluates the returned transcripts with our deterministic parser.
 *
 * Usage:
 *   1. Add SARVAM_API_KEY=your_key to `.env` (never committed).
 *   2. Place 10 `.wav` clips in `scripts/audio/S01.wav..S10.wav` (or on macOS this script
 *      synthesizes English/romanized `.wav` test clips via `say` if missing).
 *   3. Run: npx tsx scripts/sarvam-check.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDotEnv, transcribeWithSarvam } from '../server/sarvam-proxy.mjs';
import { extract } from '../src/nlu/extract';
import { evaluateDanger } from '../src/safety/dangerRules';

loadDotEnv();

const CASES = [
  { id: 'S02', text: 'Sunita ko saatwa mahina hai, aaj pair mein sujan aur sar dard bata rahi thi', wantDanger: true },
  { id: 'S03', text: 'Kamla ko paanchva mahina hai, umar 28 saal, halka bukhar hai kal se', wantDanger: false },
  { id: 'S04', text: 'Rekha ka bachcha 6 din ka hai, doodh nahi pee raha aur sust hai', wantDanger: true },
  { id: 'S06', text: 'Raju 2 saal ka hai, do din se dast aur baar baar ulti, kuch bhi nahi pee raha', wantDanger: true },
  { id: 'S07', text: 'Geeta dadi ko teen din se khansi aur kamzori hai', wantDanger: false },
  { id: 'S08', text: 'Visited Priya today, she is 6 months pregnant and has bleeding since morning', wantDanger: true },
  { id: 'S31', text: 'My neighbor Sita is in her 8th month of pregnancy and her legs are swollen', wantDanger: true },
  { id: 'S32', text: 'Visited a 65 year old man with chest pain and short of breath since 3 days', wantDanger: false },
  { id: 'S33', text: 'Priya has a 4-day-old baby who is not eating and feels very cold', wantDanger: true },
  { id: 'S35', text: 'Kavita is 7 months pregnant and her head is hurting badly', wantDanger: true },
];

if (!process.env.SARVAM_API_KEY) {
  console.log('SARVAM_API_KEY is not set in .env. Add it to .env (never committed) and re-run `npx tsx scripts/sarvam-check.mjs`.');
  process.exit(0);
}

const audioDir = join(process.cwd(), 'scripts', 'audio');
mkdirSync(audioDir, { recursive: true });

let passed = 0;
for (const c of CASES) {
  const wav = join(audioDir, `${c.id}.wav`);
  if (!existsSync(wav)) {
    execFileSync('say', ['-o', wav, '--data-format=LEI16@16000', c.text]);
  }
  const buf = readFileSync(wav);
  const t0 = Date.now();
  const res = await transcribeWithSarvam(buf, `${c.id}.wav`, { model: 'saaras:v4', mode: 'codemix' });
  const ms = Date.now() - t0;
  const transcript = res.transcript ?? '';
  const rec = extract(transcript);
  const danger = evaluateDanger(rec).length > 0;
  const ok = danger === c.wantDanger;
  if (ok) passed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${c.id} (${ms}ms) | STT: "${transcript}" | cat=${rec.category.value} sym=[${rec.symptoms.join(',')}] danger=${danger}`);
}
console.log(`\nSarvam saaras:v4 check: ${passed}/${CASES.length} danger-classification matches`);
