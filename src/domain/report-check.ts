/**
 * One check for report sign-off readiness: citation verification, the language guard,
 * §34 coverage (for justifications) and unfilled placeholders. Pure and deterministic.
 */
import { verifyDraft, type EvidenceItem, type ReportSection, type Verification } from './evidence';
import { lintClinicalText, type LintFinding } from './compliance/language';
import { section34Coverage, type CriterionCoverage } from './compliance/section34';
import { countPlaceholders, type ReportType } from './report-drafting';

export interface ReportCheck {
  verify: Verification;
  lint: { block: number; warn: number; info: number; findings: (LintFinding & { section: string })[] };
  s34: CriterionCoverage[] | null;
  placeholders: number;
  blockers: string[];
  warnings: string[];
  canSign: boolean;
  checkedAt: string;
}

export function checkReport(type: ReportType, sections: ReportSection[], pack: EvidenceItem[], now: Date = new Date()): ReportCheck {
  const verify = verifyDraft(sections, pack);
  const findings = sections.flatMap((s) => lintClinicalText(s.body).map((f) => ({ ...f, section: s.id })));
  const lint = {
    block: findings.filter((f) => f.severity === 'block').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
    findings,
  };
  const s34 = type === 'section34_justification' ? section34Coverage(sections.map((s) => s.body).join('\n\n')) : null;
  const placeholders = countPlaceholders(sections);

  const blockers: string[] = [];
  if (verify.unknownCitations.length) blockers.push(`${verify.unknownCitations.length} citation${verify.unknownCitations.length > 1 ? 's' : ''} to evidence that does not exist`);
  if (verify.unsupportedNumbers.length) blockers.push(`${verify.unsupportedNumbers.length} sentence${verify.unsupportedNumbers.length > 1 ? 's' : ''} with figures not found in the cited evidence`);
  if (lint.block) blockers.push(`${lint.block} blocking language issue${lint.block > 1 ? 's' : ''}`);
  if (placeholders) blockers.push(`${placeholders} placeholder${placeholders > 1 ? 's' : ''} still to complete`);
  if (sections.every((s) => !s.body.trim())) blockers.push('the report is empty');

  const warnings: string[] = [];
  if (verify.uncitedClaims.length) warnings.push(`${verify.uncitedClaims.length} factual sentence${verify.uncitedClaims.length > 1 ? 's' : ''} without a citation`);
  if (lint.warn) warnings.push(`${lint.warn} language warning${lint.warn > 1 ? 's' : ''}`);
  const uncovered = s34?.filter((c) => !c.covered) ?? [];
  if (uncovered.length) warnings.push(`§34(1)(${uncovered.map((c) => c.criterion).join(', ')}) not evidenced`);

  return { verify, lint, s34, placeholders, blockers, warnings, canSign: blockers.length === 0, checkedAt: now.toISOString() };
}
