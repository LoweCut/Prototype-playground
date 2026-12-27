/** The stone monkey: running, jumping, climbing, dodging, being hit, and deciding what the buttons mean right now. */
import { ITEMS } from '../data/items';
import { MOVE } from '../data/tune';
import type { Hero, Input, State } from '../types';
import { bestPick, handPick, refresh, showPick, toBelt } from './bag';
import { hittable, hurtFoe } from './foes';
import { spillWill } from './loot';
import { approach, curio, deny, fits, forget, gainFocus, heal, mind, owns, SHOULDER, wears, type Mind } from './mind';
import { moveBody } from './physics';
import { castPower, stepBoulder } from './powers';
import { addZone } from './shots';
import { power, startHeavy, startLight, stepAction, stun } from './strikes';
import { doors, stepHands, stepPrompt, useHand } from './use';

const SIP_TIME = 0.55, STAMINA_BACK = 60;

export function newHero(): Hero {
  return {
    x: 0, y: 0, vx: 0, vy: 0, w: MOVE.heroW, h: MOVE.heroH, facing: 1, grounded: false, inLiquid: 0, inWeb: false,
    state: 'move', time: 0, length: Infinity, action: null, health: 100, maxHealth: 100, stamina: 100, maxStamina: 100,
    focus: 0, will: 0, sips: 3, maxSips: 3, sipWait: 0, invulnerable: 0, jumps: 0, fallFrom: 0, aim: 0, target: null, hand: -1,
    look: { head: null, body: null, legs: null, weapon: 'laundrypole', pick: 'pick0', gourd: 'gourd0' },
    stats: { defence: 0, maxHealth: 0, damage: 0, crit: 0.04, speed: 0, dig: 0, focus: 0, luck: 0, regen: 0 }, sets: {},
    powers: [null, null, null], known: [], cooldowns: { bind: 0, cloudstep: 0, firering: 0, hairs: 0, boulder: 0 }, relics: [], buffs: {}, flags: 0,
  };
}
const go = (h: Hero, state: Hero['state'], length = Infinity): void => { h.state = state; h.time = 0; h.length = length; h.action = null; };
export const airJumps = (s: State): number => (curio(s, 'cloudpuff') ? 1 : 0) + (wears(s, 'moth', 3) ? 1 : 0) + (owns(s, 'loomwing') ? 1 : 0);

export function stepHero(s: State, input: Input, dt: number): void {
  const h = s.hero, m = mind(h);
  if (h.state === 'dead') { h.vx = approach(h.vx, 0, 20 * dt); h.vy = Math.max(-20, h.vy - MOVE.gravity * dt); moveBody(s.world, h, dt); h.time += dt; h.target = null; return; }
  clocks(s, m, input, dt);
  if (s.mode !== 'play') return;
  h.aim = Math.atan2(input.aimY - h.y - SHOULDER, input.aimX - h.x);
  // choosing a slot yourself settles the hand: the dig shortcut won't take it back off you
  if (input.hotbar !== null) { h.hand = input.hotbar < 0 || input.hotbar === h.hand ? -1 : Math.min(7, input.hotbar); m.lent = null; }
  shortcut(s, m, input);
  handed(s, m, input);
  h.time += dt;
  if (h.state === 'boulder') {
    if (input.power !== null || input.dodgePressed) castPower(s, 0, input); else stepBoulder(s, dt, input);
    surroundings(s, m, dt);
    h.target = null;
    return;
  }
  decide(s, m, input);
  if (h.state === 'strike' || h.state === 'heavy') stepAction(s, dt, input);
  else if (h.state === 'dodge' || h.state === 'cast' || h.state === 'hurt' || h.state === 'sip') pose(s, m, dt);
  stepHands(s, input, dt);
  run(s, m, input, dt);
  surroundings(s, m, dt);
  doors(s, input);
  stepPrompt(s, input);
}

