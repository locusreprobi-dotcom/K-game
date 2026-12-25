/** Every balance number in the game. Distances in metres, times in seconds. */
export const CFG = {
  tick: 10,
  speed: 6,

  /**
   * Fighting. Every blow has a wind-up that everyone can see, then lands. `strike` is the pause between blows.
   * Knight: each fourth blow sweeps everyone around the target. Witch: fire falls on a spot and burns all who stand there.
   * Spy: double damage to anyone who is busy with somebody else.
   */
  strike: { king: 1.3, knight: 1.3, thief: 0.95, witch: 2.8, peasant: 1.4, tower: 1, wall: 1, trap: 1, wolf: 1.1, troll: 2.6 },
  wind: { king: 0.4, knight: 0.4, thief: 0.25, witch: 0.9, peasant: 0.4, tower: 0.8, wall: 0, trap: 0, wolf: 0.3, troll: 0.8 },
  sweepEvery: 4, sweepRadius: 4.4, sweepPush: 2.2, fireRadius: 3.4, stab: 2,
  hp: { king: 320, knight: 175, thief: 110, witch: 95, peasant: 55, tower: 0, wall: 0, trap: 1, wolf: 65, troll: 620 },
  dmg: { king: 17, knight: 20, thief: 10, witch: 24, peasant: 5, tower: 0, wall: 0, trap: 0, wolf: 8, troll: 34 },
  reach: { king: 3.3, knight: 3.3, thief: 3.1, witch: 13, peasant: 3.3, tower: 0, wall: 0, trap: 0, wolf: 3, troll: 4.4 },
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
    cost: [{ food: 0, wood: 25 }, { food: 15, wood: 25 }, { food: 25, wood: 40 }, { food: 45, wood: 60 }], hp: [220, 330, 460, 640], dmg: [8, 11, 15, 22], range: [17, 19, 22, 24],
    buildTime: 10, upgradeTime: 8, repair: 14, max: 8, spacing: 9, vision: 24, keepOut: 48,
  },
  /** Walls let their owner through and stop everyone else. One piece is `len` metres long. */
  wall: { len: 4, cost: 4, stone: 7, hp: [150, 380], buildTime: 2.5, max: 60, line: 40 },
  /** A pit nobody sees, unless a spy is near. */
  trap: { cost: 8, dmg: 70, max: 8, buildTime: 4, radius: 1.7 },
  /** Castle: every level adds archers, sight, income and room for more people. */
  fort: { cost: [{ food: 35, wood: 45 }, { food: 60, wood: 80 }, { food: 100, wood: 120 }], dmg: [13, 19, 26, 34], range: [24, 26, 28, 31], units: 10, income: 0.5 },
  /** Surprises. */
  wild: { aggro: 10, leash: 19, packBack: 130, trollBack: 260, packGift: 10, trollGift: 25 },
  chest: { first: 35, every: 50, max: 8, goods: 14 },
  shrine: { radius: 7.5, time: 5, rest: 150 },
  boon: { might: 70, swift: 70, sight: 14, dmg: 1.4, speed: 1.3 },
  /** Three wins make a veteran, who strikes harder. */
  vetKills: 3, vetDmg: 1.3,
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
  /**
   * How hard each side has it, chosen by the players and known to both. `gain` scales income and the speed of work,
   * `deal` and `take` the blows given and received, `stock` is added to the goods at the start.
   * Never touch speed, sight or anything that differs by role: hoods must stay alike.
   */
  handicap: {
    light: { gain: 1.25, deal: 1.12, take: 0.88, stock: 15 },
    even: { gain: 1, deal: 1, take: 1, stock: 0 },
    heavy: { gain: 0.75, deal: 0.9, take: 1.15, stock: 0 },
  },
  castleEvery: 10,
  hamletEvery: 8,
  maxUnits: 40,
  gatherTime: 5,
  load: 2,
  /** A peasant carries this many times more. */
  peasantLoad: 2,
  dropRadius: 8,
  trees: 14,
  regrow: 40,
  spawnTime: 5,
  /** Weather changes every so often. Fog shortens sight, rain washes footprints away. */
  weatherEvery: [170, 260],
  /** Bad weather is a short change of scene: this part of the time above. */
  weatherShare: 0.27,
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
  zoneFrom: 226,
  zoneTo: 34,
  zoneGrace: 10,
  allUnmasked: 960,
  hardEnd: 1080,
} as const;
