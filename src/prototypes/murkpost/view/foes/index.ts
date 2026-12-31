/** The foes: procedural models and their animations. */
import * as THREE from 'three';
import type { FoeAnim, FoeId, FoeModel } from '../../types';
import { Kit, ramp, fall, bump, sin, type Build } from './kit';
import { frost } from './frost';
import { mildew } from './mildew';
import { kiln } from './kiln';

const BUILD: Record<FoeId, Build> = { ...frost, ...mildew, ...kiln };
const FLASH = 0.09, GONE = 1.15;

export function createFoe(id: FoeId): FoeModel {
  const kit = new Kit();
  const group = new THREE.Group(), mover = new THREE.Group(), turn = new THREE.Group(), body = new THREE.Group();
  group.add(mover);
  mover.add(turn);
  turn.add(body);
  turn.rotation.y = 0.42; // three-quarter: the face comes round towards the camera
  const spec = BUILD[id](kit, body);
  // stand on the floor: lift anything whose boots or blade dip under it
  group.updateMatrixWorld(true);
  turn.position.y = Math.max(0, -new THREE.Box3().setFromObject(group).min.y);
  const rest = kit.nodes.map((n) => ({ n, p: n.position.clone(), r: n.rotation.clone(), s: n.scale.clone(), v: n.visible }));
  const meshes: { mesh: THREE.Mesh; material: THREE.Material | THREE.Material[] }[] = [];
  group.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push({ mesh: o, material: o.material }); });
  const flash = kit.own(0xffffff, 'plain', { glow: 1 });

  let anim: FoeAnim = 'idle', t = 0, clock = Math.random() * 7, flashing = false;
  const drop = spec.arrive !== 'scuttle';

  function restore() {
    for (const { n, p, r, s, v } of rest) { n.position.copy(p); n.rotation.copy(r); n.scale.copy(s); n.visible = v; }
    for (const m of meshes) m.mesh.material = m.material;
    mover.position.set(0, 0, 0);
    mover.rotation.set(0, 0, 0);
    mover.scale.set(1, 1, 1);
    flashing = false;
  }
  const length = (a: FoeAnim) => ({ idle: Infinity, attack: spec.attack.end, guard: 0.75, spell: 0.9, hurt: 0.45, die: GONE, arrive: 0.7 })[a];

  function pose() {
    restore();
    if (anim !== 'die') spec.idle(clock);
    if (anim === 'attack') {
      const { wind: w, hit, end, reach } = spec.attack;
      const s = {
        t, after: t - hit,
        wind: ramp(t, 0, w) * (1 - ramp(t, w, w + (hit - w) * 0.6)),
        go: fall(t, w, hit) * (1 - ramp(t, hit + 0.14, end)),
      };
      mover.position.x = s.wind * 0.18 - s.go * reach;
      spec.attack.pose(s);
    } else if (anim === 'guard') {
      const k = ramp(t, 0, 0.14) * (1 - ramp(t, 0.55, 0.75));
      mover.scale.set(1 + 0.07 * k, 1 - 0.11 * k, 1 + 0.07 * k);
      mover.position.x = 0.1 * k;
      spec.guard?.(k);
    } else if (anim === 'spell') {
      const k = ramp(t, 0, 0.35) * (1 - ramp(t, 0.65, 0.9));
      mover.rotation.z = -0.12 * k;
      mover.position.y = 0.06 * k;
      mover.position.x = sin(t * 55) * 0.025 * k;
      spec.spell?.(k, t);
    } else if (anim === 'hurt') {
      const k = bump(Math.sqrt(t / 0.45), 0, 1);
      mover.position.x = 0.22 * k;
      mover.rotation.z = -0.14 * k;
      mover.scale.set(1 + 0.08 * k, 1 - 0.1 * k, 1 + 0.08 * k);
      if (t < FLASH) { flashing = true; for (const m of meshes) m.mesh.material = flash; }
    } else if (anim === 'die') {
      spec.die(Math.min(1, t / 0.75));
      if (t < FLASH) for (const m of meshes) m.mesh.material = flash;
      mover.scale.setScalar(Math.max(0.001, 1 - fall(t, 0.85, GONE)));
    } else if (anim === 'arrive') {
      if (drop) {
        mover.position.y = 2.6 * (1 - fall(t, 0, 0.36));
        const squash = bump(t, 0.36, 0.62);
        mover.scale.set(1 + 0.2 * squash, 1 - 0.26 * squash, 1 + 0.2 * squash);
      } else {
        const k = 1 - ramp(t, 0, 0.55);
        mover.position.x = 1.8 * k;
        mover.position.y = Math.abs(sin(t * 26)) * 0.09 * k;
        mover.rotation.z = 0.08 * k;
      }
    }
    if (flashing && t >= FLASH) flashing = false;
  }
  pose();

  return {
    group,
    height: spec.height,
    play(a) {
      anim = a;
      t = 0;
      pose();
      if (a === 'attack') return spec.attack.hit;
      return { idle: 0, guard: 0.14, spell: 0.45, hurt: 0.05, die: 0.6, arrive: drop ? 0.36 : 0.5 }[a];
    },
    update(dt) {
      clock += dt;
      t += dt;
      if (anim !== 'die' && t >= length(anim)) { anim = 'idle'; t = 0; }
      if (anim === 'die' && t > GONE) t = GONE;
      pose();
    },
    dispose() {
      restore();
      group.removeFromParent();
      kit.dispose();
    },
  };
}
