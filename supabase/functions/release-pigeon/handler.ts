import type { FlightPlan, HomeLegInput, LatLng, PlanInput } from '../../../packages/flight-sim/src/index';

/**
 * The one place a note's length is enforced before anything is written.
 * Mirrors `message_bodies`' own `check (length(body) between 1 and 280)` in
 * `supabase/migrations/0002_messaging.sql` and PRODUCT.md §6 — kept here too
 * so a bird is never allowed to take off first only to be refused by the
 * database, and so the check runs before any query touches it at all.
 */
export const MAX_MESSAGE_LENGTH = 280;

export interface ReleaseRequestBody {
  readonly conversationId: string;
  readonly recipientId: string;
  /** The bird that carries it. Checked at run time too: the type is only what
   * a well-behaved client sends (M0-29). */
  readonly pigeonId: string;
  readonly body: string;
  /**
   * A client may send these — the request type used to decode an arbitrary
   * JSON body allows it — but none of them is ever read. Origin, destination
   * and departure time are the server's alone; see the Do NOT list on M1-02.
   */
  readonly departsAtMs?: unknown;
  readonly originLat?: unknown;
  readonly originLon?: unknown;
  readonly destLat?: unknown;
  readonly destLon?: unknown;
}

export interface ReleaseArgs {
  readonly conversationId: string;
  readonly senderId: string;
  readonly recipientId: string;
  readonly pigeonId: string;
  readonly body: string;
  readonly plan: FlightPlan;
  /** Secret, all of it: that there is no way home says the bird will die. */
  readonly home: FlightPlan | null;
  /**
   * `FlightPlan` carries only the rolled result, not the seed that produced
   * it — but `release_pigeon` must store the seed itself (INV-4: fate is
   * reproducible forever from `(inputs, seed)`), so it has to travel
   * alongside the plan rather than be re-derived from it.
   */
  readonly seed: number;
  /** Whether the plan spares this bird as the sender's first. The database refuses
   * it if another has left in the meantime (M0-41). */
  readonly isFirstEverFlight: boolean;
}

export interface ReleaseDeps {
  /** The one and only flight-physics implementation — see ADR-001. */
  readonly planFlight: (input: PlanInput) => FlightPlan;
  /** The way home (PRODUCT.md §7), `null` for a bird that will not arrive. */
  readonly planHomeLeg: (input: HomeLegInput) => FlightPlan | null;
  /** The one way a note is counted, on the screen and here (M0-31). */
  readonly noteLength: (text: string) => number;
  /** Epoch ms. The server's clock, never the client's. */
  readonly now: () => number;
  /** A fresh per-flight seed. See INV-4. */
  readonly generateSeed: () => number;
  /**
   * Resolves the caller's own id from the request's credentials — never from
   * the request body. `release_pigeon` is revoked from `authenticated`
   * (see `supabase/migrations/0006_release_guards.sql`), so this adapter is
   * the only thing standing between an arbitrary JSON body and a call made
   * with the service role. Returns `null` for a missing or invalid credential.
   */
  readonly authenticate: (authorizationHeader: string | null) => Promise<string | null>;
  /** A user's stored, already-snapped loft coordinates (INV-7). `null` if unset. */
  readonly getLoft: (userId: string) => Promise<LatLng | null>;
  /**
   * The ids of every member of a conversation. `release_pigeon` trusts
   * whatever sender/recipient it is given — it is reachable only through
   * this adapter (see `authenticate` above) — so this is the one check
   * standing between an authenticated user and forging a flight into a
   * conversation, or to a recipient, they have no relationship to at all.
   */
  readonly getConversationMemberIds: (conversationId: string) => Promise<readonly string[]>;
  /**
   * Whether this user has ever released a bird before. PRODUCT.md §6: a
   * user's first-ever flight never dies — `planFlight` already honors
   * `isFirstEverFlight` (see `packages/flight-sim/src/hazard.ts`), this is
   * the query that tells it, before `release_pigeon` has the last word. See M1-10.
   */
  readonly hasEverReleased: (userId: string) => Promise<boolean>;
  /**
   * Writes the flight down via the `release_pigeon` RPC. When the function
   * raises, rejects with an `Error` whose message is the raise's own text and
   * nothing more: that is how `REFUSALS` knows a refusal.
   */
  readonly releasePigeon: (args: ReleaseArgs) => Promise<{ readonly flightId: string }>;
  /** The times the database wrote down for a flight, by its own clock. `null`
   * if they cannot be read. */
  readonly getFlightTimes: (flightId: string) => Promise<FlightTimes | null>;
}

interface FlightTimes {
  readonly departsAtMs: number;
  readonly arrivesAtMs: number;
}

export interface ReleaseResult {
  readonly status: number;
  readonly body: Record<string, unknown>;
}

const NOT_THEIRS: ReleaseResult = { status: 422, body: { error: 'that bird is not yours to release' } };

/**
 * What `release_pigeon` raises (`supabase/migrations/0030_one_bird_spared.sql`)
 * when the answer is no, and how each is told to the caller (M5-05). Every
 * other error is left to be a 500, which says that nobody knows whether the
 * bird left; these say that it did not. The raise's own text stays here.
 * A bird that is someone else's and one that does not exist are told alike.
 */
const REFUSALS: ReadonlyMap<string, ReleaseResult> = new Map([
  [
    'release_pigeon: that pigeon is already in the air',
    { status: 409, body: { error: 'that bird is already in the air' } },
  ],
  [
    'release_pigeon: that pigeon has not flown home yet',
    { status: 409, body: { error: 'that bird has not flown home yet' } },
  ],
  ['release_pigeon: that pigeon is dead', { status: 409, body: { error: 'that bird can no longer fly' } }],
  ['release_pigeon: that pigeon does not belong to the sender', NOT_THEIRS],
  ['release_pigeon: no such pigeon', NOT_THEIRS],
]);

