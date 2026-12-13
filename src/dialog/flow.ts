/**
 * The voice conversation for one home visit, written as an explicit sequence of
 * steps. Voice and tap answers go through the same `listen()` so every step can be
 * answered either way.
 *
 *  promptVisit → listen → [retry once on noise] → [tap fallback after 2 failures]
 *  → extract → ask missing category → ask/confirm name → read back → yes / no+correction (loop)
 *  → confirm low-confidence danger signs → checklist → save → spoken outcome
 */
import { applyCorrection, classifyYesNo, editSpokenSymptoms, editField, fieldCommand } from '../nlu/corrections';
import { detectCategoryWords, extract, isMeaningful, parseNameAnswer } from '../nlu/extract';
import { normalize } from '../nlu/normalize';
import { emptyRecord, type Category, type Lang, type SymptomId, type VisitRecord } from '../nlu/types';
import { evaluateDanger, hasChecklist, type DangerFlag } from '../safety/dangerRules';
import { displaySymptoms, fieldLabel, summarize } from '../i18n/format';
import { langMeta, STRINGS, type Strings } from '../i18n/strings';
import type { Synth } from '../speech/synth';
import type { ListenResult, Recognizer } from '../speech/types';

/** Below this, treat the utterance as noise and ask again. */
export const VERY_LOW_CONFIDENCE = 0.35;
/** Below this, confirm any danger sign before alerting. */
export const CONFIRM_CONFIDENCE = 0.7;

export type Phase = 'idle' | 'speaking' | 'listening' | 'thinking' | 'manual' | 'choose-language' | 'saving' | 'unsaved' | 'fallback' | 'done' | 'unconfirmed' | 'error';
export type Expect = 'visit' | 'yesno' | 'correction' | 'fieldValue' | 'symptoms' | 'name' | 'category' | 'none';
export type Outcome = 'referral' | 'nomatch' | 'nochecklist';

export interface FlowState {
  phase: Phase;
  expect: Expect;
  assistant: string;
  transcript: string;
  interim: string;
  record: VisitRecord | null;
  flags: DangerFlag[];
  attempt: number;
  outcome: Outcome | null;
  error: string | null;
  lastConfidence: number;
  inFallback: boolean;
  visitLang: Lang;
  languageSource: 'preference' | 'detected' | 'chosen';
}

export const initialFlowState: FlowState = {
  phase: 'idle',
  expect: 'none',
  assistant: '',
  transcript: '',
  interim: '',
  record: null,
  flags: [],
  attempt: 0,
  outcome: null,
  error: null,
  lastConfidence: -1,
  inFallback: false,
  visitLang: 'en',
  languageSource: 'preference',
};

export interface FallbackInput {
  category: Category;
  symptoms: SymptomId[];
  name: string | null;
}

export interface FlowDeps {
  recognizer: Recognizer;
  synth: Synth;
  lang: Lang;
  onChange: (s: FlowState) => void;
  onSave: (record: VisitRecord, flags: DangerFlag[], lang: Lang) => void | Promise<void>;
  enrichRecord?: (transcript: string, base: VisitRecord) => Promise<VisitRecord>;
}

class Cancelled extends Error {}
class Unconfirmed extends Error {}

type Reply = ListenResult & { selectedSymptoms?: SymptomId[] };

export class VisitFlow {
  private s: FlowState = { ...initialFlowState };
  private cancelled = false;
  private tapResolver: ((r: Reply) => void) | null = null;
  private fallbackResolver: ((f: FallbackInput) => void) | null = null;
  private manualReplies = false;
  private symptomsEdited = false;
  private retryResolver: (() => void) | null = null;
  private languageResolver: (() => void) | null = null;
  private languageRevision = 0;

  constructor(private deps: FlowDeps) {
    this.s.visitLang = deps.lang;
  }

  private get t() { return STRINGS[this.s.visitLang]; }
  private get bcp47() { return langMeta(this.s.visitLang).bcp47; }

  chooseLanguage(lang: Lang) {
    if (this.cancelled || this.s.outcome) return;
    if (this.s.phase !== 'choose-language' && lang === this.s.visitLang) return;
    this.languageRevision++;
    this.set({
      visitLang: lang,
      languageSource: 'chosen',
      phase: this.s.phase === 'choose-language' ? 'thinking' : this.s.phase,
    });
    this.languageResolver?.();
    this.tapResolver?.({ status: 'aborted', transcript: '', confidence: -1 });
  }

