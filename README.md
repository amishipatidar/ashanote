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
npm test                  # 38 Vitest unit & end-to-end dialog flow tests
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

- **Unit & End-to-End Flow Tests (`npm test`):** **38 / 38 passed** across 4 test suites (`nlu`, `dangerRules`, `export`, and `VisitFlow`).
- **Parser Evaluation (`npm run eval`):** **45 / 45 (100%)** on [`eval/sentences.json`](eval/sentences.json) (including 15 off-script cases), logged in [`eval/RESULTS.md`](eval/RESULTS.md).
- **Independent Test Harness (`npm run eval:independent`):** [`eval/independent.json`](eval/independent.json) is separated from self-authored cases to report external field-test results honestly.
- **Important scope note:** `38/38` and `45/45` test the deterministic parser and dialog logic on text inputs. They do **not** measure live speech recognition accuracy in noisy village homes.

### Language Support & Testing Status
| Language | UI & Spoken Prompts | Speech Recognition & TTS | Status |
|---|---|---|---|
| **English (`en-IN`)** | Translated & tested | Sarvam STT + Web Speech | **Primary** |
| **Hindi (`hi-IN`)** | Translated & tested | Sarvam STT + Web Speech | **Supported** |
| **Marathi (`mr-IN`)** | Translated | Sarvam STT (`saaras:v3`) + Sarvam TTS (`bulbul:v3`) | **Experimental** |
| **Tamil (`ta-IN`)** | Translated | Sarvam STT (`saaras:v3`) + Sarvam TTS (`bulbul:v3`) | **Experimental** |

---

## Official Danger-Sign Sources

Every rule in [`src/safety/dangerRules.ts`](src/safety/dangerRules.ts) cites its Government of India source (details in [`docs/danger-signs.md`](docs/danger-signs.md)):
- **Pregnant woman:** *Mother and Child Protection (MCP) Card* (MoHFW & MoWCD, 2018 edition)
- **Newborn (0 to 28 days):** *Home Based Newborn Care (HBNC) Operational Guidelines (Revised 2014)* (MoHFW / NHM)
- **Child (2 months to 5 years):** *IMNCI General Danger Signs* (MoHFW adaptation of WHO IMCI)
- **Elder / Other:** Intentionally **no checklist** (record only), as no equivalent official ASHA danger-sign list was found.

---

## Honest Limitations & Roadmap
- **Internet dependency for cloud speech:** Sarvam STT/TTS and Web Speech require internet. Visits save locally on-device; post-hackathon roadmap adds an offline IndexedDB audio queue and on-device Indic STT.
- **No field test yet:** Real-world testing with ASHA workers and clinician review of the danger-sign list are required before any clinical use.
- **Local storage & future doctor connect:** Visits are stored locally in `localStorage` ([`src/store/visits.ts`](src/store/visits.ts)). Next phase adds direct doctor-patient connect so flagged referrals route straight to an ANM or PHC doctor for follow-up.
