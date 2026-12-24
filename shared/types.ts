export type Side = 0 | 1;
export type Role = 'king' | 'knight' | 'thief' | 'witch' | 'peasant';
export type Buyable = Exclude<Role, 'king'>;
export type Trick = 'boots' | 'stone' | 'lamp' | 'felt';
export type Mode = 'idle' | 'walk' | 'charge' | 'lock' | 'flag' | 'work';
export interface P { x: number; z: number }

/** Intentions a client may send. Everything is validated on the server. */
export type Order =
  | { t: 'move'; ids: number[]; x: number; z: number }
  | { t: 'attack'; ids: number[]; target: string }
  | { t: 'flag'; ids: number[]; hamlet: number }
  | { t: 'gather'; ids: number[]; site: number }
  | { t: 'stop'; ids: number[] }
  | { t: 'buy'; role: Buyable }
  | { t: 'trick'; id: number; trick: Trick; x?: number; z?: number };

export interface MyUnit extends P {
  id: number; role: Role; mode: Mode; masked: boolean;
  boots: number; felt: number; cooldown: number; hidden: boolean; outside: number; seen: boolean; site: number | null; load: number;
}
/** What a player may know about a rival unit. `role` exists only while it is unmasked. */
export interface Foe extends P { id: string; mode: Mode; masked: boolean; load: boolean; role?: Role }
export interface Print extends P { a: number; deep: boolean; age: number; own: boolean }

export type GameEvent =
  | { e: 'birds'; x: number; z: number }
  | { e: 'lock'; x: number; z: number; dur: number; king: boolean }
  | { e: 'fight'; x: number; z: number; mine: boolean; role: Role; foeRole: Role; result: 'won' | 'lost' | 'both' | 'scout' }
  | { e: 'saved'; x: number; z: number }
  | { e: 'gold'; x: number; z: number; n: number; loot: boolean }
  | { e: 'captured'; hamlet: number; side: Side }
  | { e: 'fake'; hamlet: number }
  | { e: 'spawn'; role: Role }
  | { e: 'lamp'; lamp: number; x: number; z: number }
  | { e: 'zone'; stage: 'warn' | 'start' | 'unmask' }
  | { e: 'zoneLoss'; role: Role }
  | { e: 'denied'; why: 'gold' | 'limit' | 'range' | 'busy' | 'castle' };

export interface HamletView { owner: Side | null; flag: { side: Side; k: number; paused: boolean } | null; visible: boolean }

export interface Snapshot {
  time: number; side: Side;
  gold: number; income: number; queue: { role: Role; left: number }[];
  units: MyUnit[]; foes: Foe[];
  hamlets: HamletView[];
  /** Lamps in sight only: [index, lit]. */
  lamps: [number, boolean][];
  prints: Print[];
  events: GameEvent[];
  zone: number | null;
}

export type EndReason = 'king' | 'zone' | 'hamlets' | 'gold' | 'draw' | 'left' | 'surrender';
export interface Summary {
  winner: Side | null; reason: EndReason; time: number;
  units: { side: Side; role: Role; lostAt: number | null }[];
  paths: [P[], P[]];
  tricks: { side: Side; time: number; kind: Trick | 'flag'; x: number; z: number; seen: boolean }[];
  captures: { side: Side; time: number; hamlet: number }[];
  gold: [number, number];
  kills: [number, number];
}

export type ServerMsg =
  | { m: 'room'; code: string; side: Side; token: string; names: [string, string]; ready: [boolean, boolean]; online: [boolean, boolean]; phase: 'lobby' | 'play' | 'end'; bot: boolean }
  | { m: 'start'; side: Side }
  | { m: 'snap'; s: Snapshot }
  | { m: 'pause'; left: number | null }
  | { m: 'end'; summary: Summary; side: Side }
  | { m: 'error'; code: 'noroom' | 'full' | 'bad' };

export type ClientMsg =
  | { m: 'create'; name: string }
  | { m: 'join'; code: string; name: string; token?: string }
  | { m: 'ready'; on: boolean }
  | { m: 'order'; o: Order }
  | { m: 'surrender' }
  | { m: 'leave' };