  private async useDetectedLanguage(lang: Lang | null) {
    if (lang) {
      this.set({ visitLang: lang, languageSource: 'detected' });
      return;
    }
    await this.say(this.t.chooseVisitLanguage);
    await new Promise<void>(resolve => {
      this.languageResolver = resolve;
      this.set({ phase: 'choose-language' });
    });
    this.languageResolver = null;
    this.guard();
  }

  private async ask(prompt: (t: Strings) => string, expect: Expect): Promise<Reply> {
    for (;;) {
      const revision = this.languageRevision;
      await this.say(prompt(this.t));
      if (revision !== this.languageRevision) continue;
      const reply = await this.listen(expect);
      if (revision === this.languageRevision) return reply;
    }
  }

  get state(): FlowState {
    return this.s;
  }

  private set(p: Partial<FlowState>) {
    this.s = { ...this.s, ...p };
    this.deps.onChange(this.s);
  }

  private guard() {
    if (this.cancelled) throw new Cancelled();
  }

  private async say(text: string) {
    this.guard();
    this.set({ phase: 'speaking', assistant: text, expect: 'none' });
    await this.deps.synth.speak(text, this.bcp47);
    this.guard();
  }

  private listen(expect: Expect, continuous = false): Promise<Reply> {
    this.guard();
    return new Promise<Reply>((resolve) => {
      let settled = false;
      const fin = (r: Reply) => {
        if (settled) return;
        settled = true;
        this.tapResolver = null;
        resolve(r);
      };
      this.tapResolver = (r) => {
        fin(r);
        this.deps.recognizer.abort();
      };
      if (this.manualReplies) {
        this.set({ phase: 'manual', expect, interim: '' });
        return;
      }
      this.set({ phase: 'listening', expect, interim: '' });
      if (settled) return;
      const received = (r: ListenResult) => {
        if (settled || this.cancelled || this.s.phase === 'manual') return;
        if (this.s.record && ['network', 'denied', 'unsupported', 'error'].includes(r.status)) {
          this.manualReplies = true;
          this.set({ phase: 'manual', interim: '' });
          return;
        }
        fin(r);
      };
      this.deps.recognizer.listen({
        lang: this.bcp47,
        continuous,
        maxMs: continuous ? 60000 : 8000,
        silenceMs: continuous ? 2500 : 1200,
        onInterim: (text) => { if (!settled && !this.cancelled) this.set({ interim: text }); },
      }).then(received, () => received({ status: 'error', transcript: '', confidence: -1 }));
    }).then((r) => {
      this.guard();
      this.set({ phase: 'thinking', expect: 'none', interim: '', transcript: r.transcript || this.s.transcript, lastConfidence: r.confidence });
      return r;
    });
  }

  /** Answer the current question by tapping (same path as voice). */
  tap(text: string) {
    this.tapResolver?.({ status: 'ok', transcript: text, confidence: 1, viaTap: true });
  }

  pauseForInput() {
    if (this.s.phase !== 'listening') return;
    this.set({ phase: 'manual' });
    this.deps.recognizer.abort();
  }

  submitSymptoms(selectedSymptoms: SymptomId[]) {
    if (this.s.expect === 'symptoms') {
      this.tapResolver?.({ status: 'ok', transcript: '', confidence: 1, viaTap: true, selectedSymptoms });
    }
  }

  /** "Done speaking" button. */
  stopListening() {
    this.deps.recognizer.stop();
  }

  cancel() {
    this.cancelled = true;
    this.languageResolver?.();
    this.retryResolver?.();
    this.deps.synth.cancel();
    this.deps.recognizer.abort();
    this.tapResolver?.({ status: 'aborted', transcript: '', confidence: -1 });
  }

  retrySave() {
    this.retryResolver?.();
  }

  submitFallback(input: FallbackInput) {
    this.fallbackResolver?.(input);
  }

  /** Voice capture of the name from the tap-fallback screen. */
  async captureName(): Promise<string | null> {
    const r = await this.listen('name');
    this.set({ phase: 'fallback' });
    return r.status === 'ok' ? parseNameAnswer(r.transcript) : null;
  }

