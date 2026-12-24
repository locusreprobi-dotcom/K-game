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

- **Every blow has a wind-up.** The rules announce it (`wind`), then it lands (`hit`), so animations, sounds and numbers match what really happened. Each role has one signature attack: sweep, fire on a marked spot, stab.
- **Fighters stand apart.** People in a fight keep 3 m from each other; a readable fight beats a realistic crush.
- **The battle bar** compares strength from what this player can see, so it never leaks who hides under a hood.
- **Towers are units that cannot move.** They share health, sight and targeting with people. They do not count as presence in a village.
- **Regions and skins differ in looks only.** Obstacles are symmetric under a half turn. Two equal skins are never shown together.
- **Weather is drawn from the match seed** and is the same for both: fog shortens sight, rain and storms wash footprints away.
- **One depth buffer feeds the post-processing**: contact shadows, haze, soft focus (high quality only). Low quality skips all of it.

- **Icons are renders of the models** (`world/portraits.ts`), redrawn in the chosen skins, so an icon looks like the thing on the map. Pictures come first in the interface; words appear only where a picture cannot do.
- **The bottom panel shows only who is selected**, one chip per kind, and the chips filter. An order lets people go; Shift keeps them.
- **Mouse as in Stronghold:** right drag always moves the map, a right click without movement is an order, and the screen edges scroll.
- **Nothing falls from the sky.** Rain and snow particles looked wrong when zoomed out and hid the fight. Weather is light, haze and sound.
- **People are drawn as instances** (`world/crowd.ts`) and effects are pooled, because creating and dropping materials in a fight stalled the picture. `Stage.pace` lowers the resolution when frames take longer than 23 ms.

## Balance, bot against bot, 100 matches
Blue 45%, red 55%, within the noise of this sample. Median between 14 and 15 minutes. Bots do not tell whether the game is fun: tune `shared/config.ts` after real matches.