/** Whatever went wrong, it did before `release_pigeon` was called (M0-43). Said in
 * the body and not by the status alone, which a gateway can answer with too. */
const NO_BIRD_LEFT: ReleaseResult = {
  status: 503,
  body: { error: 'the loft could not be asked', released: false },
};

/** Not told to anyone: the bird is planned again, as any other. */
const NOT_THE_FIRST = 'release_pigeon: not the first bird';

function isObject(value: unknown): value is Partial<Record<keyof ReleaseRequestBody, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/**
 * The Edge Function's business logic. Deliberately not a network handler —
 * `respond.ts` parses the `Request` and turns this into a `Response`. Keeping
 * this function's inputs and outputs plain data is what lets it run under Jest
 * with a stubbed Supabase client instead of a live one.
 *
 * It rejects only when nobody knows whether a bird left: `release_pigeon` was
 * called and what came back is neither a flight nor a refusal.
 */
export async function handleRelease(
  authorizationHeader: string | null,
  payload: unknown,
  deps: ReleaseDeps,
): Promise<ReleaseResult> {
  let asked = false;
  const releasePigeon: ReleaseDeps['releasePigeon'] = (args) => {
    asked = true;
    return deps.releasePigeon(args);
  };
  try {
    return await decide(authorizationHeader, payload, { ...deps, releasePigeon });
  } catch (error) {
    if (asked) throw error;
    return NO_BIRD_LEFT;
  }
}

async function decide(
  authorizationHeader: string | null,
  payload: unknown,
  deps: ReleaseDeps,
): Promise<ReleaseResult> {
  if (!isObject(payload)) {
    return { status: 400, body: { error: 'the request must be a JSON object' } };
  }
  const { body, conversationId, recipientId, pigeonId } = payload;
  if (!isNonEmptyString(body) || deps.noteLength(body) > MAX_MESSAGE_LENGTH) {
    return { status: 400, body: { error: 'body must be between 1 and 280 characters' } };
  }
  if (!isNonEmptyString(conversationId) || !isNonEmptyString(recipientId)) {
    return { status: 400, body: { error: 'conversationId and recipientId are required' } };
  }
  // PRODUCT.md §7: three birds to a loft is what makes spam structurally
  // impossible, and `release_pigeon` itself would fly a note with no bird.
  if (!isNonEmptyString(pigeonId)) {
    return { status: 400, body: { error: 'pigeonId is required: a note is carried by a bird' } };
  }

  const senderId = await deps.authenticate(authorizationHeader);
  if (senderId === null) {
    return { status: 401, body: { error: 'unauthenticated' } };
  }

  const memberIds = await deps.getConversationMemberIds(conversationId);
  if (!memberIds.includes(senderId) || !memberIds.includes(recipientId)) {
    return { status: 403, body: { error: 'sender and recipient must both belong to the conversation' } };
  }

  // §1: a message crosses the real distance to the person being written to. The
  // sender is a member too, so membership alone lets a bird fly to nobody else.
  if (recipientId === senderId) {
    return { status: 403, body: { error: 'a bird is sent to somebody else' } };
  }

  const [origin, destination, hasEverReleased] = await Promise.all([
    deps.getLoft(senderId),
    deps.getLoft(recipientId),
    deps.hasEverReleased(senderId),
  ]);
  if (origin === null) {
    return { status: 422, body: { error: 'sender has not set a loft' } };
  }
  if (destination === null) {
    return { status: 422, body: { error: 'recipient has not set a loft' } };
  }

  // The server owns the clock and the seed; nothing in `payload` reaches
  // `planFlight` beyond the note text and the two ids already validated above.
  const seed = deps.generateSeed();
  const release = async (isFirstEverFlight: boolean) => {
    const plan = deps.planFlight({ origin, destination, departsAtMs: deps.now(), seed, isFirstEverFlight });
    // Decided now, with the flight out, so nothing is ever rolled later (INV-4).
    const home = deps.planHomeLeg({ outbound: plan, seed, isFirstEverFlight });
    const { flightId } = await deps.releasePigeon({
      conversationId,
      senderId,
      recipientId,
      pigeonId,
      body,
      plan,
      home,
      seed,
      isFirstEverFlight,
    });
    return { flightId, plan };
  };

  let released: Awaited<ReturnType<typeof release>>;
  try {
    released = await release(!hasEverReleased).catch((error: unknown) => {
      // Nothing was written down, so this is still the first time it is asked.
      if (error instanceof Error && error.message === NOT_THE_FIRST) return release(false);
      throw error;
    });
  } catch (error) {
    const refusal = error instanceof Error ? REFUSALS.get(error.message) : undefined;
    if (refusal === undefined) throw error;
    return refusal;
  }
  const { flightId, plan } = released;

  // `release_pigeon` departs the bird at the database's `now()`, not at the
  // `deps.now()` the plan was made with. The bird has left by now, so failing
  // to read that back must not fail the release: the plan's times are a moment
  // off, and a 500 would say that nobody knows whether it left.
  const stored = await deps.getFlightTimes(flightId).catch(() => null);
  const { departsAtMs, arrivesAtMs } = stored ?? plan.pub;

  return {
    status: 200,
    body: { flightId, departsAtMs, arrivesAtMs, distanceKm: plan.pub.distanceKm },
  };
}