  async run(): Promise<void> {
    try {
      // 1. Main note, with one retry, then tap fallback.
      let rec: VisitRecord | null = null;
      let prompt = this.t.promptVisit;
      let heardWithoutDetails = false;
      let fallbackTranscript: string | undefined;
      for (let attempt = 1; attempt <= 2 && !rec; attempt++) {
        this.set({ attempt });
        await this.say(prompt);
        const r = await this.listen('visit', true);
        heardWithoutDetails = false;
        if (r.status === 'unsupported' || r.status === 'denied' || r.status === 'network') {
          this.set({
            error: r.status === 'denied' ? this.t.micDenied : r.status === 'network' ? this.t.speechNetworkError : this.t.unsupported,
          });
          break;
        }
        const tooUnsure = r.confidence >= 0 && r.confidence < VERY_LOW_CONFIDENCE;
        if (r.status === 'ok' && r.transcript.trim() && !tooUnsure) {
          this.set({ phase: 'thinking' });
          if (r.detectedLanguage !== undefined && this.s.languageSource === 'preference') {
            await this.useDetectedLanguage(r.detectedLanguage);
            this.guard();
          }
          let candidate = extract(r.transcript, r.confidence);
          if (this.deps.enrichRecord && (!candidate.category.value || !candidate.symptoms.length || !candidate.name.value)) {
            candidate = await this.deps.enrichRecord(r.transcript, candidate);
          }
          if (isMeaningful(candidate)) rec = candidate;
          else {
            heardWithoutDetails = true;
            if (r.detectedLanguage !== undefined) fallbackTranscript = r.transcript;
            if (r.detectedLanguage === null) break;
          }
        }
        prompt = heardWithoutDetails ? this.t.noVisitDetails : this.t.noiseRetry;
      }

      if (!rec) {
        await this.say(heardWithoutDetails ? `${this.t.noVisitDetails} ${this.t.fallbackIntro}` : this.t.fallbackIntro);
        rec = await this.fallback(fallbackTranscript);
        return await this.finish(rec);
      }
      this.set({ record: rec });

      // 2. One short follow-up for a missing category.
      if (!rec.category.value) {
        const r = await this.ask(t => t.askCategory, 'category');
        const c = detectCategoryWords(normalize(r.transcript).text);
        rec = { ...rec, category: { value: c ?? 'other', confidence: c ? 0.95 : 0.3 } };
        this.set({ record: rec });
      }

      // 3. Name: ask if missing; confirm if unsure. Never auto-correct.
      if (!rec.name.value) {
        const r = await this.ask(t => t.askName, 'name');
        const nm = parseNameAnswer(r.transcript);
        if (nm) rec = { ...rec, name: { value: nm, confidence: 0.9 } };
        this.set({ record: rec });
      } else if (rec.name.confidence < 0.7) {
        const name = rec.name.value;
        const yn = classifyYesNo((await this.ask(t => t.confirmName(name), 'yesno')).transcript);
        if (yn.intent !== 'yes') {
          const nm = parseNameAnswer((await this.ask(t => t.askName, 'name')).transcript);
          rec = { ...rec, name: { value: nm, confidence: nm ? 0.9 : 0 } };
        } else {
          rec = { ...rec, name: { ...rec.name, confidence: 0.95 } };
        }
        this.set({ record: rec });
      }

      await this.reviewAndSave(rec);
    } catch (e) {
      this.fail(e);
    }
  }

  private fail(e: unknown) {
    if (e instanceof Cancelled) return;
    this.set({ phase: e instanceof Unconfirmed ? 'unconfirmed' : 'error', expect: 'none',
      assistant: '', error: e instanceof Error ? e.message : String(e) });
  }

  resumeReview() {
    if (this.s.phase !== 'unconfirmed' || !this.s.record) return;
    this.manualReplies = true;
    this.set({ phase: 'thinking', error: null });
    void this.reviewAndSave(this.s.record).catch(e => this.fail(e));
  }

  private async reviewAndSave(rec: VisitRecord) {
    // 4. Read back; accept yes, or a spoken correction. Up to 4 rounds.
    let confirmed = false;
    for (let round = 0; round < 4; round++) {
      const record = rec;
      const r = await this.ask(t => {
        const emptyList = this.symptomsEdited && !record.symptoms.length ? ` ${t.noSymptoms}.` : '';
        return `${summarize(record, t)}${emptyList} ${t.sahiHai}`;
      }, 'yesno');
      const yn = classifyYesNo(r.transcript);
      if (yn.intent === 'yes') {
        confirmed = true;
        break;
      }

      const inline = yn.intent === 'no' && fieldCommand(yn.remainder) ? yn.remainder : r.transcript;
      let revised = await this.correctRecord(rec, { ...r, transcript: inline });
      if (!revised && yn.intent === 'no') {
        let misses = 0;
        while (!revised) {
          const answer = await this.ask(t => misses ? `${t.didntUnderstand} ${t.askCorrection}` : t.askCorrection, 'correction');
          revised = await this.correctRecord(rec, answer);
          if (!revised && ++misses >= 4) throw new Unconfirmed(this.t.notConfirmed);
          if (!revised && !answer.transcript.trim()) this.manualReplies = true;
        }
      }
      if (revised) {
        rec = revised;
        this.set({ record: rec });
      } else {
        await this.say(`${this.t.didntUnderstand} ${this.t.sayYesNo}`);
      }
    }

    if (!confirmed) throw new Unconfirmed(this.t.notConfirmed);

    // 5. Danger signs heard with low confidence are confirmed one by one.
    rec = await this.confirmUnsureDangerSigns(rec);
    await this.finish(rec);
  }

