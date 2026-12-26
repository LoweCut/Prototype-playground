/** Sky dome, the one enormous thing in each sky, light, fog and water, all cross-faded as the hero climbs. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AreaId } from '../../types';
import { clock, type Kit } from './kit';

interface Mood {
  top: number; horizon: number; near: number; far: number;
  hemiSky: number; hemiGround: number; hemi: number; sun: number; power: number; from: [number, number, number];
  /** The disc in the sky: colour, angular radius, direction. */
  disc: number; size: number; at: [number, number, number];
  shape: number;
}
const MOODS: Record<AreaId, Mood> = {
  grove: { top: 0x7e9a96, horizon: 0xc3d1be, near: 10, far: 70, hemiSky: 0xdcebe0, hemiGround: 0x4f5a42, hemi: 2.1, sun: 0xeef2da, power: 1.2, from: [-0.5, 1, -0.3], disc: 0xe9eedc, size: 0.12, at: [0.25, 0.42, 1], shape: 0x55736e },
  stairs: { top: 0x8fa3c4, horizon: 0xdce3ee, near: 14, far: 100, hemiSky: 0xdfe6f4, hemiGround: 0x6a6f8a, hemi: 1.9, sun: 0xffffff, power: 0.9, from: [0.7, 0.9, -0.4], disc: 0xf6f7fb, size: 0.07, at: [-0.55, 0.5, 1], shape: 0x6c789a },
  temple: { top: 0x241a36, horizon: 0x8a4f5c, near: 12, far: 80, hemiSky: 0xb98a9c, hemiGround: 0x3a2a30, hemi: 1.8, sun: 0xff9a55, power: 2.0, from: [0.2, 0.45, 1], disc: 0xff7a2f, size: 0.19, at: [-0.15, 0.13, 1], shape: 0x3b2438 },
  lake: { top: 0x0b0d1a, horizon: 0x2b3354, near: 30, far: 190, hemiSky: 0x9aa6d4, hemiGround: 0x1d2034, hemi: 1.6, sun: 0xf3ead2, power: 1.5, from: [0.15, 0.6, 1], disc: 0xf3ead2, size: 0.2, at: [0.12, 0.36, 1], shape: 0x151a30 },
};
/** The lake as the bell brings the morning back. */
const DAWN = { top: 0x46548c, horizon: 0xf2ac86, disc: 0xfff2cc, sun: 0xffc9a0, hemiSky: 0xffdcc4, hemiGround: 0x4a3c58, hemi: 2.1, power: 2.0 };
const ORDER: AreaId[] = ['grove', 'stairs', 'temple', 'lake'];
/** Where one mood hands over to the next, along z (the path only ever goes up z). */
const BORDERS = [163, 276, 402], SOFT = 16;

export function weights(z: number, out: number[]): void {
  const step = (edge: number): number => { const k = Math.min(1, Math.max(0, (z - edge + SOFT) / (SOFT * 2))); return k * k * (3 - 2 * k); };
  const a = step(BORDERS[0]!), b = step(BORDERS[1]!), c = step(BORDERS[2]!);
  out[0] = 1 - a; out[1] = a - b; out[2] = b - c; out[3] = c;
}

const DOME_VERT = 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }';
const DISC = `
  vec3 sky(vec3 d) {
    float up = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.02, 0.55, up), 0.8));
    float a = acos(clamp(dot(d, uAt), -1.0, 1.0));
    c = mix(c, uDisc, 0.22 * (1.0 - smoothstep(uSize, uSize * 2.6, a)));
    float face = 0.93 + 0.07 * step(0.5, fract(sin(dot(floor(d.xy * 60.0), vec2(12.9, 78.2))) * 437.5));
    return mix(c, uDisc * face, 1.0 - smoothstep(uSize - 0.003, uSize + 0.003, a));
  }`;

export class Sky {
  readonly group = new THREE.Group();
  private hemi = new THREE.HemisphereLight();
  private sun = new THREE.DirectionalLight();
  private fog = new THREE.Fog(0xffffff, 10, 60);
  private uniforms = { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uDisc: { value: new THREE.Color() }, uAt: { value: new THREE.Vector3() }, uSize: { value: 0.1 } };
  private shapes: { root: THREE.Group; material: THREE.MeshBasicMaterial; area: number }[] = [];
  private water: THREE.Mesh[] = [];
  private w = [1, 0, 0, 0];
  private a = new THREE.Color();
  private dir = new THREE.Vector3();
  /** Current fog far, for culling. */
  far = 60;

