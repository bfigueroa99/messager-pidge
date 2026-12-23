/** One row of `take_notices` (`supabase/migrations/0037_whose_bird.sql`). */
export interface Notice {
  readonly notice_id: number;
  readonly kind: string;
  /** What to say when nobody can be named. */
  readonly title: string;
  readonly body: string;
  readonly data: Readonly<Record<string, unknown>>;
  /** Every phone of whoever it is for. Nobody else's. */
  readonly phones: readonly string[];
  /** The bird, for whoever sent it. */
  readonly bird: string | null;
  /** Who wrote, for whoever it was written to. */
  readonly writer: string | null;
}

export interface Message {
  readonly to: string;
  readonly title: string;
  readonly body: string;
  readonly data: Readonly<Record<string, unknown>>;
}

/** What became of one message: the phone's service took it, there is no such phone any
 * more, or what went wrong. */
export type Fate = 'told' | 'gone' | { readonly wrong: string };

export interface NoticeDeps {
  /** What is due, each put off so that nobody else is handed it meanwhile. */
  readonly takeNotices: () => Promise<readonly Notice[]>;
  /** One fate for each message, in their order. Never rejects. */
  readonly push: (messages: readonly Message[]) => Promise<readonly Fate[]>;
  readonly forgetPhone: (token: string) => Promise<void>;
  /** `null` when it is done with; otherwise what went wrong, and it is tried again. */
  readonly settleNotice: (noticeId: number, wrong: string | null) => Promise<void>;
}

/** PRODUCT.md §5's words. Nothing of the letter, nor of how a bird was lost: a notice
 * lies on a locked screen for anybody to read. */
export function titleOf({ kind, bird, writer, title }: Notice): string {
  if (writer !== null) return `A pigeon has arrived from ${writer}.`;
  if (bird === null) return title;
  return kind === 'lost' ? `${bird} did not arrive.` : `${bird} arrived.`;
}

/** Once somebody has heard on one phone they have been told: trying again for another
 * would tell the first one twice. With no phone left there is nobody to tell. */
function wrongWith(fates: readonly Fate[]): string | null {
  if (fates.includes('told')) return null;
  for (const fate of fates) if (typeof fate === 'object') return fate.wrong;
  return null;
}

/**
 * `[M7-03]` Takes what is due, tells whoever it is for, and writes down what came of it.
 * Rejects when nothing could be taken, and when something could not be written down: what
 * is not written down is handed out again later (`0036_notices_handed_out.sql`).
 */
export async function sendNotices(deps: NoticeDeps): Promise<{ readonly taken: number; readonly notTold: number }> {
  const notices = await deps.takeNotices();
  const messages = notices.flatMap((notice) =>
    notice.phones.map((to) => ({ to, title: titleOf(notice), body: notice.body, data: notice.data })),
  );
  const fates = await deps.push(messages);

  let next = 0;
  const settled = notices.map(({ notice_id: id, phones }) => {
    const theirs = fates.slice(next, next + phones.length);
    next += phones.length;
    return { id, wrong: wrongWith(theirs) };
  });
  const gone = messages.filter((_, i) => fates[i] === 'gone');

  // Each on its own: one that cannot be written down must not keep back the others.
  const written = await Promise.allSettled([
    ...settled.map(({ id, wrong }) => deps.settleNotice(id, wrong)),
    ...gone.map(({ to }) => deps.forgetPhone(to)),
  ]);
  const lost = written.find((one) => one.status === 'rejected');
  if (lost !== undefined) throw lost.reason;

  return { taken: notices.length, notTold: settled.filter(({ wrong }) => wrong !== null).length };
}
