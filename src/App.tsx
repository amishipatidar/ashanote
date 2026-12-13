import { EDIT_FIELDS } from './nlu/corrections';
import { fieldLabel } from './i18n/format';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VisitFlow, type FlowState } from './dialog/flow';
import { LANGS, langMeta, STRINGS } from './i18n/strings';
import { SYMPTOM_IDS, type Category, type Lang, type SymptomId } from './nlu/types';
import { enrichWithGemini } from './nlu/llmFallback';
import { DEMO_SCENARIOS, DemoRecognizer, demoScenarioForLang } from './speech/demo';
import { useMicLevel } from './speech/micLevel';
import { BrowserSynth } from './speech/synth';
import { isBraveBrowser, isLiveSpeechSupported, WebSpeechRecognizer } from './speech/webSpeech';
import { isSarvamProxyReady, SarvamRecognizer } from './speech/sarvam';
import { downloadText, visitsToCsv, visitsToRchJson } from './store/export';
import { loadVisits, newId, updateVisits, sortVisits, type SavedVisit } from './store/visits';
import { hasChecklist, SOURCES } from './safety/dangerRules';
import { BigButton, DangerBanner, DemoBanner, IconSettings, MicButton, ModeBadge, Notice, Sheet, SourcesList, VisitCard } from './components/ui';
import { TapFallback, SymptomChoices } from './components/TapFallback';
import { LanguageSelect } from './components/LanguageSelect';

interface Settings {
  lang: Lang;
  demo: boolean;
  scenarioId: string;
  theme: 'light' | 'dark' | 'system';
  geminiKey?: string;
  useSarvam?: boolean;
}

const SETTINGS_KEY = 'ashanote:settings:v1';

