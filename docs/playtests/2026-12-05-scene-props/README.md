# Playtest 2026-12-05: the scene's props (the owner, no round)

The owner saw road characters describe scenes the site does not show: sitting at a table, lighting a candle, standing
indoors or on a bridge. This audit counts what the opening conversations describe, builds the common props, places one
at each site, and tells the model that the prop is the only made thing there.

## Method

- **Baseline.** 100 conversations, played by 100 Sonnet subagents in five batches of 20, against the live model
  (claude-cli, Sonnet) through `server/scripts/playtest.js`, style "minimalist plain", Italian. Units: the first six of
  A1 (greetings 40, origins 15, courtesy 15, numbers 10, cafe 10, likes 10), at steps 1 to 5 and a seed each
  (`baseline/agent-reports.jsonl` lists them). Each agent played the conversation and reported where the character said
  they were, every object named, and whether the scene was indoors. `baseline/tally.json` is the agents' tally.
- **Re-audit.** 50 conversations on the new code: every other entry of the same plans (same units, steps and seeds),
  a greeting and two scripted replies per unit (`reaudit/run.sh`). The replies were scripted, so the learner's side does
  not vary.
- **Scoring.** `score.py` counts the conversations whose narration or dialogue (`narrative`, `native`, `translation`)
  matches each keyword group, in English and Italian.

## What the baseline showed

The agents' tally over 100 conversations: a handheld list, form, ledger or pencil in 67, a shop, door, shutter or
shelf in 20, a roof, inn or café building in 17, a table, chair, bowl or plate in 9, a station, platform or bridge in 4.

Two causes:

- **The roles.** A shopkeeper stood at a shop door, an innkeeper under an inn's roof, a waiter by a café kitchen. The
  plain roles named a building and the model built the rest.
- **The objectives' set-ups.** 46 of 108 cues hand the character a thing to show: a list and a pencil for names, a
  form with ORIGIN on it, a ledger for numbers.

## What changed

- **Ten props** (`aesthetic/src/scene/props.js`): bench, table (two chairs, two cups), stall (awning, fruit crates),
  handcart, signpost, lamp post with lantern, fire in a ring of stones, well, crates and barrel, fence with a gate.
  Each is one mesh in the plain material, 63 to about 360 triangles, at most 2.3 m tall, on the character's left
  (-z). The sword duel merged the same day puts the character's sword in its right hand (+z), and its rig leaves the
  prop standing while the character lunges and kneels.
  `shots/` has each beside a character (`all-props.jpg` is the sheet), taken with `client/scripts/props-check.mjs`.
- **A prop per site** (`server/src/road/props.js`). A plain role names its own (`"Stallholder: … | stall"` in
  `content/curriculum/`); otherwise the unit's subject picks (a café unit gets the table, directions the signpost);
  otherwise one is drawn for the site. The offer carries `prop`, and the web client stands it beside the figure.
- **The plain roles** were rewritten around their props: every premise is out of doors and standing.
- **The prompt** says the conversation is out of doors, that the prop is the only made thing there, that there is no
  building, room, roof, shop, door or bridge, and that the character's hands are empty, so a set-up is said and not
  shown with a thing. In a village or town the houses are there too, and the prompt says only that the character stands
  beside the prop at the corner.
- **Absurdist mode** draws the same prop into the character's description in place of the drawn one.

## Results

| Keyword group | Baseline (100) | Re-audit (50) |
|---|---|---|
| list, form, ledger, pencil, paper | 67 (67%) | 1 (2%) |
| shop, door, shutter | 12 (12%) | 1 (2%) |
| roof, inn, café, kitchen | 10 (10%) | 3 (6%) |
| candle, bridge | 3 (3%) | 0 |
| sit, seat | 6 (6%) | 3 (6%) |

The re-audit's remaining hits:

- "The guild wants an origin written on its form" is an objective's set-up, said aloud with no form in hand.
- "Porta" is the Italian verb ("uno vicino porta il pane").
- The café hits are three table characters who say "I run a café in the next village, and this table is for
  passers-by".
- The sitting is on the bench or at the table that is there ("Ilaria smiles and sits on the bench").

All 50 re-audit conversations name their own prop ("Aurora waits beside her stall", "leans on the wooden gate", "waits
beside her loaded handcart"); `reaudit/role-props.json` maps each role to its prop for that count.

## Claim boundary

Italian only, the first six A1 units, light mode, the plain style. The re-audit's replies were scripted and its count
is keyword matching, not an agent's reading. The model was Sonnet through claude-cli; the hosted server's model was not
tested. The props were seen in headless Chromium, not on a phone. Absurdist mode and the later units were not played.
