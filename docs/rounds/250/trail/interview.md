# Interview: round 250

## The request (2026-12-01, verbatim)

> 2 little additions: Recently biomes have been extended. A cool additional biome would be 'chasm plateau', which
> essentially raises the heightmap to a uniform level, creating plateaus and then digs long, deep riverine valleys
> into it. this should be independent of whether its a desert, or not. ofc if the plateau is high enough to trigger no
> trees it should follow the rule (we have a believable biosphere here), but desert plateaus should also exist, which
> are rather brown like in old westerns.
> please coordinate with the other workers

No questions were asked; the decisions are in [`../architecture.md`](../architecture.md).

## Coordination with the other sessions (summarised)

- **Micromort Mountain and Bambieshart session:** takes round 249 (and 253); does not touch the land's files; reads
  cover `highland`/`snow` for mountain sites and keeps that rule knowing plateau tops over 36 m and canyon walls are
  now `highland`.
- **Angkor Wat gate session:** takes rounds 251 and 252; does not touch the land's files; 252 touches `Road.jsx`,
  `roadSlice.js` and the rails in `service.js`. Told of this round's one line in `service.js` (`biomeName`).
- **Narration session (round 254):** halving the narrator's passages; asked that the new passage be about 15 words,
  that no session push `main` (a push deploys), and to be told when this round is merged.
