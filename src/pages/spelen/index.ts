import type { SpelType } from '../../lib/types';
import { BOM } from './Bom';
import { CHALLENGER } from './Challenger';
import { CLUEDO } from './Cluedo';
import { CODEKRAKER } from './Codekraker';
import { ESCAPE_ROOM } from './EscapeRoom';
import type { SpelDef } from './gedeeld';
import { GRAFIEKJACHT } from './Grafiekjacht';
import { KWADRATENTOREN } from './Kwadratentoren';
import { LIVE_QUIZ } from './LiveQuiz';
import { PUZZEL } from './Puzzel';
import { QUIZBORD } from './Quizbord';
import { TERRITORIUM } from './Territorium';
import { TOUWTREKKEN } from './Touwtrekken';
import { VIER_OP_EEN_RIJ } from './VierOpEenRij';
import { WHODUNIT } from './Whodunit';

/** Alle spellen, in de volgorde van stap 1. */
export const SPELLEN: SpelDef[] = [QUIZBORD, VIER_OP_EEN_RIJ, BOM, LIVE_QUIZ, ESCAPE_ROOM, KWADRATENTOREN, CODEKRAKER, TERRITORIUM, CHALLENGER, TOUWTREKKEN, PUZZEL, GRAFIEKJACHT, CLUEDO, WHODUNIT];

export const BORD_SPELLEN: SpelType[] = ['quizbord', 'vieropeenrij', 'bom'];
/** Een raadsel oplossen in plaats van zoveel mogelijk vragen: minder vaak gespeeld, dus onderaan. */
export const RAADSEL_SPELLEN: SpelType[] = ['escape', 'cluedo', 'whodunit'];

export function spelDef(type: SpelType): SpelDef {
  return SPELLEN.find((s) => s.type === type)!;
}
