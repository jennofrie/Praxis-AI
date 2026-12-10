import type { LucideIcon } from 'lucide-react';
import { Activity, Bot, CalendarClock, FileCheck2, Gauge, LayoutGrid, NotebookPen, Settings, ShieldCheck, Users } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Practice',
    items: [
      { href: '/app', label: 'Today', icon: LayoutGrid, description: 'Your attention queue and the day ahead' },
      { href: '/app/participants', label: 'Participants', icon: Users, description: 'Caseload and participant records' },
      { href: '/app/sessions', label: 'Session notes', icon: NotebookPen, description: 'Write, sign and amend clinical notes' },
      { href: '/app/measures', label: 'Outcome measures', icon: Activity, description: 'Administer instruments and track reliable change' },
      { href: '/app/reports', label: 'Report studio', icon: FileCheck2, description: 'Evidence-locked NDIS reports' },
    ],
  },
  {
    label: 'Insight',
    items: [
      { href: '/app/funding', label: 'Funding', icon: Gauge, description: 'Plan budget burn and forecasts' },
      { href: '/app/compliance', label: 'Compliance', icon: ShieldCheck, description: 'Record-keeping, consent and language checks' },
      { href: '/app/agent', label: 'Caseload agent', icon: Bot, description: 'Ask questions about your caseload' },
    ],
  },
  {
    label: 'Practice settings',
    items: [
      { href: '/app/settings', label: 'Settings', icon: Settings, description: 'Profile, practice, pricing and AI' },
      { href: '/app/compliance/audit', label: 'Audit log', icon: CalendarClock, description: 'Every change to the clinical record' },
    ],
  },
];

export const ALL_NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function isActive(pathname: string, href: string): boolean {
  if (href === '/app') return pathname === '/app';
  return pathname === href || pathname.startsWith(`${href}/`);
}
