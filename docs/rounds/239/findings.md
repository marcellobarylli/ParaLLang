# Round 239 findings

## Question

Can a pull raise a fairy ring of great mushrooms, out of the ground, once the land has sunk (amended: first asked
right after the web), on the first sites
the pull does not move, and can the ring stay on the map and in the level?

## Finding

Yes. In headless Chromium at phone size, on a journey of 15 sites: no mushroom is up while the web, the journey and
the sinking play; once the land is all the way down, 23 mushrooms come up one after another round it
([shot](shots/10a-the-ring-comes-up.jpg), [shot](shots/10b-the-ring-coming-up.jpg), [whole](shots/10-after-the-pull.jpg)). Afterwards the road's map shows the 11 that fall in its frame
([shot](shots/13-the-map-afterwards.jpg)) and the level holds them all (3450 triangles). A 3D view of one, with the
camera pinned by a scratch page: [near](shots/15-a-mushroom-of-the-ring.jpg), [further off](shots/16-the-ring-from-further-off.jpg).

## Results

| Check | Result |
|---|---|
| Test suites | server 650 (4 new), client 434, aesthetic 96 pass |
| `pull-check.mjs` | 21 checks pass, 0 problems (6 new: none up before the land sinks, the land down first, the ring one by one, all of it, on the map, in the level) |

## Claim boundary

Not seen on a phone. The 3D shots were taken from a scratch page with the camera set by hand; in play the ring is
about 200 m from the pulled sites, beyond the fog from inside the hollow, and is met when the walk goes out to it.
The ring is not on the title screen's far landscape (farLand.js).

## Open items

- Whether the mushrooms should also rise in the 3D level the first time it is shown after a pull.
- Whether a mushroom should glow or shed spores (the lore book's "signs").
