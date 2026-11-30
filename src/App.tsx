import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initialFlowState, VisitFlow, type FlowState } from './dialog/flow';
import { LANGS, langMeta, STRINGS } from './i18n/strings';
import type { Category, Lang } from './nlu/types';
import { DEMO_SCENARIOS, DemoRecognizer, demoScenarioForLang } from './speech/demo';
import { useMicLevel } from './speech/micLevel';
import { BrowserSynth } from './speech/synth';
import { isBraveBrowser, isLiveSpeechSupported, WebSpeechRecognizer } from './speech/webSpeech';
import { downloadText, visitsToCsv, visitsToRchJson } from './store/export';
import { clearVisits, loadVisits, newId, persistVisits, sortVisits, type SavedVisit } from './store/visits';
import { BigButton, DangerBanner, DemoBanner, IconSettings, MicButton, ModeBadge, Notice, Sheet, SourcesList, VisitCard } from './components/ui';
import { TapFallback } from './components/TapFallback';

interface Settings {
  lang: Lang;
  demo: boolean;
  scenarioId: string;
}

const SETTINGS_KEY = 'ashanote:settings:v1';

function loadSettings(): Settings {
  const defaults: Settings = {
    lang: 'en',
    demo: import.meta.env.VITE_DEFAULT_DEMO_MODE === 'true' || !isLiveSpeechSupported(),
    scenarioId: DEMO_SCENARIOS[0].id,
  };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [visits, setVisits] = useState<SavedVisit[]>(loadVisits);
  const [flowState, setFlowState] = useState<FlowState | null>(null);
  const [sheet, setSheet] = useState<'settings' | 'sources' | null>(null);
  const [customText, setCustomText] = useState('');
  const [brave, setBrave] = useState(false);
  const flowRef = useRef<VisitFlow | null>(null);
  const t = STRINGS[settings.lang];
  const liveSupported = useMemo(isLiveSpeechSupported, []);

  useEffect(() => {
    void isBraveBrowser().then((yes) => {
      if (!yes) return;
      setBrave(true);
      setSettings((s) => (s.demo ? s : { ...s, demo: true }));
    });
  }, []);

  useEffect(() => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)), [settings]);
  useEffect(() => persistVisits(visits), [visits]);
  useEffect(() => {
    document.documentElement.lang = settings.lang;
  }, [settings.lang]);

  const startVisit = useCallback(
    (overrideText?: string) => {
      flowRef.current?.cancel();
      const scenario = overrideText?.trim()
        ? { id: 'custom', title: 'Custom', description: '', steps: [{ text: overrideText.trim() }], waitAfterSteps: true }
        : demoScenarioForLang(settings.scenarioId, settings.lang);
      const flow = new VisitFlow({
        recognizer: settings.demo ? new DemoRecognizer(scenario, STRINGS[settings.lang].yes, STRINGS[settings.lang].no) : new WebSpeechRecognizer(),
        synth: new BrowserSynth(),
        lang: settings.lang,
        onChange: setFlowState,
        onSave: (record, flags) =>
          setVisits((v) => [{ id: newId(), createdAt: new Date().toISOString(), record, flags, lang: settings.lang, demo: settings.demo }, ...v]),
      });
      flowRef.current = flow;
      setFlowState({ ...initialFlowState });
      void flow.run();
    },
    [settings],
  );

  const closeFlow = useCallback(() => {
    flowRef.current?.cancel();
    flowRef.current = null;
    setFlowState(null);
  }, []);

  const sorted = useMemo(() => sortVisits(visits), [visits]);
  const meta = langMeta(settings.lang);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col border-x border-neutral-200 bg-neutral-50 text-neutral-900">
      <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-3.5">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-neutral-900">AshaNote</h1>
          <div className="text-xs text-neutral-500">{t.tagline}</div>
        </div>
        <div className="flex items-center gap-2">
          <ModeBadge demo={settings.demo} t={t} />
          <button
            aria-label={t.settings}
            onClick={() => setSheet('settings')}
            className="rounded-lg border border-neutral-200 p-2 text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-900"
          >
            <IconSettings className="h-4 w-4" />
          </button>
        </div>
      </header>
      {settings.demo && <DemoBanner t={t} />}
      {settings.demo && !flowState && (
        <div className="border-b border-neutral-200 bg-white px-4 py-1.5 text-center text-[11px] text-neutral-600">
          {brave
            ? 'Brave blocks browser speech recognition (use Chrome/Safari for Live Voice). Click the mic button below to start the demo, or type any sentence.'
            : 'Click the mic button below to start the demo, or type any sentence to test extraction, corrections & RCH export.'}
        </div>
      )}
      {meta.experimental && (
        <div className="border-b border-neutral-200 bg-neutral-100 px-4 py-1.5 text-center text-xs font-medium text-neutral-600">
          {meta.label} · {t.experimental}
        </div>
      )}

      <main className="flex flex-1 flex-col justify-between gap-6 p-5">
        {flowState ? (
          <FlowView
            state={flowState}
            flow={flowRef.current}
            t={t}
            settingsDemo={settings.demo}
            onSwitchToDemo={() => {
              flowRef.current?.cancel();
              flowRef.current = null;
              setFlowState(null);
              setSettings((s) => ({ ...s, demo: true }));
            }}
            onClose={closeFlow}
            onAgain={() => startVisit()}
          />
        ) : (
          <div className="space-y-6">
            {!settings.demo && !liveSupported && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">{t.unsupported}</div>
            )}
            <div className="py-4 text-center">
              <MicButton onClick={() => startVisit()} label={t.newVisit} />
              <p className="mt-3 text-sm text-neutral-500">{settings.demo ? 'Click the mic to start demo' : t.tapToSpeak}</p>
            </div>
            {settings.demo && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customText.trim()) return;
                  startVisit(customText);
                  setCustomText('');
                }}
                className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-2"
              >
                <input
                  type="text"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="Demo: type any test sentence…"
                  className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
                >
                  Run
                </button>
              </form>
            )}
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{t.todayVisits}</h2>
                  <span className="text-xs tabular-nums text-neutral-400">{sorted.length}</span>
                </div>
                {sorted.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => downloadText(`ashanote-visits-${new Date().toISOString().slice(0, 10)}.csv`, visitsToCsv(sorted), 'text/csv;charset=utf-8')}
                      className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                    >
                      CSV
                    </button>
                    <button
                      onClick={() => downloadText(`ashanote-rch-${new Date().toISOString().slice(0, 10)}.json`, visitsToRchJson(sorted), 'application/json')}
                      className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                    >
                      RCH JSON
                    </button>
                  </div>
                )}
              </div>
              {sorted.length === 0 && <p className="text-sm text-neutral-400">{t.noVisits}</p>}
              <div className="space-y-2.5">
                {sorted.map((v) => (
                  <div key={v.id} className="relative">
                    <VisitCard rec={v.record} flags={v.flags} t={t} compact />
                    <div className="mt-1 flex items-center justify-end gap-1.5 px-1 text-[11px] text-neutral-400">
                      {v.sample && <span className="rounded bg-neutral-200/70 px-1.5 py-0.5 font-medium text-neutral-600">{t.sample}</span>}
                      {v.demo && !v.sample && <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800">{t.demo}</span>}
                      <span className="tabular-nums">
                        {new Date(v.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
        <Notice t={t} onSources={() => setSheet('sources')} />
      </main>

      {sheet === 'settings' && (
        <Sheet title={t.settings} onClose={() => setSheet(null)} closeLabel={t.close}>
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">{t.language}</h3>
              <div className="grid grid-cols-2 gap-2">
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => setSettings((s) => ({ ...s, lang: l.code }))}
                    className={`rounded-xl border p-3 text-left text-sm font-medium transition ${
                      settings.lang === l.code ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                  >
                    <span>{l.label}</span>
                    {l.experimental && (
                      <span
                        className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] ${
                          settings.lang === l.code ? 'bg-neutral-700 text-neutral-200' : 'bg-neutral-100 text-neutral-500'
                        }`}
                      >
                        {t.experimental}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <label className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                <span className="text-sm font-medium text-neutral-900">{t.demoMode}</span>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-neutral-900"
                  checked={settings.demo}
                  onChange={(e) => setSettings((s) => ({ ...s, demo: e.target.checked }))}
                />
              </label>
              {!liveSupported && <p className="mt-1.5 text-xs text-red-700">{t.unsupported}</p>}
            </section>
            {settings.demo && (
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">{t.scenario}</h3>
                <div className="space-y-1.5">
                  {DEMO_SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      onClick={() => setSettings((s) => ({ ...s, scenarioId: sc.id }))}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        settings.scenarioId === sc.id ? 'border-neutral-900 bg-neutral-50' : 'border-neutral-200 bg-white hover:bg-neutral-50'
                      }`}
                    >
                      <div className="text-sm font-medium text-neutral-900">{sc.title}</div>
                      <div className="mt-0.5 text-xs text-neutral-500">{sc.description}</div>
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section>
              <BigButton
                tone="secondary"
                className="w-full"
                onClick={() => {
                  clearVisits();
                  setVisits([]);
                }}
              >
                {t.clearData}
              </BigButton>
            </section>
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">{t.sourcesLink}</h3>
              <SourcesList />
            </section>
          </div>
        </Sheet>
      )}
      {sheet === 'sources' && (
        <Sheet title={t.sourcesLink} onClose={() => setSheet(null)} closeLabel={t.close}>
          <SourcesList />
        </Sheet>
      )}
    </div>
  );
}

function FlowView({
  state,
  flow,
  t,
  settingsDemo,
  onSwitchToDemo,
  onClose,
  onAgain,
}: {
  state: FlowState;
  flow: VisitFlow | null;
  t: (typeof STRINGS)[Lang];
  settingsDemo: boolean;
  onSwitchToDemo: () => void;
  onClose: () => void;
  onAgain: () => void;
}) {
  const listening = state.phase === 'listening';
  const showFallback = state.inFallback && state.outcome === null;
  const statusText = listening ? t.listening : state.phase === 'speaking' ? t.speaking : state.phase === 'thinking' ? t.thinking : '';
  const cats: Category[] = ['pregnant', 'newborn', 'child', 'elder'];
  const [replyText, setReplyText] = useState('');

  return (
    <div className="space-y-4">
      {state.error && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">
          <div>{state.error}</div>
          {!settingsDemo && (
            <button
              onClick={onSwitchToDemo}
              className="rounded-lg border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-200"
            >
              {t.switchToDemo}
            </button>
          )}
        </div>
      )}

      {state.assistant && (
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{statusText || 'AshaNote'}</div>
          <div className="mt-1 text-lg font-medium leading-snug text-neutral-900">{state.assistant}</div>
        </div>
      )}

      {listening && !showFallback && (
        <ListeningCard label={t.listening} interim={state.interim} demo={settingsDemo} />
      )}

      {!listening && state.transcript && !showFallback && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-100/70 px-3.5 py-2.5 text-sm text-neutral-700">
          “{state.transcript}”
          {state.lastConfidence >= 0 && state.lastConfidence < 1 && (
            <span className="ml-2 text-xs text-neutral-400">({Math.round(state.lastConfidence * 100)}%)</span>
          )}
        </div>
      )}

      {showFallback && flow && (
        <TapFallback
          t={t}
          listening={listening}
          interim={state.interim}
          onSpeakName={() => flow.captureName()}
          onSubmit={(f) => flow.submitFallback(f)}
        />
      )}

      {state.outcome === 'referral' && <DangerBanner flags={state.flags} t={t} />}
      {state.record && !showFallback && <VisitCard rec={state.record} flags={state.outcome ? state.flags : []} t={t} />}

      {!showFallback && state.phase !== 'done' && (
        <div className="space-y-2 pt-1">
          {listening && state.expect === 'yesno' && (
            <div className="grid grid-cols-2 gap-2.5">
              <BigButton tone="yes" onClick={() => flow?.tap(t.yes)}>
                {t.yes}
              </BigButton>
              <BigButton tone="no" onClick={() => flow?.tap(t.no)}>
                {t.no}
              </BigButton>
            </div>
          )}
          {listening && state.expect === 'category' && (
            <div className="grid grid-cols-2 gap-2">
              {cats.map((c) => (
                <BigButton key={c} tone="secondary" onClick={() => flow?.tap(t.categories[c])}>
                  {t.categories[c]}
                </BigButton>
              ))}
            </div>
          )}
          {listening && state.expect === 'visit' && (
            <BigButton className="w-full" onClick={() => flow?.stopListening()}>
              {t.done}
            </BigButton>
          )}
          {listening && state.expect === 'name' && (
            <BigButton tone="secondary" className="w-full" onClick={() => flow?.tap('')}>
              {t.nameLater}
            </BigButton>
          )}
          {settingsDemo && listening && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!replyText.trim()) return;
                flow?.tap(replyText.trim());
                setReplyText('');
              }}
              className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-2"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Demo: type follow-up or correction…"
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
              <button type="submit" className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800">
                Send
              </button>
            </form>
          )}
          <button onClick={onClose} className="w-full py-2 text-center text-sm font-medium text-neutral-500 hover:text-neutral-800">
            {t.cancel}
          </button>
        </div>
      )}

      {state.phase === 'done' && (
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <BigButton onClick={onAgain}>{t.newVisit}</BigButton>
          <BigButton tone="secondary" onClick={onClose}>
            {t.home}
          </BigButton>
        </div>
      )}
    </div>
  );
}

function ListeningCard({ label, interim, demo }: { label: string; interim: string; demo: boolean }) {
  const levels = useMicLevel(true, demo, interim);
  return (
    <div className="rounded-xl border border-neutral-300 bg-white p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-600">
          <span className="h-2 w-2 rounded-full bg-red-600" />
          <span>{label}</span>
        </div>
        <div className="flex h-4 items-end gap-0.5" aria-hidden>
          {levels.map((v, i) => (
            <span
              key={i}
              className="w-1 rounded-full bg-neutral-900 transition-[height] duration-75"
              style={{ height: `${Math.round(v * 16)}px` }}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 min-h-10 text-base text-neutral-900">{interim || <span className="text-neutral-400">…</span>}</div>
    </div>
  );
}
