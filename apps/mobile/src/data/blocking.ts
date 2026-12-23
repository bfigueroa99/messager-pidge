/** Somebody to block or unblock: one row of `public.correspondents` (0023) or of
 * `public.blocked_people` (`supabase/migrations/0035_blocked_people.sql`). */
export interface PersonRow {
  readonly user_id: string;
  readonly display_name: string;
}

export interface BlockingAnswer {
  readonly correspondents: readonly PersonRow[];
  readonly blocked: readonly PersonRow[];
}

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly blocked: boolean;
}

/** Everybody once, in the order the database gives them. A block that is on record
 * counts, should the two lists have been read either side of it. */
export function toPeople({ correspondents, blocked }: BlockingAnswer): Person[] {
  const ids = new Set(blocked.map((row) => row.user_id));
  const person = (isBlocked: boolean) => (row: PersonRow) => ({
    id: row.user_id,
    name: row.display_name,
    blocked: isBlocked,
  });
  return [...correspondents.filter((row) => !ids.has(row.user_id)).map(person(false)), ...blocked.map(person(true))];
}

/** The same people, after what has been done on this page: `changes` holds, by id,
 * whether each was last blocked or unblocked, once the loft has said so. */
export function afterChanges(people: readonly Person[], changes: ReadonlyMap<string, boolean>): Person[] {
  return people.map((person) => ({ ...person, blocked: changes.get(person.id) ?? person.blocked }));
}
