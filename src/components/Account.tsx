import { useState } from 'react';
import { href } from '../lib/route';
import type { Store } from '../lib/store';
import type { CloudStatus } from '../lib/useCloud';
import { Button, useUitklap } from './ui';
import { bevestig } from '../lib/bevestig';

const STATUS: Record<CloudStatus, { icoon: string; tekst: string }> = {
  uit: { icoon: '', tekst: '' },
  bezig: { icoon: '⏳', tekst: 'Bezig met synchroniseren…' },
  ok: { icoon: '☁️', tekst: 'Alles staat in de cloud' },
  fout: { icoon: '⚠️', tekst: 'Niet gesynchroniseerd' },
};

/** Knop rechtsboven: aanmelden, of de aangemelde leerkracht met de cloudstatus en afmelden. */
export function AccountKnop({ store }: { store: Store }) {
  const [open, setOpen] = useState(false);
  const houder = useUitklap(open, () => setOpen(false));
  const { account, cloud } = store;
  if (!account.beschikbaar) return null;
  if (!account.leerkracht)
    return (
      <a href={href({ pagina: 'aanmelden' })} className="ml-auto rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        👤 Aanmelden
      </a>
    );

  const s = STATUS[cloud.status];
  return (
    <div ref={houder} className="relative ml-auto">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        title={s.tekst}
        aria-expanded={open}
      >
        <span aria-hidden>{s.icoon}</span>
        {account.leerkracht.naam}
      </button>
      {open && (
        <div className="uitklap absolute right-0 z-40 mt-2 w-80 space-y-3 rounded-xl border border-slate-200 bg-surface p-4 text-sm shadow-lg">
          <p>
            Aangemeld als <strong>{account.leerkracht.naam}</strong>.
          </p>
          <p>
            {s.icoon} {s.tekst}
            {cloud.status === 'ok' && cloud.laatsteSync && <span className="text-slate-500"> ({cloud.laatsteSync.toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' })})</span>}
          </p>
          {cloud.melding && <p className="text-red-700">{cloud.melding}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void cloud.nu()}>Nu synchroniseren</Button>
            <Button
              onClick={() => {
                setOpen(false);
                void store.afmelden(false);
              }}
            >
              Afmelden
            </Button>
          </div>
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              if (await bevestig('Afmelden en alles van deze computer wissen? Je vragensets, klassen en resultaten blijven in de cloud staan.', { ja: 'Afmelden', gevaarlijk: true })) {
                setOpen(false);
                // Eerst alles naar de cloud (hoogstens 15 s wachten).
                const klaar = await Promise.race([cloud.nu(), new Promise<boolean>((r) => window.setTimeout(() => r(false), 15_000))]);
                if (klaar || (await bevestig('Niet alles staat in de cloud (geen verbinding). Toch wissen? Je laatste wijzigingen gaan dan verloren.', { ja: 'Toch wissen', gevaarlijk: true }))) void store.afmelden(true);
              }
            }}
          >
            Afmelden en deze computer leegmaken
          </Button>
        </div>
      )}
    </div>
  );
}
