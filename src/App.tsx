import { lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AccountKnop } from './components/Account';
import { ThemaKnop } from './components/ThemaKnop';
import { StartPage } from './pages/StartPage';
import { href, useRoute, type Route } from './lib/route';
import { useStore } from './lib/store';
import { VOORSTEL } from './lib/voorstel';

// Pagina's worden pas geladen wanneer ze nodig zijn, zodat de startpagina snel opent.
const KlassenPage = lazy(() => import('./pages/KlassenPage').then((m) => ({ default: m.KlassenPage })));
const ResultatenPage = lazy(() => import('./pages/ResultatenPage').then((m) => ({ default: m.ResultatenPage })));
const SessiePage = lazy(() => import('./pages/SessiePage').then((m) => ({ default: m.SessiePage })));
const SetEditorPage = lazy(() => import('./pages/SetEditorPage').then((m) => ({ default: m.SetEditorPage })));
const SetsPage = lazy(() => import('./pages/SetsPage').then((m) => ({ default: m.SetsPage })));
const SpelenPage = lazy(() => import('./pages/SpelenPage').then((m) => ({ default: m.SpelenPage })));
const AanmeldenPage = lazy(() => import('./pages/AanmeldenPage').then((m) => ({ default: m.AanmeldenPage })));
const ImporterenPage = lazy(() => import('./pages/ImporterenPage').then((m) => ({ default: m.ImporterenPage })));
const AfstandPage = lazy(() => import('./pages/AfstandPage').then((m) => ({ default: m.AfstandPage })));
const LiveSpelerPage = lazy(() => import('./live/LiveSpelerPage').then((m) => ({ default: m.LiveSpelerPage })));

const laden = <div className="p-10 text-center text-slate-400">Laden…</div>;

const MENU: { route: Route; label: string; icoon: string }[] = [
  { route: { pagina: 'spelen' }, label: 'Spelen', icoon: '🎮' },
  { route: { pagina: 'sets' }, label: 'Vragensets', icoon: '📝' },
  { route: { pagina: 'klassen' }, label: 'Klassen', icoon: '👥' },
  { route: { pagina: 'resultaten' }, label: 'Resultaten', icoon: '📊' },
];

/** Lijnicoontjes voor het menu op de gsm (24 × 24). */
const MENU_ICONEN: Record<string, ReactNode> = {
  Spelen: <path d="M7 9.5v5M4.5 12h5M15.5 11h.01M18 13.5h.01M8.5 6h7a5.5 5.5 0 0 1 5.4 6.6l-.8 4.1a2.3 2.3 0 0 1-4 1L14.5 16h-5l-1.6 1.7a2.3 2.3 0 0 1-4-1l-.8-4.1A5.5 5.5 0 0 1 8.5 6Z" />,
  Vragensets: (
    <>
      <path d="M6 3.5h9l3.5 3.5v13.5H6z" />
      <path d="M14.5 3.5V7h4M9 11.5h6M9 15h6" />
    </>
  ),
  Klassen: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5M16 5.5a3 3 0 0 1 0 6M18 14.8c1.4.7 2.3 2.4 2.7 4.7" />
    </>
  ),
  Resultaten: <path d="M4 20.5h16M7 17V11M12 17V6.5M17 17v-8" />,
};

