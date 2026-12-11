export type Role = 'clinician' | 'admin';
export type Discipline = 'occupational_therapy' | 'psychology' | 'physiotherapy' | 'speech_pathology' | 'other';

export interface SessionUser {
  userId: string;
  orgId: string;
  orgName: string;
  email: string;
  fullName: string;
  role: Role;
  discipline: Discipline;
}

export const DISCIPLINE_LABELS: Record<Discipline, string> = {
  occupational_therapy: 'Occupational Therapy',
  psychology: 'Psychology',
  physiotherapy: 'Physiotherapy',
  speech_pathology: 'Speech Pathology',
  other: 'Allied Health',
};
