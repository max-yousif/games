import type { SpelType } from '../../lib/types';
import { BOM } from './Bom';
import { CHALLENGER } from './Challenger';
import { CLUEDO } from './Cluedo';
import { CODEKRAKER } from './Codekraker';
import { CODEWEDSTRIJD } from './Codewedstrijd';
import { ESCAPE_ROOM } from './EscapeRoom';
import type { SpelDef } from './gedeeld';
import { GRAFIEKJACHT } from './Grafiekjacht';
import { KWADRATENTOREN } from './Kwadratentoren';
import { LIVE_QUIZ } from './LiveQuiz';
import { OVERBLIJVER } from './Overblijver';
import { PUZZEL } from './Puzzel';
import { QUIZBORD } from './Quizbord';
import { TERRITORIUM } from './Territorium';
import { TOUWTREKKEN } from './Touwtrekken';
import { VIER_OP_EEN_RIJ } from './VierOpEenRij';
import { WHODUNIT } from './Whodunit';

/** Alle spellen, in de volgorde van stap 1. */
export const SPELLEN: SpelDef[] = [QUIZBORD, VIER_OP_EEN_RIJ, BOM, LIVE_QUIZ, OVERBLIJVER, ESCAPE_ROOM, KWADRATENTOREN, CODEKRAKER, TERRITORIUM, CHALLENGER, TOUWTREKKEN, PUZZEL, GRAFIEKJACHT, CODEWEDSTRIJD, CLUEDO, WHODUNIT].map((d) => ({
  ...d,
  naam: SPEL_INFO[d.type].naam,
  icoon: SPEL_INFO[d.type].icoon,
}));

export { BORD_SPELLEN, RAADSEL_SPELLEN } from '../../lib/spellen';
import { SPEL_INFO } from '../../lib/spellen';

export function spelDef(type: SpelType): SpelDef {
  return SPELLEN.find((s) => s.type === type)!;
}
