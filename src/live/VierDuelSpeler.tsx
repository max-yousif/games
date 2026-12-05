import { useEffect, useState, type ReactNode } from 'react';
import { voorleesTekst } from '../lib/toegankelijk';
import { Aankondiging } from '../components/Aankondiging';
import { TeamTeken } from '../components/Schijf';
import { RichText } from '../components/RichText';
import { Beantwoord, foutTekst } from './Invoer';
import { KEUZE_NR, TOUW_TEAMS } from './touwtrek';
import type { LiveAntwoord, LiveBackend, LiveSessie } from './types';
import { VierBord } from './VierBord';
import { leesVierBeloning, zettenUitTekst, type VierLive } from './vierduel';

const kleur = (team: number) => TOUW_TEAMS[team].kleur;

/** Vier op een rij in duels, op de laptop: het eigen bord, de vraag voor je team, de kolom kiezen. */
export function VierDuelSpeler({ be, sessie, antwoorden, spelerId, nieuwSpel }: { be: LiveBackend; sessie: LiveSessie; antwoorden: LiveAntwoord[]; spelerId: string | null; nieuwSpel: ReactNode }) {
  const live: VierLive | undefined = sessie.oplossing?.vierduel;
  const mijnTeam = sessie.stand.find((r) => r.id === spelerId)?.team;
  const [nu, setNu] = useState(() => Date.now());
  const [fout, setFout] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setInterval(() => setNu(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  const eigen = antwoorden.filter((a) => a.spelerId === spelerId);
  const stuur = (nr: number, antwoord: string) => {
    setFout(null);
    return be.antwoord(sessie.id, nr, antwoord).catch((e) => setFout(foutTekst(e)));
  };

  const team = mijnTeam !== undefined ? TOUW_TEAMS[mijnTeam] : undefined;
  const ploeg = sessie.stand.filter((r) => r.team === mijnTeam && r.team !== undefined).map((r) => r.naam);
  const plaats = live && mijnTeam !== undefined ? (live.stand ?? []).findIndex((s) => s.team === mijnTeam) + 1 : 0;
  const kop = (
    <div className="flex flex-wrap items-center gap-3">
      {team ? (
        <span className="rounded-full px-4 py-1.5 text-lg font-bold text-white" style={{ background: team.kleur }} data-mijn-team>
          <TeamTeken team={mijnTeam!} />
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
          <div className="text-6xl">{plaats === 1 ? '🏆' : plaats > 0 && plaats <= 3 ? '🎉' : '👏'}</div>
          <h1 className="mt-2 text-3xl font-bold">{eerste ? `${TOUW_TEAMS[eerste.team].naam} wint!` : 'Einde!'}</h1>
          {plaats > 0 && <p className="mt-1 text-xl">Jouw team: plaats {plaats}</p>}
          {nieuwSpel}
        </Kaart>
      </div>
    );
  }

  if (live?.fase === 'teamkeuze' && live.keuze) {
    const k = live.keuze;
    const gekozen = k.leden.findIndex((l) => l.some((x) => x.id === spelerId));
    const keuze = eigen.filter((a) => a.vraagNr === KEUZE_NR).sort((a, b) => b.poging - a.poging)[0];
    if (gekozen >= 0) {
      return (
        <Kaart>
          <div className="text-xl" data-gekozen>
            ✓ Je zit in{' '}
            <span className="font-bold" style={{ color: kleur(gekozen) }}>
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
                onClick={() => void stuur(KEUZE_NR, String(i))}
                className="rounded-2xl border-4 bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ borderColor: kleur(i) }}
                data-team-knop={i}
              >
                <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: kleur(i) }}>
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
  if (!live || live.fase === 'wacht' || mijnTeam === undefined) return <Kaart>Even wachten tot vier op een rij begint…</Kaart>;

  const bord = live.borden.find((b) => b.a === mijnTeam || b.b === mijnTeam);
  if (!bord) {
    return (
      <div className="space-y-4">
        {kop}
        <Kaart>😴 Jouw team rust deze ronde. Kijk naar het bord!</Kaart>
      </div>
    );
  }
  const tegen = bord.a === mijnTeam ? bord.b : bord.a;
  const zetten = zettenUitTekst(bord.z, bord.a, bord.b);
  const aanDeBeurt = bord.beurt === mijnTeam && !bord.klaar && live.fase === 'spel';
  const mijnStap = eigen.find((a) => a.vraagNr === bord.stap);
  const kiezen = aanDeBeurt && bord.fase === 'zet' && !mijnStap;
  const over = Math.max(0, Math.ceil((bord.tot - nu) / 1000));
  // Het laatste eigen antwoord op een vraag (om te tonen of het juist was).
  const laatsteVraag = eigen
    .filter((a) => a.juist !== null && leesVierBeloning(a.beloning)?.v !== undefined)
    .sort((a, b) => b.vraagNr - a.vraagNr)[0];
  const j = laatsteVraag ? leesVierBeloning(laatsteVraag.beloning)?.j : undefined;
  const vragen = sessie.vragen ?? [];
  const v = vragen[bord.vraag];

  let midden: ReactNode;
  if (bord.klaar) {
    const gewonnen = bord.winnaar === mijnTeam;
    const gelijk = bord.winnaar === null || bord.winnaar === undefined;
    midden = (
      <div className={`rounded-2xl p-6 text-center text-2xl font-bold text-white shadow-sm ${gewonnen ? 'bg-emerald-600' : gelijk ? 'bg-slate-500' : 'bg-red-600'}`} data-duel-uitslag>
        {gewonnen ? '🏆 Gewonnen!' : gelijk ? 'Gelijkspel' : 'Verloren…'}
        <div className="mt-1 text-lg font-normal opacity-90">{live.fase === 'pauze' ? 'Wacht op de volgende ronde.' : 'Wacht tot de andere borden klaar zijn.'}</div>
      </div>
    );
  } else if (live.fase === 'pauze') {
    midden = <Kaart>Gelijkspel: de tijd is om. Wacht op de volgende ronde.</Kaart>;
  } else if (aanDeBeurt && bord.fase === 'vraag' && !mijnStap && v) {
    midden = (
      <div className="space-y-3">
        <div className="rounded-2xl bg-surface p-6 shadow-sm">
          <div className="mb-1 flex justify-between text-sm font-semibold text-slate-500">
            <span>{v.categorie}</span>
            <span className={over <= 10 ? 'text-red-600' : ''}>⏱ {over} s</span>
          </div>
          <RichText text={v.tekst} className="text-2xl leading-snug font-medium" />
        </div>
        <Beantwoord key={bord.stap} vraag={v} zaad={`${spelerId}:${bord.stap}`} onVerstuur={(a) => stuur(bord.stap, a)} />
      </div>
    );
  } else if (kiezen) {
    midden = (
      <div className="rounded-xl bg-emerald-100 px-4 py-3 text-xl font-semibold text-emerald-900" data-kies-kolom>
        ✓ Juist! Kies een kolom voor jullie schijf · {over} s
      </div>
    );
  } else if (aanDeBeurt) {
    midden = <Kaart>⏳ Wachten op je team… · {over} s</Kaart>;
  } else {
    midden = (
      <Kaart>
        <span style={{ color: kleur(tegen) }} className="font-semibold">
          {TOUW_TEAMS[tegen].naam}
        </span>{' '}
        is aan de beurt…
      </Kaart>
    );
  }

  return (
    <div className="space-y-4">
      {kop}
      <Aankondiging
        sleutel={laatsteVraag?.id}
        tekst={laatsteVraag ? `Je antwoord was ${laatsteVraag.juist ? 'juist' : 'fout'}.${!laatsteVraag.juist && j ? ` Juist was ${voorleesTekst(j)}.` : ''}` : null}
      />
      <Aankondiging sleutel={bord.stap} tekst={kiezen ? 'Juist! Kies een kolom voor jullie schijf.' : null} />
      <Aankondiging tekst={bord.klaar ? (bord.winnaar === mijnTeam ? 'Gewonnen!' : bord.winnaar === null || bord.winnaar === undefined ? 'Gelijkspel.' : 'Verloren.') : null} />
      {laatsteVraag && !(aanDeBeurt && bord.fase === 'vraag' && !mijnStap) && !bord.klaar && (
        <div className={`rounded-xl px-4 py-2 text-lg font-semibold ${laatsteVraag.juist ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-900'}`} data-feedback>
          {laatsteVraag.juist ? '✓ Je antwoord was juist.' : '✗ Je antwoord was fout.'}
          {!laatsteVraag.juist && j && (
            <span className="font-normal">
              {' '}
              Juist was: <RichText text={j} className="inline font-semibold" />
            </span>
          )}
        </div>
      )}
      {bord.laatste && !bord.klaar && (
        <div className="text-center text-slate-600" data-team-uitslag>
          {TOUW_TEAMS[bord.laatste.team].naam}: {bord.laatste.aantalJuist} van {bord.laatste.aantal} juist {bord.laatste.juist ? '✓' : '✗'}
        </div>
      )}
      {midden}
      {fout && <p className="rounded-lg bg-red-50 px-4 py-2 text-red-700">{fout}</p>}
      <div className="rounded-2xl bg-surface p-3 shadow-sm">
        <div className="mb-2 flex justify-between text-lg font-bold">
          <span style={{ color: kleur(mijnTeam) }}>
            <TeamTeken team={mijnTeam} />
            {TOUW_TEAMS[mijnTeam].naam}
          </span>
          <span style={{ color: kleur(tegen) }}>
            <TeamTeken team={tegen} />
            {TOUW_TEAMS[tegen].naam}
          </span>
        </div>
        <VierBord zetten={zetten} kleur={kleur} onKies={kiezen ? (k) => void stuur(bord.stap, String(k)) : undefined} kiesKleur={kleur(mijnTeam)} />
      </div>
    </div>
  );
}

function Kaart({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-surface p-6 text-center text-lg shadow-sm">{children}</div>;
}
