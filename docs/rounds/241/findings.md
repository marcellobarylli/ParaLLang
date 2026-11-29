# Round 241 findings

## Question

Why is the narration sometimes heard twice, and does Word Hockey's card say the game is played while the reply
loads?

## Finding

No fault was found on the page: each passage is asked to be read once. The narrator's voice model is reported to
re-read its text (below), which matches a passage heard twice; the server now bounds a clip's length, asks once more
for one too long, and leaves a second to the device's voice. That this was the cause is **not confirmed**: the hosted
voice could not be called from this session. The card now opens with "Play this while the reply is loading."
([shot](shots/00-word-hockey-card.jpg)).

## Method

- The page's code read: `useReadPassage` (`narratorVoice.js`) reads a passage once per site and text, across both
  callers; the road's passage is stored by id on the server and `toldView` is deterministic; the speaker
  (`speech.js`) queues a line with `after` behind a passage, drops a clip that comes after a stop, and falls back to
  the device's voice only when no clip plays.
- A throwaway headless Chromium script (not kept) with a fake speech engine and a fake `/api/narrate` clip: a road
  conversation, then the walk to the next site and its opening line. Each text was read once.
- A web search for the model's behaviour: [Google AI developer forum, "gemini-3.8-flash-tts keeps re-reading the text
  …"](https://discuss.ai.google.dev/t/gemini-3-8-flash-tts-keeps-re-reading-the-text-when-the-input-contains-a-repeated-paragraph-up-to-10-min-of-loops-10-min-of-silence-all-billed/188536)
  (the workaround: `maxOutputTokens` at about twice the expected length; a moderator says Google is looking into it)
  and ["Gemini-2.5-flash-tts: Repeats text and reads out a section of the prompt"](https://discuss.ai.google.dev/t/gemini-2-5-flash-tts-repeats-text-and-reads-out-a-section-of-the-prompt/113883).
  The audio token rate is 25 a second on [Google's Text-to-Speech pricing page](https://cloud.google.com/text-to-speech/pricing)
  and 32 in [forum answers](https://discuss.ai.google.dev/t/are-audio-output-tokens-equal-to-text-output-tokens/84379);
  the cap uses 32.

## Results

| Check | Result |
|---|---|
| Test suites | server 656, client 435, aesthetic 96, mobile 320 pass |
| New tests | a 14 s clip for 32 characters is asked again and the 3 s retake kept; a clip cut at the cap and a second long one: `skip`, nothing kept; the page asks the next text at once after a `skip` |
| `word-pop-check.mjs encounter`, `road`, `curve` | pass, 0 problems; the card shows the new text |

## Claim boundary

- The cause is inferred, not reproduced: the hosted voice (Gemini) is not reachable from this session and the owner's
  device was not observed. If the double reading was something else (an iPhone's audio playing a clip and the device's
  voice together), this does not fix it.
- The bound assumes the narrator reads at least 7.5 characters a second with pauses; its real pace was not measured. A
  slower clip would be refused twice and read by the device's voice; the health check's `narrator.last` would then
  show "a clip of … s for … characters".
- A retake adds the model's time; the page waits 12 s for a clip, and a later clip is dropped for that reading.
- Not seen on a phone.
- Deployed: the Pages client (run 148, success; CI run 376, success). The narrator fix is in the server, which Render
  deploys from `main`; that deploy was not seen, as this session cannot reach Render.

## Open items

- If the owner hears a narration twice again, `GET /api/health`'s `narrator.last` and the server log ("narrator
  voice: … asked again") say whether the bound caught it.
