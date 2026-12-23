// Deno entry point. Runs as a Supabase Edge Function (M7-03), and like that of
// release-pigeon it only makes the real things and hands them over: what they do is in
// handler.ts, expo-push.ts, queries.ts and respond.ts, all four run under Jest.
//
// Nothing calls it yet. It needs a project (Q-002), and there a schedule that calls it
// every minute with the service role's key.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { expoPush } from './expo-push.ts';
import { noticeQueries } from './queries.ts';
import { respond } from './respond.ts';

// Deno is not declared anywhere Node/Jest can see, on purpose: this file is never
// imported by a test. The shape below is only what this file calls.
declare const Deno: {
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
  env: { get: (name: string) => string | undefined };
};

const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceRoleKey);
const deps = { ...noticeQueries(admin), push: expoPush(fetch, Deno.env.get('EXPO_ACCESS_TOKEN')) };

Deno.serve((req: Request) => respond(req, serviceRoleKey, deps));
