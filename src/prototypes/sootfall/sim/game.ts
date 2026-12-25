/** The run: foes, shots, zones, encounters, loot and the bag. No three.js, no DOM. */
import {
  TILE,
  type Ally, type Arena, type Chest, type Controls, type DefId, type Encounter, type Foe, type FoeId,
  type GameEvent, type GameView, type Hero, type Item, type ItemKind, type KeepsakeDef, type Level,
  type Loadout, type Mods, type Pickup, type Pot, type RangedDef, type UpgradeId, type Shot, type ShotKind,
  type SpawnGroup,
  type TemperId, type Telegraph, type Vec, type Zone,
} from '../types';
import { biomeAt } from './biomes';
import { Grid, rng } from './flow';
import { blocks, FOES, think } from './foes';
import { angleDiff, angleTo, DODGE, FLASK, HeroMotor } from './hero';
import { addMods, ITEMS, itemMods, makeItem, NO_MODS, rollItem, TEMPERS } from './items';
import { BASE_HP, findPower, foeDamage, foeHealth, powerScale, shopPower } from './progression';
import { useKeepsake } from './keepsakes';
import { dartTime, forgePrice, meltValue, NO_UPGRADES, quiverSize, stallPrice, UPGRADES, type Upgrades } from './economy';

export interface Progress {
  loadout: Loadout; bag: Item[]; level: number; xp: number; points: number; cinders: number; nextUid: number;
  /** Missing from saves made before the hub existed. */ upgrades?: Upgrades; stock?: (Item | null)[];
}

export function newProgress(): Progress {
  const r = rng(1);
  const make = (def: DefId, uid: number): Item => ({ ...makeItem(def, 1, 'common', r, uid), fresh: false });
  return {
    loadout: {
      armour: make('soot', 1), melee: make('butterknife', 2), ranged: make('catapult', 3),
      keepsakes: [make('cork', 4), null, null],
    },
    bag: [], level: 1, xp: 0, points: 0, cinders: 0, nextUid: 5,
  };
}

// Balance knobs.
const BAG_CAP = 30;
const LIVES = 3;
const DART_REST = 0.7; // seconds after a shot before the quiver starts refilling
const STALL_SIZE = 4;
const PITY = 60;
const SPAWN_TIME = 0.7;
// After the boss: how long the flourish runs, how soon input cuts it short, and when the way out opens.
const FLOURISH = 1.2;
const FLOURISH_HELD = 0.35;
const WAY_OUT_AFTER = 0.7;
const xpNext = (level: number) => Math.round(150 + (level - 1) * 32);
// Run length: the level and bestiary give the shape, these stretch it to ten-odd minutes.
const HORDE = 1.8;
// Chaff stays a couple of swings from dead; everything else earns its place.
const CHAFF_TOUGHNESS = 1.15;
const TOUGHNESS = 1.9;
const BOSS_TOUGHNESS = 2.6;
const FOE_BITE = 1.2;
const DROP_RATE = 0.26;
// Weapons are matched on damage over time, so paying by damage treats quick and slow ones alike.
const GLOW_PER_DAMAGE = 0.16;
const GLOW_MOST = 10; // from one foe in one blow
const MELEE_TOKENS = 3;
const RANGED_TOKENS = 2;
const isRanged = (f: Foe): boolean => FOES[f.id].role === 'ranged';
const isChaff = (id: FoeId): boolean => FOES[id].role === 'chaff' || FOES[id].role === 'bomb';
const isBossy = (id: FoeId): boolean => !!FOES[id].boss;
const ZONE_DPS: Partial<Record<Zone['kind'], number>> = { fire: 12, steam: 10, thorn: 11, spore: 8, spark: 14 };
const SLOWS: ReadonlySet<Zone['kind']> = new Set<Zone['kind']>(['snare', 'treacle', 'puddle']);
const LANDING: Partial<Record<ShotKind, Extract<GameEvent, { type: 'blast' }>['tone']>> = {
  ember: 'fire', steam: 'steam', seed: 'leaf', spore: 'spore', bubble: 'water', sugar: 'sugar', spark: 'spark',
};
/** Share of its full health a spiny elite deals back per melee hit, so big bugs sting more. */
const SPINES = 0.0075;
const ELITE_MODS = ['swift', 'thorned', 'ashen', 'bulky', 'sparking'] as const;

/** Into the bag; past the cap, the weakest common is melted into the purse. Returns the cinders it made. */
function stow(bag: Item[], purse: { cinders: number; points: number }, item: Item): number {
  bag.push(item);
  if (bag.length <= BAG_CAP) return 0;
  const commons = bag.filter((i) => i.rarity === 'common' && i !== item);
  const melt = commons.sort((a, b) => a.power - b.power)[0] ?? item;
  bag.splice(bag.indexOf(melt), 1);
  const { cinders, refund, bonus } = meltValue(melt);
  purse.points += refund + bonus;
  purse.cinders += cinders;
  return cinders;
}

interface Running { enc: Encounter; waves: SpawnGroup[][]; wave: number; delay: number }
interface Hit { dir: Vec; knock: number; by: 'melee' | 'ranged' | 'burn' | 'magic'; weight: number }
interface DropOpts { kind?: ItemKind; luck?: number; atLeastRare?: boolean }

export class Game implements GameView, Arena {
  level: Level;
  hero: Hero;
  loadout: Loadout;
  bag: Item[];
  time = 0;
  foes: Foe[] = [];
  shots: Shot[] = [];
  pickups: Pickup[] = [];
  telegraphs: Telegraph[] = [];
  zones: Zone[] = [];
  allies: Ally[] = [];
  openChests = new Set<number>();
  litLamps = new Set<number>();
  brokenPots = new Set<number>();
  shutGates = new Set<number>();
  encounter: GameView['encounter'] = null;
  boss: Foe | null = null;
  kills = 0;
  threat: number;
  over: GameView['over'] = null;
  won = false;
  wayOut: Vec | null = null;
  upgrades: Upgrades;
  stock: (Item | null)[];
  mods: Required<Mods> = { ...NO_MODS };
  power = 1;

  /** Internal, shared with hero.ts and keepsakes.ts. */
  grid: Grid;
  motor = new HeroMotor();
  flaskLeft = 0;
  snared = false;

  private events: GameEvent[] = [];
  private rand: () => number;
  private nextUid: number;
  private running: Running[] = [];
  private cleared = new Set<number>();
  private checkpoint: Vec;
  private roomsSeen = new Set<number>();
  private streak = 0;
  private streakLeft = 0;
  private sinceDrop = 0;
  private grace = 0;
  private deadFor = 0;
  private wayOutIn = 0;
  private leeched = 0;
  private dartRest = 0;
  private lastDarts = 0;
  private bursts: { at: Vec; damage: number }[] = [];

  constructor(level: Level, save: Progress) {
    this.level = level;
    this.threat = level.threat;
    this.rand = rng(level.seed ^ 0x5007);
    this.grid = new Grid(level);
    // Copy so an abandoned run can't mutate the saved progress.
    const p = structuredClone(save);
    this.loadout = p.loadout;
    this.bag = p.bag;
    this.nextUid = p.nextUid;
    this.upgrades = { ...NO_UPGRADES, ...p.upgrades };
    this.stock = p.stock ?? [];
    this.checkpoint = { ...level.start };
    this.hero = {
      at: { ...level.start }, vel: { x: 0, z: 0 }, facing: Math.PI * 1.25, radius: 0.4, state: 'idle', time: 0, swing: 0,
      phase: null, phaseT: 0, hp: 1, maxHp: 1, glow: 40, maxGlow: 100, darts: 0, maxDarts: 0, dartRefill: 0,
      flaskCooldown: 0, flaskTime: FLASK.cooldown, dodgeCharges: DODGE.charges, maxDodgeCharges: DODGE.charges,
      dodgeCooldown: 0, keepsakes: [0, 1, 2].map(() => ({ cooldown: 0, time: 1 })), hurt: 0, invulnerable: 0,
      lives: LIVES + this.upgrades.spare, level: p.level, xp: p.xp, xpNext: xpNext(p.level), points: p.points, cinders: p.cinders, buffs: [],
    };
    this.refresh();
    this.hero.hp = this.hero.maxHp;
    this.hero.dodgeCharges = this.hero.maxDodgeCharges;
    this.hero.darts = this.hero.maxDarts;
    if (level.stations) {
      for (const lamp of level.lamps) this.litLamps.add(lamp.id);
      if (!this.stock.length) this.restock();
    }
  }

