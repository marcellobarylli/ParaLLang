# Playtest 2026-12-05: Minimalist and Absurdist (the owner, no round)

Road conversations against the live model (claude-cli, Sonnet) through `server/scripts/playtest.js`, in light mode
(the game's default), played by hand: three replies, and in two of them one or two keep-chatting turns. `--style`
sends the web client's switches; `--step` makes the conversation a later one of the run (step 0's greeting is always
plain, round 258). Each `.jsonl` is one learner: a `start` line (the objectives and the greeting) and a `turn` line per
reply. The narrative is still in the transcripts; in minimalist mode the player does not see it.

| Folder | Code | Conversations |
|---|---|---|
| `run-1/` | first build (step 0) | origins "minimalist plain", origins "narrated absurdist", cafe "minimalist plain" |
| `run-2/` | first build (later steps) | origins, likes, cafe "minimalist plain"; likes "narrated absurdist" |
| `run-3/` | road characters' drawn quirks dropped in plain mode; set-up rule | cafe, likes, opinions (B1) "minimalist plain"; opinions "narrated absurdist" |
| `run-4/` | as committed (the confide rule; the "prefer" cue changed) | cafe "minimalist plain", two keep-chatting turns |

## What changed between runs

- **Run 1 to 3.** In plain mode a drawn quirk still came through ("Bologna è bella, and it is a long walk, at least
  forty sandwiches": the quirk "measures distances in sandwiches"). Plain mode now tells only a road character's
  role premise (`plain_quirks` in `server/src/road/characters.js`).
- **Run 2 to 3.** Set-ups for an objective were contrived: "I have food tonight, though I have not said what", and
  twice a choice between "two cups that look the same". The curriculum's cue for "which of two things you prefer"
  said the two things look exactly the same; it now says the character "cannot choose between them", and plain mode
  has a rule that a set-up happens as it would in real life.
- **Run 3 to 4.** A world secret after the conversation was muddled ("Rain washes the numbers off milestones. Una
  pietra qui non ha numero, and it passed twice!"). Plain mode now asks for the oddity to be in the fact, never in the
  wording. Run 4's: "Here I collect rain in a barrel, because my aunt will not have a well dug. She says a hole is a
  door."

## Lines side by side (run 3, B1 opinions, the greeting)

- Plain: "Secondo me, questa sera è bella. I'm collecting views on the district, and I've ruled a column for yours.
  The baker says his bread is the best: penso che sia vero, e sono d'accordo perché lo mangio ogni giorno."
- Absurdist: "Secondo me, il cielo è troppo chiaro, and penso che sia sospetto. Sono d'accordo con me stessa, which is
  rare, and per questo I have ruled a column for you."

## Claim boundary

Eleven conversations by one player (Claude), Italian only, A1 and one B1 unit. The hosted voice reading dialogue
(`style: 'dialogue'`) was tested with a fake Gemini; no clip was heard, because this session has no Gemini key. Not
played in a browser or on a phone.
