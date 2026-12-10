import type { Instrument } from '@/domain/measures/types';
import { fmtDate } from '@/lib/format';

export interface TrendPoint {
  id: string;
  date: string;
  total: number;
}

const BAND_FILL = ['var(--positive)', 'var(--caution)', 'var(--caution)', 'var(--danger)', 'var(--danger)'];

/**
 * Outcome trajectory with:
 * - severity bands in the background,
 * - the reliable-change envelope around the baseline (points outside it are real change),
 * - the clinical cutoff, when the instrument has one.
 * The y-axis is oriented so improvement always reads upward, whatever the instrument's direction.
 */
export function TrendChart({ instrument, points, height = 240 }: { instrument: Instrument; points: TrendPoint[]; height?: number }) {
  const W = 680;
  const H = height;
  const pad = { l: 58, r: 150, t: 14, b: 30 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  if (points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));

  // TUG has an open-ended maximum, so fit the axis to the data with headroom.
  const lo = instrument.id === 'tug' ? Math.max(0, Math.floor(Math.min(...sorted.map((p) => p.total)) - 6)) : instrument.min;
  const hi = instrument.id === 'tug' ? Math.ceil(Math.max(...sorted.map((p) => p.total), instrument.clinicalCutoff?.value ?? 0) + 6) : instrument.max;
  const better = instrument.direction === 'higher-better';
  const y = (v: number) => {
    const f = (v - lo) / (hi - lo || 1);
    return pad.t + (better ? 1 - f : f) * ih;
  };
  const t0 = Date.parse(sorted[0]!.date);
  const t1 = Date.parse(sorted[sorted.length - 1]!.date);
  const x = (d: string) => (t1 === t0 ? pad.l + iw / 2 : pad.l + ((Date.parse(d) - t0) / (t1 - t0)) * iw);

  const baseline = sorted[0]!.total;
  const rc = instrument.reliableChange.value;
  const envTop = Math.min(y(baseline - rc), y(baseline + rc));
  const envBottom = Math.max(y(baseline - rc), y(baseline + rc));

  const bands = instrument.bands
    .map((b, i, all) => ({ ...b, a: Math.max(i === 0 ? lo : b.min, lo), z: Math.min(i === all.length - 1 ? hi : all[i + 1]!.min, hi) }))
    .filter((b) => b.z > b.a);

  const path = sorted.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.total).toFixed(1)}`).join(' ');
  const ticks = sorted.length > 2 ? [sorted[0]!, sorted[Math.floor(sorted.length / 2)]!, sorted[sorted.length - 1]!] : sorted;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`${instrument.shortName} trend: ${sorted.map((p) => `${fmtDate(p.date)} ${p.total}`).join(', ')}`}
    >
      {bands.map((b) => {
        const top = Math.min(y(b.a), y(b.z));
        const h = Math.abs(y(b.z) - y(b.a));
        return (
          <g key={b.label}>
            <rect x={pad.l} y={top} width={iw} height={h} fill={BAND_FILL[b.level]} opacity={0.08 + b.level * 0.035} />
            {h > 11 ? (
              <text x={W - pad.r + 8} y={top + h / 2 + 3.5} fontSize="10" className="fill-ink-3" fontFamily="var(--font-sans)">
                {b.label.length > 26 ? `${b.label.slice(0, 25)}…` : b.label}
              </text>
            ) : null}
          </g>
        );
      })}

      {instrument.clinicalCutoff && instrument.clinicalCutoff.value > lo && instrument.clinicalCutoff.value < hi ? (
        <g>
          <line x1={pad.l} x2={pad.l + iw} y1={y(instrument.clinicalCutoff.value)} y2={y(instrument.clinicalCutoff.value)} stroke="var(--ink-2)" strokeDasharray="2 3" opacity={0.6} />
          <text x={pad.l + 4} y={y(instrument.clinicalCutoff.value) - 4} fontSize="10" className="fill-ink-3" fontFamily="var(--font-mono)">
            cutoff {instrument.clinicalCutoff.value}
          </text>
        </g>
      ) : null}

      {sorted.length > 1 ? (
        <g>
          <rect x={pad.l} y={envTop} width={iw} height={Math.max(0, envBottom - envTop)} fill="none" stroke="var(--ink-3)" strokeDasharray="4 4" rx={4} opacity={0.8} />
          <text x={pad.l + iw - 4} y={envTop - 4} textAnchor="end" fontSize="10" className="fill-ink-3" fontFamily="var(--font-mono)">
            baseline ±{rc}
          </text>
        </g>
      ) : null}

      {/* y-axis labels */}
      {[lo, hi].map((v) => (
        <text key={v} x={pad.l - 8} y={y(v) + 3.5} textAnchor="end" fontSize="10" className="fill-ink-3" fontFamily="var(--font-mono)">
          {v}
        </text>
      ))}
      <text x={pad.l - 8} y={pad.t + ih / 2} textAnchor="end" fontSize="10" className="fill-ink-3" fontFamily="var(--font-sans)">
        better ↑
      </text>

      <path d={path} fill="none" stroke="var(--ink)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      {sorted.map((p, i) => {
        const delta = p.total - baseline;
        const reliable = i > 0 && Math.abs(delta) + 1e-9 >= rc;
        const improved = instrument.direction === 'higher-worse' ? delta < 0 : delta > 0;
        const fill = !reliable ? 'var(--ink-2)' : improved ? 'var(--positive)' : 'var(--danger)';
        return (
          <g key={p.id}>
            <circle cx={x(p.date)} cy={y(p.total)} r={i === sorted.length - 1 ? 5.5 : 4.2} fill={fill} stroke="var(--surface)" strokeWidth="2">
              <title>{`${fmtDate(p.date)}: ${p.total}${instrument.unit ?? ''}`}</title>
            </circle>
            {i === sorted.length - 1 || i === 0 ? (
              <text x={x(p.date)} y={y(p.total) - 10} textAnchor="middle" fontSize="11" className="fill-ink" fontFamily="var(--font-mono)">
                {p.total}
              </text>
            ) : null}
          </g>
        );
      })}

      {ticks.map((p) => (
        <text key={`t-${p.id}`} x={x(p.date)} y={H - 8} textAnchor="middle" fontSize="10" className="fill-ink-3" fontFamily="var(--font-mono)">
          {fmtDate(p.date, 'short').replace(/ \d{4}$/, '')}
        </text>
      ))}
    </svg>
  );
}