  constructor(kit: Kit, scene: THREE.Scene) {
    scene.fog = this.fog;
    this.sun.target.position.set(0, 0, 0);
    this.group.add(this.hemi, this.sun, this.sun.target);
    const dome = new THREE.Mesh(
      kit.own(new THREE.SphereGeometry(100, 20, 12)),
      kit.own(new THREE.ShaderMaterial({
        uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: DOME_VERT,
        fragmentShader: `uniform vec3 uTop, uHorizon, uDisc, uAt; uniform float uSize; varying vec3 vDir; ${DISC}
          void main() { gl_FragColor = vec4(sky(normalize(vDir)), 1.0);
          #include <colorspace_fragment>
          }`,
      })),
    );
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    this.group.add(dome);
    this.landmarks(kit);
    this.waters(kit);
  }

  private shape(kit: Kit, area: number, parts: THREE.BufferGeometry[], scale = 1, lift = 0): THREE.Group {
    const plain = parts.map((p) => { const g = p.index ? p.toNonIndexed() : p.clone(); p.dispose(); g.deleteAttribute('uv'); return g; });
    const merged = kit.own(mergeGeometries(plain));
    for (const g of plain) g.dispose();
    merged.scale(1, scale, 1).translate(0, lift, 0);
    // Vertex colours: the foot dissolves into the fog colour (white here means "shape colour").
    const p = merged.getAttribute('position');
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const k = Math.min(1, Math.max(0, p.getY(i) / 90));
      colors.fill(k, i * 3, i * 3 + 3);
    }
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = kit.own(new THREE.MeshBasicMaterial({ fog: false, transparent: true, side: THREE.DoubleSide }));
    const horizon = this.uniforms.uHorizon;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHorizon = horizon;
      shader.vertexShader = `varying float vUp;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = color.r;')}`;
      shader.fragmentShader = `uniform vec3 uHorizon; varying float vUp;\n${shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uHorizon, diffuse, 0.25 + 0.75 * vUp);')}`;
    };
    material.vertexColors = true;
    const mesh = new THREE.Mesh(merged, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -9;
    const root = new THREE.Group();
    root.add(mesh);
    this.group.add(root);
    this.shapes.push({ root, material, area });
    return root;
  }

  /** Positions are relative to the hero: these never get nearer. */
  private landmarks(kit: Kit): void {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateZ(rz).rotateY(ry).translate(x, y, z);
    const cyl = (t: number, b: number, h: number, n: number, x: number, y: number, z: number): THREE.BufferGeometry => new THREE.CylinderGeometry(t, b, h, n).translate(x, y, z);
    const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, 0.5).translate(x, y, z);

    // Grove: a pagoda taller than anything has a right to be.
    const pagoda: THREE.BufferGeometry[] = [];
    let y = -30;
    for (let i = 0; i < 7; i++) {
      const w = 40 - i * 4;
      pagoda.push(cyl(w * 0.42, w * 0.42, 15, 8, -24, y + 7.5, 280), cyl(w * 0.34, w * 0.78, 4.5, 8, -24, y + 17, 280));
      y += 19;
    }
    pagoda.push(cyl(0.4, 2.2, 26, 6, -24, y + 13, 280), ball(4, -24, y + 8, 280));
    this.shape(kit, 0, pagoda, 1.3, 8);

    // Stairs: a stone head as big as a hill, eyes shut, and a doorway standing in the sky.
    const hx = 45, hz = 270;
    this.shape(kit, 1, [
      ball(46, hx, 34, hz + 8, 0.86, 1.12), ball(20, hx, 90, hz + 8), ball(9, hx, 112, hz + 8),
      box(5, 30, 4, hx - 3, 30, hz - 18), box(22, 3, 4, hx - 17, 44, hz - 18, 0, 0.1), box(22, 3, 4, hx + 14, 44, hz - 18, 0, -0.1), box(20, 3, 4, hx - 2, 9, hz - 18),
      box(8, 44, 5, hx - 44, 26, hz), box(8, 44, 5, hx + 44, 26, hz), box(96, 14, 10, hx, -16, hz),
      box(9, 80, 9, -116, 50, 270), box(9, 80, 9, -78, 50, 270), box(56, 10, 10, -97, 94, 270),
    ], 1.25, 26);

    // Temple: the black ridge of roofs and broken columns in front of the ember sun.
    const ridge: THREE.BufferGeometry[] = [box(700, 40, 4, 0, -26, 300)];
    for (const [x, w, h] of [[-150, 26, 44], [-112, 9, 66], [-78, 40, 22], [-30, 8, 34], [34, 34, 18], [66, 10, 58], [108, 46, 30], [160, 14, 70]] as const) {
      ridge.push(box(w, h, 4, x, h / 2 - 8, 300));
      if (w > 20) ridge.push(box(w * 1.5, 4, 4, x, h - 6, 300), box(w * 1.1, 4, 4, x, h + 3, 300), box(w * 0.5, 7, 4, x, h - 1, 300));
      else ridge.push(box(w * 1.8, 4, 4, x, h - 8, 300, 0, 0.18));
    }
    this.shape(kit, 2, ridge, 1.3, 6);

    // Lake: clocks and bells hung on threads from nowhere.
    const hung: THREE.BufferGeometry[] = [];
    const clockAt = (x: number, yy: number, z: number, r: number, hour: number): void => {
      hung.push(new THREE.RingGeometry(r * 0.84, r, 20).translate(x, yy, z), new THREE.RingGeometry(0.01, r * 0.08, 8).translate(x, yy, z));
      for (let i = 0; i < 12; i++) hung.push(box(r * 0.05, r * 0.14, 0.2, 0, r * 0.7, 0).rotateZ((i * Math.PI) / 6).translate(x, yy, z));
      for (const [len, turn] of [[0.45, hour], [0.68, hour * 5.3]] as const) hung.push(box(r * 0.07, r * len, 0.2, 0, (r * len) / 2, 0).rotateZ(turn).translate(x, yy, z));
      hung.push(box(0.35, 200, 0.2, x, yy + r + 100, z));
    };
    const bellAt = (x: number, yy: number, z: number, s: number): void => {
      hung.push(cyl(s * 0.55, s * 0.8, s * 1.4, 10, x, yy, z), ball(s * 0.55, x, yy + s * 0.7, z), cyl(s * 0.95, s * 0.95, s * 0.14, 10, x, yy - s * 0.72, z), box(0.35, 200, 0.2, x, yy + s + 100, z));
    };
    clockAt(-78, 66, 190, 17, 1.1); clockAt(-128, 34, 200, 9, 3.9); clockAt(100, 80, 210, 13, 5.2); clockAt(58, 38, 230, 6, 2.2);
    bellAt(-42, 40, 220, 7); bellAt(76, 46, 180, 10); bellAt(128, 30, 190, 6);
    for (const [x, w, h] of [[-190, 80, 16], [-110, 60, 9], [130, 90, 22], [200, 60, 12]] as const) hung.push(new THREE.ConeGeometry(w / 2, h, 5).translate(x, h / 2 - 4, 280));
    this.shape(kit, 3, hung);
  }

  private waters(kit: Kit): void {
    const make = (y: number, deep: number, mirror: number): void => {
      const material = kit.own(new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, uDeep: { value: new THREE.Color(deep) }, uMirror: { value: mirror }, uClock: clock, uNear: { value: 0 }, uFar: { value: 1 }, uShow: { value: 1 } }, transparent: true,
        vertexShader: 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform vec3 uTop, uHorizon, uDisc, uAt, uDeep; uniform float uSize, uMirror, uClock, uNear, uFar, uShow; varying vec3 vWorld; ${DISC}
          void main() {
            vec3 v = vWorld - cameraPosition;
            float dist = length(v);
            vec3 d = v / dist;
            vec3 r = vec3(d.x, -d.y, d.z);
            float ripple = sin(vWorld.z * 2.1 + uClock * 0.9 + sin(vWorld.x * 0.7)) * sin(vWorld.x * 1.3 - uClock * 0.6);
            float band = sin(vWorld.z * 4.3 + uClock * 1.4 + sin(vWorld.x * 2.3));
            r.y += ripple * 0.02 + band * 0.014;
            r.x += sin(vWorld.z * 2.9 + uClock) * 0.022;
            float fres = uMirror * (0.3 + 0.55 * pow(1.0 - clamp(-d.y, 0.0, 1.0), 3.0));
            vec3 c = mix(uDeep, sky(normalize(r)), fres);
            c = mix(c, uHorizon, smoothstep(uNear, uFar, dist));
            gl_FragColor = vec4(c, uShow);
            #include <colorspace_fragment>
          }`,
      }));
      const mesh = new THREE.Mesh(kit.own(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2)), material);
      mesh.position.y = y;
      mesh.frustumCulled = false;
      this.water.push(mesh);
      this.group.add(mesh);
    };
    make(-1.3, 0x24332c, 0.7);
    // Below the Abbot's floor (42), or it floods the arena.
    make(41.4, 0x04050b, 1);
  }

  update(hero: { x: number; y: number; z: number }, dawn = 0): void {
    const w = this.w;
    weights(hero.z, w);
    const u = this.uniforms;
    u.uTop.value.setRGB(0, 0, 0); u.uHorizon.value.setRGB(0, 0, 0); u.uDisc.value.setRGB(0, 0, 0);
    this.hemi.color.setRGB(0, 0, 0); this.hemi.groundColor.setRGB(0, 0, 0); this.sun.color.setRGB(0, 0, 0);
    let near = 0, far = 0, hemi = 0, power = 0, size = 0;
    const at = u.uAt.value.set(0, 0, 0), from = this.dir.set(0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const k = w[i]!;
      if (!k) continue;
      const m = MOODS[ORDER[i]!];
      const mix = (into: THREE.Color, hex: number): void => { this.a.set(hex); into.r += this.a.r * k; into.g += this.a.g * k; into.b += this.a.b * k; };
      mix(u.uTop.value, m.top); mix(u.uHorizon.value, m.horizon); mix(u.uDisc.value, m.disc);
      mix(this.hemi.color, m.hemiSky); mix(this.hemi.groundColor, m.hemiGround); mix(this.sun.color, m.sun);
      near += m.near * k; far += m.far * k; hemi += m.hemi * k; power += m.power * k; size += m.size * k;
      at.x += m.at[0] * k; at.y += m.at[1] * k; at.z += m.at[2] * k;
      from.x += m.from[0] * k; from.y += m.from[1] * k; from.z += m.from[2] * k;
    }
    at.normalize();
    u.uSize.value = size;
    if (dawn > 0) {
      const k = dawn * dawn * (3 - 2 * dawn);
      const warm = (into: THREE.Color, hex: number): void => void into.lerp(this.a.set(hex), k);
      warm(u.uTop.value, DAWN.top); warm(u.uHorizon.value, DAWN.horizon); warm(u.uDisc.value, DAWN.disc);
      warm(this.sun.color, DAWN.sun); warm(this.hemi.color, DAWN.hemiSky); warm(this.hemi.groundColor, DAWN.hemiGround);
      hemi += (DAWN.hemi - hemi) * k;
      power += (DAWN.power - power) * k;
    }
    this.fog.color.copy(u.uHorizon.value);
    this.fog.near = near;
    this.fog.far = this.far = far;
    this.hemi.intensity = hemi;
    this.sun.intensity = power;
    this.sun.position.copy(from);
    for (const s of this.shapes) {
      const k = w[s.area]!;
      s.root.visible = k > 0.01;
      s.material.opacity = k;
      s.material.color.set(MOODS[ORDER[s.area]!].shape);
      s.root.position.set(hero.x, hero.y, hero.z);
    }
    // Stars of one plane each: only where their area shows.
    const [grove, lake] = this.water as [THREE.Mesh, THREE.Mesh];
    grove.visible = w[0]! > 0 && hero.z < 185;
    // It comes up out of the dusk past the Abbot's gate.
    const show = THREE.MathUtils.smoothstep(hero.z, 382, 400);
    lake.visible = show > 0;
    (lake.material as THREE.ShaderMaterial).uniforms.uShow!.value = show;
    for (const mesh of this.water) {
      const m = mesh.material as THREE.ShaderMaterial;
      m.uniforms.uNear!.value = near;
      m.uniforms.uFar!.value = far * 1.25;
      mesh.position.x = hero.x;
      mesh.position.z = hero.z;
    }
  }
}
