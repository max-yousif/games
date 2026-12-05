/** Een symbool per team, zodat teams niet enkel aan hun kleur te herkennen zijn. */
export const TEAM_SYMBOLEN = ['●', '▲', '■', '◆', '★', '♥', '✚', '⬢', '▼', '♣', '♠', '☀', '✿', '☾', '⚑'];
export const teamSymbool = (team: number) => TEAM_SYMBOLEN[((team % TEAM_SYMBOLEN.length) + TEAM_SYMBOLEN.length) % TEAM_SYMBOLEN.length];

/** Subtiele patronen over een kleurvlak (territorium): elke kleur ook een eigen motief, met dunne lijntjes. */
export const AANTAL_PATRONEN = 6;
/** Grootte (in pixels) van één tegel van een patroon. */
export const TEGEL = 8;
export const patroonVan = (kleur: number) => kleur % AANTAL_PATRONEN;

/** Of pixel (x, y) van een tegel bij het motief hoort (patroon 0 = effen). */
export function inPatroon(patroon: number, x: number, y: number): boolean {
  switch (patroon) {
    case 1: // schuine strepen /
      return (x + y) % TEGEL === 0;
    case 2: // stippen
      return x % 4 === 1 && y % 4 === 1;
    case 3: // horizontale strepen
      return y % TEGEL === 0;
    case 4: // schuine strepen \
      return (x - y + TEGEL) % TEGEL === 0;
    case 5: // ruitjes
      return x % TEGEL === 0 || y % TEGEL === 0;
    default:
      return false;
  }
}

/** Is de kleur (#rrggbb) donker? Dan komt het motief er licht op, anders donker. */
export function isDonker(hex: string): boolean {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}
