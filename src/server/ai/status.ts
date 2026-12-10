import 'server-only';

export type ProviderId = 'anthropic' | 'gemini' | 'offline';

/** Which provider the server will use. It is chosen from environment configuration only, never from the client. */
export function configuredProvider(): ProviderId {
  const forced = process.env.PRAXIS_AI_PROVIDER;
  if (forced === 'offline') return 'offline';
  // Forcing anthropic also works with an `ant auth login` profile, which the SDK discovers on its own.
  if (forced === 'anthropic') return 'anthropic';
  if (forced === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return 'anthropic';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  return 'offline';
}

export function modelFor(provider: ProviderId): string {
  if (provider === 'anthropic') return process.env.PRAXIS_ANTHROPIC_MODEL || 'claude-opus-5-5';
  if (provider === 'gemini') return process.env.PRAXIS_GEMINI_MODEL || 'gemini-2.5-flash';
  return 'praxis-offline-1';
}

export function aiStatus(): { provider: ProviderId; label: string; description: string } {
  const p = configuredProvider();
  const model = modelFor(p);
  if (p === 'offline')
    return {
      provider: p,
      label: 'Offline engine',
      description: 'No cloud AI provider is configured. Praxis drafts deterministically from the evidence pack; every draft is still verified and needs your sign-off.',
    };
  return {
    provider: p,
    label: `${p === 'anthropic' ? 'Anthropic' : 'Google'} · ${model}`,
    description: `Cloud drafting uses ${model} for participants with current AI consent, and the offline engine for everyone else.`,
  };
}
