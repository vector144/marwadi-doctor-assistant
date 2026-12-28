import { NextResponse } from 'next/server';

// Every call spends the owner's Agora and Google quota, so a public link needs a brake.
// The counts live in memory, one set per server instance: this slows a visitor down but is
// no hard cap. Set budgets and quotas in the Google and Agora consoles as well.
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function isOver(key: string, max: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  const over = recent.length >= max;
  if (!over) recent.push(now);
  hits.set(key, recent);
  return over;
}

/** Returns a 429 when this visitor has used `route` more than `max` times in 10 minutes. */
export function limited(request: Request, route: string, max: number): NextResponse | null {
  // Netlify sets the first header itself. Without either one (tests) there is no limit.
  const visitor =
    request.headers.get('x-nf-client-connection-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0].trim();
  if (!visitor) return null;

  if (hits.size > 5000) hits.clear();
  if (!isOver(`${route} ${visitor}`, max)) return null;
  return NextResponse.json(
    { error: 'Too many tries from this connection. Please wait 10 minutes.' },
    { status: 429 },
  );
}
