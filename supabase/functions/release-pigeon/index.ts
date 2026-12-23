// Deno entry point. Runs as a Supabase Edge Function — see ADR-001 and M1-02.
//
// Nothing here is reached by a test, so there is nothing here to test: the
// logic is in handler.ts, what is asked of the database in queries.ts and the
// HTTP around them in respond.ts, all three run under Jest. This file only
// makes the real client, clock and seed and hands them over.
//
// `release_pigeon` is revoked from `authenticated` (see
// supabase/migrations/0006_release_guards.sql) — only the service role can
// call it — which is why this adapter authenticates the caller itself
// (deps.authenticate) before ever touching the database with that elevated
// credential. Do not remove that check to "simplify" this file.
import { createClient } from 'npm:@supabase/supabase-js@2';

// planFlight is imported from the committed bundle (`pnpm run build:engine`),
// not from `@pidge/flight-sim` directly — Deno cannot resolve a pnpm
// workspace package, and this keeps the flight math to exactly one
// implementation. See scripts/build-engine.mjs and ADR-010.
import { noteLength, planFlight, planHomeLeg } from '../_shared/flight-sim.js';
import type { ReleaseDeps } from './handler.ts';
import { releaseQueries } from './queries.ts';
import { respond } from './respond.ts';

// Deno is not declared anywhere Node/Jest can see, on purpose — this file is
// never imported by a test. The shape below is only what this file calls.
declare const Deno: {
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
  env: { get: (name: string) => string | undefined };
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = createClient(supabaseUrl, serviceRoleKey);

function randomSeed(): number {
  // A flight's fate must be reproducible forever from this one value (INV-4),
  // but the value itself only needs to be unpredictable at roll time — a
  // single 32-bit draw, matching the range mulberry32 actually uses
  // (packages/flight-sim/src/rng.ts masks every seed with `>>> 0`).
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

const deps: ReleaseDeps = {
  planFlight,
  planHomeLeg,
  noteLength,
  now: () => Date.now(),
  generateSeed: randomSeed,
  ...releaseQueries(admin),
};

Deno.serve((req: Request) => respond(req, deps));
