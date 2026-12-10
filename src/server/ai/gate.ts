import { configuredProvider, type ProviderId } from './status';

export interface Routing {
  provider: ProviderId;
  reason: string;
}

/**
 * The consent gate. Participant data goes to a cloud model only when:
 * - a cloud provider is configured, and
 * - the task carries no participant data, or the participant has a current AI-processing consent.
 * Otherwise the offline engine is used, and the reason is recorded with the run.
 */
export function routeTask(opts: { carriesParticipantData: boolean; consent: boolean | null }, configured: ProviderId = configuredProvider()): Routing {
  if (configured === 'offline') return { provider: 'offline', reason: 'No cloud AI provider is configured.' };
  if (opts.carriesParticipantData && opts.consent !== true) {
    return { provider: 'offline', reason: 'No current AI-processing consent for this participant, so the offline engine drafted it.' };
  }
  return { provider: configured, reason: opts.carriesParticipantData ? 'Current AI-processing consent on record.' : 'No participant data in this request.' };
}