/** digHeld: the best pick into the hand for as long as it's held. */
function shortcut(s: State, m: Mind, input: Input): void {
  const h = s.hero;
  if (input.digHeld && !m.digWas) {
    const best = bestPick(s);
    if (best < 0) deny(s, "You've no pick to dig with");
    else { const was = h.hand, at = toBelt(s, best, was); if (at !== was) { m.lent = was; h.hand = at; } }
  } else if (!input.digHeld && m.lent !== null) { h.hand = m.lent; m.lent = null; }
  m.digWas = input.digHeld;
}
/** A strike held while digging must not turn into a swing (or a placed block) the moment the pick goes away. */
function handed(s: State, m: Mind, input: Input): void {
  const wields = handPick(s) !== null;
  if (!input.strikeHeld || input.strikePressed) m.strikeLock = false;
  else if (m.wielded && !wields) m.strikeLock = true;
  if (m.wielded && !wields && !input.strikePressed) m.strikeBuffer = 0;
  m.wielded = wields;
  showPick(s);
}

const down = (v: number, dt: number): number => (v > dt ? v - dt : 0);
function clocks(s: State, m: Mind, input: Input, dt: number): void {
  const h = s.hero;
  m.jumpBuffer = input.jumpPressed ? MOVE.buffer : down(m.jumpBuffer, dt);
  m.strikeBuffer = input.strikePressed ? 0.28 : down(m.strikeBuffer, dt);
  m.heavyBuffer = input.heavyPressed ? 0.25 : down(m.heavyBuffer, dt);
  m.dodgeBuffer = input.dodgePressed ? 0.15 : down(m.dodgeBuffer, dt);
  m.sipBuffer = input.sipPressed ? 0.3 : down(m.sipBuffer, dt);
  m.safe = down(m.safe, dt); m.sure = down(m.sure, dt); m.glaze = down(m.glaze, dt); m.death = down(m.death, dt);
  m.wallLock = down(m.wallLock, dt); m.dropping = down(m.dropping, dt); m.digPose = down(m.digPose, dt);
  m.comboLeft = down(m.comboLeft, dt); m.staminaWait = down(m.staminaWait, dt);
  h.invulnerable = down(h.invulnerable, dt);
  for (const k in h.cooldowns) { const p = k as keyof typeof h.cooldowns; h.cooldowns[p] = down(h.cooldowns[p], dt); }
  let changed = false;
  for (const k in h.buffs) {
    const b = k as keyof Hero['buffs'], left = down(h.buffs[b] ?? 0, dt);
    if (left > 0) { h.buffs[b] = left; continue; }
    delete h.buffs[b];
    if (b === 'flags') h.flags = 0;
    if (b === 'iron' || b === 'swift') changed = true;
  }
  if (changed) refresh(s);
  if (m.staminaWait <= 0 && h.state !== 'heavy') h.stamina = Math.min(h.maxStamina, h.stamina + STAMINA_BACK * (curio(s, 'windbell') ? 1.4 : 1) * dt);
  // the gourd fills itself, a sip at a time
  if (h.sips < h.maxSips) { h.sipWait -= dt; if (h.sipWait <= 0) { h.sips++; h.sipWait = h.sips < h.maxSips ? MOVE.sipWait : 0; } } else h.sipWait = 0;
  m.sinceHurt += dt;
  const mend = h.stats.regen + (m.sinceHurt > 5 ? 1.2 : 0);
  if (mend > 0 && h.health < h.maxHealth) h.health = Math.min(h.maxHealth, h.health + mend * dt);
  // fire and poison bite twice a second
  if (h.buffs.burn && (h.inLiquid === 1 || wears(s, 'rainkeeper', 3))) delete h.buffs.burn;
  if (h.buffs.burn || h.buffs.poison) {
    if ((m.ailment -= dt) <= 0) {
      m.ailment = 0.5;
      const loss = (h.buffs.burn ? (curio(s, 'waxseal') ? 1 : 3) : 0) + (h.buffs.poison ? 2 : 0);
      h.health -= loss; m.sinceHurt = 0;
      s.events.push({ type: 'hurt', x: h.x, y: h.y + 1.2, dx: 0, damage: loss, power: 0.05 });
      if (h.health <= 0) die(s);
    }
  } else m.ailment = 0;
}

