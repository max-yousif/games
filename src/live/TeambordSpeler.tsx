import { useEffect, useState, type ReactNode } from 'react';
import { RichText } from '../components/RichText';
import { AntwoordTekst, Beantwoord } from './Invoer';
import { OVERSLAAN } from './teambord';
import { bordNiveaus, trekVak } from '../lib/questions';
import type { LiveAntwoord, LiveBackend, LiveSessie } from './types';
import { VraagTekst } from '../components/VraagFiguur';
import { isGepauzeerd } from './Pauze';

/** Quizbord, vier op een rij en bom op de laptop van de leerling: kiezen, antwoorden en de uitslag van het team. */
export function TeambordSpeler({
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
  const v = sessie.vraag;
  const tv = v?.teambord;
  const rij = sessie.stand.find((r) => r.id === spelerId);
  const mijnTeam = rij?.team;
  const teams = tv?.teams ?? [];
  const team = mijnTeam !== undefined ? teams[mijnTeam] : undefined;
  const mijn = antwoorden.find((a) => a.spelerId === spelerId && a.vraagNr === sessie.vraagNr);
  const [nu, setNu] = useState(() => Date.now());
  // Quizbord: de gekozen categorie (daarna het level); bij een nieuwe beurt opnieuw.
  const [categorie, setCategorie] = useState<string | null>(null);
  useEffect(() => setCategorie(null), [sessie.vraagNr]);
  useEffect(() => {
    const id = window.setInterval(() => !isGepauzeerd() && setNu(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const stuur = (antwoord: string) => be.antwoord(sessie.id, sessie.vraagNr, antwoord);

  const kop = (
    <div className="flex flex-wrap items-center gap-3">
      {team ? (
        <span className="rounded-full px-4 py-1.5 text-lg font-bold text-white" style={{ background: team.kleur }} data-mijn-team>
          {team.naam}
        </span>
      ) : (
        <span className="rounded-full bg-slate-200 px-4 py-1.5 text-lg font-semibold">Even wachten op je team…</span>
      )}
      <div className="ml-auto flex flex-wrap gap-2">
        {teams.map((t, i) => {
          const r = sessie.stand.find((x) => x.team === i);
          return (
            <span key={i} className="rounded-xl bg-surface px-3 py-1 font-semibold shadow-sm" style={{ color: t.kleur }}>
              {r?.ontploffingen !== undefined ? `💥 ${r.ontploffingen}` : `⭐ ${r?.punten ?? 0}`}
            </span>
          );
        })}
      </div>
    </div>
  );

  if (sessie.status === 'einde') {
    const tekst = sessie.oplossing?.teambord?.tekst;
    const gewonnen = sessie.oplossing?.teambord && tekst !== 'Gelijkspel!' && sessie.oplossing.teambord.team === mijnTeam;
    return (
      <div className="space-y-4">
        {kop}
        <Kaart>
          <div className="text-center">
            <div className="text-6xl">{gewonnen ? '🏆' : '👏'}</div>
            <h1 className="mt-2 text-3xl font-bold">{tekst ?? 'Einde!'}</h1>
            {nieuwSpel}
          </div>
        </Kaart>
      </div>
    );
  }
  if (!v || !tv) return <Kaart>Even wachten…</Kaart>;

  if (sessie.status === 'vraag' && tv.fase === 'teamkeuze' && tv.keuze) {
    const k = tv.keuze;
    const gekozen = k.leden.findIndex((l) => l.some((x) => x.id === spelerId));
    return (
      <div className="space-y-4">
        {gekozen >= 0 ? (
          <Kaart>
            <div className="text-center text-xl" data-gekozen>
              ✓ Je zit in{' '}
              <span className="font-bold" style={{ color: teams[gekozen]?.kleur }}>
                {teams[gekozen]?.naam}
              </span>
              <div className="mt-1 text-base text-slate-600">{k.leden[gekozen].map((x) => x.naam).join(', ')}</div>
              <div className="mt-3 text-base text-slate-500">Wacht tot de leerkracht start.</div>
            </div>
          </Kaart>
        ) : mijn ? (
          <Kaart>⏳</Kaart>
        ) : (
          <>
            <h1 className="text-2xl font-bold">🙋 Kies je team</h1>
            <div className="grid gap-3 sm:grid-cols-2">
              {teams.map((t, i) => {
                const vol = k.leden[i].length >= k.max;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={vol}
                    onClick={() => void stuur(String(i)).catch(() => {})}
                    className="rounded-2xl border-4 bg-surface p-4 text-left shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                    style={{ borderColor: t.kleur }}
                    data-team-knop={i}
                  >
                    <div className="flex items-baseline justify-between text-xl font-bold" style={{ color: t.kleur }}>
                      {t.naam}
                      <span className="font-mono text-base text-slate-500">
                        {vol ? 'volzet' : `${k.leden[i].length}/${k.max}`}
                      </span>
                    </div>
                    <div className="mt-1 min-h-6 text-slate-600">{k.leden[i].map((x) => x.naam).join(', ')}</div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  const aanDeBeurt = tv.team === mijnTeam;
  const beurtTeam = teams[tv.team];

  if (sessie.status === 'vraag' && (tv.fase === 'kiezen' || tv.fase === 'zet')) {
    const ikKies = tv.kiezerId === spelerId;
    let inhoud: ReactNode;
    if (!ikKies) {
      inhoud = (
        <Kaart>
          <div className="text-center text-xl">
            <span className="font-semibold" style={{ color: beurtTeam?.kleur }}>
              {tv.kiezerNaam ?? beurtTeam?.naam}
            </span>{' '}
            {tv.fase === 'kiezen' ? 'kiest een vak…' : 'kiest een kolom…'}
          </div>
        </Kaart>
      );
    } else if (mijn) {
      inhoud = <Kaart>✓ Gekozen. Kijk naar het bord!</Kaart>;
    } else if (tv.fase === 'kiezen') {
      const vakken = tv.vakken ?? [];
      const categorieen = [...new Set(vakken.map((x) => x.categorie))];
      const inCategorie = vakken.filter((x) => x.categorie === categorie);
      inhoud = (
        <div className="space-y-3">
          <div className="rounded-xl bg-amber-100 px-4 py-2 text-xl font-semibold text-black">🎯 Jij kiest een vak voor je team!</div>
          {categorie === null ? (
            <div className="grid grid-cols-2 gap-2">
              {categorieen.map((c) => {
                const vrij = vakken.filter((x) => x.categorie === c && x.vrij).length;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!vrij}
                    onClick={() => setCategorie(c)}
                    className="rounded-lg bg-indigo-700 px-3 py-4 text-lg font-bold text-white shadow-sm hover:bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-400"
                    data-categorie={c}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <button type="button" className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" onClick={() => setCategorie(null)}>
                  ← terug
                </button>
                <span className="font-bold">{categorie}: welk level?</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {bordNiveaus(inCategorie).map((n, i) => (
                  <button
                    key={n.punten}
                    type="button"
                    disabled={!n.vrij}
                    onClick={() => {
                      const x = trekVak(inCategorie, n.punten);
                      if (x) void stuur(x.id);
                    }}
                    className="flex flex-col items-center rounded-lg bg-indigo-600 py-3 text-white shadow-sm hover:bg-indigo-500 disabled:bg-slate-200 disabled:text-slate-400"
                    data-niveau={n.punten}
                  >
                    <span className="text-sm font-semibold">Level {i + 1}</span>
                    <span className={`font-mono text-2xl font-bold ${n.vrij ? 'text-amber-300' : ''}`}>{n.punten}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      );
    } else {
      inhoud = (
        <div className="space-y-3">
          <div className="rounded-xl bg-amber-100 px-4 py-2 text-xl font-semibold">🎯 Jij laat de schijf vallen! Kies een kolom.</div>
          <div className="grid grid-cols-7 gap-2">
            {(tv.kolommen ?? []).map((vrij, k) => (
              <button
                key={k}
                type="button"
                disabled={!vrij}
                onClick={() => void stuur(String(k))}
                className="rounded-xl py-4 text-3xl font-bold text-white shadow-sm hover:brightness-110 disabled:opacity-30"
                style={{ background: beurtTeam?.kleur }}
                aria-label={`Kolom ${k + 1}`}
              >
                {k + 1}
              </button>
            ))}
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {kop}
        {inhoud}
      </div>
    );
  }

  const vraagKaart = (
    <div className="rounded-2xl bg-surface p-6 shadow-sm">
      {v.categorie && <div className="mb-1 text-sm font-semibold text-slate-500">{v.categorie}</div>}
      <VraagTekst vraag={v} afbeeldingen={sessie.afbeeldingen} className="text-2xl leading-snug font-medium" />
    </div>
  );

  if (sessie.status === 'vraag') {
    const rest = tv.tijd && sessie.vraagStart ? Math.ceil((new Date(sessie.vraagStart).getTime() + tv.tijd * 1000 - nu) / 1000) : null;
    return (
      <div className="space-y-4">
        {kop}
        <div className={`flex items-center gap-3 rounded-xl px-4 py-2 text-lg font-semibold ${aanDeBeurt ? 'bg-amber-100' : 'bg-slate-100 text-slate-600'}`} data-beurt>
          {aanDeBeurt ? (tv.spel === 'bom' ? '💣 De bom ligt bij jullie: het eerste antwoord van je team telt!' : '🔥 Jouw team is aan de beurt!') : `Oefen mee: ${beurtTeam?.naam ?? 'een ander team'} is aan de beurt.`}
          {rest !== null && !mijn && <span className={`ml-auto font-mono text-xl ${rest <= 5 ? 'text-red-600' : ''}`}>{Math.max(0, rest)}s</span>}
        </div>
        {vraagKaart}
        {mijn ? (
          <Kaart>
            <div className="text-center text-xl">
              <div className="text-4xl">✉️</div>
              <p className="mt-2 text-slate-600">
                {mijn.antwoord === OVERSLAAN ? 'Overgeslagen ⏭' : (
                  <>
                    Je antwoord: <AntwoordTekst vraag={v} antwoord={mijn.antwoord} />
                  </>
                )}
              </p>
            </div>
          </Kaart>
        ) : rest !== null && rest <= 0 ? (
          <Kaart>⏰ De tijd is om.</Kaart>
        ) : (
          <>
            <Beantwoord key={sessie.vraagNr} vraag={v} zaad={`${spelerId}:${sessie.vraagNr}`} onVerstuur={stuur} />
            {tv.spel === 'bom' && aanDeBeurt && (
              <button type="button" onClick={() => void stuur(OVERSLAAN).catch(() => {})} className="rounded-xl border border-slate-300 bg-surface px-4 py-2 font-semibold hover:bg-slate-50">
                ⏭ Overslaan (20 s straftijd)
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  // Uitslag van de vraag (of de bom ontplofte).
  const u = sessie.oplossing?.teambord;
  if (u?.overgeslagen) {
    return (
      <div className="space-y-4">
        {kop}
        <div className="rounded-2xl bg-amber-100 p-6 text-center text-xl font-semibold text-amber-900 shadow-sm" data-team-uitslag>
          <div className="text-5xl">⏭</div>
          <div className="mt-2">{u.tekst}</div>
        </div>
      </div>
    );
  }
  if (u?.boem) {
    return (
      <div className="space-y-4">
        {kop}
        <div className="pop rounded-2xl bg-red-600 p-8 text-center text-white shadow-sm" data-boem>
          <div className="text-7xl">💥</div>
          <div className="mt-2 text-3xl font-black">{u.tekst}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {kop}
      <div className={`rounded-2xl p-6 text-center text-white shadow-sm ${mijn?.juist ? 'bg-emerald-600' : 'bg-red-600'}`} data-resultaat>
        <div className="text-5xl">{mijn ? (mijn.juist ? '✓' : mijn.antwoord === OVERSLAAN ? '⏭' : '✗') : '⏰'}</div>
        <div className="mt-2 text-3xl font-bold">{mijn ? (mijn.juist ? 'Juist!' : mijn.antwoord === OVERSLAAN ? 'Overgeslagen' : 'Fout') : 'Geen antwoord'}</div>
        {mijn && mijn.antwoord !== OVERSLAAN && (
          <div className="mt-1 text-lg opacity-90">
            Jouw antwoord: <AntwoordTekst vraag={v} antwoord={mijn.antwoord} />
          </div>
        )}
      </div>
      {u && (
        <div className="rounded-2xl bg-surface px-5 py-3 text-xl font-semibold shadow-sm" style={{ color: teams[u.team]?.kleur }} data-team-uitslag>
          {u.tekst}
        </div>
      )}
      {sessie.oplossing && (
        <div className="rounded-2xl border-2 border-emerald-400 bg-surface p-5">
          <div className="text-sm font-semibold tracking-wide text-emerald-700 uppercase">Juiste antwoord</div>
          <RichText text={sessie.oplossing.antwoord} className="mt-1 text-2xl font-semibold" />
          {sessie.oplossing.uitleg && <RichText text={sessie.oplossing.uitleg} className="mt-2 text-slate-700" />}
        </div>
      )}
    </div>
  );
}

function Kaart({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl bg-surface p-6 text-lg shadow-sm">{children}</div>;
}
