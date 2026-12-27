/**
 * All sound is synthesised here; there are no files. Bells, pickups and stings share the music's five notes. See audio/:
 * dsp (samples), shapes and bank* (what things sound like, and how loud), mixer (the graph), score (music), air (weather).
 */
import { ITEMS } from './data/items';
import { T, type BossId, type NpcId, type SetId, type ThingKind, type WeaponId } from './ids';
import type { Anim, GameEvent, ShotKind, State, ZoneKind } from './types';
import { Air } from './audio/air';
import { FLESH } from './audio/bank-foes';
import { rand } from './audio/dsp';
import { Mixer, type Play } from './audio/mixer';
import { note } from './audio/scale';
import { Score } from './audio/score';

export type UiKind = 'hover' | 'press' | 'open' | 'close' | 'deny' | 'move' | 'tab' | 'coin' | 'on' | 'off';
type Family = 'earth' | 'grass' | 'snow' | 'sand' | 'stone' | 'metal' | 'glass' | 'wood' | 'bamboo' | 'clay' | 'web';
type At = (name: string, where: { x: number; y: number } | null, o?: Play, vary?: number, hidden?: boolean) => void;
const TILE: Record<number, Family> = {
  [T.dirt]: 'earth', [T.grass]: 'grass', [T.snow]: 'snow', [T.stone]: 'stone', [T.clay]: 'earth', [T.sand]: 'sand', [T.loess]: 'earth', [T.sandstone]: 'stone', [T.silkstone]: 'stone', [T.web]: 'web',
  [T.basalt]: 'stone', [T.temple]: 'clay', [T.bronze]: 'metal', [T.sunore]: 'metal', [T.jade]: 'glass', [T.ember]: 'metal', [T.planks]: 'wood', [T.bamboo]: 'bamboo', [T.brick]: 'clay', [T.rooftile]: 'clay',
  [T.platform]: 'wood', [T.ice]: 'glass', [T.bone]: 'bamboo', [T.glowcap]: 'glass', [T.bedrock]: 'stone',
};
/** Pick blow, tile gone, footstep. */
const SOUND_OF: Record<Family, readonly [string, string, string]> = {
  earth: ['chip_earth', 'break_earth', 'step_earth'], grass: ['chip_earth', 'break_earth', 'step_grass'], snow: ['chip_snow', 'break_snow', 'step_snow'], sand: ['chip_sand', 'break_sand', 'step_sand'],
  stone: ['chip_stone', 'break_stone', 'step_stone'], metal: ['chip_metal', 'break_ore', 'step_stone'], glass: ['chip_glass', 'break_glass', 'step_ice'], wood: ['chip_wood', 'break_wood', 'step_wood'],
  bamboo: ['chip_bamboo', 'break_wood', 'step_wood'], clay: ['chip_clay', 'break_clay', 'step_stone'], web: ['chip_web', 'break_web', 'step_web'],
};
const family = (tile: number): Family => TILE[tile] ?? 'earth';
/** Heavier rock sounds lower. */
const DEEP: Partial<Record<number, number>> = { [T.basalt]: 0.78, [T.silkstone]: 0.9, [T.sandstone]: 1.08, [T.loess]: 0.9, [T.clay]: 0.92, [T.ember]: 0.8, [T.sunore]: 1.12, [T.ice]: 1.2, [T.temple]: 0.85 };
const THING_HIT: Partial<Record<ThingKind, string>> = { bamboo: 'chip_bamboo', pot: 'chip_clay', kiln: 'chip_clay', statue: 'chip_stone', altar: 'chip_stone', shrine: 'chip_stone', peach: 'chip_stone', anvil: 'chip_metal', brazier: 'chip_metal', bell: 'bellknock', cocoon: 'chip_web', geode: 'chip_glass', banner: 'chip_web' };
const THING_BREAK: Partial<Record<ThingKind, string>> = { tree: 'treefall', deadtree: 'treefall', bamboo: 'bamboofall', pot: 'potsmash', kiln: 'potsmash', statue: 'break_stone', peach: 'break_glass', anvil: 'break_ore', brazier: 'break_ore', bell: 'bellknock', cocoon: 'cocoon', geode: 'break_glass', torch: 'break_wood', lantern: 'break_wood', banner: 'break_web' };
/** A second voice under the swing, for staves with something to say. */
const EXTRA: Partial<Record<WeaponId, string>> = { almsrattle: 'w_rattle', whistlereed: 'w_reed', centipede: 'w_chain', kilnpoker: 'w_fire', dragonspine: 'w_fire', thunderhead: 'w_thunder', silkspindle: 'w_silk', lotuslantern: 'w_silk', sandglass: 'w_chain' };
const PLATE: readonly (SetId | undefined)[] = ['bellman', 'tombox', 'loesslion', 'mantis', 'hundredrung', 'glazeguard', 'emberheir'];
const SHOT: Record<ShotKind, readonly [fired: string, landed: string]> = {
  windcutter: ['shot_wind', 'land_soft'], petal: ['zone_bloom', 'land_soft'], spark: ['shot_spark', 'land_soft'], arrow: ['shot_arrow', 'land_arrow'], emberling: ['shot_fire', 'land_fire'], webspit: ['shot_web', 'break_web'], dust: ['shot_dust', 'land_soft'], coal: ['shot_fire', 'land_fire'],
  bellwave: ['shot_wave', 'land_soft'], gavel: ['shot_gavel', 'land_hard'], sandblade: ['shot_wind', 'break_sand'], needle: ['shot_needle', 'land_arrow'], drip: ['shot_fire', 'land_fire'], shard: ['shot_shard', 'land_hard'], peachpit: ['shot_gavel', 'land_hard'],
};
const ZONE: Record<ZoneKind, string> = { fire: 'zone_fire', firering: 'zone_fire', shock: 'zone_shock', twister: 'zone_wind', web: 'break_web', bloom: 'zone_bloom', thread: 'zone_thread', pillar: 'zone_pillar', sandcloud: 'zone_wind' };
/** The shape of a blow in its warning: slow heavy things growl lower. */
const PITCH: Partial<Record<Anim, number>> = { slam: 0.84, smash: 0.84, roar: 0.78, charge: 0.9, spin: 1.06, bite: 1.12, dive: 1.18, leap: 1.1, cast: 1.15, shoot: 1.15, throw: 1.1, thrust: 1.08 };
/** Seconds a syllable. */
const TALK: Record<NpcId, number> = { keeper: 0.2, pedlar: 0.095, smith: 0.135, brewer: 0.12, tailor: 0.21 };
const HOME: Record<State['biome'], number> = { grove: 5, snow: 8, dunes: 7, roots: 3, loess: 6, silk: 9, kiln: 4 };
/** Made first, so the opening minutes never wait. */
const WARM = `step_grass step_earth step_stone jump land chip_earth break_earth chip_stone break_stone swing0 swing1 swing2 hit0 hit1 hit2 on_flesh pickup will dodge hurt kill perfect focus1 focus2 focus3 chip_bamboo bamboofall
  chip_wood treefall break_wood crit chargeready swing3 stab plant spin sip heal tough clank place place_wood place_thing light equip_cloth equip_weapon craft_wood craft goal goalnew fresh0 fresh1 full tell_frog die_frog tell_rat die_rat
  tell_crow die_crow syl_keeper chip_metal break_ore chestopen potsmash step_wood hurtbig blast dying dusk dawn killelite`.split(/\s+/);
