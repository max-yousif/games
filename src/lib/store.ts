import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VOORBEELDSETS } from '../content/voorbeelden';
import { KEYS, loadEigenaar, loadKlassen, loadSessies, loadSets, loadVoorbeelden, opslagVol, saveEigenaar, saveKlassen, saveSessies, saveSets, saveVoorbeelden, vergeetKeuzes } from './storage';
import { isBewaard, ruimOp, telGespeeld as telSpel } from './session';
import type { Klas, Sessie, Vragenset } from './types';
import { leesLeerkracht, LEERKRACHT_SLEUTEL, useAccount, type Account } from './account';
import { useCloud, vergeetCloud, type Cloud } from './useCloud';
import { useGedeeld, zonderEigen, type GedeeldeSet } from './gedeeld';

/** Voegt voorbeeldsets toe die nog nooit toegevoegd werden. */
function metVoorbeelden(sets: Vragenset[]): Vragenset[] {
  const gezien = new Set(loadVoorbeelden() ?? []);
  const nieuw = VOORBEELDSETS.filter((v) => !gezien.has(v.voorbeeld!) && !sets.some((s) => s.id === v.id));
  return nieuw.length ? [...sets, ...nieuw] : sets;
}

const zelfdeItems = <T>(a: readonly T[], b: readonly T[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * De spellen die een ander tabblad bewaarde, met wat hier intussen veranderde maar nog niet
 * weggeschreven was (`vorige` is wat hier het laatst in de opslag stond).
 */
export function neemOver(mijn: readonly Sessie[], vorige: readonly Sessie[], nieuw: readonly Sessie[]): { lijst: Sessie[]; inOpslag: Sessie[] } {
  const hier = new Map(mijn.map((s) => [s.id, s]));
  const toen = new Map(vorige.map((s) => [s.id, s]));
  // Wat gelijk bleef, houdt hetzelfde object (anders denkt de cloud dat er iets veranderde).
  const inOpslag = nieuw.map((s) => {
    const m = hier.get(s.id);
    return m && JSON.stringify(m) === JSON.stringify(s) ? m : s;
  });
  const lijst = inOpslag.flatMap((s) => {
    const m = hier.get(s.id);
    if (!m) return toen.has(s.id) ? [] : [s];
    return m !== toen.get(s.id) ? [m] : [s];
  });
  for (const m of mijn) if (m !== toen.get(m.id) && !lijst.some((s) => s.id === m.id)) lijst.push(m);
  return { lijst, inOpslag };
}

export interface Store {
  sets: Vragenset[];
  /** Vragensets van andere leerkrachten die met jou delen (enkel spelen). */
  gedeeld: GedeeldeSet[];
  klassen: Klas[];
  sessies: Sessie[];
  setSets: (f: (s: Vragenset[]) => Vragenset[]) => void;
  setKlassen: (f: (k: Klas[]) => Klas[]) => void;
  setSessies: (f: (s: Sessie[]) => Sessie[]) => void;
  /** Vervangt of voegt één sessie toe. */
  bewaarSessie: (s: Sessie) => void;
  /** Een afgelopen spel meetellen in de statistiek van de vragenset (bij Afsluiten). */
  telGespeeld: (sessieId: string) => void;
  /** Het leerkrachtaccount. */
  account: Account;
  /** Vragensets, klassen en resultaten in de cloud (zolang de leerkracht aangemeld is). */
  cloud: Cloud;
  /** Afmelden; met wissen ook alles van deze browser verwijderen (gedeelde computer). */
  afmelden: (wissen: boolean) => Promise<void>;
}

/** Met `gedeeld` = false (bv. op het bord tijdens een spel) worden de gedeelde sets niet opgehaald. */
export function useStore({ gedeeld: gedeeldNodig = true }: { gedeeld?: boolean } = {}): Store {
  const [sets, setSetsState] = useState(() => metVoorbeelden(loadSets()));
  const [klassen, setKlassenState] = useState(loadKlassen);
  // Niet-bewaarde spellen die afgelopen zijn of stilliggen, meteen opruimen.
  const [sessies, setSessiesState] = useState(() => {
    const alle = loadSessies();
    const over = ruimOp(alle);
    if (over.length !== alle.length) saveSessies(over);
    return over;
  });

  useEffect(() => saveVoorbeelden([...new Set([...(loadVoorbeelden() ?? []), ...VOORBEELDSETS.map((v) => v.voorbeeld!)])]), []);
  useEffect(() => saveSets(sets), [sets]);
  useEffect(() => saveKlassen(klassen), [klassen]);
  // Tijdens een live spel verandert dit na elk antwoord en wordt het steeds groter: niet telkens
  // meteen bewaren, wel bij het sluiten van de pagina.
  const sessiesRef = useRef(sessies);
  sessiesRef.current = sessies;
  // Wat er (voor zover dit tabblad weet) in de opslag staat. Enkel schrijven wat hier veranderde: een
  // ander tabblad kan intussen iets bewaard hebben.
  const inOpslag = useRef(sessies);
  const uidRef = useRef<string | null>(null);
  const herlaadt = useRef(false);
  const schrijfSessies = useCallback(() => {
    if (herlaadt.current || zelfdeItems(sessiesRef.current, inOpslag.current)) return;
    saveSessies(sessiesRef.current);
    // Volle opslag: later opnieuw proberen.
    if (!opslagVol()) inOpslag.current = sessiesRef.current;
  }, []);
  useEffect(() => {
    const t = window.setTimeout(schrijfSessies, 1000);
    return () => window.clearTimeout(t);
  }, [sessies, schrijfSessies]);
  useEffect(() => {
    window.addEventListener('pagehide', schrijfSessies);
    return () => window.removeEventListener('pagehide', schrijfSessies);
  }, [schrijfSessies]);

  // Een ander tabblad van deze browser wijzigde iets: overnemen. Meldde het af of met een ander
  // account aan, dan opnieuw laden zonder nog iets weg te schrijven.
  useEffect(() => {
    const over = (e: StorageEvent) => {
      if (e.key === KEYS.sets) setSetsState((oud) => (JSON.stringify(oud) === e.newValue ? oud : loadSets()));
      else if (e.key === KEYS.klassen) setKlassenState((oud) => (JSON.stringify(oud) === e.newValue ? oud : loadKlassen()));
      else if (e.key === KEYS.sessies) {
        const r = neemOver(sessiesRef.current, inOpslag.current, loadSessies());
        inOpslag.current = r.inOpslag;
        sessiesRef.current = r.lijst;
        setSessiesState(r.lijst);
      } else if (e.key === LEERKRACHT_SLEUTEL && uidRef.current && leesLeerkracht()?.uid !== uidRef.current) {
        herlaadt.current = true;
        window.location.reload();
      }
    };
    window.addEventListener('storage', over);
    return () => window.removeEventListener('storage', over);
  }, []);

  // "Resultaten bewaren" op het eindscherm: het spel komt bij de resultaten en telt mee in de
  // statistiek van zijn vragenset (anders niet).
  const telGespeeld = useCallback((id: string) => {
    const s = sessiesRef.current.find((x) => x.id === id);
    if (!s) return;
    if (!s.geteld) setSetsState((all) => telSpel(all, [s]));
    setSessiesState((all) => all.map((x) => (x.id === id ? { ...x, geteld: true, bewaard: true } : x)));
  }, []);

  const bewaarSessie = useCallback(
    (s: Sessie) => setSessiesState((all) => (all.some((x) => x.id === s.id) ? all.map((x) => (x.id === s.id ? s : x)) : [...all, s])),
    [],
  );

  const account = useAccount();
  const uid = account.leerkracht?.uid ?? null;
  uidRef.current = uid;
  // Enkel bewaarde spellen gaan naar de cloud; een lopend (nog niet bewaard) spel blijft lokaal staan.
  const zetLokaal = useCallback((l: { sets: Vragenset[]; klassen: Klas[]; sessies: Sessie[] }) => {
    setSetsState(l.sets);
    setKlassenState(l.klassen);
    setSessiesState((oud) => [...l.sessies, ...oud.filter((s) => !isBewaard(s) && !l.sessies.some((x) => x.id === s.id))]);
  }, []);
  // Tijdens een spel verandert het lopende (niet bewaarde) spel om de paar seconden: dezelfde lijst
  // bewaarde spellen houden, anders synchroniseert de cloud telkens opnieuw voor niets.
  const vorigeBewaard = useRef<Sessie[]>([]);
  const bewaardeSessies = useMemo(() => {
    const nieuw = sessies.filter(isBewaard);
    const oud = vorigeBewaard.current;
    if (nieuw.length === oud.length && nieuw.every((s, i) => s === oud[i])) return oud;
    vorigeBewaard.current = nieuw;
    return nieuw;
  }, [sessies]);

  // De gegevens in deze browser horen bij één account. Meldt een ander account aan, dan begint
  // het leeg en haalt het enkel zijn eigen gegevens uit de cloud (anders zou het die van het vorige
  // account overnemen en opsturen). Gegevens van vóór het aanmelden horen bij het eerste account.
  const [eigenaar, setEigenaar] = useState(loadEigenaar);
  useEffect(() => {
    if (!uid || uid === eigenaar) return;
    if (eigenaar) {
      setSetsState([]);
      setKlassenState([]);
      setSessiesState([]);
      vergeetKeuzes();
    }
    // Opnieuw beginnen met de cloud van dit account: alles ophalen. Wat vroeger als gesynchroniseerd
    // onthouden werd, zou anders als "lokaal gewist" gelden en op de server gewist worden.
    vergeetCloud(uid);
    saveEigenaar(uid);
    setEigenaar(uid);
  }, [uid, eigenaar]);
  const cloud = useCloud(uid && uid === eigenaar ? uid : null, { sets, klassen, sessies: bewaardeSessies }, zetLokaal);
  const alleGedeeld = useGedeeld(uid, gedeeldNodig);
  const gedeeld = useMemo(() => zonderEigen(alleGedeeld, sets), [alleGedeeld, sets]);

  const afmelden = useCallback(
    async (wissen: boolean) => {
      if (uid) vergeetCloud(uid);
      await account.afmelden();
      if (wissen) {
        zetLokaal({ sets: [], klassen: [], sessies: [] });
        setSessiesState([]);
      }
    },
    [uid, account, zetLokaal],
  );

  return { sets, gedeeld, klassen, sessies, setSets: setSetsState, setKlassen: setKlassenState, setSessies: setSessiesState, bewaarSessie, telGespeeld, account, cloud, afmelden };
}

/** Voorbeeldsets (opnieuw) toevoegen, bv. nadat ze gewist werden. */
export function ontbrekendeVoorbeelden(sets: readonly Vragenset[]): Vragenset[] {
  return VOORBEELDSETS.filter((v) => !sets.some((s) => s.id === v.id));
}
