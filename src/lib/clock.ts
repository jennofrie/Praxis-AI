/** The current instant. Server components read it once per request; keeping it here makes that explicit and mockable. */
export function now(): Date {
  return new Date();
}
