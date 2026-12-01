# Round 252 findings

## Question

After each conversation, does the road offer Continue and "Choose next destination from map", with no on-rails switch,
and is the old off-rails code gone?

## Finding

Yes. After a conversation Continue comes first and "Choose next destination from map" under it (wrapped to two lines
at phone width, [shot](shots/01-the-way-on.jpg)); it opens the map with the sites ahead to pick
([shot](shots/02-the-map-opened.jpg)). The switch and its code had already been removed by round 249; this round
renamed the button and removed the stale comments and a vacuous test assertion.

## Method

The client's tests (`road-screen.test.jsx` checks the two buttons, their order and words, and a walk picked on the map),
and the desktop app's browser pane at 375 × 812 against a scripted server: the first conversation answered, the button
read and pressed.

## Claim boundary

Seen in the browser pane with a scripted grader, not on a phone; not deployed (the narration session deploys).

## Open items

None.
