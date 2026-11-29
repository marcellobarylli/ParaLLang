# Round 239 findings

## Question

Can a pull raise a fairy ring of great mushrooms, out of the ground, right after the web shows, on the first sites
the pull does not move, and can the ring stay on the map and in the level?

## Finding

Yes. In headless Chromium at phone size, on a journey of 15 sites: once the web is whole, 23 mushrooms come up one
after another round the land to be pulled ([shot](shots/06a-the-ring-comes-up.jpg),
[shot](shots/06b-the-ring-coming-up.jpg)); the land then sinks inside the ring and the ring stands
([shot](shots/10-after-the-pull.jpg)). Afterwards the road's map shows the 11 that fall in its frame
([shot](shots/13-the-map-afterwards.jpg)) and the level holds them all (3450 triangles). A 3D view of one, with the
camera pinned by a scratch page: [near](shots/15-a-mushroom-of-the-ring.jpg), [further off](shots/16-the-ring-from-further-off.jpg).

## Results

| Check | Result |
|---|---|
| Test suites | server 650 (4 new), client 434, aesthetic 96 pass |
| `pull-check.mjs` | 19 checks pass, 0 problems (4 new: the ring comes up one by one after the web, all of it, on the map, in the level) |

## Claim boundary

Not seen on a phone. The 3D shots were taken from a scratch page with the camera set by hand; in play the ring is
about 200 m from the pulled sites, beyond the fog from inside the hollow, and is met when the walk goes out to it.
The ring is not on the title screen's far landscape (farLand.js).

## Open items

- Whether the mushrooms should also rise in the 3D level the first time it is shown after a pull.
- Whether a mushroom should glow or shed spores (the lore book's "signs").
