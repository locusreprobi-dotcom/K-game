export type Side = 0 | 1;
export type Role = 'king' | 'knight' | 'thief' | 'witch' | 'peasant' | 'tower' | 'wall' | 'trap' | 'wolf' | 'troll' | 'gate' | 'barracks' | 'cottage' | 'house' | 'lair' | 'ram' | 'hut' | 'farm' | 'quarry' | 'archer' | 'ladder';
export type Boon = 'might' | 'swift' | 'sight';
export type Buyable = 'peasant' | 'knight' | 'thief' | 'witch' | 'ram' | 'archer' | 'ladder';
/** What can be put up in one place. */
export type Build = 'tower' | 'trap' | 'gate' | 'barracks' | 'cottage' | 'hut' | 'farm' | 'quarry';
/** `hoods`: find the hidden king. `siege`: build a stronghold and take the other one. */
export type GameMode = 'hoods' | 'siege';
/** Who commands the bot of the stronghold mode. */
export type Lord = 'baron' | 'gromislaw';
export type Goods = 'food' | 'wood' | 'stone';
/** Stone exists only in the stronghold mode. */
export type Stock = Record<'food' | 'wood', number> & { stone?: number };
export type Mode = 'idle' | 'walk' | 'fight' | 'work';
/** How hard a side has it: easier, even or harder. See `CFG.handicap`. */
export type Level = 'light' | 'even' | 'heavy';
export type Weather = 'sun' | 'rain' | 'fog' | 'storm';
export interface P { x: number; z: number }

/** Intentions a client may send. Everything is validated on the server. */
export type Order =
  | { t: 'move'; ids: number[]; x: number; z: number }
  | { t: 'attack'; ids: number[]; target: string }
  | { t: 'gather'; ids: number[]; site: number }
  | { t: 'guard'; ids: number[] }
  | { t: 'stop'; ids: number[] }
  | { t: 'buy'; role: Buyable }
  | { t: 'crown'; id: number }
  | { t: 'build'; ids: number[]; x: number; z: number; what: Build }
  /** A line of wall from a to b. */
  | { t: 'wall'; ids: number[]; ax: number; az: number; bx: number; bz: number }
  /** Strengthen the castle. */
  | { t: 'fort' }
  /** Finish or repair an own building. */
  | { t: 'help'; ids: number[]; id: number }
  | { t: 'upgrade'; id: number }
  /** Take down an own building. */
  | { t: 'raze'; id: number }
  /** Climb an own wall, gate or tower. */
  | { t: 'man'; ids: number[]; id: number };

export interface MyUnit extends P {
  id: number; role: Role; mode: Mode; hp: number; masked: boolean; guard: boolean; shield: boolean; vet: boolean;
  crown: number; hidden: boolean; outside: number; seen: boolean; site: number | null; load: Goods | null;
  /** Where this unit is heading, or whom it fights. */
  aim: { x: number; z: number; foe: boolean } | null;
  /** Stands on a wall. */
  high?: boolean;
}
/** What a player may know about a rival unit. `role` and `hp` exist only while it is unmasked. */
export interface Foe extends P { id: string; mode: Mode; masked: boolean; load: Goods | null; role?: Role; hp?: number; vet?: boolean; high?: boolean }
/** `key` is what an attack order names. `built` and `up` run from 0 to 1; `up` is null unless an upgrade is under way. */
export interface TowerView extends P { kind: Build | 'wall'; rot: number; key: string; id: number | null; side: Side; level: number; hp: number; built: number; up: number | null; /** A rival ladder leans on this wall. */ ladder?: boolean; /** Own workplaces: how many work there, and how many could. */ crew?: [number, number] }
/** A rival footprint. Golden ones belong to a king, or to someone who pretends. */
export interface Print extends P { a: number; king: boolean; age: number }