/** Turns presses into actions. Dodging cancels nearly everything; striking waits its turn in the buffer. */
function decide(s: State, m: Mind, input: Input): void {
  const h = s.hero, a = h.action, busy = h.state === 'strike' || h.state === 'heavy';
  const loose = h.state === 'move' || h.state === 'climb' || h.state === 'dig' || h.state === 'place', ending = busy && a?.phase === 'recover';
  const cancels = loose || h.state === 'sip' || h.state === 'cast' || h.state === 'strike' || (h.state === 'heavy' && (ending || (a?.phase === 'windup' && a.anim !== 'slam')));
  if (m.dodgeBuffer > 0 && cancels && dodge(s, m, input)) return;
  if (input.power !== null && (loose || ending || h.state === 'strike')) { castPower(s, input.power, input); return; }
  if (m.sipBuffer > 0 && loose) {
    m.sipBuffer = 0;
    if (h.sips <= 0) deny(s, `The gourd is empty. A sip is back in ${Math.max(1, Math.ceil(h.sipWait))} s`);
    else if (h.health >= h.maxHealth) deny(s, "You aren't hurt");
    else { go(h, 'sip', SIP_TIME); m.sipped = false; return; }
  }
  if (m.heavyBuffer > 0 && (loose || ending) && startHeavy(s, input)) return;
  if (!loose) return;
  const holding = h.hand >= 0 ? s.bag.slots[h.hand] : null, kind = holding ? ITEMS[holding.id].kind : 'weapon';
  if (kind === 'pick' || kind === 'block' || kind === 'wall' || kind === 'thing') return;       // hands do the digging and placing, on hold
  if (kind === 'use' || kind === 'summon') { if (m.strikeBuffer > 0) { m.strikeBuffer = 0; useHand(s, h.hand); } return; }
  if (m.strikeBuffer > 0 || (input.strikeHeld && !m.strikeLock)) startLight(s, input);
}
function dodge(s: State, m: Mind, input: Input): boolean {
  const h = s.hero, cost = MOVE.dodgeStamina * (wears(s, 'dunewalker', 3) ? 0.5 : 1) * (owns(s, 'sandhat') ? 2 / 3 : 1);
  m.dodgeBuffer = 0;
  if (h.stamina < cost * 0.7) { deny(s, 'Out of breath'); return false; }
  h.stamina = Math.max(0, h.stamina - cost); m.staminaWait = 0.35;
  const dir: 1 | -1 = Math.abs(input.moveX) > 0.2 ? (input.moveX > 0 ? 1 : -1) : h.facing;
  go(h, 'dodge', MOVE.dodgeTime);
  h.facing = dir; m.dodgeDir = dir; m.safe = MOVE.dodgeSafe + (wears(s, 'bellman', 2) ? 0.1 : 0); m.perfect = false; m.climbing = 0; m.combo = 0; m.comboLeft = 0;
  h.vx = dir * MOVE.dodgeSpeed; if (!h.grounded) h.vy = Math.max(h.vy, 0);
  if (wears(s, 'mantis', 2)) m.sure = wears(s, 'mantis', 3) ? 2 : 1.5;
  if (wears(s, 'dunewalker', 2)) addZone(s, { kind: 'sandcloud', side: 'hero', x: h.x, y: h.y, r: 2.8, life: 2.6, damage: 0 });
  s.events.push({ type: 'dodge', x: h.x, y: h.y, dir, perfect: false });
  return true;
}
/** Dodging, drinking, casting, reeling: states that only run out. */
function pose(s: State, m: Mind, dt: number): void {
  const h = s.hero;
  if (h.action) h.action.k = Math.min(1, h.action.k + dt / h.action.duration);
  if (h.state === 'sip' && !m.sipped && h.time > SIP_TIME * 0.55) {
    m.sipped = true; h.sips--;
    if (h.sipWait <= 0) h.sipWait = MOVE.sipWait;
    s.events.push({ type: 'sip', x: h.x, y: h.y + 1.9 });
    heal(s, ITEMS[s.bag.gourd.id].heal ?? 35);
    if (owns(s, 'bellheart')) shove(s, 5.5, 14, 0.5);
  }
  if (h.time >= h.length) { if (h.state === 'dodge') h.vx = m.dodgeDir * MOVE.run * 1.05; go(h, 'move'); }
}
/** A ring that throws foes outwards. */
function shove(s: State, r: number, speed: number, seconds: number): void {
  const h = s.hero;
  s.events.push({ type: 'blast', x: h.x, y: h.y + 1.2, r, power: 0.5 });
  for (const f of s.foes) {
    if (f.boss || f.state === 'dying' || f.state === 'burrow' || Math.hypot(f.x - h.x, f.y - h.y) > r) continue;
    stun(f, seconds); f.vx = (Math.sign(f.x - h.x) || 1) * speed * Math.max(0.25, f.knock); f.vy = 8 * Math.max(0.25, f.knock);
  }
}

