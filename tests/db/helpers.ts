import postgres from 'postgres';
import type { TenantContext } from '@/server/db/tenant';

/** Owner connection for fixtures and cleanup. It bypasses RLS and is never used by app code. */
export const admin = postgres(process.env.TEST_DATABASE_ADMIN_URL as string, {
  max: 2,
  onnotice: () => {},
  transform: postgres.camel,
});

export async function resetData(): Promise<void> {
  await admin.unsafe('truncate organisations, login_attempts, user_sessions cascade');
}

let counter = 0;
export async function createOrg(name = 'Test Org'): Promise<TenantContext & { email: string }> {
  counter += 1;
  const email = `clinician${counter}-${Date.now()}@test.local`;
  const [row] = await admin<{ userId: string; orgId: string }[]>`
    select * from auth_signup(${name}, ${email}, 'Test Clinician', 'scrypt$placeholder', 'occupational_therapy')`;
  if (!row) throw new Error('signup fixture failed');
  return { orgId: row.orgId, userId: row.userId, email };
}

export async function createParticipant(ctx: TenantContext, firstName = 'Alex', lastName = 'Test'): Promise<string> {
  const [row] = await admin<{ id: string }[]>`
    insert into participants (org_id, first_name, last_name, created_by)
    values (${ctx.orgId}, ${firstName}, ${lastName}, ${ctx.userId}) returning id`;
  if (!row) throw new Error('participant fixture failed');
  return row.id;
}
