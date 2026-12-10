/**
 * Deterministic clinical-language linter for NDIS documentation.
 * The rules are explainable regexes, not a model, so a finding can always be traced to one rule.
 */

export type LintSeverity = 'block' | 'warn' | 'info';

export interface LintFinding {
  ruleId: string;
  severity: LintSeverity;
  start: number;
  end: number;
  match: string;
  message: string;
  suggestion?: string;
}

interface Rule {
  id: string;
  severity: LintSeverity;
  pattern: RegExp;
  message: string;
  suggestion?: string | ((m: string) => string);
  /** Skip the match when the surrounding sentence satisfies this test (for example, it already contains a number). */
  unless?: (sentence: string) => boolean;
}

const hasQuantity = (s: string) => /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|half|twice)\b/i.test(s);

export const LANGUAGE_RULES: Rule[] = [
  {
    id: 'stigmatising-wheelchair',
    severity: 'block',
    pattern: /\b(wheelchair[- ]bound|confined to a wheelchair)\b/gi,
    message: 'Stigmatising description of mobility equipment.',
    suggestion: 'uses a wheelchair',
  },
  {
    id: 'suffers-from',
    severity: 'block',
    pattern: /\b(suffers? from|suffering from|afflicted (?:with|by)|(?:a )?victim of)\b/gi,
    message: 'Frames disability as suffering. Describe the condition neutrally.',
    suggestion: 'lives with / has',
  },
  {
    id: 'outdated-terms',
    severity: 'block',
    pattern: /\b(mentally retarded|retarded|handicapped|the disabled|invalid(?:s)?(?= person| people))\b/gi,
    message: 'Outdated and offensive terminology.',
    suggestion: 'person with (an intellectual) disability',
  },
  {
    id: 'patient',
    severity: 'warn',
    pattern: /\bpatients?\b/gi,
    message: 'NDIS documentation refers to participants, not patients.',
    suggestion: (m) => (m.toLowerCase().endsWith('s') ? 'participants' : 'participant'),
  },
  {
    id: 'non-compliant',
    severity: 'warn',
    pattern: /\bnon[- ]?complian(?:t|ce)\b/gi,
    message: 'Implies fault. Describe what happened and why, if known.',
    suggestion: 'did not complete / chose not to',
  },
  {
    id: 'challenging-behaviour',
    severity: 'warn',
    pattern: /\bchallenging behaviou?rs?\b/gi,
    message: 'The NDIS Commission uses “behaviours of concern”. Describe the behaviour and its function.',
    suggestion: 'behaviours of concern',
  },
  {
    id: 'functioning-labels',
    severity: 'warn',
    pattern: /\b(high|low)[- ]functioning\b/gi,
    message: 'Functioning labels hide support needs. Describe specific capacities and supports instead.',
  },
  {
    id: 'condition-first',
    severity: 'warn',
    pattern: /\b(?:an?|the) (schizophrenic|epileptic|diabetic|paraplegic|quadriplegic)\b/gi,
    message: 'Condition-first label. Use person-first language unless the participant prefers otherwise.',
    suggestion: 'a person with …',
  },
  {
    id: 'unquantified-change',
    severity: 'warn',
    pattern: /\b(significant(?:ly)? (?:improve(?:d|ment)|progress|gains?|decline|deteriorat(?:ed|ion))|(?:greatly|vastly|much|markedly) improved|good progress|great progress)\b/gi,
    message: 'Unquantified change. Planners look for a measure, a frequency or an observed task.',
    suggestion: 'state the measure or observation (e.g. “PHQ-9 18 → 11”, “from 5 prompts to 2”)',
    unless: hasQuantity,
  },
  {
    id: 'unqualified-prognosis',
    severity: 'info',
    pattern: /\bwill (?:definitely |certainly )?(?:benefit|improve|achieve|regain|become independent)\b/gi,
    message: 'Prognostic claim stated as certainty.',
    suggestion: 'is likely to / is expected to … based on …',
  },
  {
    id: 'absolute-language',
    severity: 'info',
    pattern: /\b(always|never|completely|totally|impossible)\b/gi,
    message: 'Absolute language. Check that it is literally accurate and observed.',
  },
  {
    id: 'treatment',
    severity: 'info',
    pattern: /\btreatment\b/gi,
    message: 'NDIS funds supports, not treatment. Health treatment sits with the health system and may weaken a reasonable-and-necessary case.',
    suggestion: 'therapy support / capacity building',
  },
];

function sentenceAround(text: string, start: number, end: number): string {
  const before = text.lastIndexOf('.', start - 1);
  const after = text.indexOf('.', end);
  return text.slice(before + 1, after === -1 ? text.length : after + 1);
}

export function lintClinicalText(text: string): LintFinding[] {
  const findings: LintFinding[] = [];
  for (const rule of LANGUAGE_RULES) {
    rule.pattern.lastIndex = 0;
    for (const m of text.matchAll(rule.pattern)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (rule.unless?.(sentenceAround(text, start, end))) continue;
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        start,
        end,
        match: m[0],
        message: rule.message,
        suggestion: typeof rule.suggestion === 'function' ? rule.suggestion(m[0]) : rule.suggestion,
      });
    }
  }
  // Earlier first. At the same position, the more severe finding wins the slot.
  const rank: Record<LintSeverity, number> = { block: 0, warn: 1, info: 2 };
  findings.sort((a, b) => a.start - b.start || rank[a.severity] - rank[b.severity]);
  return findings.filter((f, i, all) => i === 0 || !(f.start < all[i - 1]!.end && f.start >= all[i - 1]!.start));
}

export function lintSummary(findings: readonly LintFinding[]): Record<LintSeverity, number> {
  return findings.reduce<Record<LintSeverity, number>>(
    (acc, f) => ({ ...acc, [f.severity]: acc[f.severity] + 1 }),
    { block: 0, warn: 0, info: 0 },
  );
}