const NEAR: Record<State['biome'], string> = {
  grove: 'tell_wolf die_wolf tell_lantern die_lantern', snow: 'step_snow chip_snow break_snow step_ice tell_wolf die_wolf', dunes: 'step_sand chip_sand break_sand', roots: 'tell_bat die_bat chip_glass break_glass',
  loess: 'shot_arrow land_arrow tell_archer die_archer tell_worm die_worm tell_ox die_ox on_bone', silk: 'tell_spider die_spider tell_moth die_moth tell_mantis die_mantis shot_web on_shell break_web chip_web cocoon', kiln: 'tell_imp die_imp tell_golem die_golem shot_fire land_fire crack on_clay',
};

export class Sound {
  /** Built on first start; public so tests can count voices. */ mix: Mixer | null = null;
  private score: Score | null = null; private air: Air | null = null;
  private hum: { low: OscillatorNode; high: OscillatorNode; gain: GainNode } | null = null; private humming = false;
  private on = true; private paused = false; private quietUntil = 0; private place: State['biome'] | null = null;
  private heat = 0; private focus = 0; private heart = 0; private wet: 0 | 1 | 2 = 0;
  private streak = 0; private streakAt = -9; private coins = 0; private coinsAt = -9;
  private speech: { npc: NpcId; left: number; all: number; next: number; pan: number; gain: number } | null = null; private readonly talked = new Set<NpcId>(); private saidAt = -9;

