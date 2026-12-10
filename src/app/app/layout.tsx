import { AppShell } from '@/components/shell/AppShell';
import { requireSession } from '@/server/auth/session';
import { DISCIPLINE_LABELS } from '@/server/auth/types';
import { searchParticipants } from '@/server/participants/actions';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireSession();
  return (
    <AppShell
      search={searchParticipants}
      user={{
        fullName: user.fullName,
        email: user.email,
        orgName: user.orgName,
        disciplineLabel: DISCIPLINE_LABELS[user.discipline],
        role: user.role,
      }}
    >
      {children}
    </AppShell>
  );
}
