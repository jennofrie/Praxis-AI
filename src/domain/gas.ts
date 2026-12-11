/**
 * Goal Attainment Scaling (Kiresuk & Sherman, 1968).
 * Each goal is rated -2 (much less than expected) to +2 (much more than expected),
 * where 0 is the expected outcome. The aggregate T-score has mean 50 and SD 10
 * when outcomes land as expected.
 *
 *   T = 50 + 10·Σ(wᵢxᵢ) / √((1−ρ)·Σwᵢ² + ρ·(Σwᵢ)²)
 *
 * ρ is the assumed inter-goal correlation, conventionally 0.3.
 */

export type GasLevel = -2 | -1 | 0 | 1 | 2;

export const GAS_LEVELS: { level: GasLevel; label: string }[] = [
  { level: -2, label: 'Much less than expected' },
  { level: -1, label: 'Somewhat less than expected' },
  { level: 0, label: 'Expected outcome' },
  { level: 1, label: 'Somewhat more than expected' },
  { level: 2, label: 'Much more than expected' },
];

export function isGasLevel(n: number): n is GasLevel {
  return Number.isInteger(n) && n >= -2 && n <= 2;
}

export function gasTScore(goals: readonly { weight: number; level: GasLevel }[], rho = 0.3): number {
  if (goals.length === 0) throw new RangeError('GAS needs at least one rated goal');
  if (rho < 0 || rho >= 1) throw new RangeError('rho must be in [0, 1)');
  let sumWX = 0;
  let sumW = 0;
  let sumW2 = 0;
  for (const g of goals) {
    if (!(g.weight > 0)) throw new RangeError('Goal weights must be positive');
    if (!isGasLevel(g.level)) throw new RangeError(`Invalid GAS level ${g.level}`);
    sumWX += g.weight * g.level;
    sumW += g.weight;
    sumW2 += g.weight * g.weight;
  }
  const t = 50 + (10 * sumWX) / Math.sqrt((1 - rho) * sumW2 + rho * sumW * sumW);
  return Math.round(t * 100) / 100;
}

export function gasInterpretation(t: number): string {
  if (t >= 60) return 'Goals exceeded overall';
  if (t > 50) return 'Slightly above expected';
  if (t === 50) return 'Exactly as expected';
  if (t >= 40) return 'Slightly below expected';
  return 'Below expected overall';
}
