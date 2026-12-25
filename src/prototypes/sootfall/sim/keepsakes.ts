/** The ten keepsakes: active trinkets on a cooldown, some paid for with glow. */
import type { Controls, KeepsakeDef, KeepsakeId, Vec } from '../types';
import type { Game } from './game';
import { FOES } from './foes';
import { angleTo } from './hero';
import { ITEMS } from './items';

export function useKeepsake(g: Game, slot: 0 | 1 | 2, c: Controls): void {
  const h = g.hero;
  const item = g.loadout.keepsakes[slot];
  const timer = h.keepsakes[slot]!;
  if (!item) return;
  const def = ITEMS[item.def] as KeepsakeDef;
  if (timer.cooldown > 0) return g.emit({ type: 'denied', why: `${def.name} is not ready` });
  if (h.glow < def.glow) return g.emit({ type: 'denied', why: 'Not enough glow' });
  h.glow -= def.glow;
  timer.cooldown = timer.time = def.cooldown * Math.max(0.4, 1 - g.mods.haste);
  if (h.state !== 'dodge') {
    h.state = 'cast';
    h.phase = null;
    h.time = 0;
  }
  if (c.aim) h.facing = angleTo(h.at, c.aim);
  EFFECTS[def.id](g, c);
  g.emit({ type: 'keepsake', id: def.id, at: { ...h.at }, facing: h.facing });
}

const near = (g: Game, at: Vec, radius: number) =>
  g.foes.filter((f) => f.state !== 'dying' && !f.mem.away && Math.hypot(f.at.x - at.x, f.at.z - at.z) <= radius + f.radius);

/** Where an aimed keepsake lands: the mouse, else the best foe, else ahead. */
function point(g: Game, c: Controls, range: number): Vec {
  const h = g.hero;
  const p = c.aim ?? g.motor.target(g, range, h.facing, true)?.at;
  if (!p) return { x: h.at.x + Math.sin(h.facing) * 4, z: h.at.z + Math.cos(h.facing) * 4 };
  const d = Math.hypot(p.x - h.at.x, p.z - h.at.z);
  const k = d > range ? range / d : 1;
  return { x: h.at.x + (p.x - h.at.x) * k, z: h.at.z + (p.z - h.at.z) * k };
}

const buff = (g: Game, id: KeepsakeId, time: number) => {
  const b = g.hero.buffs.find((x) => x.id === id);
  if (b) b.left = b.time = time;
  else g.hero.buffs.push({ id, left: time, time });
};

const EFFECTS: Record<KeepsakeId, (g: Game, c: Controls) => void> = {
  cork: (g) => g.blast(g.hero.at, 3, g.weaponDamage() * 1.2, 13, 'dust'),
  musicbox: (g) => {
    for (const f of near(g, g.hero.at, 6)) g.stun(f, !!FOES[f.id].boss ? 1 : 3);
    g.emit({ type: 'blast', at: { ...g.hero.at }, radius: 6, tone: 'glow' });
  },
  bottlecap: (g) => buff(g, 'bottlecap', 3),
  snowglobe: (g) => {
    g.addZone('frost', g.hero.at, 4, 5);
    g.emit({ type: 'blast', at: { ...g.hero.at }, radius: 4, tone: 'frost' });
  },
  firecracker: (g, c) => g.heroLob('ember', point(g, c, 9), 0.55, 2.8, g.weaponDamage() * 3.5),
  beetlejar: (g) => {
    g.allies.length = 0;
    g.allies.push({ uid: g.uid(), at: { ...g.hero.at }, facing: g.hero.facing, left: 12, time: 12, kind: 'beetle', swing: 0 });
  },
  feather: (g) => {
    g.hero.dodgeCharges = g.hero.maxDodgeCharges;
    buff(g, 'feather', 4);
  },
  magnet: (g, c) => {
    const to = point(g, c, 4);
    for (const f of near(g, to, 7)) {
      if (!!FOES[f.id].boss) continue;
      g.stun(f, 0.9);
      // Impulse sized so the decaying knockback lands them on the spot.
      f.mem.kx = (to.x - f.at.x) * 8;
      f.mem.kz = (to.z - f.at.z) * 8;
    }
    g.emit({ type: 'blast', at: { ...to }, radius: 1.5, tone: 'glow' });
  },
  teabag: (g) => g.addZone('tea', g.hero.at, 2.5, 6),
  mirror: (g) => buff(g, 'mirror', 6),
};