export type Blow = 'blade' | 'sweep' | 'stab' | 'magic' | 'arrow';
export type GameEvent =
  /** A blow begins at (fx, fz), aimed at (x, z), and lands `t` seconds later. */
  /** Fire lands on a spot this player sees. */
  | { e: 'blast'; x: number; z: number }
  | { e: 'wind'; x: number; z: number; fx: number; fz: number; kind: Blow; t: number; side: Side }
  /** Someone of `side` is hurt by `n`. */
  | { e: 'hit'; x: number; z: number; fx: number; fz: number; kind: Blow; n: number; side: Side; king: boolean }
  | { e: 'slain'; x: number; z: number; mine: boolean; role: Role }
  | { e: 'found'; x: number; z: number }
  | { e: 'alarm'; x: number; z: number; king: boolean }
  | { e: 'gain'; x: number; z: number; n: number; kind: Goods; loot: boolean }
  | { e: 'tree'; x: number; z: number; forest: number }
  | { e: 'raid'; hamlet: number }
  | { e: 'captured'; hamlet: number; side: Side }
  | { e: 'spawn'; role: Role }
  | { e: 'zone'; stage: 'warn' | 'start' | 'unmask' }
  | { e: 'zoneLoss'; role: Role }
  | { e: 'built'; x: number; z: number; level: number; kind: Build | 'wall' }
  | { e: 'fort'; level: number }
  | { e: 'trap'; x: number; z: number }
  | { e: 'chest'; x: number; z: number; gift: Goods | 'knight' | 'wolves' | 'boon'; n: number }
  | { e: 'boon'; kind: Boon; mine: boolean }
  | { e: 'vet'; x: number; z: number; role: Role }
  | { e: 'weather'; kind: Weather }
  | { e: 'denied'; why: Goods | 'limit' | 'place' | 'many' | 'barracks' | 'hands' };

/** A villager who works for the player on his own. */
export interface Folk extends P { id: number; mode: Mode; hp: number; load: Goods | null }
export interface HamletView { owner: Side | null; flag: { side: Side; k: number; paused: boolean } | null; visible: boolean }

export interface Snapshot {
  time: number; side: Side;
  stock: Stock; queue: { role: Role; left: number }[];
  units: MyUnit[]; foes: Foe[]; towers: TowerView[]; weather: Weather;
  /** Chests in sight. */
  chests: P[];
  /** Shrines: seconds until ready (0 means now) and, in sight, how far someone has prayed. */
  shrines: { rest: number; k: number }[];
  boon: { kind: Boon; left: number } | null;
  /** Level of the own castle, and of the rival's while it is in sight. */
  castle: number; foeCastle: number | null; limit: number;
  hamlets: HamletView[];
  /** Forests in sight only: [index, trees felled]. */
  forests: [number, number][];
  prints: Print[];
  events: GameEvent[];
  zone: number | null;
  /** Siege only. Villagers at work, and damaged houses and lairs in sight: [index in `STANDING`, health], 0 for a ruin. */
  folk: Folk[]; standing: [number, number][];
  /** Everyone in the castle, soldiers included, and how many are free for work or for the army. */
  people: number; free: number;
}

export type EndReason = 'king' | 'zone' | 'hamlets' | 'goods' | 'draw' | 'left' | 'surrender';
export interface Summary {
  winner: Side | null; reason: EndReason; time: number;
  units: { side: Side; role: Role; lostAt: number | null }[];
  paths: [P[], P[]];
  crowns: { side: Side; time: number; x: number; z: number }[];
  captures: { side: Side; time: number; hamlet: number }[];
  earned: [number, number];
  kills: [number, number];
}

export type ServerMsg =
  | { m: 'room'; code: string; side: Side; token: string; names: [string, string]; skins: [number, number]; ready: [boolean, boolean]; online: [boolean, boolean]; levels: [Level, Level]; game: GameMode; phase: 'lobby' | 'play' | 'end'; bot: boolean }
  /** `skins` and `levels` are listed by side: blue corner first. */
  | { m: 'start'; game: GameMode; side: Side; skins: [number, number]; levels: [Level, Level] }
  | { m: 'snap'; s: Snapshot }
  | { m: 'pause'; left: number | null }
  | { m: 'end'; summary: Summary; side: Side }
  | { m: 'error'; code: 'noroom' | 'full' | 'bad' };

export type ClientMsg =
  | { m: 'create'; name: string }
  | { m: 'join'; code: string; name: string; token?: string }
  | { m: 'ready'; on: boolean }
  | { m: 'skin'; n: number }
  /** Sets how hard a seat has it. Guests may change their own, the host both. */
  | { m: 'level'; seat: Side; level: Level }
  /** The host chooses the mode. */
  | { m: 'game'; game: GameMode }
  | { m: 'order'; o: Order }
  | { m: 'surrender' }
  | { m: 'leave' };
