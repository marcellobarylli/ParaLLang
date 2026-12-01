# Round 258 findings

## Question

Does the very first line of a run's first conversation read as a normal greeting, with the humour back from the
character's first reply?

## Finding

Yes, in five live runs out of five. Each first greeting was a plain introduction (a hello, the name, the weather or the
place, and the exercise: say hello, your name and how you are) with a one-sentence plain narration. Each first reply had
the character's quirk again (the list of names it keeps).

## Method

A fresh learner on a playtest server (`server/scripts/playtest.js serve`, the claude CLI, `sonnet`) started its road's
first conversation and answered once; five learners, each with its own seed and character
([`first-greetings.mjs`](first-greetings.mjs)). A unit test checks which prompt each turn gets.

## Results

- Live: [`live-greetings.md`](live-greetings.md). Before the change the owner saw "Ciao, I say to each one first, but
  you I will not greet" ([`trail/interview.md`](trail/interview.md)).
- Server tests: 724 of 728 pass. The four that fail fail the same way without this change: `anthropic.test.js`,
  `friend-access.test.js` and one test of `demo.test.js` because `@anthropic-ai/sdk` is not installed in this checkout,
  and a CLI runner timing test.

## Decision

Keep it; deployed.

## Evidence

[`live-greetings.md`](live-greetings.md), `server/test/first-greeting.test.js`.

## Claim boundary

Five greetings, Italian only, against Sonnet through the claude CLI, not the hosted server's model and not on a phone.
A prompt lowers the odds of an odd first line; it does not prove there will never be one.

## Open items

None.
