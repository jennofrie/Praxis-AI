/**
 * Seeds a realistic, entirely synthetic demo practice.
 * Dates are anchored to today, so the demo always looks current.
 *
 *   npm run db:seed
 *
 * Re-running replaces the two demo organisations only. Other local data is kept.
 * Every name, NDIS number and clinical detail here is fictional.
 */
import { existsSync } from 'node:fs';
import postgres from 'postgres';
import { hashPassword } from '../../src/server/auth/password';
import { addDays, todayISO } from '../../src/domain/dates';
import { getInstrument } from '../../src/domain/measures/registry';
import type { InstrumentId } from '../../src/domain/measures/types';

for (const f of ['.env.local', '.env']) if (existsSync(f)) process.loadEnvFile(f);
const url = process.argv.includes('--test') ? process.env.TEST_DATABASE_ADMIN_URL : process.env.DATABASE_ADMIN_URL;
if (!url) throw new Error('DATABASE_ADMIN_URL is not set');
const sql = postgres(url, { max: 1, onnotice: () => {}, transform: postgres.camel });

export const DEMO_PASSWORD = 'praxis-demo-2026';
const DEMO_ORGS = ['Harbourside Allied Health', 'Northside Therapy (isolation check)'];

// ── deterministic PRNG (mulberry32) ─────────────────────────────────────
let seed = 20261210;
function rand(): number {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const between = (lo: number, hi: number) => Math.round(lo + rand() * (hi - lo));

const today = todayISO();
const RATE = { occupational_therapy: 19399, psychology: 22257, physiotherapy: 16699, speech_pathology: 19399 } as const;
const ITEM = {
  occupational_therapy: '15_056_0128_1_3',
  psychology: '15_043_0128_1_3',
  physiotherapy: '15_055_0128_1_3',
  speech_pathology: '15_622_0128_1_3',
} as const;
type Disc = keyof typeof RATE;

// ── responses that score to a target total, via the real instrument engine ──
function responsesFor(id: InstrumentId, target: number, opts: { item9?: number } = {}): number[] {
  const inst = getInstrument(id);
  if (id === 'tug') return [target];
  if (id === 'barthel') {
    const vals = inst.items.map((it) => Math.max(...it.options.map((o) => o.value)));
    let deficit = 100 - target;
    for (let i = vals.length - 1; deficit > 0 && i >= 0; i--) {
      const opts2 = inst.items[i]!.options.map((o) => o.value).sort((a, b) => a - b);
      while (deficit > 0 && vals[i]! > opts2[0]!) {
        const next = opts2.filter((v) => v < vals[i]!).pop()!;
        deficit -= vals[i]! - next;
        vals[i] = next;
      }
    }
    return vals;
  }
  const n = inst.items.length;
  const min = inst.items[0]!.options[0]!.value;
  const max = inst.items[0]!.options.at(-1)!.value;
  const out = Array.from({ length: n }, () => min);
  let remaining = target - min * n;
  if (id === 'phq9' && opts.item9) {
    out[8] = opts.item9;
    remaining -= opts.item9;
  }
  const order = Array.from({ length: n }, (_, i) => i).filter((i) => !(id === 'phq9' && i === 8));
  while (remaining > 0) {
    const i = pick(order);
    if (out[i]! < max) {
      out[i]! += 1;
      remaining -= 1;
    }
  }
  return out;
}

// ── clinical note templates (person-first, quantified) ───────────────────
const NOTES: Record<Disc, ((name: string, k: number) => { note: string; s: string; o: string; a: string; p: string })[]> = {
  occupational_therapy: [
    (n, k) => ({
      note: `Home visit. ${n} practised a simple hot meal (toast and tea) in their own kitchen.`,
      s: `${n} said cooking felt "less stressful than last time" and wanted to try eggs next.`,
      o: `Completed the task with ${Math.max(1, 5 - k)} verbal prompts and no physical assistance. Kettle pour performed with two-handed technique as trained. Task time ${between(14, 24)} minutes.`,
      a: `Steady progress toward independent meal preparation. Prompting is fading as sequencing improves with the visual recipe card.`,
      p: `Introduce a two-step recipe with a visual sequence. Review stove safety. Next visit in one week.`,
    }),
    (n, k) => ({
      note: `Community access and transport training with ${n}.`,
      s: `${n} reported catching the bus to the shops ${Math.min(3, k)} time(s) since the last session with a family member nearby.`,
      o: `Planned the route using the travel app with ${Math.max(1, 4 - k)} prompts. Tapped on and identified the correct stop independently.`,
      a: `Increasing confidence in community travel; anxiety is managed with the planned coping script.`,
      p: `Trial a solo trip with a check-in phone call. Update the travel plan.`,
    }),
  ],
  psychology: [
    (n, k) => ({
      note: `Individual session focusing on anxiety management and daily routine.`,
      s: `${n} described ${Math.max(0, 4 - k)} panic episodes this fortnight, mostly before appointments. Sleep is about ${between(5, 7)} hours a night.`,
      o: `Engaged throughout. Practised paced breathing (4-6) and reported distress falling from ${between(6, 8)} to ${between(2, 4)}/10 within the session.`,
      a: `Using coping strategies more often between sessions. Avoidance of crowded places persists.`,
      p: `Continue the graded exposure hierarchy (step ${Math.min(5, k + 1)}). Complete the thought record twice before the next session.`,
    }),
    (n) => ({
      note: `Session on behavioural activation and goal planning.`,
      s: `${n} said the week felt "flat" but they completed two planned activities.`,
      o: `Mood rated ${between(4, 6)}/10. Activity schedule shows ${between(5, 9)} of 10 planned activities completed.`,
      a: `Activity scheduling is supporting mood stability. Discussed the link between routine and sleep.`,
      p: `Schedule one social activity and one physical activity. Review the safety plan each session.`,
    }),
  ],
  physiotherapy: [
    (n, k) => ({
      note: `Strength and balance program review with ${n}.`,
      s: `${n} reported doing the home exercises on ${Math.min(6, 3 + k)} of 7 days with no falls since the last visit.`,
      o: `Sit-to-stand x10 in ${between(18, 26)} seconds. Tandem stance held ${Math.min(30, 8 + k * 4)} seconds. Walked 150 m with a four-wheeled walker.`,
      a: `Balance and lower-limb strength are improving with consistent home practice.`,
      p: `Progress step-ups to a 15 cm step. Continue the falls prevention plan.`,
    }),
  ],
  speech_pathology: [
    (n, k) => ({
      note: `Communication session using ${n}'s AAC device.`,
      s: `Family reported ${n} used the device to request snacks ${between(3, 8)} times a day.`,
      o: `Produced ${Math.min(12, 4 + k * 2)} two-symbol combinations across play activities with modelling.`,
      a: `Expanding use of core vocabulary in natural routines.`,
      p: `Coach family on aided language modelling at mealtimes.`,
    }),
  ],
};

interface ParticipantSpec {
  first: string;
  last: string;
  preferred?: string;
  dob: string;
  disability: string;
  others?: string[];
  state: string;
  suburb: string;
  remoteness?: 'national' | 'remote' | 'very_remote';
  disciplines: Disc[];
  /** Days into the current plan year. */
  planDay: number;
  /** <1 means over-burn; ~1 on track; >1.4 under-utilised. */
  budgetFactor: number;
  everyDays: number;
  measures: { id: InstrumentId; from: number; to: number; item9At?: number }[];
  goals: { title: string; words: string; domain: string; disc: Disc; levels: [string, string, string, string, string]; reviews: number[] }[];
  aiConsent: 'current' | 'expiring' | 'missing';
  status?: 'active' | 'paused';
  draftOverdue?: boolean;
  draftToday?: boolean;
}

const P: ParticipantSpec[] = [
  {
    first: 'Thomas', last: 'Nguyen', preferred: 'Tom', dob: '1992-03-14', disability: 'Acquired brain injury', others: ['Anxiety'], state: 'NSW', suburb: 'Marrickville',
    disciplines: ['occupational_therapy', 'psychology'], planDay: 300, budgetFactor: 0.88, everyDays: 7,
    measures: [{ id: 'gad7', from: 15, to: 9 }, { id: 'barthel', from: 80, to: 90 }],
    goals: [
      { title: 'Prepares a simple hot meal independently', words: 'I want to cook dinner for Mum on Sundays.', domain: 'daily_living', disc: 'occupational_therapy', levels: ['Needs 5+ prompts and hands-on help', 'Needs 3–4 verbal prompts', 'Needs 2 verbal prompts', 'Needs 1 verbal prompt', 'Fully independent, no prompts'], reviews: [-2, -1, 0, 1] },
      { title: 'Travels to the local shops by bus', words: 'Go to the shops on my own.', domain: 'social_community', disc: 'occupational_therapy', levels: ['Does not attempt', 'Travels with support person beside', 'Travels with support person nearby', 'Travels alone with phone check-in', 'Travels alone, no check-in'], reviews: [-1, 0] },
    ],
    aiConsent: 'current', draftToday: true,
  },
  {
    first: 'Priya', last: 'Shah', dob: '1999-09-02', disability: 'Autism', others: ['Generalised anxiety'], state: 'NSW', suburb: 'Parramatta',
    disciplines: ['psychology'], planDay: 330, budgetFactor: 1.85, everyDays: 14,
    measures: [{ id: 'phq9', from: 16, to: 11 }, { id: 'gad7', from: 17, to: 12 }],
    goals: [
      { title: 'Attends university classes in person each week', words: 'Stop missing lectures because of panic.', domain: 'learning', disc: 'psychology', levels: ['Attends no classes', 'Attends 1 class a week', 'Attends 2 classes a week', 'Attends 3 classes a week', 'Attends all classes'], reviews: [-2, -1, -1] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Jordan', last: 'Lee', dob: '1981-01-22', disability: 'Multiple sclerosis', state: 'NSW', suburb: 'Newtown',
    disciplines: ['physiotherapy', 'occupational_therapy'], planDay: 310, budgetFactor: 1.55, everyDays: 14,
    measures: [{ id: 'tug', from: 16.8, to: 13.9 }, { id: 'barthel', from: 75, to: 80 }],
    goals: [
      { title: 'Walks 200 m outdoors with a walker without rest', words: 'Walk to the café with my partner.', domain: 'mobility', disc: 'physiotherapy', levels: ['Under 50 m', '50–100 m', '100–200 m with one rest', '200 m without rest', '300 m without rest'], reviews: [-1, 0, 0] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Maya', last: 'Thompson', dob: '1965-06-30', disability: 'Stroke (left hemiparesis)', state: 'NSW', suburb: 'Leichhardt',
    disciplines: ['occupational_therapy', 'physiotherapy'], planDay: 140, budgetFactor: 1.0, everyDays: 7,
    measures: [{ id: 'barthel', from: 55, to: 75 }, { id: 'tug', from: 24.5, to: 17.2 }],
    goals: [
      { title: 'Showers independently using a shower chair', words: 'Shower without my husband helping.', domain: 'daily_living', disc: 'occupational_therapy', levels: ['Full assistance', 'Assistance for most steps', 'Supervision only', 'Independent with setup', 'Fully independent'], reviews: [-2, -1, 0] },
      { title: 'Transfers bed to chair safely', words: 'Get up in the morning by myself.', domain: 'mobility', disc: 'physiotherapy', levels: ['Two-person assist', 'One-person moderate assist', 'Minimal assist', 'Standby', 'Independent'], reviews: [-1, 0, 1] },
    ],
    aiConsent: 'current', draftOverdue: true,
  },
  {
    first: 'Liam', last: "O'Connor", dob: '2007-02-11', disability: 'Cerebral palsy (spastic diplegia)', state: 'NT', suburb: 'Katherine', remoteness: 'remote',
    disciplines: ['physiotherapy'], planDay: 90, budgetFactor: 1.0, everyDays: 14,
    measures: [{ id: 'tug', from: 19.4, to: 17.1 }],
    goals: [
      { title: 'Climbs a flight of stairs with one rail', words: 'Get up the stairs at TAFE.', domain: 'mobility', disc: 'physiotherapy', levels: ['Unable', 'Two rails and standby', 'Two rails independently', 'One rail independently', 'No rail'], reviews: [0] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Aisha', last: 'Rahman', dob: '1988-11-05', disability: 'Psychosocial disability (PTSD)', state: 'NSW', suburb: 'Auburn',
    disciplines: ['psychology'], planDay: 200, budgetFactor: 1.05, everyDays: 7,
    measures: [{ id: 'phq9', from: 19, to: 17, item9At: 1 }, { id: 'k10', from: 34, to: 31 }],
    goals: [
      { title: 'Uses a grounding strategy during flashbacks', words: 'Feel safe when memories come back.', domain: 'emotional_wellbeing', disc: 'psychology', levels: ['No strategy used', 'Uses strategy with prompt in session', 'Uses strategy in session unprompted', 'Uses strategy at home sometimes', 'Uses strategy at home consistently'], reviews: [-1, 0] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Noah', last: 'Williams', dob: '2017-04-18', disability: 'Autism', others: ['Language delay'], state: 'NSW', suburb: 'Ryde',
    disciplines: ['speech_pathology', 'occupational_therapy'], planDay: 60, budgetFactor: 1.0, everyDays: 7,
    measures: [],
    goals: [
      { title: 'Requests preferred items using two-symbol combinations', words: '(Parent) We want Noah to tell us what he needs.', domain: 'communication', disc: 'speech_pathology', levels: ['Does not request', 'Single symbols with full model', 'Single symbols independently', 'Two-symbol combinations with model', 'Two-symbol combinations independently'], reviews: [0, 1] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Grace', last: 'Kim', dob: '1974-08-09', disability: 'Spinal cord injury (T10 paraplegia)', state: 'NSW', suburb: 'Bondi',
    disciplines: ['occupational_therapy'], planDay: 180, budgetFactor: 1.1, everyDays: 14,
    measures: [{ id: 'barthel', from: 70, to: 75 }],
    goals: [
      { title: 'Completes a car transfer with a slide board', words: 'Drive to work again.', domain: 'mobility', disc: 'occupational_therapy', levels: ['Unable', 'Two-person assist', 'One-person assist', 'Standby', 'Independent'], reviews: [-1, 0] },
    ],
    aiConsent: 'missing',
  },
  {
    first: 'Ethan', last: 'Brown', dob: '1997-12-01', disability: 'Intellectual disability (moderate)', state: 'NSW', suburb: 'Penrith',
    disciplines: ['occupational_therapy'], planDay: 240, budgetFactor: 1.0, everyDays: 14,
    measures: [{ id: 'barthel', from: 85, to: 90 }],
    goals: [
      { title: 'Manages a weekly budget for groceries', words: 'Buy my own food with my card.', domain: 'daily_living', disc: 'occupational_therapy', levels: ['Does not handle money', 'Pays with full support', 'Pays with prompts', 'Pays and checks change alone', 'Plans and keeps to a weekly budget'], reviews: [0, 0, 1] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Zoe', last: 'Martin', dob: '1985-05-27', disability: 'Psychosocial disability (schizophrenia)', state: 'NSW', suburb: 'Campsie',
    disciplines: ['psychology', 'occupational_therapy'], planDay: 120, budgetFactor: 0.95, everyDays: 14,
    measures: [{ id: 'k10', from: 29, to: 22 }, { id: 'dass21', from: 0, to: 0 }],
    goals: [
      { title: 'Maintains a morning routine five days a week', words: 'Get up and get going.', domain: 'daily_living', disc: 'occupational_therapy', levels: ['0 days', '1–2 days', '3–4 days', '5 days', '7 days'], reviews: [-1, 0, 0] },
    ],
    aiConsent: 'expiring',
  },
  {
    first: 'Lucas', last: 'Garcia', dob: '1968-10-19', disability: "Parkinson's disease", state: 'NSW', suburb: 'Hornsby',
    disciplines: ['physiotherapy'], planDay: 210, budgetFactor: 1.0, everyDays: 14,
    measures: [{ id: 'tug', from: 15.1, to: 16.2 }],
    goals: [
      { title: 'Reduces falls at home to none per month', words: 'Stop falling in the hallway.', domain: 'mobility', disc: 'physiotherapy', levels: ['3+ falls a month', '2 falls a month', '1 fall a month', 'No falls, near misses', 'No falls or near misses'], reviews: [-1, -1] },
    ],
    aiConsent: 'current',
  },
  {
    first: 'Isla', last: 'Wilson', dob: '2003-07-07', disability: 'Chronic fatigue syndrome', state: 'NSW', suburb: 'Manly',
    disciplines: ['occupational_therapy'], planDay: 150, budgetFactor: 1.6, everyDays: 28,
    measures: [],
    goals: [],
    aiConsent: 'current', status: 'paused',
  },
];

async function main() {
  const hash = await hashPassword(DEMO_PASSWORD);
  await sql.begin(async (tx) => {
    // Replace only the demo organisations. Signed records are deliberately undeletable, so the integrity and
    // audit triggers are switched off for this one delete, inside this transaction. Foreign-key cascades still run.
    const TRIGGERED = ['participants', 'care_team', 'consents', 'ndis_plans', 'plan_budgets', 'goals', 'goal_reviews', 'sessions', 'session_goals',
      'session_amendments', 'measure_administrations', 'risk_flags', 'reports', 'app_users', 'support_items'];
    for (const t of TRIGGERED) await tx.unsafe(`alter table ${t} disable trigger user`);
    await tx`delete from organisations where name = any(${DEMO_ORGS})`;
    await tx`delete from app_users where email = any(${['demo@praxis.local', 'hana@praxis.local', 'ben@praxis.local', 'chloe@praxis.local', 'north@praxis.local']})`;
    for (const t of TRIGGERED) await tx.unsafe(`alter table ${t} enable trigger user`);

    // ── Organisation and clinicians ─────────────────────────────────────
    const [admin] = await tx<{ userId: string; orgId: string }[]>`
      select * from auth_signup(${DEMO_ORGS[0]!}, 'demo@praxis.local', 'Alex Morgan', ${hash}, 'occupational_therapy')`;
    const orgId = admin!.orgId;
    await tx`select set_config('app.user_id', ${admin!.userId}, true)`;
    await tx`update organisations set abn = '51824753556', state = 'NSW' where id = ${orgId}`;
    await tx`update app_users set ahpra_number = 'OCC0001234567' where id = ${admin!.userId}`;
    const staff: Record<Disc, string> = { occupational_therapy: admin!.userId, psychology: '', physiotherapy: '', speech_pathology: '' };
    for (const [email, name, disc, ahpra] of [
      ['hana@praxis.local', 'Dr Hana Lindqvist', 'psychology', 'PSY0001987654'],
      ['ben@praxis.local', 'Ben Okafor', 'physiotherapy', 'PHY0002345678'],
      ['chloe@praxis.local', 'Chloe Tran', 'speech_pathology', null],
    ] as const) {
      const [u] = await tx<{ id: string }[]>`
        insert into app_users (org_id, email, full_name, password_hash, role, discipline, ahpra_number)
        values (${orgId}, ${email}, ${name}, ${hash}, 'clinician', ${disc}, ${ahpra}) returning id`;
      staff[disc] = u!.id;
    }

    let ndis = 430_118_200;
    for (const spec of P) {
      ndis += between(3, 97);
      const lead = staff[spec.disciplines[0]!];
      const [p] = await tx<{ id: string }[]>`
        insert into participants (org_id, ndis_number, first_name, last_name, preferred_name, date_of_birth, primary_disability, secondary_disabilities,
                                  suburb, state, remoteness, status, primary_clinician_id, created_by, phone)
        values (${orgId}, ${String(ndis)}, ${spec.first}, ${spec.last}, ${spec.preferred ?? null}, ${spec.dob}, ${spec.disability}, ${spec.others ?? []},
                ${spec.suburb}, ${spec.state}, ${spec.remoteness ?? 'national'}, ${spec.status ?? 'active'}, ${lead}, ${admin!.userId},
                ${'04' + String(between(10_000_000, 99_999_999))})
        returning id`;
      const pid = p!.id;

      for (const d of spec.disciplines) {
        await tx`insert into care_team (org_id, participant_id, user_id, discipline, role_label)
          values (${orgId}, ${pid}, ${staff[d]}, ${d}, ${d === spec.disciplines[0] ? 'Primary clinician' : 'Treating clinician'})`;
      }
      await tx`insert into care_team (org_id, participant_id, external_name, external_org, external_email, discipline, role_label)
        values (${orgId}, ${pid}, ${pick(['Sam Rivera', 'Jess Patel', 'Mark Chen', 'Lena Ford'])}, ${pick(['Bridgeway Support Coordination', 'Clearpath Coordination', 'Compass SC'])},
                'coordinator@example.org', 'support_coordination', 'Support coordinator')`;

      // ── Consent ─────────────────────────────────────────────────────
      const consentStart = addDays(today, -Math.min(spec.planDay + 20, 340));
      await tx`insert into consents (org_id, participant_id, kind, method, granted_on, expires_on, recorded_by)
        values (${orgId}, ${pid}, 'service_agreement', 'written', ${consentStart}, ${addDays(consentStart, 365)}, ${lead})`;
      await tx`insert into consents (org_id, participant_id, kind, method, granted_on, recorded_by)
        values (${orgId}, ${pid}, 'information_sharing', 'written', ${consentStart}, ${lead})`;
      if (spec.aiConsent !== 'missing') {
        const exp = spec.aiConsent === 'expiring' ? addDays(today, 18) : addDays(consentStart, 365 * 2);
        await tx`insert into consents (org_id, participant_id, kind, method, granted_on, expires_on, notes, recorded_by)
          values (${orgId}, ${pid}, 'ai_processing', 'written', ${consentStart}, ${exp},
                  'Consents to de-identified drafting support. Clinician reviews all output.', ${lead})`;
      }

      // ── Plan ────────────────────────────────────────────────────────
      const planStart = addDays(today, -spec.planDay);
      const planEnd = addDays(planStart, 364);
      const [plan] = await tx<{ id: string }[]>`
        insert into ndis_plans (org_id, participant_id, start_date, end_date, management, reassessment_date)
        values (${orgId}, ${pid}, ${planStart}, ${planEnd}, ${pick(['plan', 'plan', 'agency', 'self'])}, ${addDays(planEnd, -60)}) returning id`;

      // ── Goals ───────────────────────────────────────────────────────
      const goalIds: { id: string; disc: Disc }[] = [];
      for (const g of spec.goals) {
        const [goal] = await tx<{ id: string }[]>`
          insert into goals (org_id, participant_id, plan_id, title, participant_words, domain, discipline, baseline, target_date, gas_weight, created_by)
          values (${orgId}, ${pid}, ${plan!.id}, ${g.title}, ${g.words}, ${g.domain}, ${g.disc}, ${g.levels[0]}, ${addDays(planEnd, -30)}, ${between(1, 3)}, ${staff[g.disc]})
          returning id`;
        await tx`insert into gas_scales (goal_id, org_id, level_m2, level_m1, level_0, level_p1, level_p2)
          values (${goal!.id}, ${orgId}, ${g.levels[0]}, ${g.levels[1]}, ${g.levels[2]}, ${g.levels[3]}, ${g.levels[4]})`;
        const span = Math.min(spec.planDay, 170);
        for (let i = 0; i < g.reviews.length; i++) {
          const d = addDays(today, -Math.round(span - ((i + 1) * span) / (g.reviews.length + 0.5)));
          await tx`insert into goal_reviews (org_id, goal_id, review_date, gas_level, note, reviewed_by)
            values (${orgId}, ${goal!.id}, ${d}, ${g.reviews[i]!}, ${`Rated against the attainment scale: ${g.levels[g.reviews[i]! + 2]!.toLowerCase()}.`}, ${staff[g.disc]})`;
        }
        goalIds.push({ id: goal!.id, disc: g.disc });
      }

      // ── Sessions ────────────────────────────────────────────────────
      const firstDay = Math.min(spec.planDay - 3, 182);
      let spent = 0;
      let k = 0;
      for (let day = firstDay; day >= 2; day -= spec.everyDays) {
        const date = addDays(today, -day - between(0, 1));
        if (date < planStart) continue;
        const disc = spec.disciplines[k % spec.disciplines.length]!;
        const tpl = pick(NOTES[disc]);
        const t = tpl(spec.preferred ?? spec.first, Math.floor(k / spec.disciplines.length));
        const minutes = pick([45, 60, 60, 60, 90]);
        const rate = spec.remoteness === 'remote' ? Math.round(RATE[disc] * 1.4) : RATE[disc];
        const amount = Math.round((rate * minutes) / 60);
        spent += amount;
        const signedAt = new Date(Date.parse(`${date}T17:30:00+10:00`) + between(1, 20) * 3600_000);
        const [s] = await tx<{ id: string }[]>`
          insert into sessions (org_id, participant_id, clinician_id, session_date, start_time, duration_minutes, mode, location, note, soap,
                                billable, support_item_code, rate_cents, amount_cents, created_at)
          values (${orgId}, ${pid}, ${staff[disc]}, ${date}, ${pick(['09:00', '10:30', '13:00', '14:30', '16:00'])}, ${minutes},
                  ${pick(['face_to_face', 'face_to_face', 'face_to_face', 'telehealth'])}, ${pick(['Home', 'Clinic', 'Community'])},
                  ${t.note}, ${tx.json(t)}, true, ${ITEM[disc]}, ${rate}, ${amount}, ${signedAt})
          returning id`;
        for (const g of goalIds.filter((x) => x.disc === disc)) {
          await tx`insert into session_goals (session_id, goal_id, org_id) values (${s!.id}, ${g.id}, ${orgId})`;
        }
        // Sign after linking goals, exactly as the app does. Goal links lock with the note.
        await tx`update sessions set status = 'signed', signed_at = ${signedAt}, signed_by = ${staff[disc]} where id = ${s!.id}`;
        k++;
      }
      // Drafts that drive the attention queue.
      const draftOf = async (date: string, disc: Disc, note: string) => {
        const minutes = 60;
        const amount = RATE[disc];
        spent += amount;
        await tx`insert into sessions (org_id, participant_id, clinician_id, session_date, duration_minutes, mode, note, billable, support_item_code, rate_cents, amount_cents, created_at)
          values (${orgId}, ${pid}, ${staff[disc]}, ${date}, ${minutes}, 'face_to_face', ${note}, true, ${ITEM[disc]}, ${RATE[disc]}, ${amount}, ${new Date(Date.parse(`${date}T18:00:00+10:00`))})`;
      };
      if (spec.draftOverdue) await draftOf(addDays(today, -4), spec.disciplines[0]!, `Shower transfer practice with the new chair. ${spec.first} needed standby assistance and one verbal prompt for foot placement. Note to finish: add outcome against goal.`);
      if (spec.draftToday) await draftOf(today, spec.disciplines[0]!, `Kitchen session: ${spec.preferred ?? spec.first} made scrambled eggs with two verbal prompts and good stove safety. The patient was tired by the end.`);

      // Budget set relative to spend, so each participant shows the intended status.
      const elapsed = Math.max(0.05, spec.planDay / 364);
      const allocated = Math.round((spent / elapsed) * spec.budgetFactor / 100) * 100;
      await tx`insert into plan_budgets (org_id, plan_id, category, label, allocated_cents, external_spent_cents, external_spent_as_of)
        values (${orgId}, ${plan!.id}, 'CB_DAILY_ACTIVITY', 'Capacity Building: Improved Daily Living', ${Math.max(allocated, 300000)},
                ${spec.first === 'Zoe' ? Math.round(spent * 0.08) : 0}, ${addDays(today, -14)})`;
      if (spec.disciplines.includes('occupational_therapy') && rand() > 0.4) {
        await tx`insert into plan_budgets (org_id, plan_id, category, label, allocated_cents)
          values (${orgId}, ${plan!.id}, 'CAPITAL_AT', 'Capital: Assistive Technology', ${between(15, 60) * 10000})`;
      }

      // ── Measures ────────────────────────────────────────────────────
      for (const m of spec.measures) {
        if (m.id === 'dass21') {
          // A single baseline DASS-21 with moderate stress.
          const resp = Array.from({ length: 21 }, (_, i) => ([1, 6, 8, 11, 12, 14, 18].includes(i + 1) ? 2 : i % 3 === 0 ? 1 : 0));
          const r = getInstrument('dass21').score(resp);
          await tx`insert into measure_administrations (org_id, participant_id, instrument, administered_on, administered_by, responses, total, subscales, band, band_level, critical)
            values (${orgId}, ${pid}, 'dass21', ${addDays(today, -90)}, ${staff.psychology}, ${tx.json(resp)}, ${r.total}, ${tx.json(r.subscales as never)}, ${r.band.label}, ${r.band.level}, ${tx.json(r.critical as never)})`;
          continue;
        }
        const inst = getInstrument(m.id);
        const n = m.id === 'tug' || m.id === 'barthel' ? 4 : 5;
        const span = Math.min(spec.planDay - 5, 170);
        const by = m.id === 'phq9' || m.id === 'gad7' || m.id === 'k10' ? staff.psychology : m.id === 'tug' ? staff.physiotherapy : staff.occupational_therapy;
        for (let i = 0; i < n; i++) {
          const frac = i / (n - 1);
          let target = m.from + (m.to - m.from) * frac + (i > 0 && i < n - 1 ? (rand() - 0.5) * (m.id === 'tug' ? 1 : 2) : 0);
          target = m.id === 'tug' ? Math.round(target * 10) / 10 : m.id === 'barthel' ? Math.round(target / 5) * 5 : Math.round(target);
          target = Math.min(inst.max, Math.max(inst.min, target));
          const last = i === n - 1;
          const resp = responsesFor(m.id, target, { item9: last && m.item9At ? m.item9At : undefined });
          const r = inst.score(resp);
          const date = addDays(today, -Math.round(span * (1 - frac)) - (last ? 1 : 0));
          const [row] = await tx<{ id: string }[]>`
            insert into measure_administrations (org_id, participant_id, instrument, administered_on, administered_by, responses, total, band, band_level, critical)
            values (${orgId}, ${pid}, ${m.id}, ${date}, ${by}, ${tx.json(resp)}, ${r.total}, ${r.band.label}, ${r.band.level}, ${tx.json(r.critical as never)})
            returning id`;
          // Only the latest administration reflects current risk. Earlier ones are history, not open flags.
          for (const c of last ? r.critical : []) {
            await tx`insert into risk_flags (org_id, participant_id, kind, severity, title, detail, source, source_id, status, raised_by, raised_at)
              values (${orgId}, ${pid}, ${c.riskKind === 'self_harm' ? 'self_harm' : c.riskKind === 'falls' ? 'falls' : 'other'},
                      ${c.severity === 'critical' ? 'critical' : c.severity === 'high' ? 'high' : 'medium'},
                      ${`${inst.shortName}: ${c.riskKind === 'self_harm' ? 'item 9 endorsed' : c.riskKind === 'falls' ? 'falls risk' : 'very high distress'}`},
                      ${c.message}, 'measure', ${row!.id}, 'open', ${by}, ${new Date(Date.parse(`${date}T15:00:00+10:00`))})`;
          }
        }
      }
    }

    // A resolved reportable incident, to show the notification workflow.
    const [ethan] = await tx<{ id: string }[]>`select id from participants where org_id = ${orgId} and first_name = 'Ethan'`;
    await tx`insert into risk_flags (org_id, participant_id, kind, severity, title, detail, source, status, reportable, notify_by, raised_by, raised_at, resolved_at, resolved_by, resolution_note)
      values (${orgId}, ${ethan!.id}, 'reportable_incident', 'high', 'Unexplained bruising reported by support worker',
              'Support worker reported bruising on the forearm. Ethan could not explain how it happened. Photos taken with consent.', 'manual', 'resolved', true,
              ${new Date(Date.now() - 40 * 86_400_000)}, ${admin!.userId}, ${new Date(Date.now() - 41 * 86_400_000)}, ${new Date(Date.now() - 38 * 86_400_000)}, ${admin!.userId},
              'Notified NDIS Commission within 24 hours (ref. synthetic). GP review found a sports injury from basketball. Plan updated.')`;

    // ── Isolation-check organisation ────────────────────────────────────
    const [north] = await tx<{ userId: string; orgId: string }[]>`
      select * from auth_signup(${DEMO_ORGS[1]!}, 'north@praxis.local', 'Riley North', ${hash}, 'psychology')`;
    for (const [first, last] of [['Harper', 'Stone'], ['Mason', 'Reid']] as const) {
      await tx`insert into participants (org_id, first_name, last_name, primary_disability, created_by, primary_clinician_id)
        values (${north!.orgId}, ${first}, ${last}, 'Psychosocial disability', ${north!.userId}, ${north!.userId})`;
    }
  });

  const [counts] = await sql<{ participants: number; sessions: number; measures: number }[]>`
    select (select count(*) from participants) as participants, (select count(*) from sessions) as sessions,
           (select count(*) from measure_administrations) as measures`;
  console.log(`Seeded demo practice: ${counts?.participants} participants, ${counts?.sessions} sessions, ${counts?.measures} measures.`);
  console.log(`Sign in: demo@praxis.local / ${DEMO_PASSWORD}  (also hana@, ben@, chloe@praxis.local; isolation org: north@praxis.local)`);
  await sql.end();
}

main().catch(async (err) => {
  console.error(err);
  await sql.end();
  process.exit(1);
});
