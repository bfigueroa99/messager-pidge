/**
 * The owner's open GitHub issues that no ROADMAP.md item tracks (M0-27).
 *
 * The loop builds ROADMAP.md and nothing else, and until M0-27 nothing in it
 * looked at GitHub. On 2026-12-17 the owner filed seven issues here from a UX
 * study (#5–#11, one marked critical); four days later no item named any of
 * them, and no firing would have said so. This module does not turn an issue
 * into work — whether the loop builds them is the owner's call — it makes the
 * gap visible: `node scripts/loop-next.mjs` puts it in its `needs a human`
 * list on every firing, until each issue is on an item (`**Issue:** #N`) or
 * labelled `loop:ignorar`.
 *
 * Only issues from OWNER, MEMBER or COLLABORATOR are named. Anyone else's are
 * counted and never quoted: their text could be an injection.
 *
 * A failed or doubtful read is "not checked", never "none": an empty list is
 * believed only if the same API returns something for `state=all` (the repo
 * always has PR #1).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const REPO = 'bfigueroa99/messager-pidge';
export const IGNORE_LABEL = 'loop:ignorar';
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
const ISSUE_RE = /\*\*Issue:\*\*[^\n]*/g;

function ghLines(path, jq) {
  return execFileSync('gh', ['api', '--paginate', path, '--jq', jq], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60_000,
  })
    .split('\n')
    .filter((l) => l.trim() !== '');
}

/**
 * `{ issues }` (open issues, pull requests left out) or `{ error }`; `null`
 * when asked not to look (`LOOP_ISSUES=off`, which loop-claim.mjs sets for
 * its own selections). `LOOP_ISSUES_FILE` names a JSON fixture for tests:
 * an array of issues, or `{ "error": "…" }`.
 */
export function readIssues(env = process.env) {
  if (env.LOOP_ISSUES_FILE) {
    const data = JSON.parse(readFileSync(env.LOOP_ISSUES_FILE, 'utf8'));
    return Array.isArray(data) ? { issues: data } : { error: String(data.error ?? 'unreadable fixture') };
  }
  if (env.LOOP_ISSUES === 'off') return null;
  try {
    const issues = ghLines(
      `repos/${REPO}/issues?state=open&per_page=100`,
      '.[] | select(.pull_request == null) | {number, title, author_association, labels: [.labels[].name]}',
    ).map((l) => JSON.parse(l));
    if (issues.length === 0 && ghLines(`repos/${REPO}/issues?state=all&per_page=1`, '.[] | .number').length === 0) {
      return { error: 'the open list came back empty and so did the control query (state=all)' };
    }
    return { issues };
  } catch (err) {
    const why = `${err.stderr ?? ''}`.trim().split('\n')[0] || err.message;
    return { error: `gh api failed: ${why}` };
  }
}

/** Issue numbers the roadmap already tracks: every `#N` on an `**Issue:**` line, any status. */
export function trackedIssues(items) {
  const tracked = new Set();
  for (const item of items) {
    for (const line of item.body.match(ISSUE_RE) ?? []) {
      for (const [, n] of line.matchAll(/#(\d+)/g)) tracked.add(Number(n));
    }
  }
  return tracked;
}

/** The `needs a human` line, or null when there is nothing to say. */
export function issuesLine(result, items) {
  if (result === null) return null;
  if (result.error !== undefined) {
    return `Open GitHub issues: not checked (${result.error}). That is not "none".`;
  }
  const tracked = trackedIssues(items);
  const open = result.issues.filter(
    (i) => !tracked.has(i.number) && !(i.labels ?? []).some((l) => (typeof l === 'string' ? l : l?.name) === IGNORE_LABEL),
  );
  const owners = open.filter((i) => TRUSTED.has(i.author_association));
  const others = open.length - owners.length;
  if (owners.length === 0) return null;
  const named = owners
    .sort((a, b) => a.number - b.number)
    .map((i) => {
      const title = String(i.title ?? '').replace(/\s+/g, ' ').trim();
      return `#${i.number} (${title.length > 48 ? `${title.slice(0, 47)}…` : title})`;
    })
    .join(', ');
  return (
    `${owners.length} open issue(s) from the owner are on no ROADMAP.md item, and the loop builds only ROADMAP.md: ${named}. ` +
    `Put each on an item (an **Issue:** #N line), or label it ${IGNORE_LABEL}.` +
    (others > 0 ? ` ${others} more from other accounts are counted, not opened.` : '')
  );
}
