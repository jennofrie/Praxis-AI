import { MeasureValidationError, type Band, type ItemDef } from './types';

export function bandFor(bands: readonly Band[], score: number): Band {
  const band = bands.find((b) => score >= b.min && score <= b.max);
  if (!band) throw new MeasureValidationError(`Score ${score} is outside the instrument range`);
  return band;
}

/** Validates a complete response set: one allowed value per item, nothing missing, nothing extra. */
export function validateResponses(items: readonly ItemDef[], responses: readonly number[]): void {
  if (!Array.isArray(responses)) throw new MeasureValidationError('Responses must be a list');
  if (responses.length !== items.length) {
    throw new MeasureValidationError(`Expected ${items.length} responses, received ${responses.length}. Every item must be answered.`);
  }
  items.forEach((item, i) => {
    const v = responses[i];
    if (typeof v !== 'number' || !Number.isFinite(v) || !item.options.some((o) => o.value === v)) {
      throw new MeasureValidationError(`Item ${i + 1} (“${item.text}”) has an invalid response`);
    }
  });
}

export const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

export function likert(labels: readonly string[], start = 0): { value: number; label: string }[] {
  return labels.map((label, i) => ({ value: start + i, label }));
}
