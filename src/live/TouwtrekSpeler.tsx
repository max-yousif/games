import { useEffect, useState, type ReactNode } from 'react';
import { voorleesTekst } from '../lib/toegankelijk';
import { Aankondiging } from '../components/Aankondiging';
import { RichText } from '../components/RichText';
import { vraagIndex } from './codekraker';
import { Beantwoord, foutTekst } from './Invoer';
import { Touw } from './Touw';
import { KEUZE_NR, leesBeloning, TOUW_TEAMS, type TouwLive } from './touwtrek';
import type { LiveAntwoord, LiveBackend, LiveSessie } from './types';

/** Touwtrekken op de laptop: het eigen duel, het touw en vragen in eigen tempo. */
export function TouwtrekSpeler({
  be,
  sessie,
  antwoorden,
  spelerId,
  nieuwSpel,
}: {
  be: LiveBackend;
  sessie: LiveSessie;
  antwoorden: LiveAntwoord[];
  spelerId: string | null;
  nieuwSpel: ReactNode;
}) {
  const live: TouwLive | undefined = sessie.oplossing?.touwtrek;
  const ik = sessie.stand.find((r) => r.id === spelerId);
  const mijnTeam = ik?.team;
  const [nu, setNu] = useState(() => Date.now());
  const [fout, setFout] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  const team = live && mijnTeam !== undefined ? TOUW_TEAMS[mijnTeam] : undefined;
  const ploeg = sessie.stand.filter((r) => r.team === mijnTeam && r.team !== undefined).map((r) => r.naam);
  const plaats = live && mijnTeam !== undefined ? (live.stand ?? []).findIndex((s) => s.team === mijnTeam) + 1 : 0;
  const kop = (
    <div className="flex flex-wrap items-center gap-3">
      {team ? (
        <span className="rounded-full px-4 py-1.5 text-lg font-bold text-white" style={{ background: team.kleur }} data-mijn-team>
          {team.naam}
        </span>
      ) : (
        <span className="rounded-full bg-slate-200 px-4 py-1.5 text-lg font-semibold">Even wachten op je team…</span>
      )}
      {ploeg.length > 0 && <span className="text-slate-600">{ploeg.join(', ')}</span>}
      {live && live.ronde >= 0 && live.fase !== 'einde' && (
        <span className="ml-auto rounded-xl bg-surface px-3 py-1 font-semibold shadow-sm">
          Ronde {live.ronde + 1} / {live.aantalRondes}
        </span>
      )}
    </div>
  );

  if (sessie.status === 'einde' || live?.fase === 'einde') {
    const eerste = live?.stand?.[0];
    return (
      <div className="space-y-4">
        {kop}
        <Kaart>
          <div className="text-center">
            <div className="text-6xl">{plaats === 1 ? '🏆' : plaats > 0 && plaats <= 3 ? '🎉' : '👏'}</div>
            <h1 className="mt-2 text-3xl font-bold">{eerste && live ? `${TOUW_TEAMS[eerste.team].naam} wint!` : 'Einde!'}</h1>
            {plaats > 0 && <p className="mt-1 text-xl">Jouw team: plaats {plaats}</p>}
            {nieuwSpel}
          </div>
        </Kaart>
      </div>
    );
  }
  if (live?.fase === 'teamkeuze' && live.keuze) {
    const k = live.keuze;
    const gekozen = k.leden.findIndex((l) => l.some((x) => x.id === spelerId));
    const keuze = antwoorden.filter((a) => a.spelerId === spelerId && a.vraagNr === KEUZE_NR).sort((a, b) => b.poging - a.poging)[0];
    if (gekozen >= 0) {
      return (
        <Kaart>
          <div className="text-xl" data-gekozen>
            ✓ Je zit in{' '}
            <span className="font-bold" style={{ color: TOUW_TEAMS[gekozen].kleur }}>
              {TOUW_TEAMS[gekozen].naam}
            </span>
            <div className="mt-1 text-base text-slate-600">{k.leden[gekozen].map((x) => x.naam).join(', ')}</div>
            <div className="mt-3 text-base text-slate-500">Wacht tot de leerkracht start.</div>
          </div>
        </Kaart>
      );
    }
    if (keuze && keuze.juist === null) return <Kaart>⏳</Kaart>;
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">🙋 Kies je team</h1>
        {keuze?.juist === false && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">Dat team was al volzet. Kies een ander team.</p>}
        {fout && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">{fout}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {k.leden.map((leden, i) => {
            const vol = leden.length >= k.max;
            return (
              <button
                key={i}
                type="button"
                disabled={vol}
                onClick={() => void be.antwoord(sessie.id, KEUZE_NR, String(i)).catch((e) => setFout(foutTekst(e)))}
                className="rounded-2xl border-4 bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ borderColor: TOUW_TEAMS[i].kleur }}
                data-team-knop={i}
              >
                <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: TOUW_TEAMS[i].kleur }}>
                  {TOUW_TEAMS[i].naam}
                  <span className="font-mono text-base text-slate-500">{vol ? 'volzet' : `${leden.length}/${k.max}`}</span>
                </div>
                <div className="mt-1 min-h-6 text-slate-600">{leden.map((x) => x.naam).join(', ')}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  if (!live || live.fase === 'wacht' || mijnTeam === undefined) return <Kaart>Even wachten tot het touwtrekken begint…</Kaart>;

  const duel = live.duels.find((d) => d.a === mijnTeam || d.b === mijnTeam);
  if (!duel) {
    return (
      <div className="space-y-4">
        {kop}
        <Kaart>😴 Jouw team rust deze ronde. Kijk naar het bord!</Kaart>
      </div>
    );
  }
  const links = duel.a === mijnTeam;
  const tegen = links ? duel.b : duel.a;
  const pos = links ? duel.pos : -duel.pos;
  const touw = (
    <div className="rounded-2xl bg-surface p-3 shadow-sm">
      <div className="mb-1 flex justify-between text-lg font-bold">
        <span style={{ color: team!.kleur }}>{team!.naam}</span>
        <span style={{ color: TOUW_TEAMS[tegen].kleur }}>{TOUW_TEAMS[tegen].naam}</span>
      </div>
      <Touw
        pos={pos}
        links={{ ...team!, aantal: ploeg.length }}
        rechts={{ ...TOUW_TEAMS[tegen], aantal: sessie.stand.filter((r) => r.team === tegen).length }}
        winnaar={duel.winnaar === mijnTeam ? 'links' : duel.winnaar === tegen ? 'rechts' : null}
      />
    </div>
  );

  if (live.fase === 'pauze' || duel.klaar) {
    const gewonnen = duel.winnaar === mijnTeam;
    const gelijk = duel.winnaar === null;
    return (
      <div className="space-y-4">
        {kop}
        {touw}
        <div className={`rounded-2xl p-6 text-center text-2xl font-bold text-white shadow-sm ${gewonnen ? 'bg-emerald-600' : gelijk ? 'bg-slate-500' : 'bg-red-600'}`} data-duel-uitslag>
          {gewonnen ? '🏆 Gewonnen!' : gelijk ? 'Gelijkspel' : 'Verloren…'}
          <div className="mt-1 text-lg font-normal opacity-90">{live.fase === 'pauze' ? 'Wacht op de volgende ronde.' : 'Wacht tot de andere duels klaar zijn.'}</div>
        </div>
      </div>
    );
  }

  // Vragen in eigen tempo: het volgende nummer na het laatste eigen antwoord.
  const eigen = antwoorden.filter((a) => a.spelerId === spelerId && a.vraagNr !== KEUZE_NR).sort((a, b) => a.vraagNr - b.vraagNr);
  const laatste = eigen.at(-1);
  const nr = laatste ? laatste.vraagNr + 1 : 0;
  const vragen = sessie.vragen ?? [];
  const v = vragen.length ? vragen[vraagIndex(spelerId ?? '', nr, vragen.length)] : null;
  const wacht = laatste?.juist === null;
  const b = laatste ? leesBeloning(laatste.beloning) : null;
  const rest = live.eindeOm ? Math.max(0, Math.ceil((live.eindeOm - nu) / 1000)) : null;

  return (
    <div className="space-y-4">
      {kop}
      {touw}
      {rest !== null && <div className={`text-center font-mono text-2xl font-bold ${rest <= 15 ? 'text-red-600' : 'text-slate-600'}`}>⏱ {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</div>}
      {laatste && laatste.juist !== null && b && b.r === live.ronde && (
        <Aankondiging
          sleutel={laatste.id}
          tekst={laatste.juist ? 'Juist! Je trekt het touw naar jullie kant.' : `Fout: het touw schuift één stap terug.${b.j ? ` Juist was ${voorleesTekst(b.j)}.` : ''}`}
        />
      )}
      {laatste && laatste.juist !== null && b && b.r === live.ronde && (
        <div className={`rounded-xl px-4 py-2 text-lg font-semibold ${laatste.juist ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`} data-feedback>
          {laatste.juist ? '✓ Juist! Je trekt het touw naar jullie kant.' : '✗ Fout: het touw schuift één stap terug.'}
          {!laatste.juist && b.j && (
            <span className="font-normal">
              {' '}
              Juist was: <RichText text={b.j} className="inline font-semibold" />
            </span>
          )}
        </div>
      )}
      {fout && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">{fout}</p>}
      {wacht || !v ? (
        <Kaart>⏳</Kaart>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl bg-surface p-6 shadow-sm">
            {v.categorie && <div className="mb-1 text-sm font-semibold text-slate-500">{v.categorie}</div>}
            <RichText text={v.tekst} className="text-2xl leading-snug font-medium" />
          </div>
          <Beantwoord
            key={nr}
            vraag={v}
            zaad={`${spelerId}:${nr}`}
            onVerstuur={async (a) => {
              setFout(null);
              try {
                await be.antwoord(sessie.id, nr, a);
              } catch (e) {
                setFout(foutTekst(e));
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

function Kaart({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-surface p-6 text-center text-lg shadow-sm">{children}</div>;
}
