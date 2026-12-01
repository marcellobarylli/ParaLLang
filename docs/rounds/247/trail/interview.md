# Interview: round 247

The owner, 2026-12-01 (verbatim, dictated): "Some final checks: when players disable motion tilt to look, their view
angle should allow for both the sky and the ground where the encounter character is standing on to show. Kind of like
a second person perspective so the guy behind the encounter characters seen and you are just far away enough to see
the ground they are standing on so they are in full view. this is because the animation where they disappear into the
black hole has to be seen obviously even when to look is not on, but also things like mushrooms in the back and Boyd's
in the sky should be seen. Perhaps like a very gentle swaying of the camera in default view mode not too much just a
little bit would be nice. Then a final fix and check how does the sinking and stitching affect the camera routing when
standing when moving from one note to the other that is close or affected by the sinking to know it's disappear
because you shouldn't be able to go into a fully sunken area but also do other roads and nodes get affected by the
sinking in the sense that your camera movement change doesn't change proportionately how it should so we have to
think of the player navigating the world through this camera movement and they should still be realistic i.e. they
should still be walking on the ground at all times, even though the ground is shifted. Then deploy."

- **Read as:** "Boyd's" are the boids (round 244's flocks); "note" is node, a site of the road; "to look" is the
  "Tilt to look" setting. The default view is the road's camera at a site when the tilt does not turn it. "A fully
  sunken area" is a site whose ground the pulls have drawn under the sea there, or into the abyss: such a site is not
  to be walked to, and a walk is not to be routed through sunk country where there is a way round. "Walking on the
  ground at all times" is the camera's height on a walk: eye height over the ground under it, on pulled land as on
  any other.
- **Not asked, and not done:** anything in the legacy dungeons' camera; anything about leaving sunk country (after a
  pull the learner stands in it, by round 243's design, and walks out).