// ---------------------------------------------------------------- legs
function run(s: State, m: Mind, input: Input, dt: number): void {
  const h = s.hero, a = h.action, water = h.inLiquid !== 0, slam = a?.anim === 'slam' && a.phase !== 'recover';
  let top = MOVE.run * Math.max(0.5, 1 + h.stats.speed);
  if (h.buffs.slow) top *= 0.6;
  if (water) top *= h.inLiquid === 2 ? 0.4 : 0.7;
  if (h.state === 'strike') top *= a?.anim === 'spin' ? 0.95 : 0.82;
  else if (h.state === 'heavy') top *= a?.phase === 'windup' && !slam ? 0.45 : a?.anim === 'pillar' || a?.anim === 'slam' ? 0.8 : 0.3;
  else if (h.state === 'sip') top *= 0.5;
  /** 2 a glide, 1 a slow fall. */
  const drift = !h.grounded && input.jumpHeld && h.vy < 0 && !slam ? (wears(s, 'moth', 2) ? 2 : wears(s, 'rainkeeper', 2) ? 1 : 0) : 0;
  if (drift === 2) top *= 1.3;

  if (h.state === 'dodge') h.vx = m.dodgeDir * (MOVE.dodgeSpeed - (MOVE.dodgeSpeed - MOVE.run) * Math.min(1, (h.time / h.length) ** 2));
  else if (h.state === 'hurt' || m.wallLock > 0) h.vx = approach(h.vx, input.moveX * top, 14 * dt);
  else if (!(a?.anim === 'thrust' && a.phase === 'active')) {             // a thrust carries itself
    const want = input.moveX * top, braking = Math.abs(want) < Math.abs(h.vx) || want * h.vx < 0;
    const grip = h.grounded ? (braking ? MOVE.friction : MOVE.accel) : MOVE.airAccel * (Math.abs(input.moveX) < 0.1 ? 0.5 : 1);
    h.vx = approach(h.vx, want, grip * dt);
    if (Math.abs(input.moveX) > 0.15 && h.state === 'move') h.facing = input.moveX > 0 ? 1 : -1;
    else if (h.state === 'move' && input.precise && Math.abs(input.aimX - h.x) > 1.2 && Math.abs(h.vx) < 1) h.facing = input.aimX > h.x ? 1 : -1;
  }

  // -- jumping
  const held = h.state === 'dodge' || h.state === 'hurt' || slam || (h.state === 'heavy' && a?.phase === 'active');
  m.coyote = h.grounded ? MOVE.coyote : down(m.coyote, dt);
  if (h.grounded) { h.jumps = airJumps(s); m.rising = false; }
  if (m.jumpBuffer > 0 && !held) {
    if (h.grounded && input.moveY < -0.5 && thin(s)) { m.dropping = 0.16; m.jumpBuffer = 0; m.coyote = 0; }
    else if (m.climbing) { h.vy = MOVE.jump * 0.92; h.vx = -m.climbing * 11; h.facing = m.climbing > 0 ? -1 : 1; m.wallLock = 0.13; m.climbing = 0; if (h.state === 'climb') go(h, 'move'); leap(s, m, false); }
    else if (m.coyote > 0) { h.vy = MOVE.jump * (water ? 0.75 : h.inWeb ? 0.7 : 1); leap(s, m, false); }
    else if (water) { h.vy = Math.max(h.vy, 13); m.jumpBuffer = 0; s.events.push({ type: 'jump', x: h.x, y: h.y, air: true }); }
    else if (h.jumps > 0) { h.jumps--; h.vy = MOVE.jump * 0.88; leap(s, m, true); }
  }
  if (m.rising && !input.jumpHeld && h.vy > 0) { h.vy *= MOVE.jumpCut; m.rising = false; }
  if (h.vy <= 0) m.rising = false;

  // -- climbing and falling
  if (m.climbing && ((h.grounded && input.moveY <= 0 && input.moveX * m.climbing <= 0.2) || held || input.moveX * m.climbing < -0.3 || busy(h))) { m.climbing = 0; if (h.state === 'climb') go(h, 'move'); }
  if (m.climbing) {
    const way = input.moveY < -0.3 ? -1 : input.moveY > 0.3 || input.jumpHeld || input.moveX * m.climbing > 0.5 ? 1 : 0;
    h.vy = way * MOVE.climb; h.vx = m.climbing * 3; h.facing = m.climbing > 0 ? 1 : -1; h.fallFrom = h.y; h.jumps = airJumps(s);
    if (h.state === 'move') go(h, 'climb');
  } else if (slam) h.vy = a!.phase === 'active' ? -MOVE.maxFall - 4 : 0;
  else {
    let pull = MOVE.gravity, cap = MOVE.maxFall;
    if (water) { pull *= 0.32; cap = h.inLiquid === 2 ? 3 : 7; if (input.jumpHeld && h.vy < 4) h.vy = Math.min(4, h.vy + 60 * dt); }
    else if (Math.abs(h.vy) < 5 && input.jumpHeld) pull *= 0.6;      // hang a moment at the top
    if (h.state === 'dodge' && h.time < 0.18) pull *= 0.15;
    if (drift) { cap = drift === 2 ? 3.6 : 6; h.fallFrom = Math.min(h.fallFrom, h.y + 6); }
    else if (input.moveY < -0.5 && !water) { cap *= 1.15; pull *= 1.2; }
    // speed past the cap goes gradually, so opening the coat isn't a wall
    h.vy = h.vy - pull * dt < -cap ? Math.min(-cap, h.vy + (drift ? 110 : 200) * dt) : h.vy - pull * dt;
  }

  const was = h.grounded, oldY = h.y, speed = h.vx;
  const c = moveBody(s.world, h, dt, { drop: m.dropping > 0, stepUp: !m.climbing });
  if (!h.grounded && h.vy <= 0) standOnFrozen(s, oldY);

  const side = c.left ? -1 : c.right ? 1 : 0;
  if (!m.climbing && !h.grounded && !held && side && m.wallLock <= 0 && !busy(h) && input.moveX * side > 0.2 && h.vy < 9 && (curio(s, 'burrsole') || wears(s, 'hundredrung', 2))) m.climbing = side as 1 | -1;
  else if (m.climbing && !side) {
    if (h.vy > 0) { h.vy = 15; h.vx = m.climbing * 5; }              // over the top
    m.climbing = 0; if (h.state === 'climb') go(h, 'move');
  } else if (!m.climbing && !c.up && side && !h.grounded && h.vy > 0 && Math.abs(speed) > 3 && h.y - Math.floor(h.y) > 0.6 && fits(s, h.x + side * 0.3, Math.floor(h.y) + 1.01, h.w, h.h)) { h.y = Math.floor(h.y) + 1.01; h.vx = speed; }   // toes caught the edge: let it through

  // -- landing
  if (h.y > h.fallFrom || water || h.inWeb) h.fallFrom = h.y;
  if (!h.grounded) return;
  if (!was) {
    const drop = h.fallFrom - h.y;
    if (c.landed > 5 || drop > 1) s.events.push({ type: 'land', x: h.x, y: h.y, speed: Math.max(c.landed, 5), tile: c.tile });
    if (drop > MOVE.safeFall && !curio(s, 'sandvial') && !wears(s, 'rainkeeper', 3) && a?.anim !== 'slam') bruise(s, (drop - MOVE.safeFall) * MOVE.fallDamage);
    m.walked = 1;
  }
  h.fallFrom = h.y;
  m.walked += Math.abs(h.vx) * dt;
  if (m.walked > 2.1 && Math.abs(h.vx) > 1 && h.state !== 'dodge') { m.walked = 0; s.events.push({ type: 'step', x: h.x, y: h.y, tile: c.tile }); }
}
const busy = (h: Hero): boolean => h.state === 'strike' || h.state === 'heavy' || h.state === 'cast' || h.state === 'sip';
function leap(s: State, m: Mind, air: boolean): void {
  const h = s.hero;
  m.rising = true; m.jumpBuffer = 0; m.coyote = 0; h.grounded = false; h.fallFrom = h.y;
  s.events.push({ type: 'jump', x: h.x, y: h.y, air });
}
/** Standing on nothing but platforms? */
function thin(s: State): boolean {
  const h = s.hero, y = Math.floor(h.y - 0.05);
  let any = false;
  for (let x = Math.floor(h.x - h.w / 2 + 0.02); x <= Math.floor(h.x + h.w / 2 - 0.02); x++) { if (s.world.solid(x, y)) return false; any ||= s.world.platform(x, y); }
  return any;
}
function standOnFrozen(s: State, oldY: number): void {
  const h = s.hero;
  for (const f of s.foes) {
    if (f.bound <= 0 || Math.abs(f.x - h.x) > (f.w + h.w) / 2) continue;
    const top = f.y + f.h;
    if (oldY >= top - 0.05 && h.y <= top) { h.y = top; h.vy = 0; h.grounded = true; return; }
  }
}
/** Lava, being buried, and falling out of the world. */
function surroundings(s: State, m: Mind, dt: number): void {
  const h = s.hero;
  if (s.mode !== 'play') return;
  if (h.inLiquid === 2) { if ((m.lavaWait -= dt) <= 0) { m.lavaWait = 0.5; h.invulnerable = 0; m.safe = 0; hurtHero(s, 26, h.x, { fire: true, pierce: true }); } } else m.lavaWait = 0;
  if (h.state !== 'boulder' && h.state !== 'dead' && !fits(s, h.x, h.y + h.h * 0.1, h.w * 0.4, h.h * 0.8)) { h.y += 8 * dt; h.vy = Math.max(0, h.vy); h.fallFrom = h.y; }
  if (h.y < -3 || !Number.isFinite(h.x + h.y)) { h.x = s.world.spawn.x; h.y = s.world.spawn.y; h.vx = h.vy = 0; h.fallFrom = h.y; }
}

