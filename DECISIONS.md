# Decisions

- **Castle sanctuary.** Nobody can be attacked inside their own castle before 10:00. Without it, half of the bot matches ended with a rush in the first minute.
- **Four bridges, not two.** Three routes between the castles, and an island hamlet in the middle, make the map harder to camp.
- **Hamlet ownership is public.** Raising a real flag tells the rival where the king was. Income costs secrecy.
- **Close tracks only.** Footprints appear within 12 m of a unit; otherwise a knight would give itself away at once.
- **New name after every disappearance.** Rival units get a fresh random id whenever they come back into sight, so they cannot be followed through the fog.
- **Rival footprints and own footprints are flagged apart.** A player always knows where their own people walked, so this reveals nothing.
- **Solo play runs the same `Room` in the page.** The bot receives the filtered snapshot a human would get.
- **One Node process, no database.** Rooms live in memory. Use a single instance.
- **Style reference:** `reference/dolina.png`. Painted ground texture, muted roofs, columnar cliffs, teal to violet river.
- **Audio comes from Warbell.** It replaced the first soundtrack, which stays in the git history. Tension changes only with what the player can perceive.

## Balance, bot against bot, 200 matches
Blue 53.5%, red 46.5%. Median 9:54, 10% under 5:40, 90% under 11:51. An earlier run of 300 gave blue 46.7%, red 53.3%, so no side bias shows. Bots do not tell whether the game is fun: tune `shared/config.ts` after real matches.