  private async correctRecord(rec: VisitRecord, reply: Reply): Promise<VisitRecord | null> {
    const words = normalize(reply.transcript).text;
    const explicitSymptoms = /^(?:no symptoms?|replace .+ with .+)$/.test(words);
    const command = explicitSymptoms ? { field: 'symptoms' as const, value: words } : fieldCommand(reply.transcript);
    if (!command) {
      const res = applyCorrection(rec, reply.transcript);
      return res.changed.length ? res.record : null;
    }
    const { field, value } = command;
    let answer: Reply | undefined = value ? { ...reply, transcript: value } : undefined;
    for (;;) {
      if (!answer) {
        answer = await this.ask(
          t => field === 'symptoms' ? t.editSymptoms : t.editValue(fieldLabel(t, field)),
          field === 'symptoms' ? 'symptoms' : field === 'category' ? 'category' : 'fieldValue',
        );
      }
      if (field === 'symptoms') {
        const symptoms = answer.selectedSymptoms ?? editSpokenSymptoms(rec.symptoms, answer.transcript);
        if (symptoms !== null) {
          this.symptomsEdited = true;
          return { ...rec, symptoms, symptomConfidence: answer.selectedSymptoms ? 1 : Math.min(rec.symptomConfidence, answer.confidence) };
        }
      } else {
        const revised = editField(rec, field, answer.transcript);
        if (revised) return revised;
      }
      this.manualReplies = true;
      answer = undefined;
    }
  }

  private async confirmUnsureDangerSigns(rec: VisitRecord): Promise<VisitRecord> {
    if (rec.symptomConfidence >= CONFIRM_CONFIDENCE) return rec;
    const flags = evaluateDanger(rec);
    const symptoms = [...new Set(flags.map((f) => f.symptom))];
    let out = rec;
    for (const s of symptoms) {
      const yn = classifyYesNo((await this.ask(t => t.confirmSymptom(t.symptoms[s]), 'yesno')).transcript);
      if (yn.intent === 'unknown') throw new Unconfirmed(this.t.notConfirmed);
      if (yn.intent === 'no') out = { ...out, symptoms: out.symptoms.filter((x) => x !== s) };
      this.set({ record: out });
    }
    return { ...out, symptomConfidence: 1 };
  }

  private fallback(transcript?: string): Promise<VisitRecord> {
    return new Promise((resolve) => {
      this.fallbackResolver = (f) => {
        this.fallbackResolver = null;
        this.set({ inFallback: false });
        const rec = emptyRecord(transcript ?? '(tap input)');
        rec.category = { value: f.category, confidence: 1 };
        rec.symptoms = f.symptoms;
        rec.name = { value: f.name, confidence: f.name ? 0.9 : 0 };
        resolve(rec);
      };
      this.set({ phase: 'fallback', expect: 'none', inFallback: true });
    });
  }

  private async finish(rec: VisitRecord) {
    const t = this.t;
    if (!rec.category.value) rec = { ...rec, category: { value: 'other', confidence: 0.3 } };
    const flags = evaluateDanger(rec);
    const outcome: Outcome = flags.length ? 'referral' : hasChecklist(rec.category.value) ? 'nomatch' : 'nochecklist';
    const final: VisitRecord = { ...rec, followUp: flags.length ? t.referFollowUp : rec.followUp };
    const captureError = this.s.error;
    for (;;) {
      this.guard();
      this.set({ phase: 'saving', expect: 'none', record: final, assistant: '', error: captureError });
      try {
        await this.deps.onSave(final, flags, this.s.visitLang);
        break;
      } catch {
        this.guard();
        await new Promise<void>((resolve) => {
          this.retryResolver = resolve;
          this.set({ phase: 'unsaved', error: t.saveFailed });
        });
        this.retryResolver = null;
      }
    }
    this.guard();
    this.set({ record: final, flags, outcome });
    const reasons = [...new Set(displaySymptoms(flags.map((f) => f.symptom)))].map((s) => t.symptoms[s]).join(', ');
    const msg = outcome === 'referral' ? t.referral(reasons) : outcome === 'nomatch' ? t.savedNoMatch : t.savedNoChecklist;
    await this.say(msg);
    this.set({ phase: 'done', expect: 'none' });
  }
}