  progress(): Progress {
    const h = this.hero;
    const out = structuredClone({
      loadout: this.loadout, bag: this.bag, level: h.level, xp: h.xp, points: h.points, cinders: h.cinders, nextUid: this.nextUid,
      upgrades: this.upgrades, stock: this.stock,
    });
    // Once the boss is down, what's still on the floor is as good as carried: no way of leaving loses it.
    if (this.won) {
      for (const p of this.pickups) {
        if (p.item) stow(out.bag, out, structuredClone(p.item));
        else if (p.kind === 'cinder') out.cinders += p.amount;
      }
    }
    return out;
  }

  emit(event: GameEvent): void {
    this.events.push(event);
  }

  drain(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  random(): number {
    return this.rand();
  }

  uid(): number {
    return this.nextUid++;
  }

  // ---------- Stats ----------

  private worn(): Item[] {
    const l = this.loadout;
    return [l.melee, l.armour, l.ranged];
  }

  /** Recompute worn stats, keeping the same fraction of health. */
  private refresh(): void {
    const worn = this.worn();
    this.mods = worn.reduce((sum, item) => addMods(sum, itemMods(item)), { ...NO_MODS });
    for (const u of UPGRADES) for (let i = 0; i < this.upgrades[u.id]; i++) if (u.mods) this.mods = addMods(this.mods, u.mods);
    this.power = worn.reduce((a, i) => a + i.power, 0) / worn.length;
    const h = this.hero;
    const armour = this.loadout.armour;
    const def = ITEMS[armour.def];
    const frac = h.hp / h.maxHp;
    h.maxHp = Math.round((BASE_HP + (def.kind === 'armour' ? def.hp : 0)) * powerScale(armour.power) * (1 + this.mods.maxHp));
    h.hp = h.state === 'dead' ? 0 : Math.max(1, h.maxHp * Math.min(1, frac));
    h.maxDarts = quiverSize(this.upgrades);
    h.maxDodgeCharges = DODGE.charges + Math.round(this.mods.dodgeCharges);
    h.dodgeCharges = Math.min(h.dodgeCharges, h.maxDodgeCharges);
  }

  dodgeRecharge(): number {
    return DODGE.recharge * Math.max(0.4, 1 - this.mods.dodge);
  }

  weaponDamage(): number {
    const def = ITEMS[this.loadout.melee.def];
    const base = def.kind === 'melee' ? def.damage : 10;
    return base * powerScale(this.loadout.melee.power) * (1 + this.mods.damage + this.mods.meleeDamage);
  }

  buff(id: KeepsakeDef['id']): boolean {
    return this.hero.buffs.some((b) => b.id === id);
  }

  // ---------- Bag ----------

  private find(uid: number): Item | undefined {
    return [...this.bag, ...this.worn(), ...this.loadout.keepsakes].find((i) => i?.uid === uid) ?? undefined;
  }

  equip(uid: number, keepsakeSlot?: number): boolean {
    const at = this.bag.findIndex((i) => i.uid === uid);
    const item = this.bag[at];
    if (!item) return false;
    let old: Item | null;
    if (item.kind === 'keepsake') {
      const slots = this.loadout.keepsakes;
      // Two of the same would just be two buttons for one thing: replace the twin.
      let slot = slots.findIndex((k) => k?.def === item.def);
      if (slot < 0) slot = keepsakeSlot ?? Math.max(0, slots.indexOf(null));
      if (slot !== 0 && slot !== 1 && slot !== 2) return false;
      old = slots[slot];
      slots[slot] = item;
      const def = ITEMS[item.def] as KeepsakeDef;
      const timer = this.hero.keepsakes[slot]!;
      // Swapping is never a way round a cooldown.
      if (timer.cooldown > 0) timer.time = Math.max(timer.cooldown, def.cooldown);
    } else {
      old = this.loadout[item.kind];
      this.loadout[item.kind] = item;
    }
    item.fresh = false;
    if (old) this.bag[at] = old;
    else this.bag.splice(at, 1);
    this.refresh();
    return true;
  }

  /** The upgrade `option` (a temper id, or its index in the slot) would buy next, if it's legal. */
  private nextTier(uid: number, slot: number, option: TemperId | number) {
    const s = this.find(uid)?.slots[slot];
    if (!s) return null;
    const id = typeof option === 'number' ? s.options[option] : option;
    if (id === undefined || !s.options.includes(id) || (s.chosen !== null && s.chosen !== id) || s.tier >= 3) return null;
    const def = TEMPERS[id];
    return def ? { s, id, cost: def.cost[s.tier as 0 | 1 | 2] } : null;
  }

  canTemper(uid: number, slot: number, option: TemperId | number): boolean {
    const t = this.nextTier(uid, slot, option);
    return !!t && this.hero.points >= t.cost;
  }

  temper(uid: number, slot: number, option: TemperId | number): boolean {
    const t = this.nextTier(uid, slot, option);
    if (!t || this.hero.points < t.cost) return false;
    this.hero.points -= t.cost;
    t.s.chosen = t.id;
    t.s.tier = (t.s.tier + 1) as 1 | 2 | 3;
    this.refresh();
    return true;
  }

  salvage(uid: number): boolean {
    const at = this.bag.findIndex((i) => i.uid === uid);
    const item = this.bag[at];
    if (!item) return false;
    this.bag.splice(at, 1);
    const { cinders, refund, bonus } = meltValue(item);
    this.hero.points += refund + bonus;
    this.hero.cinders += cinders;
    this.chink(cinders);
    return true;
  }

  private stash(item: Item): void {
    const melted = stow(this.bag, this.hero, item);
    if (melted) this.chink(melted);
  }

  // ---------- The hub ----------

  /** The sound and glint of cinders changing hands. */
  private chink(amount: number): void {
    this.emit({ type: 'pickup', at: { ...this.hero.at }, kind: 'cinder', amount });
  }

  private pay(price: number): boolean {
    // Cinders only spend at the Pilot Light.
    if (!this.level.stations || this.hero.cinders < price) return false;
    this.hero.cinders -= price;
    this.chink(price);
    return true;
  }

  /** Make something of a kind. A fine batch costs more and is always rare or better. */
  forge(kind: ItemKind, fine = false): boolean {
    if (!this.pay(forgePrice(this.threat, fine))) return false;
    this.stash(this.roll({ kind, luck: 0.2, atLeastRare: fine }));
    return true;
  }

  private restock(): void {
    const kinds: ItemKind[] = ['melee', 'armour', 'ranged', 'keepsake'];
    // roll() steers away from things already owned; the stall shows one of each kind, so no twins.
    this.stock = kinds.slice(0, STALL_SIZE).map((kind) => this.roll({ kind, luck: 0.35 }));
  }

  buy(index: number): boolean {
    const item = this.stock[index];
    if (!item || !this.pay(stallPrice(item))) return false;
    this.stock[index] = null;
    this.stash(item);
    return true;
  }

  upgrade(id: UpgradeId): boolean {
    const price = UPGRADES.find((u) => u.id === id)?.costs[this.upgrades[id]];
    if (price === undefined || !this.pay(price)) return false;
    this.upgrades[id]++;
    this.refresh();
    this.hero.darts = this.hero.maxDarts;
    this.hero.lives = LIVES + this.upgrades.spare;
    return true;
  }

  // ---------- Loot ----------

  private itemPower(): number {
    const luck = this.random() * 2 - 1;
    if (this.level.stations) return shopPower(this.threat, luck);
    return findPower(this.threat, this.cleared.size / Math.max(1, this.level.encounters.length), luck);
  }

  private roll(opts: DropOpts): Item {
    const owned = [...this.bag, ...this.worn(), ...this.loadout.keepsakes].flatMap((i) => (i ? [i.def] : []));
    for (const p of this.pickups) if (p.item) owned.push(p.item.def);
    const random = () => this.random();
    const item = rollItem({ power: this.itemPower(), random, uid: this.uid(), kind: opts.kind, luck: opts.luck, avoid: owned });
    return opts.atLeastRare && item.rarity === 'common' ? makeItem(item.def, item.power, 'rare', random, item.uid) : item;
  }

  private spill(at: Vec, kind: Pickup['kind'], amount: number, item?: Item): void {
    const a = this.random() * Math.PI * 2;
    const v = 1 + this.random() * 2;
    this.pickups.push({
      uid: this.uid(), at: { ...at }, vel: { x: Math.sin(a) * v, z: Math.cos(a) * v }, y: 0.5, age: 0, kind, amount, item,
    });
    if (item) this.emit({ type: 'drop', at: { ...at }, rarity: item.rarity });
  }

  private dropItem(at: Vec, opts: DropOpts = {}): void {
    this.sinceDrop = 0;
    this.spill(at, 'item', 1, this.roll(opts));
  }

  breakPot(p: Pot): void {
    this.brokenPots.add(p.id);
    this.emit({ type: 'pot', at: { ...p.at }, id: p.id });
    const r = this.random();
    if (r < 0.45) this.spill(p.at, 'cinder', 2 + Math.floor(this.random() * 3));
    else if (r < 0.57) this.spill(p.at, 'darts', 5);
    else if (r < 0.67) this.spill(p.at, 'crumb', 1);
  }

  private stepPickups(dt: number): void {
    const h = this.hero;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]!;
      p.age += dt;
      const dx = h.at.x - p.at.x, dz = h.at.z - p.at.z;
      const d = Math.hypot(dx, dz);
      const wanted = p.kind === 'darts' ? h.darts < h.maxDarts : p.kind === 'crumb' ? h.hp < h.maxHp : true;
      if (p.age > (p.wait ?? 0.4) && d < 3 && wanted && h.state !== 'dead') {
        const v = Math.min(d, (6 + p.age * 8) * dt) / (d || 1);
        p.at.x += dx * v;
        p.at.z += dz * v;
        p.y += (0.6 - p.y) * Math.min(1, dt * 10);
        if (d > 0.5) continue;
        if (p.kind === 'cinder') h.cinders += p.amount;
        else if (p.kind === 'darts') h.darts = Math.min(h.maxDarts, h.darts + p.amount + Math.round(this.mods.darts));
        else if (p.kind === 'crumb') this.heal(h.maxHp * 0.1, 'crumb');
        else if (p.item) this.stash(p.item);
        this.emit({ type: 'pickup', at: { ...p.at }, kind: p.kind, amount: p.amount, item: p.item });
        this.pickups.splice(i, 1);
        continue;
      }
      this.grid.move(p.at, p.vel.x * dt, p.vel.z * dt, 0.2);
      const drag = Math.exp(-dt * 4);
      p.vel.x *= drag;
      p.vel.z *= drag;
      p.y = Math.max(0.2, 0.2 + Math.sin(Math.min(1, p.age / 0.4) * Math.PI) * 1.1);
    }
  }

  private heal(amount: number, by: 'crumb' | 'leech' | 'magic'): void {
    const h = this.hero;
    const gain = Math.min(amount, h.maxHp - h.hp);
    if (gain <= 0) return;
    h.hp += gain;
    this.emit({ type: 'heal', at: { ...h.at }, amount: Math.round(gain), by });
  }

  // ---------- Damage ----------

  stun(f: Foe, seconds: number): void {
    if (f.state === 'spawn' || f.state === 'dying') return;
    this.unwarn(f);
    f.stunned = Math.max(f.stunned, seconds);
    f.state = 'stagger';
    f.time = 0;
    f.span = seconds;
  }

  damageFoe(f: Foe, amount: number, hit: Hit): void {
    if (f.state === 'dying' || f.mem.away) return;
    const h = this.hero;
    const m = this.mods;
    const direct = hit.by === 'melee' || hit.by === 'ranged';
    const at = { ...f.at };
    if (direct && f.state !== 'spawn' && blocks(f, hit.dir)) {
      this.emit({ type: 'block', at, dir: { ...hit.dir } });
      this.shove(f, hit.dir, hit.knock * 0.4);
      return;
    }
    let dmg = amount;
    if (h.hp < h.maxHp / 2) dmg *= 1 + m.grit;
    const crit = direct && this.random() < 0.05 + m.crit;
    if (crit) dmg *= 1.6;
    dmg = Math.max(1, Math.round(dmg));
    // A tallowgrub's wax takes the damage until it cracks.
    // A shield is written at depth 1 sizes, so it thickens with the bugs.
    const toughness = foeHealth(this.threat);
    const soaked = Math.min(Math.round(f.shield * toughness), dmg);
    f.shield = Math.max(0, f.shield - soaked / toughness);
    f.hp -= dmg - soaked;
    if (hit.by !== 'burn') f.hurt = 0.15;
    this.emit({ type: 'hit', at, y: FOES[f.id].height * 0.6, dir: { ...hit.dir }, damage: dmg, crit, weight: hit.weight, target: f.id, by: hit.by });
    if (hit.by !== 'burn') this.shove(f, hit.dir, hit.knock * (1 + m.knock));

    if (hit.by === 'melee') {
      this.leeched += dmg * m.leech;
      if (this.leeched >= 2) {
        this.heal(this.leeched, 'leech');
        this.leeched = 0;
      }
      if (f.elite === 'thorned') this.hurtHero(f.maxHp * SPINES, { x: -hit.dir.x, z: -hit.dir.z }, 0, true);
    }
    if (direct) {
      // Glow comes from landing blows, not kills, so a long fight feeds itself. Measured at power 1: gear doesn't speed it up.
      const plain = amount / powerScale(this.loadout[hit.by === 'melee' ? 'melee' : 'ranged'].power);
      h.glow = Math.min(h.maxGlow, h.glow + Math.min(GLOW_MOST, plain * GLOW_PER_DAMAGE) * (1 + m.glow));
      if (m.burn > 0 && this.random() < m.burn) {
        f.burning = 3;
        f.mem.burnDps = Math.max(f.mem.burnDps ?? 0, dmg * 0.4);
      }
      if (m.chill > 0 && this.random() < m.chill) f.chilled = 2.5;
      if (m.spark > 0 && this.random() < m.spark) {
        let left = 2;
        for (const o of this.foes) {
          if (o === f || o.state === 'dying' || Math.hypot(o.at.x - f.at.x, o.at.z - f.at.z) > 3.5) continue;
          this.emit({ type: 'arc', from: at, to: { ...o.at } });
          this.damageFoe(o, dmg * 0.5, { dir: hit.dir, knock: 1, by: 'magic', weight: 0.2 });
          if (--left === 0) break;
        }
      }
    }

    if (f.hp <= 0) this.kill(f, hit.dir);
    else if (direct && !isBossy(f.id) && !f.elite && FOES[f.id].heavy < 0.5 && f.state !== 'spawn' && f.stunned <= 0) {
      this.unwarn(f);
      f.state = 'stagger';
      f.time = 0;
      f.span = 0.25;
    }
  }

  private shove(f: Foe, dir: Vec, knock: number): void {
    const resist = f.elite === 'bulky' ? 0.9 : FOES[f.id].heavy;
    const v = knock * (1 - resist);
    f.mem.kx = (f.mem.kx ?? 0) + dir.x * v;
    f.mem.kz = (f.mem.kz ?? 0) + dir.z * v;
  }

  private kill(f: Foe, dir: Vec): void {
    const h = this.hero;
    f.hp = 0;
    f.state = 'dying';
    f.time = 0;
    f.span = 0.6;
    f.vel.x = f.vel.z = 0;
    this.unwarn(f);
    this.kills++;
    this.streak++;
    this.streakLeft = 2.5;
    this.emit({ type: 'kill', at: { ...f.at }, dir: { ...dir }, foe: f.id, elite: !!f.elite, streak: this.streak });

    h.xp += FOES[f.id].xp * (f.elite ? 3 : 1);
    while (h.xp >= h.xpNext) {
      h.xp -= h.xpNext;
      h.level++;
      h.points++;
      h.xpNext = xpNext(h.level);
      this.emit({ type: 'level-up', level: h.level });
    }

    // The very first kill changes the silhouette, so the loot loop is felt straight away.
    if (this.kills === 1) this.dropItem(f.at, { kind: 'armour' });
    else if (f.elite) this.dropItem(f.at, { luck: 0.3 });
    else if (!isBossy(f.id) && (this.random() < (FOES[f.id].drop ?? 0) * DROP_RATE || this.sinceDrop > PITY)) this.dropItem(f.at);
    if (this.random() < 0.3) this.spill(f.at, 'cinder', f.elite ? 12 : 1 + Math.floor(this.random() * 3));
    if (this.random() < (isRanged(f) ? 0.4 : 0.1)) this.spill(f.at, 'darts', 4);
    if (this.random() < 0.04) this.spill(f.at, 'crumb', 1);

    if (f.elite === 'ashen') this.addZone('fire', f.at, 1.8, 4);
    if (f.elite === 'sparking') {
      this.addZone('steam', f.at, 2, 2);
      this.emit({ type: 'blast', at: { ...f.at }, radius: 2, tone: 'steam' });
    }
    if (this.mods.burst > 0 && this.random() < this.mods.burst) this.bursts.push({ at: { ...f.at }, damage: f.maxHp * 0.4 });
    if (isBossy(f.id)) this.win(f);
  }

  /** A burst around a point that hurts foes and pots. */
  blast(at: Vec, radius: number, damage: number, knock: number, tone: 'fire' | 'steam' | 'dust' | 'glow' | 'frost'): void {
    this.emit({ type: 'blast', at: { ...at }, radius, tone });
    for (const f of this.foes) {
      if (f.state === 'dying') continue;
      const dx = f.at.x - at.x, dz = f.at.z - at.z;
      const d = Math.hypot(dx, dz);
      if (d > radius + f.radius) continue;
      this.damageFoe(f, damage, { dir: { x: dx / (d || 1), z: dz / (d || 1) }, knock, by: 'magic', weight: 0.6 });
    }
    for (const p of this.level.pots) {
      if (!this.brokenPots.has(p.id) && Math.hypot(p.at.x - at.x, p.at.z - at.z) <= radius) this.breakPot(p);
    }
  }

  /** `soft` damage (zones, thorns) ignores and grants no invulnerability. */
  private hurtHero(damage: number, dir: Vec, knock: number, soft = false): boolean {
    const h = this.hero;
    if (h.state === 'dead' || this.won || this.over) return false;
    if ((!soft && h.invulnerable > 0) || this.buff('bottlecap')) return false;
    const dmg = Math.max(1, Math.round(damage * (1 - Math.min(0.7, this.mods.guard))));
    h.hp -= dmg;
    h.hurt = 0.2;
    if (!soft) h.invulnerable = 0.5;
    this.emit({ type: 'hurt', at: { ...h.at }, dir: { ...dir }, damage: dmg, weight: Math.min(1, dmg / (h.maxHp * 0.25)) });
    if (knock > 0) this.grid.move(h.at, dir.x * knock * 0.08, dir.z * knock * 0.08, h.radius);
    if (h.hp <= 0) this.die();
    return true;
  }

  private die(): void {
    const h = this.hero;
    h.hp = 0;
    h.lives--;
    h.state = 'dead';
    h.phase = null;
    h.time = 0;
    h.vel.x = h.vel.z = 0;
    h.buffs.length = 0;
    this.flaskLeft = 0;
    this.deadFor = 0;
    this.emit({ type: 'death', lives: h.lives });
  }

  private respawn(): void {
    const h = this.hero;
    // Unfinished fights start over from scratch.
    const redo = new Set(this.running.map((r) => r.enc.id));
    this.running.length = 0;
    this.foes = this.foes.filter((f) => !redo.has(f.encounter));
    this.boss = null;
    this.encounter = null;
    this.shots.length = this.telegraphs.length = this.zones.length = this.allies.length = 0;
    this.setGates([], false);
    h.at.x = this.checkpoint.x;
    h.at.z = this.checkpoint.z;
    h.hp = h.maxHp;
    h.state = 'idle';
    h.time = 0;
    h.invulnerable = 1.5;
    h.dodgeCharges = h.maxDodgeCharges;
    h.flaskCooldown = 0;
    h.darts = Math.max(h.darts, 12);
    this.motor.reset();
    this.grace = 1.5;
    this.emit({ type: 'respawn', at: { ...h.at } });
  }

  private win(boss: Foe): void {
    if (this.won) return;
    this.won = true;
    const h = this.hero;
    // Winning beats dying on the same blow.
    if (h.state === 'dead') h.hp = h.maxHp * 0.25;
    h.state = 'victory';
    h.phase = null;
    h.time = 0;
    h.vel.x = h.vel.z = 0;
    this.wayOutIn = WAY_OUT_AFTER;
    this.emit({ type: 'boss', what: 'dead', phase: boss.phase });
    const before = this.pickups.length;
    this.dropItem(boss.at, { atLeastRare: true, luck: 0.6 });
    this.dropItem(boss.at, { luck: 0.3 });
    this.dropItem(boss.at, { luck: 0.3 });
    for (let i = 0; i < 8; i++) this.spill(boss.at, 'cinder', 10);
    this.shots.length = this.telegraphs.length = this.zones.length = 0;
    for (const f of this.foes) if (f.state !== 'dying') this.fell(f);
    this.running.length = 0;
    this.encounter = null;
    this.snared = false;
    this.setGates([], false);
    this.scatter(this.pickups.slice(before), boss.at);
  }

  /** Down without a fight or a reward: what the boss leaves behind. */
  private fell(f: Foe): void {
    f.state = 'dying';
    f.time = 0;
    f.span = 0.6;
  }

  // ---------- After the boss ----------

  /** Whether a circle is on floor the hero can walk to from where they stand. */
  private reachable(): (p: Vec, r: number) => boolean {
    const { cols } = this.level;
    const cell = (p: Vec) => Math.floor(p.z / TILE) * cols + Math.floor(p.x / TILE);
    const seen = new Set([cell(this.hero.at)]);
    // A Set visits what's added while it's being walked, so this is the whole flood.
    for (const i of seen) {
      for (const n of [i - 1, i + 1, i - cols, i + cols]) if (this.grid.cell(n % cols, Math.floor(n / cols)) === 1) seen.add(n);
    }
    return (p, r) => seen.has(cell(p)) && this.grid.free(p.x, p.z, r);
  }

  /** The first point passing `ok`, in rings out from `want`. */
  private ringSearch(want: Vec, ok: (p: Vec) => boolean): Vec | null {
    for (let ring = 0; ring <= 14; ring += 0.5) {
      for (let k = 0; k < (ring ? 24 : 1); k++) {
        const p = { x: want.x + Math.sin((k / 24) * Math.PI * 2) * ring, z: want.z + Math.cos((k / 24) * Math.PI * 2) * ring };
        if (ok(p)) return p;
      }
    }
    return null;
  }

  /** Throw the boss's loot out in a ring round it: gear furthest, so collecting it is a lap. */
  private scatter(loot: Pickup[], at: Vec): void {
    const on = this.reachable();
    const from = this.ringSearch(at, (p) => on(p, 0.5)) ?? { ...this.hero.at };
    const base = angleTo(from, this.hero.at);
    const gear = loot.filter((p) => p.item);
    const rest = loot.filter((p) => !p.item);
    const throwTo = (p: Pickup, a: number, reach: number): void => {
      let spot = from;
      search: for (let d = reach; d >= 1; d -= 0.5) {
        for (const turn of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
          const to = { x: from.x + Math.sin(a + turn) * d, z: from.z + Math.cos(a + turn) * d };
          if (!on(to, 0.5) || !this.grid.clear(from, to, true, 0.2)) continue;
          spot = to;
          break search;
        }
      }
      p.at = { ...from };
      // Drag in stepPickups eats a quarter of the speed each second, so it comes to rest on the spot.
      p.vel = { x: (spot.x - from.x) * 4, z: (spot.z - from.z) * 4 };
      p.wait = p.item ? 1.2 : 0.7;
    };
    gear.forEach((p, i) => throwTo(p, base + ((i + 0.5) / gear.length) * Math.PI * 2, 4.8));
    rest.forEach((p, i) => throwTo(p, base + (i / rest.length) * Math.PI * 2, i % 2 ? 3.8 : 2.8));
  }

  /** Near the level's exit, clear of the loot, the hero and the boss room's centrepiece. */
  private openWayOut(): void {
    const on = this.reachable();
    const { exit, lamps, pots, rooms } = this.level;
    const middle = rooms.find((r) => r.kind === 'boss')?.centre;
    const apart = (p: Vec, q: Vec, d: number) => Math.hypot(p.x - q.x, p.z - q.z) >= d;
    const clear = (p: Vec, room: number, loot: number, hero: number) =>
      on(p, room) && apart(p, this.hero.at, hero) && (!middle || apart(p, middle, 2))
      && this.pickups.every((q) => apart(p, q.at, loot))
      && lamps.every((l) => apart(p, l.at, 2)) && pots.every((q) => this.brokenPots.has(q.id) || apart(p, q.at, 1.4));
    this.wayOut = this.ringSearch(exit, (p) => clear(p, 1.1, 2, 3.2))
      ?? this.ringSearch(exit, (p) => clear(p, 0.6, 1.2, 2.4))
      ?? this.ringSearch(exit, (p) => on(p, 0.4))
      ?? { ...this.hero.at };
    this.emit({ type: 'way-out', at: { ...this.wayOut } });
  }

  /** Go down: everything lying about comes too, and the run is over. */
  leave(): void {
    if (!this.wayOut || this.over) return;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]!;
      if (p.item) this.stash(p.item);
      else if (p.kind === 'cinder') this.hero.cinders += p.amount;
      else continue;
      this.pickups.splice(i, 1);
    }
    const h = this.hero;
    h.state = 'victory';
    h.phase = null;
    h.time = 0;
    h.vel.x = h.vel.z = 0;
    this.over = 'won';
    this.emit({ type: 'end', won: true });
  }

  // ---------- Shots ----------

  heroShot(def: RangedDef, facing: number, target: Vec): void {
    const h = this.hero;
    const damage = def.damage * powerScale(this.loadout.ranged.power) * (1 + this.mods.damage + this.mods.rangedDamage);
    for (let i = 0; i < def.count; i++) {
      const a = facing + (def.count > 1 ? (i / (def.count - 1) - 0.5) * def.spread : (this.random() - 0.5) * def.spread);
      if (def.blast) {
        const d = Math.min(def.range, Math.hypot(target.x - h.at.x, target.z - h.at.z));
        const to = { x: h.at.x + Math.sin(a) * d, z: h.at.z + Math.cos(a) * d };
        this.heroLob(def.shot, to, Math.max(0.3, d / def.speed), def.blast, damage);
      } else {
        this.shots.push({
          uid: this.uid(), kind: def.shot, from: 'hero', at: { ...h.at }, y: 0.7,
          vel: { x: Math.sin(a) * def.speed, z: Math.cos(a) * def.speed },
          radius: def.radius, damage, left: def.range / def.speed, pierce: def.pierce, hit: new Set(),
        });
      }
    }
  }

  heroLob(kind: ShotKind, to: Vec, time: number, blast: number, damage: number): void {
    this.shots.push({
      uid: this.uid(), kind, from: 'hero', at: { ...this.hero.at }, y: 0.7, vel: { x: 0, z: 0 }, radius: 0.25,
      damage, left: time, pierce: 0, hit: new Set(), lob: { from: { ...this.hero.at }, to: { ...to }, t: 0, time, blast },
    });
  }

  private land(s: Shot): void {
    const lob = s.lob!;
    this.emit({ type: 'impact', at: { ...lob.to }, y: 0, kind: s.kind });
    if (s.from === 'hero') {
      this.blast(lob.to, lob.blast, s.damage, 7, s.kind === 'ember' ? 'fire' : 'dust');
      return;
    }
    this.emit({ type: 'blast', at: { ...lob.to }, radius: lob.blast, tone: LANDING[s.kind] ?? 'dust' });
    const dx = this.hero.at.x - lob.to.x, dz = this.hero.at.z - lob.to.z;
    const d = Math.hypot(dx, dz);
    if (d <= lob.blast + this.hero.radius) this.hurtHero(s.damage, { x: dx / (d || 1), z: dz / (d || 1) }, 3);
    if (lob.leaves) this.addZone(lob.leaves.kind, lob.to, lob.leaves.radius, lob.leaves.seconds);
    else if (s.kind === 'snare') this.addZone('snare', lob.to, lob.blast, 4);
    else if (s.kind === 'steam') this.addZone('steam', lob.to, lob.blast, 2.5);
  }

  private stepShots(dt: number): void {
    const h = this.hero;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      if (!s) continue;
      if (s.lob) {
        const l = s.lob;
        l.t += dt;
        const k = Math.min(1, l.t / l.time);
        s.at.x = l.from.x + (l.to.x - l.from.x) * k;
        s.at.z = l.from.z + (l.to.z - l.from.z) * k;
        s.y = 0.7 * (1 - k) + Math.sin(k * Math.PI) * 2.2;
        if (k >= 1) {
          this.shots.splice(i, 1);
          this.land(s);
        }
        continue;
      }
      s.left -= dt;
      s.at.x += s.vel.x * dt;
      s.at.z += s.vel.z * dt;
      if (s.left > 0 && !this.grid.clear(s.at, { x: s.at.x + s.vel.x * dt, z: s.at.z + s.vel.z * dt })) s.left = -1;
      if (s.left > 0 && s.from === 'hero') {
        for (const f of this.foes) {
          if (f.state === 'dying' || f.mem.away || s.hit.has(f.uid)) continue;
          if (Math.hypot(f.at.x - s.at.x, f.at.z - s.at.z) > f.radius + s.radius) continue;
          s.hit.add(f.uid);
          const l = Math.hypot(s.vel.x, s.vel.z) || 1;
          this.damageFoe(f, s.damage, { dir: { x: s.vel.x / l, z: s.vel.z / l }, knock: 3, by: 'ranged', weight: 0.25 });
          if (s.pierce-- <= 0) {
            s.left = -1;
            break;
          }
        }
        for (const p of this.level.pots) {
          if (!this.brokenPots.has(p.id) && Math.hypot(p.at.x - s.at.x, p.at.z - s.at.z) < 0.4 + s.radius) this.breakPot(p);
        }
      } else if (s.left > 0) {
        const dx = h.at.x - s.at.x, dz = h.at.z - s.at.z;
        const d = Math.hypot(dx, dz);
        const bubble = this.buff('bottlecap');
        if (d < h.radius + s.radius + (bubble ? 0.6 : 0) && h.state !== 'dead') {
          if (bubble) {
            s.from = 'hero';
            s.vel.x *= -1;
            s.vel.z *= -1;
            s.left = 1;
            // Their shot already carries the depth's bite: swap that for the gear's.
            s.damage *= (2 * powerScale(this.power)) / foeDamage(this.threat);
            this.emit({ type: 'block', at: { ...s.at }, dir: { x: -dx / (d || 1), z: -dz / (d || 1) } });
          } else if (h.invulnerable <= 0) {
            const l = Math.hypot(s.vel.x, s.vel.z) || 1;
            this.hurtHero(s.damage, { x: s.vel.x / l, z: s.vel.z / l }, 2);
            s.left = -1;
          }
        }
      }
      // A death or a win may have emptied the list under us.
      if (s.left <= 0 && this.shots[i] === s) {
        this.shots.splice(i, 1);
        this.emit({ type: 'impact', at: { ...s.at }, y: s.y, kind: s.kind });
      }
    }
  }

  // ---------- Arena (what foe AI may do) ----------

  pathTo(from: Vec): Vec {
    return this.grid.pathTo(from, this.hero.at);
  }

  clearLine(a: Vec, b: Vec): boolean {
    return this.grid.clear(a, b);
  }

  private foeDamage(f: Foe, base: number): number {
    return base * (isBossy(f.id) ? 1 : FOE_BITE) * foeDamage(this.threat) * (f.elite ? 1.4 : 1);
  }

  strike(foe: Foe, s: { at: Vec; shape: Telegraph['shape']; facing: number; size: number; width: number }, damage: number, knock: number): boolean {
    const h = this.hero;
    const dx = h.at.x - s.at.x, dz = h.at.z - s.at.z;
    const d = Math.hypot(dx, dz);
    const r = h.radius;
    let inside: boolean;
    if (s.shape === 'circle') inside = d <= s.size + r;
    else if (s.shape === 'cone') {
      inside = d <= s.size + r && (d < r + 0.3 || Math.abs(angleDiff(Math.atan2(dx, dz), s.facing)) <= s.width / 2 + Math.asin(Math.min(1, r / d)));
    } else {
      const along = dx * Math.sin(s.facing) + dz * Math.cos(s.facing);
      const side = Math.abs(dx * Math.cos(s.facing) - dz * Math.sin(s.facing));
      inside = along >= -r && along <= s.size + r && side <= s.width / 2 + r;
    }
    if (!inside) return false;
    const l = Math.hypot(h.at.x - foe.at.x, h.at.z - foe.at.z) || 1;
    const dir = { x: (h.at.x - foe.at.x) / l, z: (h.at.z - foe.at.z) / l };
    const dmg = this.foeDamage(foe, damage);
    if (!this.hurtHero(dmg, dir, knock)) return false;
    if (this.mods.thorns > 0 && l < 3) this.damageFoe(foe, dmg * this.mods.thorns * 2, { dir: { x: -dir.x, z: -dir.z }, knock: 3, by: 'magic', weight: 0.2 });
    return true;
  }

  warn(foe: Foe, w: { at: Vec; shape: Telegraph['shape']; facing: number; size: number; width: number; time: number }): void {
    this.telegraphs.push({ ...w, at: { ...w.at }, uid: this.uid(), t: 0, owner: foe.uid });
  }

  unwarn(foe: Foe): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) if (this.telegraphs[i]!.owner === foe.uid) this.telegraphs.splice(i, 1);
  }

  shoot(foe: Foe, s: { kind: ShotKind; facing: number; speed: number; damage: number; radius: number; range: number }): void {
    this.shots.push({
      uid: this.uid(), kind: s.kind, from: 'foe', at: { ...foe.at }, y: 0.7,
      vel: { x: Math.sin(s.facing) * s.speed, z: Math.cos(s.facing) * s.speed },
      radius: s.radius, damage: this.foeDamage(foe, s.damage), left: s.range / s.speed, pierce: 0, hit: new Set(),
    });
  }

  lob(foe: Foe, s: { kind: ShotKind; to: Vec; time: number; blast: number; damage: number; leaves?: { kind: Zone['kind']; radius: number; seconds: number } }): void {
    const uid = this.uid();
    this.shots.push({
      uid, kind: s.kind, from: 'foe', at: { ...foe.at }, y: 0.7, vel: { x: 0, z: 0 }, radius: 0.3,
      damage: this.foeDamage(foe, s.damage), left: s.time, pierce: 0, hit: new Set(),
      lob: { from: { ...foe.at }, to: { ...s.to }, t: 0, time: s.time, blast: s.blast, leaves: s.leaves },
    });
    // Owned by the shot, not the thrower: killing the thrower doesn't stop what's in the air.
    this.telegraphs.push({ uid: this.uid(), at: { ...s.to }, shape: 'circle', facing: 0, size: s.blast, width: 0, t: 0, time: s.time, owner: -uid });
  }

  zone(kind: Zone['kind'], at: Vec, radius: number, seconds: number): void {
    this.addZone(kind, at, radius, seconds);
  }

  addZone(kind: Zone['kind'], at: Vec, radius: number, seconds: number): void {
    this.zones.push({ uid: this.uid(), at: { ...at }, radius, left: seconds, time: seconds, kind });
  }

  summon(foe: Foe, id: FoeId, at: Vec): void {
    if (this.won || this.foes.length >= 28) return;
    this.spawn(id, at, foe.encounter, false);
  }

  private stepZones(dt: number): void {
    const h = this.hero;
    this.snared = false;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (!z) continue;
      z.left -= dt;
      if (z.left <= 0) {
        this.zones.splice(i, 1);
        continue;
      }
      const inside = Math.hypot(h.at.x - z.at.x, h.at.z - z.at.z) < z.radius;
      // Ticks twice a second so the damage reads as separate bites.
      const tick = Math.floor((z.time - z.left) * 2) !== Math.floor((z.time - z.left - dt) * 2);
      if (SLOWS.has(z.kind) && inside && h.state !== 'dodge') this.snared = true;
      if (z.kind === 'tea' && inside && tick && h.state !== 'dead') this.heal(h.maxHp * 0.035, 'magic');
      if (z.kind === 'frost') {
        for (const f of this.foes) {
          if (f.state === 'dying' || Math.hypot(f.at.x - z.at.x, f.at.z - z.at.z) > z.radius + f.radius) continue;
          f.chilled = Math.max(f.chilled, 0.5);
          if (tick) this.damageFoe(f, this.weaponDamage() * 0.15, { dir: { x: 0, z: 0 }, knock: 0, by: 'magic', weight: 0.1 });
        }
      }
      const dps = ZONE_DPS[z.kind];
      if (dps && inside && tick && h.state !== 'dodge') this.hurtHero((dps / 2) * foeDamage(this.threat), { x: 0, z: 0 }, 0, true);
    }
  }

  // ---------- Foes ----------

  private spawn(id: FoeId, at: Vec, encounter: number, elite: boolean): Foe {
    const def = FOES[id];
    const mod = elite ? ELITE_MODS[Math.floor(this.random() * ELITE_MODS.length)]! : null;
    const hp = Math.round(def.hp * (isBossy(id) ? BOSS_TOUGHNESS : isChaff(id) ? CHAFF_TOUGHNESS : TOUGHNESS) * foeHealth(this.threat) * (elite ? (mod === 'bulky' ? 4 : 3) : 1));
    const radius = def.radius * (elite ? 1.3 : 1);
    const p = { ...at };
    if (!this.grid.free(p.x, p.z, radius, def.flies)) this.settle(p, at, radius, def.flies);
    const f: Foe = {
      uid: this.uid(), id, at: p, vel: { x: 0, z: 0 }, facing: angleTo(p, this.hero.at), radius, state: 'spawn', time: 0,
      move: '', span: SPAWN_TIME, hp, maxHp: hp, hurt: 0, elite: mod, encounter, shield: 0, burning: 0, chilled: 0,
      stunned: 0, phase: 0, mem: { token: 0 },
    };
    this.foes.push(f);
    this.emit({ type: 'spawn', at: { ...p }, foe: id, elite });
    return f;
  }

  /** Nudge a badly placed spawn onto nearby floor: rings out from the asked-for point. */
  private settle(out: Vec, want: Vec, radius: number, flies?: boolean): void {
    for (let ring = 0.5; ring <= 6; ring += 0.5) {
      for (let k = 0; k < 12; k++) {
        const x = want.x + Math.sin((k / 12) * Math.PI * 2) * ring;
        const z = want.z + Math.cos((k / 12) * Math.PI * 2) * ring;
        if (!this.grid.free(x, z, radius, flies)) continue;
        out.x = x;
        out.z = z;
        return;
      }
    }
    out.x = this.hero.at.x;
    out.z = this.hero.at.z;
  }

  /** Crowd rule: only a few may start attacks at once; the rest hang back. */
  private tokens(): void {
    let melee = MELEE_TOKENS, ranged = RANGED_TOKENS;
    const waiting: Foe[] = [];
    for (const f of this.foes) {
      f.mem.token = 0;
      if (isBossy(f.id)) f.mem.token = 1;
      else if (f.state === 'windup' || f.state === 'attack') {
        f.mem.token = 1;
        if (isRanged(f)) ranged--;
        else melee--;
      } else if ((f.state === 'chase' || f.state === 'idle') && FOES[f.id].role !== 'bomb') waiting.push(f);
    }
    // Nearest first, but anyone still catching their breath goes to the back.
    const rank = (f: Foe) => Math.hypot(f.at.x - this.hero.at.x, f.at.z - this.hero.at.z) + ((f.mem.cd ?? 0) > 0 ? 100 : 0);
    waiting.sort((a, b) => rank(a) - rank(b));
    for (const f of waiting) {
      if (isRanged(f)) {
        if (ranged-- > 0) f.mem.token = 1;
      } else if (melee-- > 0) f.mem.token = 1;
    }
  }

  private stepFoes(dt: number): void {
    this.tokens();
    for (let i = 0; i < this.foes.length; i++) {
      const f = this.foes[i]!;
      const def = FOES[f.id];
      f.time += dt;
      f.hurt = Math.max(0, f.hurt - dt);
      if (f.state === 'dying') continue;
      // A blow that was mid-swing when the boss fell can leave something standing.
      if (this.won) {
        this.fell(f);
        continue;
      }
      // Other foes' blasts take hp directly; finish them off here.
      if (f.hp <= 0) {
        this.kill(f, { x: 0, z: 0 });
        continue;
      }
      f.chilled = Math.max(0, f.chilled - dt);
      if (f.burning > 0) {
        const before = f.burning;
        f.burning = Math.max(0, f.burning - dt);
        if (Math.ceil(before * 2) !== Math.ceil(f.burning * 2)) {
          this.damageFoe(f, (f.mem.burnDps ?? 4) / 2, { dir: { x: 0, z: 0 }, knock: 0, by: 'burn', weight: 0.1 });
          if (f.hp <= 0) continue;
        }
      }
      if (f.stunned > 0) {
        f.stunned = Math.max(0, f.stunned - dt);
        f.vel.x = f.vel.z = 0;
        if (f.stunned === 0) {
          f.state = 'chase';
          f.time = 0;
        }
      } else if (f.state === 'spawn') {
        if (f.time >= SPAWN_TIME) {
          f.state = 'chase';
          f.time = 0;
          f.span = 0;
        }
      } else if (this.hero.state === 'dead') {
        f.vel.x = f.vel.z = 0;
      } else {
        think(f, this, dt);
      }
      if (f.hp <= 0) continue; // blew itself up: killed next step
      // A flier loitering over a drop is out of a blade's reach: it has to come back.
      if (def.flies && this.grid.cell(Math.floor(f.at.x / TILE), Math.floor(f.at.z / TILE)) !== 1) {
        f.mem.aloft = (f.mem.aloft ?? 0) + dt;
      } else f.mem.aloft = Math.max(0, (f.mem.aloft ?? 0) - dt * 2);
      if (f.mem.aloft > 1 && f.stunned <= 0) {
        const d = Math.hypot(this.hero.at.x - f.at.x, this.hero.at.z - f.at.z) || 1;
        f.vel.x = ((this.hero.at.x - f.at.x) / d) * def.speed;
        f.vel.z = ((this.hero.at.z - f.at.z) / d) * def.speed;
      }

      const slow = (f.chilled > 0 ? 0.5 : 1) * (f.elite === 'swift' ? 1.3 : 1);
      const kx = f.mem.kx ?? 0, kz = f.mem.kz ?? 0;
      const dx = (f.vel.x * slow + kx) * dt, dz = (f.vel.z * slow + kz) * dt;
      if (dx || dz) this.grid.move(f.at, dx, dz, f.radius, def.flies);
      const decay = Math.exp(-dt * 8);
      f.mem.kx = Math.abs(kx) > 0.05 ? kx * decay : 0;
      f.mem.kz = Math.abs(kz) > 0.05 ? kz * decay : 0;
    }
    this.separate();
    for (let i = this.foes.length - 1; i >= 0; i--) {
      const f = this.foes[i]!;
      if (f.state !== 'dying' || f.time < 0.6) continue;
      this.foes.splice(i, 1);
      // Held until now so the death can be drawn where it happened.
      if (f === this.boss) this.boss = null;
    }
  }

  private separate(): void {
    const foes = this.foes;
    const h = this.hero;
    for (let i = 0; i < foes.length; i++) {
      const a = foes[i]!;
      if (a.state === 'dying' || a.mem.away) continue;
      const aFlies = FOES[a.id].flies;
      for (let j = i + 1; j < foes.length; j++) {
        const b = foes[j]!;
        if (b.state === 'dying' || b.mem.away) continue;
        const dx = b.at.x - a.at.x, dz = b.at.z - a.at.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (min - d) * 0.5;
        const share = (b.radius * b.radius) / (a.radius * a.radius + b.radius * b.radius);
        const nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0;
        this.grid.move(a.at, -nx * push * share, -nz * push * share, a.radius, aFlies);
        this.grid.move(b.at, nx * push * (1 - share), nz * push * (1 - share), b.radius, FOES[b.id].flies);
      }
      // Bodies are solid to each other, but the hero never gets carried by them.
      if (h.state === 'dodge' || aFlies) continue;
      const dx = a.at.x - h.at.x, dz = a.at.z - h.at.z;
      const min = a.radius + h.radius * 0.8;
      const d = Math.hypot(dx, dz);
      if (d < min && d > 0.01) this.grid.move(a.at, (dx / d) * (min - d), (dz / d) * (min - d), a.radius);
    }
  }

  private stepAllies(dt: number): void {
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i]!;
      a.left -= dt;
      a.swing = Math.max(0, a.swing - dt);
      if (a.left <= 0) {
        this.allies.splice(i, 1);
        continue;
      }
      let best: Foe | null = null;
      let near = 9;
      for (const f of this.foes) {
        const d = Math.hypot(f.at.x - a.at.x, f.at.z - a.at.z);
        if (f.state !== 'dying' && !f.mem.away && d < near) {
          best = f;
          near = d;
        }
      }
      const to = best ? best.at : this.hero.at;
      const d = Math.hypot(to.x - a.at.x, to.z - a.at.z);
      a.facing = angleTo(a.at, to);
      if (d > (best ? best.radius + 0.5 : 1.5)) {
        const dir = this.grid.pathTo(a.at, to);
        this.grid.move(a.at, dir.x * 6 * dt, dir.z * 6 * dt, 0.35);
      } else if (best && a.swing === 0) {
        a.swing = 0.7;
        this.damageFoe(best, this.weaponDamage() * 0.8, { dir: { x: Math.sin(a.facing), z: Math.cos(a.facing) }, knock: 4, by: 'magic', weight: 0.3 });
      }
    }
  }

  // ---------- Encounters and places ----------

  private setGates(ids: number[], shut: boolean): void {
    if (shut) {
      for (const id of ids) this.shutGates.add(id);
    } else {
      if (!ids.length) ids = [...this.shutGates];
      for (const id of ids) this.shutGates.delete(id);
    }
    if (!ids.length) return;
    this.grid.setGates(this.shutGates);
    this.emit({ type: 'gates', shut, ids });
  }

  private isBoss(e: Encounter): boolean {
    return this.level.rooms.find((r) => r.id === e.room)?.kind === 'boss';
  }

  private sendWave(r: Running): void {
    const { enc } = r;
    const h = this.hero.at;
    // Appear away from the hero when the room allows it.
    let spots = enc.spawns.filter((s) => Math.hypot(s.x - h.x, s.z - h.z) > 4);
    if (!spots.length) spots = enc.spawns.length ? enc.spawns : [this.level.rooms.find((x) => x.id === enc.room)?.centre ?? h];
    let n = this.isBoss(enc) ? 0 : Math.floor(this.random() * spots.length);
    for (const g of r.waves[r.wave] ?? []) {
      // Swell the rank and file; elites and specialists stay as written so they read.
      const count = g.elite || !isChaff(g.foe) ? g.count : Math.round(g.count * HORDE);
      for (let i = 0; i < count; i++) {
        const s = spots[n++ % spots.length]!;
        const at = { x: s.x + (this.random() - 0.5) * 1.6, z: s.z + (this.random() - 0.5) * 1.6 };
        const f = this.spawn(g.foe, at, enc.id, !!g.elite && !isBossy(g.foe));
        if (isBossy(g.foe)) this.arrive(f);
      }
    }
    if (r.wave === 0 && !this.boss && this.isBoss(enc)) this.arrive(this.spawn(biomeAt(this.threat).boss, spots[0]!, enc.id, false));
    r.wave++;
    this.emit({ type: 'wave', encounter: enc.id, wave: r.wave, of: r.waves.length });
  }

  private arrive(f: Foe): void {
    this.boss = f;
    f.phase = 1;
    this.emit({ type: 'boss', what: 'arrive', phase: 1 });
  }

  private stepEncounters(dt: number): void {
    const h = this.hero.at;
    this.grace = Math.max(0, this.grace - dt);
    if (this.grace === 0 && !this.running.some((r) => r.enc.gates.length)) {
      for (const e of this.level.encounters) {
        const t = e.trigger;
        if (this.cleared.has(e.id) || this.running.some((r) => r.enc === e)) continue;
        if (h.x < t.x0 || h.x > t.x1 || h.z < t.z0 || h.z > t.z1) continue;
        // Never drop a gate on the hero's head, which could strand them outside.
        const inDoorway = this.level.gates.some((g) => e.gates.includes(g.id)
          && Math.abs(h.x - g.at.x) < (g.axis === 'x' ? g.width / 2 : 1.1) && Math.abs(h.z - g.at.z) < (g.axis === 'z' ? g.width / 2 : 1.1));
        if (inDoorway) continue;
        // Every fight opens with an extra helping of its first wave (minus the elite): longer, not denser.
        const opener = this.isBoss(e) ? [] : [(e.waves[0] ?? []).filter((g) => !g.elite)];
        const r: Running = { enc: e, waves: [...opener, ...e.waves], wave: 0, delay: 0 };
        this.running.push(r);
        this.setGates(e.gates, true);
        this.sendWave(r);
        break;
      }
    }
    for (let i = this.running.length - 1; i >= 0; i--) {
      const r = this.running[i]!;
      let alive = 0;
      for (const f of this.foes) if (f.encounter === r.enc.id && f.state !== 'dying') alive++;
      const more = r.wave < r.waves.length;
      if (more && alive <= 2) {
        r.delay += dt;
        if (r.delay > 0.8) {
          r.delay = 0;
          this.sendWave(r);
        }
      } else if (!more && alive === 0) {
        this.running.splice(i, 1);
        this.cleared.add(r.enc.id);
        if (r.enc.gates.length) this.setGates([...r.enc.gates], false);
        const at = this.level.rooms.find((x) => x.id === r.enc.room)?.centre ?? h;
        this.emit({ type: 'clear', encounter: r.enc.id, at: { ...at } });
      }
    }
    const r = this.running.find((x) => x.enc.gates.length) ?? this.running[this.running.length - 1];
    if (!r) this.encounter = null;
    else if (this.encounter?.id !== r.enc.id || this.encounter.wave !== r.wave) {
      this.encounter = { id: r.enc.id, wave: r.wave, of: r.waves.length };
    }
  }

  private stepPlaces(): void {
    const h = this.hero;
    for (const room of this.level.rooms) {
      if (this.roomsSeen.has(room.id)) continue;
      const q = room.rect;
      if (h.at.x < q.x0 || h.at.x > q.x1 || h.at.z < q.z0 || h.at.z > q.z1) continue;
      this.roomsSeen.add(room.id);
      this.emit({ type: 'room', room });
    }
    for (const c of this.level.chests) {
      if (!this.openChests.has(c.id) && Math.hypot(c.at.x - h.at.x, c.at.z - h.at.z) <= 1.6) this.openChest(c);
    }
    for (const l of this.level.lamps) {
      if (this.litLamps.has(l.id) || Math.hypot(l.at.x - h.at.x, l.at.z - h.at.z) > 2.2) continue;
      this.litLamps.add(l.id);
      this.checkpoint = { ...h.at };
      this.heal(h.maxHp * 0.3, 'magic');
      h.darts = Math.max(h.darts, 12);
      this.emit({ type: 'lamp', at: { ...l.at }, id: l.id });
    }
  }

  /** The quiver grows its darts back, pausing while you shoot. */
  private stepQuiver(dt: number): void {
    const h = this.hero;
    if (h.darts < this.lastDarts) this.dartRest = DART_REST;
    this.dartRest -= dt;
    if (h.darts >= h.maxDarts) h.dartRefill = 0;
    else if (this.dartRest <= 0 && (h.dartRefill += dt / dartTime(this.upgrades)) >= 1) {
      h.dartRefill = 0;
      h.darts++;
    }
    this.lastDarts = h.darts;
  }

  private openChest(c: Chest): void {
    this.openChests.add(c.id);
    this.emit({ type: 'chest', at: { ...c.at }, id: c.id, tier: c.tier });
    // Loot lands in front of the lid so it isn't hidden inside the box.
    const at = { x: c.at.x + Math.sin(c.facing) * 0.8, z: c.at.z + Math.cos(c.facing) * 0.8 };
    this.spill(at, 'darts', 8);
    if (c.tier === 'grand') {
      this.dropItem(at, { atLeastRare: true, luck: 0.4 });
      for (let i = 0; i < 3; i++) this.spill(at, 'cinder', 10);
    } else {
      this.spill(at, 'cinder', 10 + Math.floor(this.random() * 10));
      if (this.random() < 0.6) this.dropItem(at);
    }
  }

  // ---------- Step ----------

  step(dt: number, controls: Controls): void {
    this.time += dt;
    const h = this.hero;
    h.hurt = Math.max(0, h.hurt - dt);
    h.invulnerable = Math.max(0, h.invulnerable - dt);
    if (this.over === 'lost') return;

    // The victory flourish gives way to the player, and runs out by itself.
    if (h.state === 'victory' && !this.over) {
      const asked = Math.hypot(controls.move.x, controls.move.z) > 0.1 || controls.attack || controls.shoot || controls.dodge;
      if (h.time >= FLOURISH || (asked && h.time >= FLOURISH_HELD)) {
        h.state = 'idle';
        h.time = 0;
        this.motor.reset();
      }
    }

    if (h.state === 'dead') {
      h.time += dt;
      this.deadFor += dt;
      if (this.deadFor >= 2) {
        if (h.lives > 0) this.respawn();
        else {
          this.over = 'lost';
          this.emit({ type: 'end', won: false });
        }
      }
    } else if (h.state === 'victory') {
      h.time += dt;
    } else {
      if (controls.keepsake >= 0) useKeepsake(this, controls.keepsake as 0 | 1 | 2, controls);
      this.motor.step(this, dt, controls);
      if (this.flaskLeft > 0) {
        this.flaskLeft -= dt;
        h.hp = Math.min(h.maxHp, h.hp + (h.maxHp * FLASK.fraction * dt) / FLASK.time);
      }
    }

    h.flaskCooldown = Math.max(0, h.flaskCooldown - dt);
    if (h.state !== 'dead') this.stepQuiver(dt);
    for (const k of h.keepsakes) k.cooldown = Math.max(0, k.cooldown - dt);
    for (let i = h.buffs.length - 1; i >= 0; i--) {
      const b = h.buffs[i]!;
      b.left -= dt;
      if (b.left <= 0) h.buffs.splice(i, 1);
    }
    if (this.streakLeft > 0 && (this.streakLeft -= dt) <= 0) this.streak = 0;
    if (this.foes.length) this.sinceDrop += dt;

    this.stepFoes(dt);
    this.stepAllies(dt);
    this.stepShots(dt);
    this.stepZones(dt);
    for (const b of this.bursts.splice(0)) this.blast(b.at, 2.2, b.damage, 6, 'fire');
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i]!;
      t.t += dt;
      if (t.t >= t.time) this.telegraphs.splice(i, 1);
    }
    this.stepPickups(dt);
    if (this.won && !this.wayOut && (this.wayOutIn -= dt) <= 0) this.openWayOut();
    if (this.hero.state !== 'dead' && this.hero.state !== 'victory') {
      if (!this.won) this.stepEncounters(dt);
      this.stepPlaces();
    }
  }
}