function loadSettings(): Settings {
  const defaults: Settings = {
    lang: 'en',
    theme: 'system',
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
  const [storageError, setStorageError] = useState(false);
  const [sheet, setSheet] = useState<'settings' | 'sources' | null>(null);
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [visitFilter, setVisitFilter] = useState<'all' | 'flagged'>('all');
  const [customText, setCustomText] = useState('');
  const [brave, setBrave] = useState(false);
  const [sarvamReady, setSarvamReady] = useState(false);
  const [page, setPage] = useState<'home' | 'visits'>('home');
  const flowRef = useRef<VisitFlow | null>(null);
  const t = STRINGS[settings.lang];
  const liveSupported = useMemo(isLiveSpeechSupported, []);
  const sarvamActive = sarvamReady && (settings.useSarvam ?? true);

  useEffect(() => {
    void Promise.all([isSarvamProxyReady(), isBraveBrowser()]).then(([sarvamOk, isBrave]) => {
      setSarvamReady(sarvamOk);
      if (isBrave) {
        setBrave(true);
        if (!sarvamOk) setSettings((s) => (s.demo ? s : { ...s, demo: true }));
      }
      if (sarvamOk) {
        setSettings((s) => (s.useSarvam === undefined ? { ...s, useSarvam: true, demo: false } : s));
      }
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      setStorageError(true);
    }
  }, [settings]);

  async function editHistory(change: Parameters<typeof updateVisits>[0]) {
    try {
      setVisits(await updateVisits(change));
      setStorageError(false);
      return true;
    } catch {
      setStorageError(true);
      return false;
    }
  }
  useEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme = settings.theme === 'system'
        ? (preference.matches ? 'dark' : 'light') : settings.theme;
    };
    apply();
    preference.addEventListener('change', apply);
    return () => preference.removeEventListener('change', apply);
  }, [settings.theme]);
  useEffect(() => {
    document.documentElement.lang = settings.lang;
  }, [settings.lang]);

  const startVisit = useCallback(
    (overrideText?: string) => {
      flowRef.current?.cancel();
      const scenario = overrideText?.trim()
        ? { id: 'custom', title: 'Custom', description: '', steps: [{ text: overrideText.trim() }], waitAfterSteps: true }
        : demoScenarioForLang(settings.scenarioId, settings.lang);
      const id = newId();
      const flow = new VisitFlow({
        recognizer: settings.demo
          ? new DemoRecognizer(scenario, STRINGS[settings.lang].yes, STRINGS[settings.lang].no)
          : sarvamActive
            ? new SarvamRecognizer()
            : new WebSpeechRecognizer(),
        synth: new BrowserSynth(false, sarvamActive && !settings.demo),
        lang: settings.lang,
        onChange: setFlowState,
        onSave: async (record, flags, lang) => {
          const visit = { id, createdAt: new Date().toISOString(), record, flags, lang, demo: settings.demo };
          setVisits(await updateVisits((current) => [visit, ...current]));
        },
        enrichRecord: settings.geminiKey?.trim()
          ? (transcript, base) => enrichWithGemini(transcript, base, settings.geminiKey ?? '')
          : undefined,
      });
      flowRef.current = flow;
      setFlowState(flow.state);
      void flow.run();
    },
    [settings, sarvamActive],
  );

  const closeFlow = useCallback(() => {
    flowRef.current?.cancel();
    flowRef.current = null;
    setFlowState(null);
  }, []);

  const sorted = useMemo(() => sortVisits(visits), [visits]);
  const flaggedCount = useMemo(() => sorted.filter((v) => v.flags.length > 0).length, [sorted]);
  const visibleVisits = useMemo(
    () => (visitFilter === 'flagged' ? sorted.filter((v) => v.flags.length > 0) : sorted),
    [sorted, visitFilter],
  );
  const selectedVisit = useMemo(
    () => visits.find((v) => v.id === selectedVisitId) ?? null,
    [visits, selectedVisitId],
  );
  const meta = langMeta(settings.lang);

  const storageNotice = storageError && <p role="alert" className="text-sm text-red-800">{t.storageError}</p>;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(e) => { e.preventDefault(); closeFlow(); setPage('home'); }}>
          <span className="brand-mark" aria-hidden="true">✳</span><span>AshaNote<span className="brand-caption">{t.brandCaption}</span></span>
        </a>
        <div className="sidebar-label">{t.workspaceLabel}</div>
        <nav aria-label="Main navigation">
          <button className={`nav-item ${page === 'home' && !sheet ? 'selected' : ''}`} onClick={() => { closeFlow(); setPage('home'); }}><span aria-hidden="true">⌂</span>{t.home}</button>
          <button className={`nav-item ${page === 'visits' && !sheet ? 'selected' : ''}`} onClick={() => { closeFlow(); setPage('visits'); }}><span aria-hidden="true">▤</span>{t.visitHistory} <small>{visits.length}</small></button>
          <button className="nav-item" onClick={() => setSheet('sources')}><span aria-hidden="true">♡</span>{t.sourcesLink}</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="care-note"><span aria-hidden="true">✧</span><strong>{t.careTitle}</strong><p>{t.careSub}</p></div>
          <button className="nav-item" onClick={() => setSheet('settings')}><IconSettings />{t.settings}</button>
          <div className="theme-control" role="group" aria-label="Appearance">
            {(['light', 'dark', 'system'] as const).map((theme) => <button key={theme} aria-label={`${theme} theme`} aria-pressed={settings.theme === theme} onClick={() => setSettings((s) => ({ ...s, theme }))}>{theme === 'light' ? '☼' : theme === 'dark' ? '☾' : '◐'} <span>{theme}</span></button>)}
          </div>
          <div className="local-label"><span /> {t.savedOnDevice}</div>
        </div>
      </aside>
      <div className="workspace">
      <header className="topbar">
        <div>
          <div className="topbar-title">{flowState ? t.newVisit : page === 'visits' ? t.visitHistory : t.workspaceLabel}</div>
          <div className="text-xs text-neutral-500">{t.tagline}</div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSelect label={t.language} experimentalLabel={t.experimental} disabled={!!flowState} value={settings.lang} onChange={(lang) => setSettings((s) => ({ ...s, lang }))} />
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

      <main className="main-content">
        {!sheet && !selectedVisit && storageNotice}
        <div className="page-intro">
          <div><p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1>{flowState ? t.heroTitleFlow : page === 'visits' ? t.heroTitleVisits : t.heroTitleHome}</h1>
          <p>{flowState ? t.heroSubFlow : t.heroSubHome}</p></div>
          <span className="intro-flower" aria-hidden="true">✳</span>
        </div>
        {!flowState && !settings.demo && sarvamActive && <p className="mb-3 text-sm text-neutral-600">{t.cloudSpeechNotice}</p>}
        {flowState ? (
          <FlowView
            state={flowState}
            flow={flowRef.current}
            t={STRINGS[flowState.visitLang]}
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
            {!settings.demo && !liveSupported && !sarvamActive && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">{t.unsupported}</div>
            )}
            {page === 'home' && <>
            <section className="voice-hero">
              <div className="voice-copy"><span className="eyebrow">{t.heroEyebrow}</span><h2>{t.heroHeading1}<br /><em>{t.heroHeading2}</em></h2><p>{t.heroBody}</p>
              <div className="hero-language">{meta.label} <span>·</span> {settings.demo ? t.demoSession : t.voiceRecording}</div></div>
              <div className="voice-action"><div className="wave-decoration" aria-hidden="true">{[12,23,38,19,49,63,37,20,45,58,31,17,35,21,10].map((h,i) => <i key={i} style={{height:h}} />)}</div><MicButton onClick={() => startVisit()} label={t.newVisit} /><p>{settings.demo ? t.demoSession : t.tapToSpeak}</p></div>
            </section>
            <div className="steps-strip"><span><b>01</b> {t.step1}</span><span><b>02</b> {t.step2}</span><span><b>03</b> {t.step3}</span></div>
            </>}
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
                  aria-label="Demo visit description"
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
            <section className="visit-section">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{page === 'visits' ? t.allVisits : t.recentVisits}</h2>
                  {sorted.length > 0 && (
                    <div className="flex items-center gap-1 rounded-lg border border-neutral-200 bg-white p-0.5 text-[11px]">
                      <button
                        onClick={() => setVisitFilter('all')}
                        className={`rounded-md px-2 py-0.5 font-medium transition ${visitFilter === 'all' ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                      >
                        {t.allFilter} ({sorted.length})
                      </button>
                      <button
                        onClick={() => setVisitFilter('flagged')}
                        className={`rounded-md px-2 py-0.5 font-medium transition ${visitFilter === 'flagged' ? 'bg-red-700 text-white' : 'text-neutral-600 hover:text-neutral-900'}`}
                      >
                        {t.flaggedFilter} ({flaggedCount})
                      </button>
                    </div>
                  )}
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
              {visibleVisits.length === 0 && <div className="empty-visits"><span aria-hidden="true">▤</span><h3>A fresh page for your day.</h3><p>{t.noVisits}</p><button className="text-button" onClick={() => startVisit()}>{t.newVisit} →</button></div>}
              <div className="visit-grid">
                {visibleVisits.map((v) => (
                  <div
                    key={v.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedVisitId(v.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedVisitId(v.id);
                      }
                    }}
                    className="relative cursor-pointer transition hover:opacity-95"
                  >
                    <VisitCard rec={v.record} flags={v.flags} t={t} compact />
                    <div className="mt-1 flex items-center justify-end gap-1.5 px-1 text-[11px] text-neutral-400">
                      {v.referralStatus === 'referred' && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-800">{t.referredLabel}</span>
                      )}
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
      <footer className="app-footer"><span>AshaNote <span aria-hidden="true">✳</span></span><span>{t.footerNote}</span></footer>
      </div>

      {sheet === 'settings' && (
        <Sheet title={t.settings} onClose={() => setSheet(null)} closeLabel={t.close}>
          <div className="space-y-5">
            {storageNotice}
            <section><h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">Appearance</h3>
              <div className="theme-options" role="group" aria-label="Appearance">{(['light', 'dark', 'system'] as const).map((theme) => <button key={theme} aria-label={`${theme} theme`} aria-pressed={settings.theme === theme} onClick={() => setSettings((s) => ({ ...s, theme }))}><span className={`theme-swatch ${theme}`} /><span>{theme}</span></button>)}</div>
            </section>
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">{t.language}</h3>
              <div className="grid grid-cols-2 gap-2">
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    aria-pressed={settings.lang === l.code}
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
                  className="theme-switch"
                  checked={settings.demo}
                  onChange={(e) => setSettings((s) => ({ ...s, demo: e.target.checked }))}
                />
              </label>
              {!liveSupported && !sarvamActive && <p className="mt-1.5 text-xs text-red-700">{t.unsupported}</p>}
            </section>
            {settings.demo && (
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">{t.scenario}</h3>
                <div className="space-y-1.5">
                  {DEMO_SCENARIOS.map((sc) => (
                    <button
                      key={sc.id}
                      aria-pressed={settings.scenarioId === sc.id}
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
              <label className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 p-3.5">
                <div>
                  <div className="text-sm font-medium text-neutral-900">Sarvam AI (saaras:v4)</div>
                  <div className="text-[11px] text-neutral-500">
                    {sarvamReady ? 'Speech service connected' : 'Speech service unavailable — using browser speech'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-neutral-900"
                  disabled={!sarvamReady}
                  checked={sarvamActive}
                  onChange={(e) => setSettings((s) => ({ ...s, useSarvam: e.target.checked }))}
                />
              </label>
            </section>
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">AI extraction fallback (optional)</h3>
              <input
                type="password"
                value={settings.geminiKey ?? ''}
                onChange={(e) => setSettings((s) => ({ ...s, geminiKey: e.target.value }))}
                placeholder="Optional Gemini API key (off by default)"
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] leading-snug text-neutral-500">
                Off by default. Stored only in this browser. When a key is set, transcripts with missing fields are sent to Google Gemini to assist extraction; MoHFW danger-sign rules always run locally.
              </p>
            </section>
            <section>
              <BigButton
                tone="secondary"
                className="w-full"
                onClick={() => void editHistory('clear')}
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
      {selectedVisit && (
        <Sheet title="Local referral status" onClose={() => setSelectedVisitId(null)} closeLabel={t.close}>
          <div className="space-y-4">
            {storageNotice}
            <VisitCard rec={selectedVisit.record} flags={selectedVisit.flags} t={t} />
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700 space-y-1.5">
              <div className="flex justify-between">
                <span className="font-semibold text-neutral-500 uppercase tracking-wider">Capture mode</span>
                <span className="font-medium text-neutral-900">
                  {selectedVisit.sample ? 'Sample' : selectedVisit.demo ? 'Demo mode' : 'Live voice'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-neutral-500 uppercase tracking-wider">Recorded</span>
                <span className="tabular-nums text-neutral-700">
                  {new Date(selectedVisit.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">Spoken transcript</h3>
              <p className="rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-800">
                “{selectedVisit.record.transcript || '(tap input)'}”
              </p>
            </section>
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">MoHFW rule trace</h3>
              {selectedVisit.flags.length > 0 ? (
                <ul className="space-y-1.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  {selectedVisit.flags.map((f) => (
                    <li key={f.ruleId} className="flex justify-between gap-2">
                      <span className="font-medium">{f.sign}</span>
                      <span className="shrink-0 text-red-700">{SOURCES[f.source].short}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-600">
                  {hasChecklist(selectedVisit.record.category.value)
                    ? 'No danger sign matched in the official checklist.'
                    : 'No government ASHA checklist applied for this category.'}
                </p>
              )}
            </section>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <BigButton
                tone={selectedVisit.referralStatus === 'referred' ? 'secondary' : 'primary'}
                onClick={() =>
                  void editHistory((prev) =>
                    prev.map((item) =>
                      item.id === selectedVisit.id
                        ? { ...item, referralStatus: selectedVisit.referralStatus === 'referred' ? 'pending' : 'referred' }
                        : item,
                    ),
                  )
                }
              >
                {selectedVisit.referralStatus === 'referred' ? 'Mark pending' : 'Mark referred'}
              </BigButton>
              <BigButton
                tone="secondary"
                onClick={async () => {
                  if (await editHistory((prev) => prev.filter((item) => item.id !== selectedVisit.id))) setSelectedVisitId(null);
                }}
              >
                Delete visit
              </BigButton>
            </div>
          </div>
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
  const replying = listening || state.phase === 'manual';
  const showFallback = state.inFallback && state.outcome === null;
  const statusText = listening ? t.listening : state.phase === 'speaking' ? t.speaking : state.phase === 'thinking' ? t.thinking : '';
  const cats: Category[] = ['pregnant', 'newborn', 'child', 'elder', 'other'];
  const [replyText, setReplyText] = useState('');

  return (
    <div className="flow-panel space-y-4">
      {state.phase === 'choose-language' ? (
        <fieldset className="space-y-2">
          <legend className="font-medium">{t.visitLanguage}</legend>
          <div className="grid grid-cols-2 gap-2">
            {LANGS.map(lang => (
              <BigButton key={lang.code} tone="secondary" onClick={() => flow?.chooseLanguage(lang.code)}>
                <span lang={lang.code}>{lang.label}</span>
              </BigButton>
            ))}
          </div>
        </fieldset>
      ) : state.languageSource !== 'preference' && (
        <label className="flex items-center gap-3 text-sm font-medium">
          {state.languageSource === 'detected' ? t.detectedLanguage : t.visitLanguage}
          <select className="rounded-lg border p-2" value={state.visitLang}
            disabled={!!state.outcome || ['saving', 'unsaved', 'unconfirmed', 'error'].includes(state.phase)}
            onChange={event => flow?.chooseLanguage(event.target.value as Lang)}>
            {LANGS.map(lang => <option key={lang.code} value={lang.code} lang={lang.code}>{lang.label}</option>)}
          </select>
        </label>
      )}
      {state.error && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-900">
          <div role="alert">{state.error}</div>
          {!settingsDemo && !state.record && (
            <button
              onClick={onSwitchToDemo}
              className="rounded-lg border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-200"
            >
              {t.switchToDemo}
            </button>
          )}
        </div>
      )}

      {state.phase === 'manual' && <p role="status">{t.manualReply}</p>}
      {state.assistant && (
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">{statusText || 'AshaNote'}</div>
          <div lang={state.visitLang} className="mt-1 text-lg font-medium leading-snug text-neutral-900">{state.assistant}</div>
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
          {replying && state.expect === 'yesno' && (
            <div className="grid grid-cols-2 gap-2.5">
              <BigButton tone="yes" onClick={() => flow?.tap(t.yes)}>
                {t.yes}
              </BigButton>
              <BigButton tone="no" onClick={() => flow?.tap(t.no)}>
                {t.no}
              </BigButton>
            </div>
          )}
          {replying && state.expect === 'category' && (
            <div className="grid grid-cols-2 gap-2">
              {cats.map((c) => (
                <BigButton key={c} tone="secondary" onClick={() => flow?.tap(t.categories[c])}>
                  {t.categories[c]}
                </BigButton>
              ))}
            </div>
          )}
          {replying && state.expect === 'visit' && (
            <BigButton className="w-full" onClick={() => flow?.stopListening()}>
              {t.done}
            </BigButton>
          )}
          {replying && state.expect === 'name' && (
            <BigButton tone="secondary" className="w-full" onClick={() => flow?.tap('')}>
              {t.nameLater}
            </BigButton>
          )}
          {replying && state.expect === 'correction' && (
            <div className="grid grid-cols-2 gap-2">
              {EDIT_FIELDS.map(field => <BigButton key={field} tone="secondary" onClick={() => flow?.tap(fieldLabel(t, field))}>
                {fieldLabel(t, field)}
              </BigButton>)}
            </div>
          )}
          {replying && state.expect === 'symptoms' && state.record && flow && (
            <SymptomEditor t={t} initial={state.record.symptoms} flow={flow} />
          )}
          {(settingsDemo || state.phase === 'manual' || state.expect === 'correction' || state.expect === 'symptoms' || state.expect === 'fieldValue') && replying && (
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
                onFocus={() => flow?.pauseForInput()}
                aria-label={t.typeReply}
                placeholder={t.typeReply}
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
              <button type="submit" className="rounded-lg bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800">
                {t.send}
              </button>
            </form>
          )}
          {state.phase === 'unsaved' && <BigButton className="w-full" onClick={() => flow?.retrySave()}>{t.save}</BigButton>}
          {state.phase === 'unconfirmed' && <BigButton className="w-full" onClick={() => flow?.resumeReview()}>{t.reviewVisit}</BigButton>}
          {state.phase === 'error' && <BigButton className="w-full" onClick={onAgain}>{t.newVisit}</BigButton>}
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

function SymptomEditor({ t, initial, flow }: { t: typeof STRINGS.en; initial: SymptomId[]; flow: VisitFlow }) {
  const [selected, setSelected] = useState(initial);
  return (
    <div className="space-y-3">
      <SymptomChoices t={t} options={SYMPTOM_IDS} selected={selected} onChange={value => {
        flow.pauseForInput();
        setSelected(value);
      }} />
      <BigButton className="w-full" onClick={() => flow.submitSymptoms(selected)}>{t.reviewVisit}</BigButton>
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
