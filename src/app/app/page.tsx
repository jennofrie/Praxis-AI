import { PageHeader } from '@/components/ui/misc';
import { requireSession } from '@/server/auth/session';

export default async function TodayPage() {
  const user = await requireSession();
  return <PageHeader eyebrow="Today" title={`Good to see you, ${user.fullName.split(' ')[0]}.`} description="Your attention queue arrives in Phase 4." />;
}
