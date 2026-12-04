import { PrototypeShell, ShellButton } from 'proto-shell';
import type { ShellConfig } from 'proto-shell';
import { CapeIcon } from './cockpit/legacy/icons';
import { ForceMobile } from './cockpit/v2/useMobile';
import { BlueprintContext, ChartsContext, DarkContext, TierContext } from './cockpit/tier';
import type { Tier } from './cockpit/tier';
import { IATable } from './board/IATable';
import { CLUSTERS } from './board/iaData';
import { EDGE_CASES, USE_CASES } from './board/flows';
import { useEffect, useReducer, useState } from 'react';
import { Hints } from './board/Hints';
import { ConceptsDrawer } from './cockpit/monitoring/ConceptsDrawer';
import { CockpitLegacy } from './cockpit/legacy/CockpitLegacy';
import { CockpitV2 } from './cockpit/v2/CockpitV2';
import i18n from './i18n';
import { codeFor, presetsFor, initialState, reducer } from './state';
import type { Lang, State } from './state';

/** Deep link: ?view=SM14&version=cape|legacy&lang=en|es|ar&tier=vision|mvp opens that preset directly (used by the Figma file). */
function fromUrl(base: State): State {
  const q = new URLSearchParams(window.location.search);
  let s = base;
  const version = q.get('version');
  if (version === 'cape' || version === 'legacy') s = reducer(s, { type: 'version', version });
  const lang = q.get('lang');
  if (lang === 'en' || lang === 'es' || lang === 'ar') s = reducer(s, { type: 'lang', lang });
  const view = q.get('view')?.toUpperCase();
  const preset = presetsFor(s.version).find((p) => p.code === view);
  if (preset) s = reducer(s, { type: 'jump', preset: preset.id });
  return s;
}

const DISCOVERY_REPORT = 'https://docs.google.com/document/d/1xw_8w2lmjeDtXSjs45wnmcma4GJgqMknW6nzB-sfpZw/edit?tab=t.0';
const CHANGELOG = import.meta.glob('./board/changelog/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'ar', label: 'العربية' },
];

export default function App() {
  const [s, dispatch] = useReducer(reducer, initialState, fromUrl);
  const [tier, setTier] = useState<Tier>(() => (new URLSearchParams(window.location.search).get('tier') === 'mvp' ? 'mvp' : 'vision'));
  const [charts, setCharts] = useState(true);
  const [blueprint, setBlueprint] = useState(false);
  const [rationales, setRationales] = useState(false);
  const code = codeFor(s);
  const toCape = () => s.version === 'legacy' && dispatch({ type: 'version', version: 'cape' });

  // The language switch changes the Cockpit only; the board stays English.
  useEffect(() => {
    void i18n.changeLanguage(s.lang);
  }, [s.lang]);

  // Keep the address shareable: it always reflects the current view, version, language and mode (End Vision or MVP).
  useEffect(() => {
    const q = new URLSearchParams({ view: code, version: s.version, lang: s.lang, tier });
    window.history.replaceState(null, '', `${window.location.pathname}?${q.toString()}`);
  }, [code, s.version, s.lang, tier]);

  const config: ShellConfig = {
    changelog: CHANGELOG,
    escapeIgnoreSelector: '.pd-layer, .msm-cx-layer',
    products: [
      {
        id: 'cockpit',
        kind: 'web',
        title: 'Store Management Cockpit - Prototype - Direction',
        productLabel: 'Store Management Cockpit',
        personas: s.page === 'monitoring' ? undefined : ['Store Manager', 'Shift Lead'],
        tags: s.page === 'monitoring' ? CLUSTERS : undefined,
        viewTag: (
          <>
            View <b>{code}</b> · <b>{tier === 'mvp' ? 'MVP' : 'End Vision'}</b>
          </>
        ),
        flows: {
          presets: presetsFor(s.version),
          activeCode: code,
          onJump: (id) => dispatch({ type: 'jump', preset: id }),
          sections: [
            { name: 'Use cases', items: USE_CASES },
            { name: 'Edge cases', items: EDGE_CASES },
          ],
          allLabel: 'Cockpit',
        },
        panels: [
          { id: 'ia', label: 'Information Architecture', icon: <CapeIcon name="group" size={20} />, render: (close) => <IATable mvp={tier === 'mvp'} onClose={close} /> },
          { id: 'concepts', label: 'End-Vision concepts', icon: <CapeIcon name="bolt" size={20} />, render: (close, ctx) => <ConceptsDrawer onClose={close} dark={ctx.dark} dir={s.lang === 'ar' ? 'rtl' : 'ltr'} /> },
        ],
        links: [{ label: 'Discovery Report', href: DISCOVERY_REPORT, icon: <CapeIcon name="info" size={20} /> }],
        controls: (ctx) => (
          <>
            <ShellButton icon={<CapeIcon name="flag" size={20} />} pressed={tier === 'mvp'} onClick={() => (toCape(), setTier(tier === 'mvp' ? 'vision' : 'mvp'))}>
              MVP
            </ShellButton>
            <ShellButton icon={<CapeIcon name="dashboard" size={20} />} pressed={blueprint} onClick={() => (blueprint ? setBlueprint(false) : (setBlueprint(true), toCape(), dispatch({ type: 'page', page: 'monitoring' })))}>
              Blueprint
            </ShellButton>
            <ShellButton icon={<CapeIcon name="history" size={20} />} pressed={s.version === 'legacy'} onClick={() => (ctx.setPhone(false), dispatch({ type: 'version', version: s.version === 'cape' ? 'legacy' : 'cape' }))}>
              Legacy Version
            </ShellButton>
            <ShellButton icon={<CapeIcon name="rateReview" size={20} />} pressed={rationales} onClick={() => setRationales(!rationales)}>
              Rationales
            </ShellButton>
            <ShellButton icon={<CapeIcon name="lineChart" size={20} />} pressed={charts} onClick={() => setCharts(!charts)}>
              Charts
            </ShellButton>
          </>
        ),
        // Mobile and Dark Mode only exist in the Cape Version: flipping them from Legacy moves to Cape.
        onDarkChange: toCape,
        onPhoneChange: toCape,
        language: { value: s.lang, options: LANGS, onChange: (id) => dispatch({ type: 'lang', lang: id as Lang }) },
        sidebar: <Hints s={s} code={code} />,
        render: ({ dark, phone }) => (
          <BlueprintContext.Provider value={blueprint && s.version === 'cape'}>
            <ChartsContext.Provider value={charts && s.version === 'cape'}>
              <DarkContext.Provider value={dark && s.version === 'cape'}>
                <TierContext.Provider value={s.version === 'cape' ? tier : 'vision'}>
                  <ForceMobile.Provider value={phone && s.version === 'cape'}>
                    {s.version === 'cape' ? <CockpitV2 s={s} dispatch={dispatch} rationales={rationales} /> : <CockpitLegacy s={s} dispatch={dispatch} />}
                  </ForceMobile.Provider>
                </TierContext.Provider>
              </DarkContext.Provider>
            </ChartsContext.Provider>
          </BlueprintContext.Provider>
        ),
      },
    ],
  };

  return <PrototypeShell config={config} />;
}
