import { barthel } from './barthel';
import { dass21 } from './dass21';
import { gad7 } from './gad7';
import { k10 } from './k10';
import { phq9 } from './phq9';
import { tug } from './tug';
import type { Instrument, InstrumentId } from './types';

export const INSTRUMENTS: Record<InstrumentId, Instrument> = { phq9, gad7, k10, dass21, barthel, tug };
export const INSTRUMENT_LIST: Instrument[] = Object.values(INSTRUMENTS);

export function isInstrumentId(id: string): id is InstrumentId {
  return Object.prototype.hasOwnProperty.call(INSTRUMENTS, id);
}

export function getInstrument(id: string): Instrument {
  if (!isInstrumentId(id)) throw new RangeError(`Unknown instrument: ${id}`);
  return INSTRUMENTS[id];
}
