# Round 257 findings

## Question

Can visitors without the friend code play the whole game with at most three conversations with the model each, the
rest as Word Pop encounters from the curriculum; does the same mode carry everyone when the credit runs out; is the
friend code safe in a public repository; and can the owner see how many people played without the server keeping
their addresses?

## Finding

Yes, on the web client. A demo game speaks with the model three times (fewer when its address or the day has spent
the allowance); every later encounter is Word Pop with words of that encounter's unit, five pops, then the road's
Continue: the curriculum, stages, gates and pulls advance as after a conversation (a full score). A spent credit
latches the route for ten minutes and turns starts, and a turn under way, into Word Pop. The friend code was never in
the repository, its history or the build. Players are counted by a keyed hash of their address.

## Method

- Audit: every tracked file and the history of every branch searched for values of `PARALLANG_FRIEND_CODE` and
  `PARALLANG_TOKEN`; the Pages workflow, `render.yaml`, the mobile config; `gh repo view` (visibility); the hosted
  `/api/health` and response headers (Cloudflare in front of Render, saves on the disk).
- Tests (see the architecture's Tests), and a play in the browser pane against the scripted server with one demo
  conversation.

## Results

- Server: 715 of 717 pass; the 2 failures are CLI-runner timing tests that fail on this Mac on unchanged `main` too
  (the baseline run had 1 of them; `cli-runner.test.js` passes run alone). `test/demo.test.js`: 10 of 10.
- Client: 471 of 471.
- Browser pane: the gate showed the contact line and Play the Demo (also at 375 px); Play the Demo saved
  `{ token: '', demo: true }` and the requests passed; the first conversation was spoken ("Demo: 0 of 1 spoken
  conversations left after this one."); the second, "Where you are from", was Word Pop with *sono di, vengo da, abito,
  vivo, parlo, di dove sei, che bello, interessante*; five pops resolved it (score 1, the unit "Please, thank you,
  sorry" opened) and Continue walked on; the third was Word Pop again, its status line saying why. The camera walks
  were stepped from the console (the pane was hidden).

## Decision

Keep the design as built; deploy on the owner's word.

## Evidence

- [`../../../server/test/demo.test.js`](../../../server/test/demo.test.js), the client tests named in the
  architecture.
- [`trail/critique-1.md`](trail/critique-1.md) and the Second opinion table.

## Claim boundary

Not deployed and not played on the hosted server or a phone. The scripted grader does not pass road answers, so the
spoken conversation in the pane completed by the limit of replies. The real Anthropic "credit too low" error is
matched by its message and status as documented, not provoked. Behind Cloudflare the address is `CF-Connecting-IP`,
not checked on Render. The iPhone app gets no Word Pop: under a spent credit it shows the provider's error as before.

## Amendment: every model failure (2026-12-01)

After the owner's question, any failure of a model call falls back to Word Pop on the web's road and dungeons, with a
90-second deadline per call and a 2-minute skip of a model out of reach. Tests: `demo.test.js` 12 of 12 (an
overloaded model, a broken reply, a model that never answers, the iPhone app's market keeping its error); server 726 of
734 in one run, the 8 failures all in the CLI test files, which pass 44 of 44 run alone; client 486 of 486. Not played
in the browser pane again (the page is unchanged).

## Open items (owner)

1. **Deploy**: merge `claude/public-demo` to `main` (Render and Pages follow); `PARALLANG_DEMO=on` comes with
   `render.yaml`; set **`PARALLANG_STATS_SALT`** in Render (any long random string).
2. **Durable counts**: on Render's free plan the disk is lost when the server sleeps, so the player count and the
   demo's per-address and daily counts start again then (critique 1.10). For lasting counts, set the GitHub saves
   (`PARALLANG_GITHUB_TOKEN`, `PARALLANG_GITHUB_REPO`) with a **private** repository.
3. **Privacy**: a keyed hash of an EU visitor's address is still personal data under the GDPR; whether the website
   needs a line in its privacy notice is the owner's call.
4. **Repository**: it can stay public (no secret in it); making it private takes Pages down on a free plan. Rotate the
   friend code if it has spread further than intended.
5. **Review the dispositions** made in the owner's absence, chiefly 1.9 (the narrator during the fallback), 1.13
   (the per-address and daily caps kept) and 1.14 (the extra counts kept).
6. `server/node_modules` is a symlink committed by mistake in round 254 (`20959ac`); this round leaves it alone.
