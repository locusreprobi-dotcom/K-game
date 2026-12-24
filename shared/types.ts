export type Side = 0 | 1;
export type Role = 'king' | 'knight' | 'thief' | 'witch' | 'peasant';
export type Buyable = Exclude<Role, 'king'>;
export type Goods = 'food' | 'wood';
export type Stock = Record<Goods, number>;
export type Mode = 'idle' | 'walk' | 'fight' | 'work';
export interface P { x: number; z: number }

/** Intentions a client may send. Everything is validated on the server. */
export type Order =
  | { t: 'move'; ids: number[]; x: number; z: number }
  | { t: 'attack'; ids: number[]; target: string }
  | { t: 'gather'; ids: number[]; site: number }
  | { t: 'guard'; ids: number[] }
  | { t: 'stop'; ids: number[] }
  | { t: 'buy'; role: Buyable }
  | { t: 'crown'; id: number };

export interface MyUnit extends P {
  id: number; role: Role; mode: Mode; hp: number; masked: boolean; guard: boolean; shield: boolean;
  crown: number; hidden: boolean; outside: number; seen: boolean; site: number | null; load: Goods | null;
}
/** What a player may know about a rival unit. `role` and `hp` exist only while it is unmasked. */
export interface Foe extends P { id: string; mode: Mode; masked: boolean; load: Goods | null; role?: Role; hp?: number }
/** A rival footprint. Golden ones belong to a king, or to someone who pretends. */
export interface Print extends P { a: number; king: boolean; age: number }

export type GameEvent =
  | { e: 'hit'; x: number; z: number; fx: number; fz: number; kind: 'blade' | 'magic' | 'arrow'; king: boolean }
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
  | { e: 'denied'; why: Goods | 'limit' };

export interface HamletView { owner: Side | null; flag: { side: Side; k: number; paused: boolean } | null; visible: boolean }

export interface Snapshot {
  time: number; side: Side;
  stock: Stock; queue: { role: Role; left: number }[];
  units: MyUnit[]; foes: Foe[];
  hamlets: HamletView[];
  /** Forests in sight only: [index, trees felled]. */
  forests: [number, number][];
  prints: Print[];
  events: GameEvent[];
  zone: number | null;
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
