# Round 236 architecture

**Conversational round.** Opened 2026-11-29 on the owner's message ([`trail/interview.md`](trail/interview.md));
events in [`trail/journal.md`](trail/journal.md). No Codex critique. Findings: [`findings.md`](findings.md). Playtest
transcripts: [`docs/playtests/2026-11-29-nonsense`](../../playtests/2026-11-29-nonsense/README.md).

- **Artifact:** the curriculum's skeleton (`content/curriculum/0*.yaml`: rewritten asks and a new `setup` per
  objective); `server/src/road/curriculum.js` (the `setup` field); `server/src/road/encounters.js` (the intent's
  set-up sentence); `prompts/system/conversation_shared.txt`, `dialogue_mixed.txt`, `prompts/encounter/light_turn.txt`; `server/src/road/characters.js` (two checkpoint premises); `server/scripts/playtest.js` (`--kind`, `--picks`); `server/src/learning-service.js` (`sceneWeather`, the encounter's `weather`);
  `server/test/road.test.js`, `server/test/road-weather.test.js`, `server/test/encounters.test.js` and the fixture `gerald-prompts-r236.json`.

## Decisions

1. **An objective out of its lesson stands alone.** A gate asks for the second objective of each lesson, a checkpoint
   and a review for any; their asks were written to follow the lesson's first ("Say that it is too expensive" after the
   price was asked, "Tell Tobias what was inside it" after the bag was lost). The asks that leaned on an earlier
   objective now name what they are about ("Tell Tobias what was inside a bag you lost", "Septimus names a price: say
   that it is too expensive"). The player sees the ask as the objective, so the box makes sense too.
2. **A setup tells the character what to put on the table first.** A new optional `setup` per objective in the skeleton
   (language-neutral) says what the character does or says in the scene before asking: names an absurd price, hands
   over a remedy, keeps lost property, confesses a worry. The intent reads "Before asking for it, <name> sets up what
   it needs … The question then follows from that"; an objective without a setup uses its cue, which until now no
   model read (round 225). Every objective after the first of its lesson has a setup or a cue, or is listed in the test
   as one whose ask stands alone.
3. **Every question is about something on the table** (`conversation_shared.txt`, every road conversation and the
   market's): what the player said, or what the character has said, shown or done. No "what number?", "do you like
   it?", no bare "A number, please?"; "if the player could fairly answer 'what do you mean?', the question is wrong".
4. **No bridge: raise the situation, not a pretext.** Round 197's rule left an objective with no honest bridge for a
   later line; a light conversation has three replies for three objectives, so the model forced pretexts instead. Now,
   after reacting to the player, the character lets the objective's situation arise in the scene from its setup, in a
   statement, and asks about that.
5. **The greeting sets up and ends on its invitation**; one that only says hello or a name is unfinished (seen:
   "Buon pomeriggio! Mi chiamo Jedediah.").
6. **A conversation keeps the weather of its start.** The road's day turns in 45 minutes and each turn read the clock
   again, so a conversation of a few minutes went from dusk to night or night to dawn ("Sì, è mattina adesso!" after
   nine in the evening), against the style rule that the weather never changes partway. The encounter keeps the
   sentence it started with (`weather`) and every turn is told that one; an older session reads the clock as before.
   The sky of the 3D road still turns.
7. **The playtest harness places any kind of conversation**: `--kind gate|checkpoint|review` and `--picks`.

8. **A light reply raises an open objective in time.** When the objectives still open are as many as the player's
   answers left, the reply brings one in (a question the player is to ask is raised by leaving it plainly unsaid:
   "nobody has asked for my name"). A line that sets up an objective ends on a question that leads to it.
9. **The scene keeps what it holds**: things, names, prices and states said earlier are not swapped or contradicted.
10. **The translation adds nothing** (`dialogue_mixed.txt`): each sentence of the line, in order, and no other.
11. **Two checkpoint premises** no longer invite a list of the objectives (the Guild Assessor reads no questions out)
    or rule out a price (the Toll Collector takes coins as well as sentences).

## Tests

`npm test` (server 646, client 428, aesthetic 96, mobile 320); `npm run build -w client`; a live replay with
`server/scripts/playtest.js` on the claude-cli provider (Sonnet).
