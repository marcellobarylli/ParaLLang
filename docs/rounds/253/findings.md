# Round 253 findings

## Question

Can round 249's easter eggs be a framework of special characters (a chance, then a final encounter), with Celery Man
as the second chance-borne one, and can Micromort Mountain go on from Eduardo to the wine festival at its top, the
camera walking there for a wine mission?

## Finding

Built. A special character is a list of parts in `SPECIALS`; Micromort, Bambieshart and Celery Man are three entries.
Celery Man comes with a chance in five after a walk and is back, surely, ten walks after he was met. After Eduardo,
Continue goes to the festival (the only part that is ever the rails' site), the camera walks up the trail and through
the arch to the summit, and Eduardo's toast is made there. Shots:
[the map with every sign](shots/01-the-map-with-every-sign.png), [up the trail](shots/01b-up-the-trail.png),
[on the plateau](shots/02-the-walk-up-to-the-festival.png), [Eduardo at the festival](shots/03-eduardo-at-the-festival.png),
[the toast made](shots/04-the-toast-made.png).

## Method

- `server/test/road-eggs.test.js` (rewritten): every part names an encounter and only later parts wait or lead;
  round 249's saves read unchanged; Micromort on a mountain site ahead, never the rails', and the festival on the
  rails at once after Eduardo; each chance-borne character's roll near 0.2 (2000 rolls each) and its return not
  before ten walks and surely at ten; a part whose encounter the pack lacks never placed; the whole of it through the
  HTTP API with the road tests' scripted grader (Eduardo, Continue to the festival in the same dungeon, Bambieshart
  twice with nine walks between that show nothing, Celery Man twice, and a new landscape bringing none back).
- `server/test/micromort.test.js`: the dungeon's run on its own (Other places): Eduardo, then the festival, which
  completes it. `client/src/__tests__/micromort.test.js`: the festival site on the summit plateau.
- The suites: server (`node --test`), client (vitest), aesthetic.
- The browser pane, the dev client against the real server code with the scripted grader (a scratch script, not
  committed): every sign forced onto one map; then Eduardo planted on a site ahead, walked to, talked to (one answer
  meeting his three objectives), Continue, the camera's walk up to the festival watched, and the festival's three
  objectives met in one answer.
- The five other packs were written by a subagent from the Italian files and checked by the loader, the answer check
  on every accepted example, and the pack tests.

## Results

- Server: 681 of 691 pass; the 10 that fail are this Mac's: the real-CLI adapters and runner timing, and the two that
  need `@anthropic-ai/sdk`, which is not installed here (round 249 has the same). Client 455 pass; aesthetic 116 pass.
- The lore answer checks (inscriptions, fragments, annexes) failed on the new words: the Italian "restare" and
  "arrivederci" share stems with old fragments, and the Spanish fragment `journey_proem` holds "vino" (came, from
  venir). The words that only road-only encounters ask for are now left out of those checks, as the curriculum's
  always were (`test/answer-check.js` `roadOnlyIds`); a word a road-only encounter shares with a market encounter is
  still checked.
- In the browser the walk from the ledge to the festival took about a minute and a half; the first try showed Eduardo
  still sitting on his ledge as the camera left, because the level builds its figures once. Fixed by marking the
  level's other sites hidden while a special character stands in it, which on the road hides only their figures.
- The festival's place name in a conversation is "The Wine Festival, Micromort Mountain"; the arrival's narration on
  the walk up was a generic road passage (the passages are being shortened by round 254).

## Decision

Kept as built; merged into `main` locally, with the final push left to the session of round 254, which asked to make
the last push once every session is done (the owner had asked for a deploy; recorded in the trail).

## Evidence

- The shots above, in [`shots/`](shots/).
- [`trail/interview.md`](trail/interview.md): the owner's words and what was decided for them.
- [`trail/journal.md`](trail/journal.md): the events.

## Claim boundary

- Not seen on a phone, and not played with a live model: Celery Man's lines and the festival with a real narrator are
  unseen.
- The five other languages' three encounters were written by a subagent and **not read by native speakers**. Choices
  to read: Japanese "ite" for stay (it is also the progressive's -te ite), "sugoi" and Chinese "liǎobuqǐ" for
  fantastic (the obvious words were taken), Japanese "mata ne", Spanish "hasta luego" for the hopeful goodbye; for
  "another one" the Spanish, German and Japanese reuse Marginalia's "otra vez", "noch einmal", "mō ichido".
- On the road, Celery Man is the road's plain stand-in figure, coloured; only the map has his own sign.

## Open items

- The boidwatcher (round 245) as an entry of `SPECIALS`: his conversations are reviews with a persona, not authored
  encounters, so the framework would need a part of that kind.
- Celery Man's chance (0.2) and return (10 walks) are Bambieshart's; the owner's "chance X" may want its own number.
