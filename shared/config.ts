/** Every balance number in the game. Distances in metres, times in seconds. */
export const CFG = {
  tick: 10,
  speed: 5,

  /** Fighting: everyone strikes once per `strike` seconds. */
  strike: 1,
  hp: { king: 240, knight: 130, thief: 80, witch: 70, peasant: 45 },
  dmg: { king: 13, knight: 16, thief: 11, witch: 13, peasant: 4 },
  reach: { king: 2, knight: 2, thief: 2, witch: 11, peasant: 2 },
  /** Idle fighters attack rivals this close, and give up this far from their post. */
  aggro: 12,
  leash: 20,
  /** A king with a fighter this close takes only half of every blow. */
  shieldRadius: 7,
  shield: 0.5,
  towerRange: 24,
  towerDmg: 13,
  /** Wounds close at home, a few seconds after the last blow. */
  heal: 4,
  healAfter: 5,
  rehood: 10,

  visionUnit: 25,
  visionHome: 36,
  visionHamlet: 26,
  /** The spy looks under hoods from this close. */
  spy: 9,
  /** Rival footprints show from this close. */
  inspect: 18,
  ambushStill: 3,
  ambushReveal: 5,

  startStock: { food: 15, wood: 10 },
  castleEvery: 10,
  hamletEvery: 8,
  maxUnits: 14,
  gatherTime: 5,
  load: 2,
  /** A peasant carries this many times more. */
  peasantLoad: 2,
  dropRadius: 8,
  trees: 14,
  regrow: 40,
  spawnTime: 5,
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
  zoneFrom: 128,
  zoneTo: 30,
  zoneGrace: 10,
  allUnmasked: 960,
  hardEnd: 1080,
} as const;
