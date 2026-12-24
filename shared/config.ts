/** Every balance number in the game. Distances in metres, times in seconds. */
export const CFG = {
  tick: 10,
  speed: 5,
  chargeSpeed: 1.35,
  chargeRange: 10,
  chargeTime: 4,
  contact: 1.7,
  lock: 1.2,
  lockAmbush: 0.4,
  lockKing: 3,
  /** Knights drag a king away faster than anyone else. */
  lockKingKnight: 2,
  /** Striking someone who is busy holding a king is quick. */
  lockRescue: 0.6,
  attackCooldown: 3,
  rehood: 10,

  visionUnit: 25,
  visionHome: 34,
  visionHamlet: 24,
  inspect: 13,
  /** The witch reads tracks from afar and senses ambushes. */
  inspectWitch: 25,
  senseWitch: 14,
  ambushStill: 3,
  ambushReveal: 5,

  startGold: 20,
  castleIncomeEvery: 10,
  hamletIncomeEvery: 4,
  maxUnits: 12,
  /** Gathering: one load per trip. Peasants carry a full load, everyone else half. */
  gatherTime: 6,
  load: 3,
  loadRich: 8,
  dropRadius: 7,
  /** A thief empties the pockets of whoever it beats. */
  thiefLoot: 15,
  spawnTime: 5,
  cost: { peasant: 15, thief: 25, witch: 25, knight: 30 },
  start: ['king', 'knight', 'knight', 'thief', 'witch', 'peasant', 'peasant', 'peasant'],

  captureTime: 8,
  captureRadius: 3,
  contestRadius: 6,

  printEvery: 1.7,
  printLife: 90,
  birdsEvery: 12,
  lampRadius: 4,
  lampOut: 30,

  tricks: { boots: 15, stone: 8, lamp: 8, felt: 15 },
  trickTime: 60,
  stoneRange: 15,

  zoneWarn: 570,
  zoneStart: 600,
  zoneEnd: 900,
  zoneFrom: 128,
  zoneTo: 30,
  zoneGrace: 10,
  allUnmasked: 960,
  hardEnd: 1080,
} as const;