// ---------------------------------------------------------------- being hit
function bruise(s: State, amount: number): void {
  const h = s.hero, damage = Math.max(1, Math.round(amount));
  h.health -= damage; mind(h).sinceHurt = 0;
  s.events.push({ type: 'hurt', x: h.x, y: h.y, dx: 0, damage, power: Math.min(1, (damage / h.maxHealth) * 2) });
  if (h.health <= 0) die(s);
}
/** True only if it landed. */
export function hurtHero(s: State, damage: number, fromX: number, opts: { fire?: boolean; pierce?: boolean } = {}): boolean {
  const h = s.hero, m = mind(h);
  if (h.state === 'dead' || s.mode !== 'play') return false;
  if (m.safe > 0) {
    if (!m.perfect && !opts.pierce) {
      m.perfect = true;
      gainFocus(s, owns(s, 'bellears') ? 1 : 0.5);
      s.events.push({ type: 'dodge', x: h.x, y: h.y, dir: m.dodgeDir, perfect: true });
      h.stamina = Math.min(h.maxStamina, h.stamina + 14);
      if (wears(s, 'bellman', 3)) shove(s, 7, 9, 1.4);
    }
    return false;
  }
  if (h.invulnerable > 0) return false;
  if (!opts.pierce && wears(s, 'glazeguard', 2) && m.glaze <= 0) {
    const three = wears(s, 'glazeguard', 3);
    m.glaze = three ? 8 : 14; h.invulnerable = 0.5;
    s.events.push({ type: 'crack', foe: -1, x: h.x, y: h.y + 1.3 });
    if (three) {
      for (let i = s.foes.length - 1; i >= 0; i--) { const f = s.foes[i]; if (f && f.state !== 'dying' && f.state !== 'burrow' && Math.hypot(f.x - h.x, f.y - h.y) < 5 + f.w / 2) hurtFoe(s, f, { damage: power(s) * 1.2, dx: Math.sign(f.x - h.x) || 1, dy: 0.4, knock: 14, how: 'power', crit: false, heavy: true }); }
      s.events.push({ type: 'blast', x: h.x, y: h.y + 1.2, r: 5, power: 0.6 });
    }
    return false;
  }
  let hurt = damage * (0.85 + s.random() * 0.3) - (opts.pierce ? 0 : h.stats.defence * 0.5);
  if (opts.fire) { hurt *= curio(s, 'waxseal') ? 0.35 : 1; if (h.inLiquid !== 1 && !wears(s, 'rainkeeper', 3)) h.buffs.burn = Math.max(h.buffs.burn ?? 0, 2); }
  hurt = Math.max(1, Math.round(hurt));
  h.health -= hurt; m.sinceHurt = 0; h.invulnerable = MOVE.iframes;
  const dir = Math.sign(h.x - fromX) || -h.facing, big = hurt / h.maxHealth;
  s.events.push({ type: 'hurt', x: h.x, y: h.y + 1.3, dx: dir, damage: hurt, power: Math.min(1, 0.2 + big * 2) });
  if (curio(s, 'thornseed') && !opts.pierce) thorns(s, fromX);
  if (h.health <= 0 && owns(s, 'kilnglaze') && m.death <= 0) { h.health = 1; m.death = 120; h.invulnerable = 1.6; s.events.push({ type: 'crack', foe: -1, x: h.x, y: h.y + 1.3 }); }
  if (h.health <= 0) { h.vx = dir * 8; h.vy = 9; die(s); return true; }
  if (h.state === 'boulder' || wears(s, 'tombox', 2) || opts.pierce) return true;
  const slam = h.action?.anim === 'slam' || h.action?.anim === 'pillar';
  if (!slam) { h.vx = dir * (6 + Math.min(6, big * 24)); h.vy = Math.max(h.vy, h.grounded ? 7 : 4); h.grounded = false; }
  m.climbing = 0;
  // a scratch doesn't take the swing out of your hands
  if (!slam && ((big > 0.08 && h.state !== 'heavy') || big > 0.25)) go(h, 'hurt', 0.2);
  return true;
}
/** Whoever is close enough to have done it by hand. */
function thorns(s: State, fromX: number): void {
  const h = s.hero;
  let best = null, near = 3;
  for (const f of s.foes) { const d = Math.max(0, Math.abs(f.x - h.x) - f.w / 2) + Math.abs(f.x - fromX) * 0.3; if (hittable(f) && d < near && Math.abs(f.y - h.y) < 3 + f.h / 2) { near = d; best = f; } }
  if (best) hurtFoe(s, best, { damage: power(s) * 0.8, dx: Math.sign(best.x - h.x) || 1, dy: 0.3, knock: 8, how: 'thorn', crit: false, heavy: false });
}
function die(s: State): void {
  const h = s.hero, lost = Math.floor(h.will / 2);
  if (h.state === 'dead') return;
  h.w = MOVE.heroW; h.h = MOVE.heroH; h.health = 0; h.will -= lost;
  if (lost > 0) spillWill(s, lost, h.x, h.y + 1);
  go(h, 'dead'); h.buffs = {}; h.flags = 0; h.target = null; s.prompt = null;
  s.mode = 'dead'; s.modeTime = 0; s.tally.deaths++;
  s.events.push({ type: 'death', x: h.x, y: h.y, lost });
}
export function respawn(s: State): void {
  const h = s.hero, at = s.world.spawn;
  forget(h);
  h.x = at.x; h.y = at.y; h.vx = h.vy = 0; h.fallFrom = at.y;
  go(h, 'move'); h.health = h.maxHealth; h.stamina = h.maxStamina; h.sips = h.maxSips; h.sipWait = 0; h.focus = 0; h.invulnerable = 2; h.hand = -1;
  s.mode = 'play'; s.modeTime = 0; s.doubles.length = 0;
  for (const p of s.shots) if (p.side === 'foe') p.life = 0;
  for (const z of s.zones) if (z.side === 'foe') z.life = 0;
  s.foes = s.foes.filter((f) => f.boss || Math.hypot(f.x - at.x, f.y - at.y) > 16);
  refresh(s);
  s.events.push({ type: 'respawn', x: h.x, y: h.y });
}
