# Decisions

- **A plain real-time strategy first, one secret on top.** Players gather wheat and timber, hire people, fight with health bars and take villages. The only secret is who hides under the rival's hoods, above all which one is the king. Earlier versions (instant kills by role, flags only for kings, four kinds of forged clues) were hard to follow and were dropped.
- **Fighters act on their own.** Idle fighters attack rivals within 12 m. "Guard the king" makes them follow him.
- **An escort works.** A king with a fighter nearby takes half damage, and two raiders lose against four guards (see the tests).
- **How a king is found.** A fight drops the hood, the spy looks under hoods from 9 m, and kings leave golden footprints. A false crown forges them for a minute.
- **Only rival footprints are drawn**, in the rival's colour, and only where the rival walked unseen. Otherwise golden tracks would point at whoever is in plain sight.
- **Everyone can gather, peasants carry twice as much.** A king can pose as a farmhand.
- **Villages belong to whoever stands in them.** A wall, gates and bunting in the owner's colour make each one read as a single place.
- **Castle archers** cover the home green, so early rushes fail.
- **New name after every disappearance.** Rival units get a fresh random id whenever they come back into sight.
- **Hints weigh the odds.** The goal panel shows one next step and never sends a weak group against a castle.
- **Solo play runs the same `Room` in the page.** The bot receives the filtered snapshot a human would get.
- **One Node process, no database.** Rooms live in memory. Use a single instance.
- **Loudness is measured, not guessed.** `scripts/levels.py` writes a gain for every file; volumes in `sfx.ts` and `music.ts` start from equal loudness.
- **Audio comes from Warbell.** Tension changes only with what the player can perceive.
- **Style reference:** `reference/dolina.png`.

## Balance, bot against bot, 120 matches
Blue 52.5%, red 47.5%. Median between 11 and 14 minutes, 90% under 15:03. Bots do not tell whether the game is fun: tune `shared/config.ts` after real matches.