  /** The factory lets a test render through an OfflineAudioContext. */
  constructor(private readonly make: () => BaseAudioContext = () => new AudioContext()) {}

  /** Call from a press: browsers, iOS above all, only let sound start there. Safe to call again. */
  start(): void {
    if (!this.mix) {
      const ctx = this.make(), mix = (this.mix = new Mixer(ctx));
      this.score = new Score(mix); this.air = new Air(mix); mix.master.gain.value = this.on ? 1 : 0;
      const gain = new GainNode(ctx, { gain: 0 }), low = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 110 }), high = new OscillatorNode(ctx, { frequency: 440 }), tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900 });
      low.connect(tone); high.connect(tone); tone.connect(gain).connect(mix.bus.sfx); low.start(); high.start(); this.hum = { low, high, gain };
      // iOS unlocks on a source started inside the press.
      const blip = new AudioBufferSourceNode(ctx, { buffer: ctx.createBuffer(1, 1, ctx.sampleRate) }); blip.connect(ctx.destination); blip.start();
      mix.want(...WARM);
    }
    this.wake();
  }
  private wake(): void {
    const ctx = this.mix?.ctx;
    // 'interrupted' is what iOS leaves behind after a call or a switch of apps.
    if (typeof AudioContext !== 'undefined' && ctx instanceof AudioContext && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {});
  }
  setOn(on: boolean): void { this.on = on; if (!this.mix) return; this.mix.master.gain.setTargetAtTime(on ? 1 : 0, this.mix.ctx.currentTime, 0.03); if (on) this.wake(); }
  /** Menus: crafting and equipping still sound, the music steps back. A hidden page stops altogether. */
  setPaused(paused: boolean): void {
    this.paused = paused; const mix = this.mix; if (!mix) return;
    const now = mix.ctx.currentTime;
    mix.bus.music.gain.setTargetAtTime(paused ? 0.45 : 1, now, 0.2); mix.bus.amb.gain.setTargetAtTime(paused ? 0.5 : 1, now, 0.2);
    this.hum!.gain.gain.setTargetAtTime(0, now, 0.03); this.humming = false;
    if (paused && typeof document !== 'undefined' && document.hidden && typeof AudioContext !== 'undefined' && mix.ctx instanceof AudioContext) void mix.ctx.suspend().catch(() => {}); else this.wake();
  }
  close(): void {
    if (!this.mix) return;
    this.air!.close(); this.hum!.low.stop(); this.hum!.high.stop(); this.mix.close();
    this.mix = this.score = this.air = this.hum = this.speech = this.place = null; this.quietUntil = this.heat = this.focus = 0; this.streakAt = this.coinsAt = this.saidAt = -9; this.talked.clear();
  }
  ui(kind: UiKind): void { if (!this.mix) return; this.wake(); this.mix.play(`ui_${kind}`, { bus: 'ui', rate: rand(0.97, 1.03) }); }

  /** Someone mumbles `text`, for about as long as it takes to read the first line. */
  say(npc: NpcId, text: string, pan = 0, gain = 1): void {
    if (!this.mix) return;
    const n = Math.max(3, Math.min(npc === 'pedlar' ? 20 : 13, Math.round(text.length / 5)));
    this.speech = { npc, left: n, all: n, next: 0, pan, gain }; this.saidAt = this.mix.ctx.currentTime; this.mix.want(`syl_${npc}`);
  }
  private speak(dt: number): void {
    const s = this.speech; if (!s || (s.next -= dt) > 0) return;
    // Everyone here is tired: lines start with some effort and run down.
    const k = 1 - s.left / s.all;
    this.mix!.play(`syl_${s.npc}`, { rank: 4, pan: s.pan, gain: s.gain * (1 - k * 0.35), rate: (1.08 - k * 0.16) * rand(0.95, 1.06), wet: s.npc === 'tailor' ? 0.6 : 0.05, gap: 0.02 });
    s.next = TALK[s.npc] * rand(0.85, 1.15) * (1 + k * 0.3) + (Math.random() < 0.13 ? 0.22 : 0);
    if (--s.left <= 0) this.speech = null;
  }

  handle(events: readonly GameEvent[], state: State): void { if (this.mix) for (const e of events) this.event(e, state); }

  private event(e: GameEvent, s: State): void {
    const mix = this.mix!, now = mix.ctx.currentTime, h = s.hero;
    /** Play at a place in the world, with a little pitch variety. `hidden`: rock between here and there takes some away. */
    const at: At = (name, w, o = {}, vary = 0.05, hidden = false) => {
      let pan = 0, gain = o.gain ?? 1;
      if (w) {
        const dx = w.x - h.x, d = Math.hypot(dx, w.y - h.y); if (d > 55) return;
        pan = Math.max(-0.75, Math.min(0.75, dx / 20)); gain /= 1 + Math.max(0, d - 7) * 0.11;
        if (hidden && d < 40 && !s.world.sees(h.x, h.y + 1.5, w.x, w.y + 0.8)) gain *= 0.5;
      }
      mix.play(name, { ...o, pan, gain, rate: (o.rate ?? 1) * rand(1 - vary, 1 + vary) });
    };
    switch (e.type) {
      // ---- moving
      case 'step': at(SOUND_OF[family(e.tile)][2], e, { rank: 0, gain: 0.9 }, 0.09); break;
      case 'jump': at(e.air ? 'airjump' : 'jump', e, { rank: 1 }, 0.06); break;
      case 'land':
        if (e.speed > 22) at('landhard', e, { rank: 4, gain: Math.min(1, e.speed / 32) });
        else { at('land', e, { rank: 1, gain: 0.4 + e.speed / 32 }); at(SOUND_OF[family(e.tile)][2], e, { rank: 0, gain: 1.3 }); }
        break;
      case 'dodge': at('dodge', e, { rank: 4 }, 0.07); if (e.perfect) { at('perfect', e, { rank: 8, wet: 0.35 }, 0); mix.duck(0.35, 0.5, 0.5); } break;
      case 'swing': this.swing(e, s, at); break;
      case 'chargeready': at('chargeready', null, { rank: 5, rate: note(10 + Math.max(0, e.points - 1) * 2) / note(10) }, 0); break;
      case 'focus': { const n = Math.floor(e.points + 0.001); if (n > this.focus && n > 0) at(`focus${Math.min(3, n)}`, null, { rank: 5, wet: 0.12 }, 0); this.focus = n; break; }

      // ---- digging
      case 'chip': {
        if (e.tough) { at('tough', e, { rank: 3, gap: 0.09 }, 0.03); break; }
        const f = family(e.tile), k = 1 - Math.max(0, Math.min(1, e.left)), deep = DEEP[e.tile] ?? 1;
        // Ore climbs the scale as it gives; other rock only tightens a little.
        if (f === 'metal' || f === 'glass') at(SOUND_OF[f][0], e, { rank: 2, rate: (deep * note(10 + Math.floor(k * 4.99))) / note(10) }, 0.004); else at(SOUND_OF[f][0], e, { rank: 2, rate: deep * (0.96 + k * 0.14) });
        break;
      }
      case 'break': { const f = family(e.tile), ore = f === 'metal'; at(SOUND_OF[f][1], e, { rank: ore ? 5 : 3, rate: DEEP[e.tile] ?? 1, gap: 0.045 }, ore ? 0.004 : 0.07); break; }
      case 'wallbreak': at(e.wall === 7 || e.wall === 8 ? 'break_wood' : e.wall === 1 || e.wall === 3 ? 'break_earth' : 'break_stone', e, { rank: 2, gain: 0.55, rate: 0.88 }); break;
      case 'place': {
        if (e.thing) { at(e.thing === 'torch' || e.thing === 'lantern' || e.thing === 'brazier' ? 'light' : 'place_thing', e, { rank: 3 }); break; }
        const f = e.tile === null ? 'wood' : family(e.tile); at(f === 'wood' || f === 'bamboo' ? 'place_wood' : 'place', e, { rank: 2, rate: f === 'stone' || f === 'clay' ? 1.12 : 1 }); break;
      }
      case 'thinghit': at(THING_HIT[e.thing] ?? 'chip_wood', e, { rank: 3, rate: e.thing === 'tree' ? 0.82 : 1, gain: 1.15 }); break;
      case 'thingbreak': at(THING_BREAK[e.thing] ?? 'woodbreak', e, { rank: 5, rate: e.thing === 'deadtree' ? 1.15 : 1 }); break;
      case 'open': at(e.thing === 'chest' ? (e.open ? 'chestopen' : 'chestshut') : e.open ? 'dooropen' : 'doorshut', e, { rank: 4 }); break;

      // ---- fighting
      case 'hit': {
        this.heat = Math.min(1, this.heat + 0.14 + e.power * 0.2);
        const big = e.how === 'heavy' || e.power > 0.62;
        if (e.how === 'burn' || e.how === 'zone' || e.how === 'thorn') at(e.how === 'burn' ? 'a_crackle' : 'on_flesh', e, { rank: 1, gain: 1.5, gap: 0.12 });
        else {
          at(big ? 'hit2' : e.power > 0.3 ? 'hit1' : 'hit0', e, { rank: big ? 7 : 5, rate: 1.05 - e.power * 0.12 }, 0.06); at(`on_${FLESH[e.kind]}`, e, { rank: 3, delay: 0.008 }, 0.08);
          if (big) mix.duck(0.6, 0.14);
        }
        if (e.crit) at('crit', e, { rank: 6 }, 0.03);
        break;
      }
      case 'clank': at('clank', e, { rank: 6 }); break;
      case 'crack': at('crack', e, { rank: 8, wet: 0.15 }); mix.duck(0.35, 0.4); break;
      case 'kill':
        // 'boss beaten' has the moment to itself.
        if (e.boss) { this.quietUntil = now + 8; mix.hush('music', 0.15); break; }
        at(e.elite ? 'killelite' : 'kill', e, { rank: 6, rate: e.kind === 'spiderling' || e.kind === 'bat' ? 1.25 : e.kind === 'ox' || e.kind === 'golem' ? 0.8 : 1 }, 0.07);
        at(`die_${e.kind}`, e, { rank: 6, delay: 0.02, rate: e.elite ? 0.78 : 1 }, 0.07);
        if (e.elite) mix.duck(0.4, 0.4);
        break;
      case 'tell': at(`tell_${e.kind}`, e, { rank: 6, rate: (PITCH[e.anim] ?? 1) * this.build(e.foe, s) }, 0.03, true); break;
      case 'notice': at(`tell_${e.kind}`, e, { rank: 2, gain: 0.5, rate: 1.16 * this.build(e.foe, s), gap: 0.4 }, 0.06, true); break;
      case 'hurt': { this.heat = Math.min(1, this.heat + 0.4); const big = e.power > 0.55; at(big ? 'hurtbig' : 'hurt', null, { rank: 8 }); mix.duck(big ? 0.25 : 0.5, big ? 0.6 : 0.3); break; }
      case 'heal': if (e.amount >= 4) at('heal', null, { rank: 3, gap: 0.8 }, 0); break;
      case 'shoot': at(SHOT[e.shot][0], e, { rank: 3, rate: e.shot === 'peachpit' ? 0.8 : 1 }, 0.07); break;
      case 'impact': at(SHOT[e.shot][1], e, { rank: 2 }, 0.08); break;
      case 'blast': at('blast', e, { rank: 7, gain: 0.6 + e.power * 0.4, rate: 1.15 - Math.min(0.4, e.r * 0.06), wet: 0.15 }); mix.duck(0.4, 0.4); break;
      case 'zone': at(ZONE[e.kind], e, { rank: 3, gap: 0.08 }); break;
      case 'power': at(e.power, e, { rank: 8, wet: 0.2 }, 0.01); mix.duck(0.5, 0.35); break;
      case 'sip': at('sip', null, { rank: 5 }); break;

      // ---- things
      case 'pickup': {
        const i = ITEMS[e.stack.id], gear = i && (i.kind === 'weapon' || i.kind === 'armour' || i.kind === 'pick' || i.kind === 'curio' || i.kind === 'gourd' || i.kind === 'summon');
        if (i && (gear || (e.fresh && i.rarity > 0))) {
          const r = gear ? i.rarity : Math.min(1, i.rarity); at(`fresh${r}`, null, { rank: r > 2 ? 8 : 6, gain: e.fresh ? 1 : 0.6, wet: 0.2, gap: 0.3 }, 0);
          if (r > 2 && e.fresh) mix.duck(0.3, 1.2, 0.8);
          break;
        }
        this.streak = now - this.streakAt < 1 ? Math.min(10, this.streak + 1) : 0; this.streakAt = now;
        at('pickup', null, { rank: 2, rate: note(10 + this.streak) / note(10), gain: 1 - this.streak * 0.03, gap: 0.05 }, 0.003);
        break;
      }
      case 'will': this.coins = now - this.coinsAt < 0.9 ? Math.min(5, this.coins + 1) : 0; this.coinsAt = now; at('will', null, { rank: 1, rate: note(10 + this.coins) / note(10), gain: Math.min(1.2, 0.8 + e.amount * 0.01), gap: 0.06 }, 0.003); break;
      case 'full': at('full', null, { rank: 4, gap: 1.5 }); break;
      case 'craft': {
        const id = e.stack.id, i = ITEMS[id], k = i?.kind;
        at(k === 'armour' ? (PLATE.includes(i.set) ? 'craft' : 'craft_cloth') : k === 'use' || k === 'gourd' || k === 'summon' ? 'craft_brew' : k === 'pick' || k === 'weapon' || id === 'anvil' || id.endsWith('bar') ? 'craft' : 'craft_wood', null, { rank: 6 });
        if (i && i.rarity > 1) at(`fresh${i.rarity}`, null, { rank: 6, delay: 0.42, gain: 0.7, wet: 0.2 }, 0);
        break;
      }
      case 'equip': at(e.part === 'weapon' || e.part === 'pick' ? 'equip_weapon' : PLATE.includes(ITEMS[e.id]?.set) ? 'equip_metal' : 'equip_cloth', null, { rank: 5 }); break;
      case 'set': at('set', null, { rank: 7, delay: 0.16, rate: e.pieces > 2 ? 1 : 0.891, wet: 0.2 }, 0); break;
      case 'denied': mix.play('ui_deny', { bus: 'ui', gap: 0.3 }); break;
      case 'learn': at('learn', null, { rank: 8, wet: 0.35 }, 0); mix.duck(0.2, 2, 1); break;
      case 'relicoffer': at('m_bell', null, { rank: 6, wet: 0.4 }, 0); break;
      case 'relic': at('relic', null, { rank: 8, wet: 0.35 }, 0); mix.duck(0.2, 2, 1); break;

      // ---- occasions
      case 'boss': this.occasion(e.boss, e.stage); break;
      case 'biome': [0, 2, 3].forEach((d, i) => mix.play(`qin_${HOME[e.biome] + d}`, { bus: 'music', delay: 0.3 + i * 0.5, rank: 7, wet: 0.5, gain: 0.9 })); mix.play('m_bell', { bus: 'music', delay: 1.8, rank: 7, wet: 0.5, gain: 0.7 }); break;
      case 'dusk': mix.play(e.red ? 'duskred' : 'dusk', { rank: 8, wet: 0.4 }); mix.duck(0.4, 2.2, 1); mix.want('duskred'); break;
      case 'dawn': mix.play('dawn', { rank: 7, wet: 0.45, pan: -0.4 }); break;
      case 'arrive': mix.play('arrive', { rank: 7, wet: 0.15 }); mix.want(`syl_${e.npc}`); break;
      case 'housed': mix.play('housed', { rank: 7, wet: 0.15 }); break;
      case 'say': { const n = s.npcs.find((p) => p.id === e.npc), dx = n ? n.x - h.x : 0; this.say(e.npc, e.text, Math.max(-0.6, Math.min(0.6, dx / 20)), 1 / (1 + Math.max(0, Math.abs(dx) - 6) * 0.15)); break; }
      case 'goal': mix.play(e.done ? 'goal' : 'goalnew', { rank: 7, wet: 0.2, delay: e.done ? 0.1 : 0.9 }); break;
      case 'death': mix.hush('music', 0.2); mix.play('dying', { rank: 9, wet: 0.35 }); mix.duck(0.12, 2, 1.2); this.quietUntil = now + 4; this.focus = 0; break;
      case 'respawn': mix.play('respawn', { rank: 7, wet: 0.35 }); this.quietUntil = now + 3; this.heat = 0; break;
      case 'won': mix.hush('music', 0.3); mix.play('won', { rank: 10, wet: 0.4, delay: 0.5 }); mix.duck(0.1, 6, 3); this.quietUntil = now + 14; break;
    }
  }

  private occasion(boss: BossId, stage: Extract<GameEvent, { type: 'boss' }>['stage']): void {
    const mix = this.mix!, now = mix.ctx.currentTime;
    if (stage !== 'beaten' && stage !== 'left') mix.want(`enter_${boss}`, `tell_${boss}`, ...Score.needs(boss));
    if (stage === 'coming') { mix.play('dusk', { rank: 7, gain: 0.7 }); this.quietUntil = Math.max(this.quietUntil, now + 1); }
    else if (stage === 'enter') { mix.hush('music', 0.2); mix.play(`enter_${boss}`, { rank: 9, wet: 0.3 }); mix.duck(0.15, 1.8, 0.7); this.quietUntil = now + 1.9; }
    else if (stage === 'shift') { mix.play(`enter_${boss}`, { rank: 9, wet: 0.3, rate: 0.86, gain: 0.85 }); mix.duck(0.2, 1.4, 0.6); mix.want(`die_${boss}`); }
    else if (stage === 'beaten') { mix.hush('music', 0.15); mix.play(`die_${boss}`, { rank: 9, wet: 0.35 }); mix.play('relic', { rank: 8, delay: 3.2, wet: 0.3 }); mix.duck(0.15, 3, 2); this.quietUntil = now + 9; }
    else { mix.hush('music', 0.6); mix.play('m_gong', { rank: 7, wet: 0.4, rate: 0.8 }); this.quietUntil = now + 5; }
  }
  /** Bigger ones sound bigger. */
  private build(id: number, s: State): number { for (const f of s.foes) if (f.id === id) return f.elite ? 0.76 : f.boss && f.phase > 1 ? 0.94 : 1; return 1; }

  private swing(e: Extract<GameEvent, { type: 'swing' }>, s: State, at: At): void {
    const heavy = e.anim === 'smash' || e.anim === 'thrust' || e.anim === 'pillar' || e.anim === 'slam';
    if (e.anim === 'dig') { at('swing0', e, { rank: 0, gain: 0.5, rate: 1.15 }, 0.08); return; }
    if (e.anim === 'cast' || e.anim === 'roar' || e.anim === 'place' || e.anim === 'guard' || e.anim === 'shoot' || e.anim === 'throw') return;
    if (typeof e.who === 'number') {
      const tall = s.foes.find((f) => f.id === e.who)?.h ?? 1, big = tall > 2.4;
      at(big ? 'swing3' : heavy ? 'swing2' : 'swing1', e, { rank: 2, rate: tall > 4 ? 0.75 : big ? 0.95 : 1.05, gain: 0.9 }, 0.07, true);
      if (big && e.anim === 'slam') at('zone_shock', e, { rank: 4, gain: 0.7 }, 0.05, true);
      return;
    }
    // Slow staves are heavy staves.
    const id = e.weapon ?? s.hero.look.weapon, rate = ITEMS[id]?.weapon?.rate ?? 2.6, size = rate > 3.1 ? 0 : rate > 2.3 ? 1 : rate > 1.6 ? 2 : 3, gain = e.who === 'double' ? 0.45 : 1;
    if (e.anim === 'spin') at('spin', e, { rank: 3, gain, rate: 1.1 - size * 0.08 });
    else if (e.anim === 'thrust') { at('stab', e, { rank: 4, gain, rate: 1.08 - size * 0.06 }); at('swing1', e, { rank: 2, gain }); }
    else if (e.anim === 'pillar') at('plant', e, { rank: 5, gain });
    else at(`swing${Math.min(3, size + (heavy ? 2 : 0))}`, e, { rank: heavy ? 4 : 2, gain, rate: (e.anim === 'slashB' ? 1.07 : e.anim === 'slashC' ? 0.94 : 1) * (heavy ? 1 - e.charge * 0.1 : 1) }, 0.06);
    const extra = EXTRA[id]; if (extra && e.who === 'hero') at(extra, e, { rank: 1, delay: 0.03, gain: heavy ? 1.3 : 0.9 }, 0.07);
  }

  /** Once a frame, paused or not. */
  update(state: State, dt: number): void {
    const mix = this.mix; if (!mix) return;
    const now = mix.ctx.currentTime, h = state.hero, play = !this.paused && state.mode === 'play';
    mix.tick(); this.speak(dt);
    if (state.biome !== this.place) { this.place = state.biome; mix.want(...NEAR[state.biome].split(' ')); }
    if (!this.paused) this.heat = Math.max(0, this.heat - dt * 0.13);

    // The staff hums as it takes the charge, and shakes a little once it's full.
    const a = h.action, charge = play && h.state === 'heavy' && a && a.phase === 'windup' && a.charge > 0.04 ? a.charge : 0, hum = this.hum!;
    if (charge || this.humming) {
      hum.gain.gain.setTargetAtTime(charge ? 0.012 + charge * 0.028 : 0, now, charge ? 0.05 : 0.025);
      const f = note(-5) * 2 * (1 + charge * 0.5) * (charge > 0.98 ? 1 + Math.sin(now * 40) * 0.012 : 1);
      hum.low.frequency.setTargetAtTime(f, now, 0.03); hum.high.frequency.setTargetAtTime(f * 3.01, now, 0.03); this.humming = charge > 0;
    }
    if (h.inLiquid !== this.wet) { if (play) mix.play(h.inLiquid === 2 ? 'sizzle' : 'splash', { rank: 3, gain: h.inLiquid ? Math.min(1, 0.4 + Math.abs(h.vy) / 25) : 0.35, rate: h.inLiquid ? 1 : 1.3 }); this.wet = h.inLiquid; }
    if (play && h.health > 0 && h.health < h.maxHealth * 0.25) { this.heart -= dt; if (this.heart <= 0) { this.heart = 0.62 + (h.health / h.maxHealth) * 1.6; mix.play('heart', { rank: 5 }); } } else this.heart = 0;
    for (const n of state.npcs) {
      if (n.talking === this.talked.has(n.id)) continue;
      if (!n.talking) { this.talked.delete(n.id); if (this.speech?.npc === n.id) this.speech.left = 1; continue; }
      this.talked.add(n.id); if (now - this.saidAt > 0.5) this.say(n.id, 'Some small talk, about this long.');
    }

    let boss: BossId | null = null, phase = 1;
    if (state.boss !== null) for (const f of state.foes) if (f.id === state.boss && f.state !== 'dying' && f.state !== 'intro') { boss = f.kind as BossId; phase = f.phase; }
    this.air!.update(state, dt, state.mode === 'dead' ? 0.4 : 1);
    this.score!.update({ biome: state.biome, night: state.night, boss, phase, heat: this.heat, silent: state.mode !== 'play' || now < this.quietUntil }, dt);
  }
}
