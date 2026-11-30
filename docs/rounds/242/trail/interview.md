# Interview: round 242

The owner, 2026-11-30 (verbatim): "Let's make the gates so the legacy dungeon where we have to test their knowledge
that we've learnt let's make those always be strict mode. You have a certain number of lives you lose a life if you
make a mistake but you get to correct the mistake and you cannot pass, unless you've completed all the requirements of
the encounter. The checking has to have a certain level of tolerance because we don't wanna takeaway hearts for minor
things like, or mist accents and stuff like that so it's a bit tricky to know what exactly the checking mode has to
do but it should mostly yeah not be frustrating by taking away lives for minor things. I think you can do some play
testing to see what passes and what doesn't."

- **Read as:** the conversations of the gates in the legacy dungeons (streamlined mode's `gate`, round 185, and the
  full pacing's `checkpoint`, round 160) are always checked strictly, whatever "How answers are checked" says. A gate
  has a number of hearts ("lives"); a mistake costs one, and the objective stays open until the player says it right
  ("you get to correct the mistake"); the gate is passed only with every objective met (no limit of three replies).
  Minor things ("like, or mist accents": read as typos and missed accents) cost no heart. Playtest the checking
  against the live model.
- **Not said, decided by Claude:** how many hearts (3, as beginner mode); what happens with none left (the attempt
  is lost and the gate is started again with all its hearts); whether the correct form is shown after a mistake (yes,
  as in beginner mode, with no button that writes it into the reply box). To confirm with the owner (findings, open
  items).

The owner, 2026-11-30, after the first build (verbatim): "As a failsafe, let's make sure you can still complete the
dungeon with 0 hearts it doesnt reset. You just get a bonus for keeping hearts and extra for full hearts. Then deploy."

- **Read as:** no failure and no reset: with no hearts left the gate goes on, and a mistake still has to be put right;
  passing it earns experience for each heart kept, and more for all three. Then merged to `main` and deployed.
