import { describe, expect, it } from 'vitest';
import { routeTask } from '@/server/ai/gate';

describe('consent gate', () => {
  it('uses offline when no provider is configured', () => {
    expect(routeTask({ carriesParticipantData: true, consent: true }, 'offline').provider).toBe('offline');
  });
  it('never sends participant data to a cloud model without current consent', () => {
    expect(routeTask({ carriesParticipantData: true, consent: false }, 'anthropic')).toMatchObject({ provider: 'offline', reason: expect.stringMatching(/consent/) });
    expect(routeTask({ carriesParticipantData: true, consent: null }, 'gemini').provider).toBe('offline');
  });
  it('uses the configured cloud provider with consent, or for requests without participant data', () => {
    expect(routeTask({ carriesParticipantData: true, consent: true }, 'anthropic').provider).toBe('anthropic');
    expect(routeTask({ carriesParticipantData: false, consent: null }, 'gemini').provider).toBe('gemini');
  });
});
