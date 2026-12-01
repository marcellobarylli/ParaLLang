# Interview: round 252

### Q0 (2026-12-01, time unknown): the owner's message
- **Answer:** "On rails mode should be the default, removing the toggle. Istead, at the end of each encounter, 'Continue' is given as already is, but as a second option 'Choose next destination from map', which opens the existing map view and let's the player choose where to walk. Please also clean up all the code around 'on rails' mode, we need to keep the codebase healthy"
- **Then:** "Yes, do both" (the Angkor Wat merge and this).

### Note (2026-12-01): the same change was asked of another session
The Micromort/Bambieshart session's round 249 (on `main`, `54b99ac`) had already removed the switch, `display.rails`,
`setRails`, `WaysAhead` and their styles, with Continue first and "See map" second. This round builds on it, as agreed
with that session.
