# Round 237 architecture

**Conversational round.** Opened 2026-11-29 on the owner's request ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). It adds
to Word Pop (rounds [228](../228/architecture.md), [231](../231/architecture.md)) and changes round 231's rule that
only a single rebound is rewarded.

- **Artifact:** `client/src/wordPop.js` (`spinOf`, `windUp`, `release`'s spin, `limitsOf`, the block and `offBlock`,
  `wrapText` and `boxFor`, `shotOf`, `pop`), `client/src/components/WordPop.jsx` (the thumb's path, the swirl, the
  block, wrapped lines, the combination's name, stars); tests in `client/src/__tests__/wordPop.test.js` and
  `client/src/components/__tests__/word-pop.test.jsx`; the `curve` run in `client/scripts/word-pop-check.mjs`.

## Decisions

1. **Spin from circling.** While a box is held, the thumb's path over its last 0.6 s is read: its turning (radians,
   clockwise on the screen positive) over its time, times the share of a full circle it made (a full circle or more
   for the whole). Quicker circles give more spin, a straight drag or a wiggle none; at most 26 rad/s. The box shows
   it as it winds up (two pink arcs turning round it). Let go with a flick, it keeps the spin; set down, none.
2. **Spin curves the path.** The heading turns at spin × 0.14 rad/s (at most 3.6), the speed kept: a box circled
   clockwise bends clockwise. Spin fades (e^(-0.9 t)) and loses 30 % off a wall or the block. A pop whose path the
   spin turned by 0.35 rad (20°) or more is a **curveball**.
3. **The block.** A slab across the middle, half-way between the word and the line (12 px lower), 14 px tall,
   drifting wall to wall at 26 px/s. Every box rebounds off it, and a rebound off it counts as off a wall for a bank.
   A box it drifts into is pushed. The throw for a keyboard or screen reader (`aim`) passes it.
4. **The widths rule (nothing jammed).** A box is at most 42 % of the field's width; the block is 26 %, and never
   more than the width less the widest box less 16 px each side. So at whichever wall the block is, the other side
   has room for any box, and a box the block would press into a wall is put above or below it instead. A field under
   about 150 px wide has no block. The word at the top is at most the width less 32 px.
5. **Wrapping.** A text wraps at its spaces onto up to three lines; only past three lines is its font shrunk (to
   10 px), and then a word too long for any line is cut. The box grows taller with its lines.
6. **The double bank is rewarded; no higher.** One rebound is a BANK SHOT (★), two a DOUBLE BANK (★★, a grander
   burst, more rings); three or more pop as a direct hit. A curveball adds ★ and a pinwheel of sparks: CURVEBALL!,
   BANK CURVEBALL!, DOUBLE BANK CURVEBALL! (★★★). The names are in capitals, as the owner wrote them (was "Bank
   shot!"). The score shows the pops and the stars.

## Tests

`npm test`; `npm run build -w client`; `node client/scripts/word-pop-check.mjs docs/rounds/237/shots curve` (and
`encounter`, `road`, which take the block away first). Seven new or changed tests in `wordPop.test.js`: spin from
circles, curving and the curveball, the combinations, the block and its rebound, the widths rule with a box pushed to
a wall, and a minute of wild spinning throws with no box inside the block or outside the field.