/** Het menu op de gsm: de lens schuift mee naar de actieve tab (geen lens op een andere pagina). */
function GlasMenu({ actief }: { actief: number }) {
  const [klaar, setKlaar] = useState(false);
  useEffect(() => {
    // Pas na de eerste weergave animeren, anders schuift de lens bij het laden binnen.
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setKlaar(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <nav
      className={`glass-nav ${klaar ? 'is-ready' : ''}`}
      aria-label="Menu"
      data-active={actief < 0 ? 'none' : actief}
      style={{ '--tabs': MENU.length, '--slot': Math.max(0, actief) } as CSSProperties}
    >
      <span className="glass-nav__lens" aria-hidden="true" />
      {MENU.map((m, i) => (
        <a key={m.label} href={href(m.route)} className="glass-nav__tab" aria-current={i === actief ? 'page' : undefined} onClick={() => navigator.vibrate?.(6)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {MENU_ICONEN[m.label]}
          </svg>
          <span>{m.label}</span>
        </a>
      ))}
    </nav>
  );
}

export default function App() {
  const route = useRoute();
  // Op het bord (een lopend spel) zijn de gedeelde vragensets van collega's niet nodig.
  const store = useStore({ gedeeld: route.pagina !== 'sessie' });

  // Leerlingen zien enkel het live-scherm, niet het menu van de leerkracht (en hoeven niet aan te melden).
  if (route.pagina === 'live')
    return (
      <Suspense fallback={laden}>
        <LiveSpelerPage code={route.code} demo={route.demo} />
      </Suspense>
    );
  // De rest van de site is enkel voor leerkrachten met een account (zonder Supabase: demo zonder account).
  if (store.account.beschikbaar && !store.account.leerkracht)
    return (
      <div className="min-h-screen">
        <header className="border-b border-slate-200 bg-surface">
          <nav className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-3">
            <span className="text-lg font-bold">🎲 Klasspelen</span>
            <a href={href({ pagina: 'live', demo: false })} className="ml-auto rounded-lg border-2 border-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-tekst)] hover:bg-[var(--accent-soft)]">
              💻 Leerling? Live meespelen
            </a>
            <ThemaKnop />
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-12">
          <Suspense fallback={laden}>
            <AanmeldenPage store={store} />
          </Suspense>
        </main>
      </div>
    );

  // Een lopend spel gebruikt het volledige scherm, zonder menu.
  if (route.pagina === 'sessie')
    return (
      <Suspense fallback={laden}>
        <SessiePage key={route.id} id={route.id} store={store} />
      </Suspense>
    );

  const actief = (r: Route) => route.pagina === r.pagina || (r.pagina === 'sets' && (route.pagina === 'set' || route.pagina === 'importeren'));

  return (
    <div className="min-h-screen">
      {VOORSTEL && (
        <div className="bg-amber-100 px-6 py-1.5 text-center text-sm text-amber-900" data-voorstel>
          🧪 Testversie van een voorstel: wat je hier wijzigt, wordt niet in de cloud bewaard.
        </div>
      )}
      <header className="border-b border-slate-200 bg-surface">
        <nav className="mx-auto flex max-w-6xl items-center gap-1 px-4 py-3 sm:px-6">
          <a href={href({ pagina: 'start' })} className="mr-4 text-lg font-bold">
            🎲 Klasspelen
          </a>
          {MENU.map((m) => (
            <a
              key={m.label}
              href={href(m.route)}
              className={`inline-block rounded-lg px-3 py-2 text-sm font-medium gsm:hidden ${
                actief(m.route) ? 'bg-[var(--accent-soft)] text-[var(--accent-tekst)]' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {m.label}
            </a>
          ))}
          <AccountKnop store={store} />
          <ThemaKnop className={store.account.beschikbaar ? '' : 'ml-auto'} />
        </nav>
      </header>
      {/* Op de gsm: het menu als zwevende glazen balk onderaan. */}
      <GlasMenu actief={MENU.findIndex((m) => actief(m.route))} />
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-8 gsm:pb-28">
        <Suspense fallback={laden}>
        {route.pagina === 'start' && <StartPage store={store} />}
        {route.pagina === 'sets' && <SetsPage store={store} />}
        {route.pagina === 'set' && <SetEditorPage key={route.id} id={route.id} store={store} />}
        {route.pagina === 'klassen' && <KlassenPage store={store} />}
        {route.pagina === 'spelen' && <SpelenPage key={href(route)} setId={route.setId} opnieuw={route.opnieuw} store={store} />}
        {route.pagina === 'resultaten' && <ResultatenPage store={store} />}
        {route.pagina === 'aanmelden' && <AanmeldenPage store={store} />}
        {route.pagina === 'importeren' && <ImporterenPage key={route.setId ?? ''} setId={route.setId} store={store} />}
        {route.pagina === 'afstand' && <AfstandPage store={store} demo={route.demo} />}
        </Suspense>
      </main>
    </div>
  );
}
