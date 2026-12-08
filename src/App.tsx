import { lazy, Suspense } from 'react';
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
const LiveSpelerPage = lazy(() => import('./live/LiveSpelerPage').then((m) => ({ default: m.LiveSpelerPage })));

const laden = <div className="p-10 text-center text-slate-400">Laden…</div>;

const MENU: { route: Route; label: string; icoon: string }[] = [
  { route: { pagina: 'spelen' }, label: 'Spelen', icoon: '🎮' },
  { route: { pagina: 'sets' }, label: 'Vragensets', icoon: '📝' },
  { route: { pagina: 'klassen' }, label: 'Klassen', icoon: '👥' },
  { route: { pagina: 'resultaten' }, label: 'Resultaten', icoon: '📊' },
];

export default function App() {
  const route = useRoute();
  const store = useStore();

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
      {/* Op de gsm (en tablet): het menu als vaste balk onderaan, met grote knoppen. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 hidden grid-cols-4 border-t border-slate-200 bg-surface pb-[env(safe-area-inset-bottom)] gsm:grid" aria-label="Menu">
        {MENU.map((m) => (
          <a
            key={m.label}
            href={href(m.route)}
            className={`flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${actief(m.route) ? 'text-[var(--accent-tekst)]' : 'text-slate-500'}`}
            aria-current={actief(m.route) ? 'page' : undefined}
          >
            <span className={`rounded-full px-4 py-0.5 text-xl leading-7 ${actief(m.route) ? 'bg-[var(--accent-soft)]' : ''}`}>{m.icoon}</span>
            {m.label}
          </a>
        ))}
      </nav>
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-8 sm:px-6 sm:pt-8 gsm:pb-28">
        <Suspense fallback={laden}>
        {route.pagina === 'start' && <StartPage store={store} />}
        {route.pagina === 'sets' && <SetsPage store={store} />}
        {route.pagina === 'set' && <SetEditorPage key={route.id} id={route.id} store={store} />}
        {route.pagina === 'klassen' && <KlassenPage store={store} />}
        {route.pagina === 'spelen' && <SpelenPage key={route.setId ?? ''} setId={route.setId} store={store} />}
        {route.pagina === 'resultaten' && <ResultatenPage store={store} />}
        {route.pagina === 'aanmelden' && <AanmeldenPage store={store} />}
        {route.pagina === 'importeren' && <ImporterenPage key={route.setId ?? ''} setId={route.setId} store={store} />}
        </Suspense>
      </main>
    </div>
  );
}
