# AshaNote

A voice-first home-visit recorder for India's frontline **ASHA** (Accredited Social Health Activist) workers.
Built for the **Scaler x Wispr Flow "India Runs on Voice"** hackathon (Healthcare Access track).

> **Safety notice:** AshaNote **does not diagnose** and **never recommends medicines**. It organises what the worker spoke, matches reported symptoms against published Government of India checklists, and leaves all clinical decisions to the ASHA, ANM, and doctor. It has **not** been clinically validated.

---

## Quick Start (No `.env` or API Keys Required)

### Option 1: Docker Compose (recommended)
```bash
docker compose up --build
```
Open **http://localhost:8080** in **Google Chrome** (or Safari) for Live Voice.
No `.env` file and no secret keys are required. Optional settings are documented in [`.env.example`](.env.example).

*(Browsers that block or lack Web Speech recognition, such as Brave or Firefox, automatically switch to labelled **Demo Mode**, where you can run scripted scenarios or type custom test sentences and follow-ups.)*

### Option 2: Local Node
```bash
npm install
npm run dev
```
Open **http://localhost:5173** in Google Chrome or Safari.

### Tests, Evaluation & Build
```bash
npm test       # 24 Vitest unit & end-to-end dialog flow tests
npm run eval   # 30-sentence deterministic parser evaluation (writes eval/RESULTS.md)
npm run build  # TypeScript check + production bundle
```

---

## How the Core Voice Flow Works
1. **Speak freely:** Tap the mic once. AshaNote prompts aloud and listens for up to 60 seconds in English, Hindi, or code-mixed speech.
2. **Deterministic extraction:** The rule-based TypeScript parser extracts `name`, `category` (`pregnant`, `newborn`, `child`, `elder`), `symptoms`, `duration`, and `age / pregnancy month`.
3. **One short follow-up:** If category or name is missing or low-confidence, the app asks one targeted question. Names are never auto-corrected.
4. **Spoken read-back & voice correction:** Reads the summary aloud with numbers and accepts `"Yes"` / `"Haan"` or `"No"` / `"Nahi"` followed by a single-field spoken correction (for example, `"age 30 years"`).
5. **Low-confidence confirmation & danger check:** Danger signs from low-confidence speech are confirmed aloud before alerting. Confirmed signs matching official checklists trigger a referral banner citing the source.
6. **2-retry tap fallback:** After 2 failed or noisy listening attempts, the app switches to large tap-to-choose buttons.
7. **Export:** One-click **CSV** and structured **JSON** export from Today's Visits, designed to map to RCH-style fields.

### Live Mode vs. Demo Mode
- **LIVE:** Uses browser Web Speech API (`SpeechRecognition`) and `speechSynthesis`, with a live Web Audio amplitude meter (`AnalyserNode`).
- **DEMO MODE:** Clearly labelled with an amber banner and `DEMO` badges. Runs scripted scenarios or custom typed sentences and follow-ups through the exact same parser and dialog pipeline.

---

## Architecture

```mermaid
flowchart LR
  Mic["Mic / Web Audio Level"] --> SR["Recognizer (WebSpeech | Demo)"]
  SR --> Flow["VisitFlow Dialog Loop"]
  Flow --> NLU["Deterministic NLU (normalize, lexicon, extract, corrections)"]
  NLU --> Safety["MoHFW Danger Checklist (MCP, HBNC, IMNCI)"]
  Safety --> UI["Minimal Mobile UI + TTS Read-back"]
  UI --> Store["localStorage + CSV / RCH-style JSON Export"]
```

---

## Verification & Evaluation Results

- **Unit & End-to-End Flow Tests (`npm test`):** **24 / 24 passed** across 4 test suites (`nlu`, `dangerRules`, `export`, and `VisitFlow` end-to-end).
- **Parser Evaluation (`npm run eval`):** **30 / 30 (100%)** on [`eval/sentences.json`](eval/sentences.json), logged in [`eval/RESULTS.md`](eval/RESULTS.md).
- **Important scope note:** Both `24/24` and `30/30` are **self-authored tests of the deterministic parser and dialog logic** on text inputs. They do **not** measure live speech recognition accuracy in noisy field conditions.

### Automatic visit language

With the Sarvam proxy running and enabled, the first spoken note selects the visit’s read-back language. The worker can change it in the visit without changing the workspace language. Short notes (fewer than three words), missing or low language confidence (below 0.8), and unsupported languages prompt a one-time choice. Browser speech uses the selected workspace language. To try a simulated detection without an API key, enable **Settings → Demo Mode**, select **7 · Automatic visit language**, then start a **New visit**.

After rejecting a read-back, say a field such as “gender” or “symptoms,” then give the replacement. You can also say “change the gender to female,” type the correction, or tap a field. Gender is recorded only when explicitly supplied as a correction. The changed note is read back before it can be saved.

### Public speech on Vercel

On Vercel, `api/stt.js` and `api/tts.js` call Sarvam for live transcription and read-back. Before setting `SARVAM_API_KEY` as a sensitive production environment variable, publish a project firewall rule limiting POST requests by IP (20 per 60 seconds on the live site). The two endpoints share this allowance. Audio uploads are limited to 2 MiB and read-back text to 1,200 characters. A visit can still be reviewed using the tap controls if speech is unavailable.

### Language Support & Testing Status

| Language | UI & Spoken Prompts | Parser | Live Speech Recognition | Status |
|---|---|---|---|---|
| **English (`en-IN`)** | Tested | Tested | Tested in Chrome & Safari | **Primary** |
| **Hindi (`hi-IN`)** | Tested | Tested (Devanagari + Hinglish) | Tested in Chrome | **Supported** |
| **Marathi (`mr-IN`)** | Translated | 1 eval case (`S13`) | Not field-tested | **Experimental** |
| **Tamil (`ta-IN`)** | Translated | 1 eval case (`S14`) | Not field-tested | **Experimental** |

---

## Official Danger-Sign Sources

Every rule in [`src/safety/dangerRules.ts`](src/safety/dangerRules.ts) cites its Government of India source (details in [`docs/danger-signs.md`](docs/danger-signs.md)):
- **Pregnant woman:** *Mother and Child Protection (MCP) Card* (MoHFW & MoWCD, 2018 edition)
- **Newborn (0 to 28 days):** *Home Based Newborn Care (HBNC) Operational Guidelines (Revised 2014)* (MoHFW / NHM)
- **Child (2 months to 5 years):** *IMNCI General Danger Signs* (MoHFW adaptation of WHO IMCI)
- **Elder / Other:** Intentionally **no checklist** (record only), as no equivalent official ASHA danger-sign list was found.

---

## Honest Limitations
- **Third-party speech dependency:** Live transcription needs internet. When enabled, Sarvam receives the recorded clip and may synthesize read-back. Browser speech and live caption availability depend on the browser and installed voices.
- **No field test yet:** Real-world testing with ASHA workers and clinician review are required before any clinical use.
- **Local storage:** Visits are stored locally in browser `localStorage` ([`src/store/visits.ts`](src/store/visits.ts)) with no backend database.
