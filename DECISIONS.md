# Decisions

- **Home sanctuary.** Nobody can be attacked on the green in front of their own castle before 10:00. Without it, half of the bot matches ended with a rush in the first minute.
- **Four bridges, not two.** Three routes between the castles, and an island hamlet in the middle, make the map harder to camp.
- **Hamlet ownership is public.** Raising a real flag tells the rival where the king was. Income costs secrecy.
- **Everyone can gather, peasants carry twice as much.** The sack looks the same on every back, so a king can pose as a farmhand and work itself becomes a clue.
- **One clear strength per role.** Knight: takes a king in 2 s instead of 3. Thief: takes the gold of whoever it beats. Witch: reads tracks from afar and senses ambushes. Peasant: gathers double.
- **Afternoon, turning to dusk.** The match starts in daylight. Unseen land is washed out rather than black, so the valley always reads.
- **One hint at a time.** The goal panel shows the fixed goal and a single next step; clicking it moves the camera and selects the right people.
- **Close tracks only.** Footprints appear within 12 m of a unit; otherwise a knight would give itself away at once.
- **New name after every disappearance.** Rival units get a fresh random id whenever they come back into sight, so they cannot be followed through the fog.
- **Rival footprints and own footprints are flagged apart.** A player always knows where their own people walked, so this reveals nothing.
- **Solo play runs the same `Room` in the page.** The bot receives the filtered snapshot a human would get.
- **One Node process, no database.** Rooms live in memory. Use a single instance.
- **Style reference:** `reference/dolina.png`. Painted ground texture, muted roofs, columnar cliffs, teal to violet river.
- **Audio comes from Warbell.** It replaced the first soundtrack, which stays in the git history. Tension changes only with what the player can perceive.

## Balance, bot against bot, 240 matches
Blue 46.7%, red 53.3%, within the noise of this sample. Median about 9:45, 90% under 12:20. Bots lose about 55 people per match between them, mostly cheap peasants, so matches are busy. Bots do not tell whether the game is fun: tune `shared/config.ts` after real matches.
