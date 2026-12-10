/** NDIS support categories relevant to allied health practice. */
export const BUDGET_CATEGORIES = {
  CB_DAILY_ACTIVITY: 'Capacity Building: Improved Daily Living',
  CB_HEALTH_WELLBEING: 'Capacity Building: Health & Wellbeing',
  CB_RELATIONSHIPS: 'Capacity Building: Improved Relationships',
  CB_SOCIAL_COMMUNITY: 'Capacity Building: Social & Community Participation',
  CB_CHOICE_CONTROL: 'Capacity Building: Improved Life Choices',
  CORE_DAILY: 'Core: Assistance with Daily Life',
  CAPITAL_AT: 'Capital: Assistive Technology',
  CAPITAL_HOME_MODS: 'Capital: Home Modifications',
} as const;

export type BudgetCategory = keyof typeof BUDGET_CATEGORIES;
export const BUDGET_CATEGORY_KEYS = Object.keys(BUDGET_CATEGORIES) as BudgetCategory[];

export const GOAL_DOMAINS = {
  daily_living: 'Daily living',
  mobility: 'Mobility',
  communication: 'Communication',
  social_community: 'Social & community',
  learning: 'Learning',
  emotional_wellbeing: 'Emotional wellbeing',
  work: 'Work',
  home: 'Home',
  health: 'Health & wellbeing',
} as const;
export type GoalDomain = keyof typeof GOAL_DOMAINS;

export const SESSION_MODES = {
  face_to_face: 'Face to face',
  telehealth: 'Telehealth',
  phone: 'Phone',
  non_face_to_face: 'Non-face-to-face (reports, planning)',
} as const;
export type SessionMode = keyof typeof SESSION_MODES;

export const PLAN_MANAGEMENT = { agency: 'NDIA-managed', plan: 'Plan-managed', self: 'Self-managed', combination: 'Combination' } as const;

export const CONSENT_KINDS = {
  ai_processing: 'AI-assisted drafting',
  information_sharing: 'Information sharing',
  service_agreement: 'Service agreement',
  telehealth: 'Telehealth',
} as const;
export type ConsentKind = keyof typeof CONSENT_KINDS;

export const RISK_KINDS = {
  self_harm: 'Self-harm / suicide',
  harm_to_others: 'Harm to others',
  falls: 'Falls',
  safeguarding: 'Safeguarding',
  medical: 'Medical',
  behaviour: 'Behaviours of concern',
  reportable_incident: 'Reportable incident',
  other: 'Other',
} as const;
export type RiskKind = keyof typeof RISK_KINDS;
export type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';

export const CARE_DISCIPLINES = {
  occupational_therapy: 'Occupational therapy',
  psychology: 'Psychology',
  physiotherapy: 'Physiotherapy',
  speech_pathology: 'Speech pathology',
  support_coordination: 'Support coordination',
  plan_management: 'Plan management',
  general_practice: 'General practice',
  other: 'Other',
} as const;

/**
 * NDIS Commission reportable incidents: the provider must notify within 24 hours of
 * becoming aware (5 business days for some categories). Praxis uses the 24-hour
 * deadline as a conservative prompt; it is not legal advice.
 */
export const REPORTABLE_NOTIFY_HOURS = 24;
