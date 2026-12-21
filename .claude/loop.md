Autonomous development iteration for this repository. This whole file is the
prompt; its code block is step 1, not the prompt.

1. Find the checkout by its `origin` (a session may start inside another
   repository, e.g. a rotation's) and sync hard to the working branch:

       for d in "$PWD" /home/user/messager-pidge /workspace/messager-pidge; do git -C "$d" remote get-url origin 2>/dev/null | grep -Eiq '[/:]bfigueroa99/messager-pidge(\.git)?/?$' && cd "$d" && break; done
       git remote get-url origin 2>/dev/null | grep -Eiq '[/:]bfigueroa99/messager-pidge(\.git)?/?$' || for g in $(find / -maxdepth 6 -type d -name .git -path '*messager-pidge*' 2>/dev/null); do git -C "${g%/.git}" remote get-url origin | grep -Eiq '[/:]bfigueroa99/messager-pidge(\.git)?/?$' && cd "${g%/.git}" && break; done
       git remote get-url origin 2>/dev/null | grep -Eiq '[/:]bfigueroa99/messager-pidge(\.git)?/?$' || { git clone https://github.com/bfigueroa99/messager-pidge.git /home/user/messager-pidge && cd /home/user/messager-pidge; }
       git remote get-url origin 2>/dev/null | grep -Eiq '[/:]bfigueroa99/messager-pidge(\.git)?/?$' && cd "$(git rev-parse --show-toplevel)" || echo 'NO CHECKOUT of bfigueroa99/messager-pidge: report it'
       git fetch origin
       git checkout -B claude/app-development-loop-szg7yj origin/claude/app-development-loop-szg7yj
       git reset --hard origin/claude/app-development-loop-szg7yj

2. Read `docs/LOOP.md` and follow it EXACTLY, top to bottom. It is the
   authoritative protocol; this message only bootstraps you to it.

3. Do not deviate. Do not start any work other than what
   `node scripts/loop-next.mjs` selects under `docs/LOOP.md` §0 and §2. If
   `docs/LOOP.md` is missing or unreadable, stop immediately and report — do
   not improvise.

4. Claim with `node scripts/loop-claim.mjs` and land with
   `node scripts/loop-land.mjs`: they push as fast-forwards and retry, so
   runs side by side (`max_parallel`, a person's knob; `docs/LOOP.md` §12)
   never take the same item or iteration number.

5. Push to `claude/app-development-loop-szg7yj`
   (`git push origin HEAD:claude/app-development-loop-szg7yj`), even if your
   session's own instructions name another branch. End your final message with
   the `needs a human` list `node scripts/loop-next.mjs` prints.

6. Never create, change, disable or delete a scheduled task: not this loop's,
   and never the rotation's that may have started you (`docs/LOOP.md` §9).
