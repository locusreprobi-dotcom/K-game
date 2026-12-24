/** Every balance number in the game. Distances in metres, times in seconds. */
export const CFG = {
  tick: 10,
  speed: 6,

  /**
   * Fighting. Every blow has a wind-up that everyone can see, then lands. `strike` is the pause between blows.
   * Knight: each fourth blow sweeps everyone around the target. Witch: fire falls on a spot and burns all who stand there.
   * Spy: double damage to anyone who is busy with somebody else.
   */
  strike: { king: 1.3, knight: 1.3, thief: 0.95, witch: 2.8, peasant: 1.4, tower: 1 },
  wind: { king: 0.4, knight: 0.4, thief: 0.25, witch: 0.9, peasant: 0.4, tower: 0 },
  sweepEvery: 4, sweepRadius: 4.4, sweepPush: 2.2, fireRadius: 3.4, stab: 2,
  hp: { king: 320, knight: 175, thief: 110, witch: 95, peasant: 55, tower: 0 },
  dmg: { king: 17, knight: 20, thief: 10, witch: 24, peasant: 5, tower: 0 },
  reach: { king: 3.3, knight: 3.3, thief: 3.1, witch: 13, peasant: 3.3, tower: 0 },
  /** Idle fighters attack rivals this close, and give up this far from their post. */
  aggro: 12,
  leash: 20,
  /** A king with a fighter this close takes only half of every blow. */
  shieldRadius: 7,
  shield: 0.5,
  towerRange: 24,
  towerDmg: 13,
  /** Watchtowers, level by level. */
  tower: {
    cost: [{ food: 0, wood: 25 }, { food: 15, wood: 25 }, { food: 25, wood: 40 }], hp: [220, 330, 460], dmg: [8, 11, 15], range: [17, 19, 22],
    buildTime: 10, upgradeTime: 8, repair: 14, max: 6, spacing: 9, vision: 24, keepOut: 48,
  },
  /** Wounds close at home, a few seconds after the last blow. */
  heal: 4,
  healAfter: 5,
  rehood: 10,

  visionUnit: 28,
  visionHome: 36,
  visionHamlet: 26,
  /** The spy looks under hoods from this close. */
  spy: 9,
  /** Rival footprints show from this close. */
  inspect: 19,
  ambushStill: 3,
  ambushReveal: 5,

  startStock: { food: 15, wood: 10 },
  castleEvery: 10,
  hamletEvery: 8,
  maxUnits: 18,
  gatherTime: 5,
  load: 2,
  /** A peasant carries this many times more. */
  peasantLoad: 2,
  dropRadius: 8,
  trees: 14,
  regrow: 40,
  spawnTime: 5,
  /** Weather changes every so often. Fog shortens sight, rain washes footprints away. */
  weatherEvery: [70, 120],
  fogSight: 0.7,
  cost: {
    peasant: { food: 10, wood: 0 }, thief: { food: 15, wood: 5 }, witch: { food: 15, wood: 15 }, knight: { food: 20, wood: 15 },
  },
  start: ['king', 'knight', 'knight', 'thief', 'witch', 'peasant', 'peasant', 'peasant'],

  captureTime: 8,
  captureRadius: 8,

  printEvery: 2.6,
  printLife: 60,
  /** A false crown: this unit leaves golden footprints, just like the king. */
  crownCost: 10,
  crownTime: 60,

  zoneWarn: 570,
  zoneStart: 600,
  zoneEnd: 900,
  zoneFrom: 172,
  zoneTo: 34,
  zoneGrace: 10,
  allUnmasked: 960,
  hardEnd: 1080,
} as const;
