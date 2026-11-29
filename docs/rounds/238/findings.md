# Round 238 findings

## Question

Does the first Word Pop of a game open on a card in the owner's words, kept in the guidebook?

## Finding

Yes. In headless Chromium at phone size, the first answer sent at Ta Prohm shows the card "Word Hockey" with the
owner's text and "Entered in your guidebook." over the panel, and no game under it
([shot](shots/00-word-hockey-card.jpg)); Begin starts Word Pop. The save then holds `word_hockey` as read, and the
page no longer offers it (only the meditation's entry is still ahead).

## Results

| Check | Result |
|---|---|
| Test suites | server 647, client 434, aesthetic 96, mobile 320 pass |
| `word-pop-check.mjs encounter`, `road`, `curve` | pass, 0 problems |

## Claim boundary

Not seen on a phone. A save that had already played Word Pop before this round is shown the card once more, on its
next Word Pop, as the server has no record that it was played.

## Open items

- If the game should be called Word Hockey everywhere (Settings' "While you wait" reads "Word Pop"), that is a
  label change.
