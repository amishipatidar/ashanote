# AshaNote

A voice-first home-visit recorder for India's frontline **ASHA** (Accredited Social Health Activist) workers.
Built for the **Scaler x Wispr Flow "India Runs on Voice"** hackathon (Healthcare Access track).

> **Safety notice:** AshaNote **does not diagnose** and **never recommends medicines**. It organises what the worker spoke, matches reported symptoms against published Government of India checklists, and leaves all clinical decisions to the ASHA, ANM, and doctor. It has **not** been clinically validated.

---

## Quick Start

### Option 1: Local Node + Sarvam Speech Proxy (Recommended for Finale)
```bash
npm install
cp .env.example .env   # Add SARVAM_API_KEY in .env (never committed)
npm run dev:sarvam     # Starts server/sarvam-proxy.mjs on http://127.0.0.1:8787
npm run dev            # Starts Vite app on http://localhost:5173
```
*(Without `SARVAM_API_KEY`, the app runs using the browser Web Speech API in Chrome/Safari, or switches to labelled **Demo Mode** in unsupported browsers like Brave or Firefox.)*

### Option 2: Docker Compose (No `.env` Required)
```bash
docker compose up --build
```
Open **http://localhost:8080** in Google Chrome or Safari.

### Tests, Evaluation & Build
```bash
npm run typecheck         # TypeScript check
npm test                  # Vitest unit, speech endpoint, and dialog flow tests
npm run eval              # 45-sentence parser evaluation (writes eval/RESULTS.md)
npm run eval:independent  # Separate harness for eval/independent.json
npm run build             # TypeScript check + production bundle
```

---

## How the Core Voice Flow Works
1. **Speak freely:** Tap the mic once. AshaNote prompts aloud and listens in Hindi, English, Hinglish, Marathi, or Tamil.
2. **Off-script NLU & extraction:** The deterministic parser ([`src/nlu/`](src/nlu/)) extracts `name`, `category` (`pregnant`, `newborn`, `child`, `elder`), `symptoms`, `duration`, and `age / pregnancy month` even from out-of-order speech, negations, and false positives (e.g. `"BP normal"`).
3. **One short follow-up & voice correction:** If category or name is missing, the app asks one targeted question. Supports spoken read-back and single-field corrections (e.g. `"actually month 8"`, `"remove headache"`).
4. **Deterministic danger check:** Confirmed symptoms matching official MoHFW checklists trigger an urgent referral banner citing the source. An optional **Gemini fallback** ([`src/nlu/llmFallback.ts`](src/nlu/llmFallback.ts)) is **off by default** in Settings (with an explicit consent notice); danger-sign rules always run locally.
5. **2-retry tap fallback:** After 2 failed or noisy listening attempts, the app switches to large tap-to-choose buttons.
6. **Visit detail sheet & export:** Tap any visit card to inspect the full transcript, capture mode, rule trace, and **Local referral status** toggle, or export **CSV** and **RCH-style JSON**.

---

## Architecture

```mermaid
flowchart LR
  Mic["Mic / Web Audio Level"] --> SR["Recognizer (Sarvam STT Proxy | WebSpeech | Demo)"]
  SR --> Flow["VisitFlow Dialog Loop"]
  Flow --> NLU["Deterministic NLU (Off-script, Corrections, Optional Gemini Fallback)"]
  NLU --> Safety["Local MoHFW Danger Rules (MCP, HBNC, IMNCI)"]
  Safety --> UI["Mobile-First UI + Web Speech / Sarvam TTS"]
  UI --> Store["localStorage + Rule Trace + CSV / RCH-style JSON"]
```

---

## Verification & Evaluation Results

- **Unit & End-to-End Flow Tests (`npm test`):** **82 / 82 passed** across 6 suites covering extraction, danger signs, storage, exports, public speech endpoints, and the visit dialog.
- **Parser Evaluation (`npm run eval`):** **45 / 45 (100%)** on [`eval/sentences.json`](eval/sentences.json) (including 15 off-script cases), logged in [`eval/RESULTS.md`](eval/RESULTS.md).
- **Independent Test Harness (`npm run eval:independent`):** [`eval/independent.json`](eval/independent.json) is separated from self-authored cases to report external field-test results honestly.
- **Important scope note:** The 45-case evaluation exercises the deterministic parser on text inputs. Live speech recognition accuracy in noisy village homes still needs field testing.

### Automatic visit language

With the Sarvam proxy running and enabled, the first spoken note selects the visit’s read-back language. The worker can change it in the visit without changing the workspace language. Short notes (fewer than three words), missing or low language confidence (below 0.8), and unsupported languages prompt a one-time choice. Browser speech uses the selected workspace language. To try a simulated detection without an API key, enable **Settings → Demo Mode**, select **7 · Automatic visit language**, then start a **New visit**.

After rejecting a read-back, say a field such as “gender” or “symptoms,” then give the replacement. You can also say “change the gender to female,” type the correction, or tap a field. Gender is recorded only when explicitly supplied as a correction. The changed note is read back before it can be saved.

### Public speech on Vercel

On Vercel, `api/stt.js` and `api/tts.js` call Sarvam for live transcription and read-back. Before setting `SARVAM_API_KEY` as a sensitive production environment variable, publish a project firewall rule limiting POST requests by IP (20 per 60 seconds on the live site). The two endpoints share this allowance. Audio uploads are limited to 2 MiB and read-back text to 1,200 characters. A visit can still be reviewed using the tap controls if speech is unavailable.

### Language Support & Testing Status

| Language | UI & spoken prompts | Parser coverage | Speech recognition & read-back | Status |
|---|---|---|---|---|
| English (`en-IN`) | Translated and tested | Tested | Sarvam or browser speech | Primary |
| Hindi (`hi-IN`) | Translated and tested | Devanagari and Hinglish | Sarvam or browser speech | Supported |
| Marathi (`mr-IN`) | Translated | Eval case S13 | Sarvam STT (`saaras:v4`) and TTS (`bulbul:v3`) | Experimental |
| Tamil (`ta-IN`) | Translated | Eval case S14 | Sarvam STT (`saaras:v4`) and TTS (`bulbul:v3`) | Experimental |

---

## Official Danger-Sign Sources

Every rule in [`src/safety/dangerRules.ts`](src/safety/dangerRules.ts) cites its Government of India source (details in [`docs/danger-signs.md`](docs/danger-signs.md)):
- **Pregnant woman:** *Mother and Child Protection (MCP) Card* (MoHFW & MoWCD, 2018 edition)
- **Newborn (0 to 28 days):** *Home Based Newborn Care (HBNC) Operational Guidelines (Revised 2014)* (MoHFW / NHM)
- **Child (2 months to 5 years):** *IMNCI General Danger Signs* (MoHFW adaptation of WHO IMCI)
- **Elder / Other:** Intentionally **no checklist** (record only), as no equivalent official ASHA danger-sign list was found.

---

## Honest Limitations & Roadmap

- **Cloud speech.** Live cloud transcription requires internet. Sarvam receives the recorded clip when enabled and may synthesize read-back. Browser speech and caption availability depend on the browser and installed voices. The roadmap includes an offline IndexedDB audio queue and on-device Indic speech recognition.
- **Field testing.** Real-world testing with ASHA workers and clinician review of the danger-sign list are required before clinical use.
- **Storage and referrals.** Visits are stored locally in browser localStorage. The planned doctor-patient connection would route flagged referrals to an ANM or PHC doctor for follow-up. [Visit storage](src/store/visits.ts)
