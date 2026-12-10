export type InstrumentId = 'phq9' | 'gad7' | 'k10' | 'dass21' | 'barthel' | 'tug';
export type Discipline = 'occupational_therapy' | 'psychology' | 'physiotherapy' | 'speech_pathology' | 'other';

/** Severity level: 0 is the least concern, 4 the greatest. */
export type BandLevel = 0 | 1 | 2 | 3 | 4;

export interface Band {
  label: string;
  min: number;
  max: number;
  level: BandLevel;
}

export interface ItemOption {
  value: number;
  label: string;
}

export interface ItemDef {
  id: string;
  text: string;
  options: ItemOption[];
  /** For multi-scale instruments, the subscale this item belongs to. */
  subscale?: string;
}

export type RiskKind = 'self_harm' | 'falls' | 'other';

export interface CriticalFlag {
  itemId: string | null;
  severity: 'medium' | 'high' | 'critical';
  riskKind: RiskKind;
  message: string;
}

export interface SubscaleResult {
  score: number;
  band: Band;
}

export interface ScoreResult {
  total: number;
  band: Band;
  subscales?: Record<string, SubscaleResult>;
  critical: CriticalFlag[];
}

export interface ThresholdSource {
  value: number;
  source: string;
}

export interface Instrument {
  id: InstrumentId;
  name: string;
  shortName: string;
  description: string;
  disciplines: Discipline[];
  kind: 'self-report' | 'clinician-rated' | 'timed';
  instructions: string;
  items: ItemDef[];
  min: number;
  max: number;
  unit?: string;
  /** 'higher-worse': a falling score is improvement (PHQ-9, TUG seconds). */
  direction: 'higher-worse' | 'higher-better';
  bands: Band[];
  reliableChange: ThresholdSource;
  clinicalCutoff?: ThresholdSource;
  subscaleReliableChange?: Record<string, ThresholdSource>;
  licence: string;
  score(responses: readonly number[]): ScoreResult;
}

export class MeasureValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MeasureValidationError';
  }
}
