import * as THREE from 'three';
import type { Palette, Route } from './routes';
import type { Box, Ramp } from './sim';

const TILE = 6; // metres covered by one repeat of the concrete texture

export interface World {
  scene: THREE.Scene;
  /** Light the next counter's lamp and mark the earlier ones as stamped. */
  setStamped(count: number): void;
  update(camera: THREE.Camera, time: number, dt: number, still: boolean): void;
  dispose(): void;
}

/** Collects faces into one geometry, so a whole route is a handful of draw calls. */
class Mesher {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];

  /** Corners go anticlockwise seen from the front. */
  quad(corners: number[][], uvs: number[][], shade: number): void {
    const [a, b, c] = corners.map((p) => new THREE.Vector3(...(p as [number, number, number])));
    const n = b!.sub(a!).cross(c!.sub(a!)).normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.position.push(...corners[i]!);
      this.uv.push(...uvs[i]!);
      this.normal.push(n.x, n.y, n.z);
      this.color.push(shade, shade, shade);
    }
  }

  box({ x0, x1, y0, y1, z0, z1 }: Box, shade = 1, tile = TILE): void {
    const q = (corners: number[][], u: 0 | 2, v: 1 | 2) =>
      this.quad(corners, corners.map((p) => [p[u]! / tile, p[v]! / tile]), shade);
    q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 0, 1);
    q([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 0, 1);
    q([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 2, 1);
    q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 2, 1);
    q([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 2);
    q([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0, 2);
  }

  /** A solid block with a sloped top. */
  ramp({ x0, x1, z0, z1, axis, ya, yb }: Ramp, bottom: number, shade = 1): void {
    const h = (x: number, z: number) => ((axis === 'x' ? x === x0 : z === z0) ? ya : yb);
    const p = (x: number, z: number) => [x, h(x, z), z];
    const side = (xa: number, za: number, xb: number, zb: number) => {
      const corners = [[xa, bottom, za], [xb, bottom, zb], p(xb, zb), p(xa, za)];
      this.quad(corners, corners.map((c) => [(xa === xb ? c[2]! : c[0]!) / TILE, c[1]! / TILE]), shade);
    };
    side(x0, z1, x1, z1);
    side(x1, z0, x0, z0);
    side(x1, z1, x1, z0);
    side(x0, z0, x0, z1);
    const top = [p(x0, z1), p(x1, z1), p(x1, z0), p(x0, z0)];
    this.quad(top, top.map((c) => [c[0]! / TILE, c[2]! / TILE]), shade);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return geometry;
  }
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Board-marked concrete: plank grain, panel joints, tie holes and rain stains. */
function concreteTexture(random: () => number): THREE.CanvasTexture {
  const size = 1024;
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = '#d6d6d6';
    ctx.fillRect(0, 0, size, size);
    const board = 64;
    for (let y = 0; y < size; y += board) {
      const tone = 200 + random() * 28;
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.fillRect(0, y, size, board);
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = `rgba(${random() < 0.5 ? '60,60,60' : '255,255,255'},${random() * 0.07})`;
        ctx.fillRect(0, y + random() * board, size, 1 + random() * 2);
      }
      ctx.fillStyle = 'rgba(40,40,40,.28)';
      ctx.fillRect(0, y, size, 1.5);
    }
    for (let i = 0; i < 70; i++) {
      const x = random() * size;
      const y = random() * size;
      const r = 40 + random() * 150;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const blotch = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          blotch.addColorStop(0, `rgba(70,72,74,${0.05 + (i % 5) * 0.012})`);
          blotch.addColorStop(1, 'rgba(70,72,74,0)');
          ctx.fillStyle = blotch;
          ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
    }
    for (let i = 0; i < 45; i++) {
      const y = random() * size * 0.6;
      const length = 100 + random() * 300;
      const stain = ctx.createLinearGradient(0, y, 0, y + length);
      stain.addColorStop(0, `rgba(45,44,42,${0.05 + random() * 0.13})`);
      stain.addColorStop(1, 'rgba(45,44,42,0)');
      ctx.fillStyle = stain;
      ctx.fillRect(random() * size, y, 3 + random() * 14, length);
    }
    ctx.fillStyle = 'rgba(25,25,25,.5)';
    for (const at of [0, size / 2]) {
      ctx.fillRect(at, 0, 3, size);
      ctx.fillRect(0, at, size, 3);
    }
    for (const x of [90, 422, 602, 934]) {
      for (const y of [128, 384, 640, 896]) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, 7);
        ctx.fill();
      }
    }
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = `rgba(${random() < 0.6 ? '30,30,30' : '255,255,255'},${random() * 0.16})`;
      ctx.fillRect(random() * size, random() * size, 1 + random() * 1.5, 1 + random() * 1.5);
    }
  });
}

/** Rows of slit windows for the far towers. `lit` draws only the ones with lights on. */
function facadeTexture(random: () => number, lit: boolean): THREE.CanvasTexture {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = lit ? '#000' : '#cfcfcf';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
      if (!lit) {
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.fillRect(0, y * 32, 256, 4);
      }
      for (let x = 0; x < 16; x++) {
        const on = random() < 0.07;
        if (x % 8 === 7 || y % 4 === 3) continue; // blank piers and floors
        if (lit && !on) continue;
        ctx.fillStyle = lit ? '#ffd592' : '#6b6e70';
        ctx.fillRect(x * 16 + 5, y * 32 + 12, 6, 13);
      }
    }
  });
}

function textTexture(text: string, ink: string, paper: string | null, width: number, height: number): THREE.CanvasTexture {
  return canvasTexture(width, height, (ctx) => {
    if (paper) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const font = (size: number) => `800 ${size}px "Helvetica Neue", Arial, sans-serif`;
    ctx.font = font(height * 0.7);
    const fit = Math.min(1, (width * 0.92) / ctx.measureText(text).width);
    ctx.font = font(height * 0.7 * fit);
    ctx.fillText(text, width / 2, height / 2 + height * 0.03);
  });
}

function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Make fog thicken with depth, so the towers stand in a sea of it. */
function sinkIntoFog(material: THREE.Material, level: number): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fogLevel = { value: level };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvHeight = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;\nuniform float fogLevel;')
      .replace(
        '#include <fog_fragment>',
        `float mist = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
         float deep = 1.0 - smoothstep(fogLevel - 30.0, fogLevel, vHeight);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - (1.0 - mist) * (1.0 - deep));`,
      );
  };
}

export function createWorld(route: Route): World {
  const { palette } = route;
  const random = seeded(route.id.length * 977 + 88);
  const scene = new THREE.Scene();
  const fog = new THREE.Color(palette.fog);
  scene.background = fog;
  scene.fog = new THREE.FogExp2(palette.fog, palette.fogDensity);

  const bounds = new THREE.Box3();
  for (const b of [...route.boxes, ...route.ramps.map((r) => ({ ...r, y1: Math.max(r.ya, r.yb) }))]) {
    bounds.expandByPoint(new THREE.Vector3(b.x0, b.y1, b.z0));
    bounds.expandByPoint(new THREE.Vector3(b.x1, b.y1, b.z1));
  }
  const lowest = Math.min(...route.counters.map((c) => c.y));
  const fogLevel = lowest - 5;
  const centre = bounds.getCenter(new THREE.Vector3());

  // Light. Nothing that casts a shadow moves, so the shadow map is drawn once.
  scene.add(new THREE.HemisphereLight(palette.ambient, palette.concrete, palette.ambientPower));
  const sun = new THREE.DirectionalLight(palette.sun, palette.sunPower);
  const reach = bounds.getSize(new THREE.Vector3()).length() / 2 + 6;
  const toSun = new THREE.Vector3(-0.5, 0.75, 0.42).normalize();
  sun.position.copy(centre).addScaledVector(toSun, reach + 40);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 2 + 80 });
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.12;
  scene.add(sun, sun.target);

  // The course.
  const concrete = concreteTexture(random);
  const course = new Mesher();
  for (const box of route.boxes) course.box(box, 0.86 + random() * 0.2);
  for (const ramp of route.ramps) course.ramp(ramp, -70, 0.95);
  const stone = new THREE.MeshLambertMaterial({ map: concrete, vertexColors: true, color: palette.concrete });
  sinkIntoFog(stone, fogLevel);
  const courseMesh = new THREE.Mesh(course.build(), stone);
  courseMesh.castShadow = courseMesh.receiveShadow = true;
  scene.add(courseMesh);

  const paint = new Mesher();
  for (const box of route.stripes) paint.box(box);
  const paintMaterial = new THREE.MeshLambertMaterial({ map: concrete, color: palette.paint, emissive: palette.paint, emissiveIntensity: 0.35 });
  const paintMesh = new THREE.Mesh(paint.build(), paintMaterial);
  paintMesh.receiveShadow = true;
  scene.add(paintMesh);

  // The city: far towers, kept clear of the course.
  const city = new Mesher();
  for (let i = 0; i < 150; i++) {
    const angle = random() * Math.PI * 2;
    const far = 26 + random() ** 1.4 * 150;
    const along = random();
    const cx = bounds.min.x + (bounds.max.x - bounds.min.x) * along + Math.cos(angle) * far;
    const cz = bounds.min.z + (bounds.max.z - bounds.min.z) * random() + Math.sin(angle) * far;
    const w = 7 + random() * 17;
    const d = 7 + random() * 17;
    const gap = 15;
    const near = (b: { x0: number; x1: number; z0: number; z1: number }) =>
      cx + w + gap > b.x0 && cx - w - gap < b.x1 && cz + d + gap > b.z0 && cz - d - gap < b.z1;
    if (route.boxes.some(near) || route.ramps.some(near)) continue;
    const top = lowest + 6 + random() ** 1.5 * (24 + far * 0.6);
    const shade = 0.6 + random() * 0.35;
    city.box({ x0: cx - w / 2, x1: cx + w / 2, y0: -90, y1: top, z0: cz - d / 2, z1: cz + d / 2 }, shade, 14);
    // Overhanging slabs and service cores, the brutalist signature.
    if (random() < 0.65) {
      const y = top - 4 - random() * 16;
      const o = 1.2 + random() * 2.5;
      city.box({ x0: cx - w / 2 - o, x1: cx + w / 2 + o, y0: y, y1: y + 3 + random() * 6, z0: cz - d / 2 - o, z1: cz + d / 2 + o }, shade * 0.92, 14);
    }
    if (random() < 0.5) {
      const s = 1.5 + random() * 2;
      city.box({ x0: cx - s, x1: cx + s, y0: top, y1: top + 4 + random() * 12, z0: cz - s, z1: cz + s }, shade * 0.85, 40);
    }
  }
  const facadeSeed = Math.floor(random() * 1e6);
  const facade = facadeTexture(seeded(facadeSeed), false);
  const lights = facadeTexture(seeded(facadeSeed), true);
  const cityMaterial = new THREE.MeshLambertMaterial({
    map: facade, emissiveMap: lights, emissive: 0xffffff, emissiveIntensity: palette.rain ? 1.5 : 0.35,
    vertexColors: true, color: palette.concrete,
  });
  sinkIntoFog(cityMaterial, fogLevel);
  scene.add(new THREE.Mesh(city.build(), cityMaterial));

  // Sky: fog colour at the horizon, darker overhead.
  const skyGeometry = new THREE.SphereGeometry(500, 24, 16);
  const skyColors: number[] = [];
  const top = new THREE.Color(palette.sky);
  for (let i = 0; i < skyGeometry.attributes.position!.count; i++) {
    const h = Math.max(0, skyGeometry.attributes.position!.getY(i) / 500);
    skyColors.push(...fog.clone().lerp(top, Math.min(1, h * 1.8) ** 0.8).toArray());
  }
  skyGeometry.setAttribute('color', new THREE.Float32BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(skyGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -1;
  scene.add(sky);

  for (const sign of route.signs) {
    const height = sign.width * 0.16;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(sign.width, height),
      new THREE.MeshLambertMaterial({
        map: textTexture(sign.text, `#${new THREE.Color(palette.paint).getHexString()}`, null, 1024, 164),
        transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2,
        emissive: palette.paint, emissiveIntensity: 0.25,
      }),
    );
    mesh.position.set(sign.x, sign.y, sign.z);
    mesh.rotation.y = sign.yaw;
    scene.add(mesh);
  }

  const gates = route.counters.map((counter, i) => {
    const last = i === route.counters.length - 1;
    const name = i === 0 ? 'ENTRANCE' : last ? 'COUNTER 88' : `COUNTER ${i}`;
    return new Gate(counter.width, name, last, scene, new THREE.Vector3(counter.x, counter.y, counter.z), counter.yaw, i === 0);
  });

  const drift = palette.rain ? new Rain(random) : new Papers(random);
  scene.add(drift.object);

  return {
    scene,
    setStamped(count) {
      gates.forEach((gate, i) => gate.setState(i <= count ? 'stamped' : i === count + 1 ? 'next' : 'waiting'));
    },
    update(camera, time, dt, still) {
      sky.position.copy(camera.position);
      drift.update(camera.position, still ? 0 : time, still ? 0 : dt);
      for (const gate of gates) gate.pulse(still ? 0 : time);
    },
    dispose() {
      sun.shadow.map?.dispose();
      disposeTree(scene);
    },
  };
}

type GateState = 'waiting' | 'next' | 'stamped';

/** A counter: a dark steel frame with a lit sign, and a column of light when it's next. */
class Gate {
  private sign: THREE.MeshBasicMaterial;
  private stamped: THREE.CanvasTexture;
  private waiting: THREE.CanvasTexture;
  private beam: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private state: GateState | null = null;

  constructor(width: number, name: string, last: boolean, scene: THREE.Scene, position: THREE.Vector3, yaw: number, entrance: boolean) {
    const group = new THREE.Group();
    group.position.copy(position);
    group.rotation.y = yaw;
    const steel = new THREE.MeshLambertMaterial({ color: 0x24282b });
    const add = (w: number, h: number, d: number, x: number, y: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel);
      mesh.position.set(x, y, 0);
      group.add(mesh);
    };
    const half = width / 2;
    add(0.18, 3.6, 0.35, -half, 1.8);
    add(0.18, 3.6, 0.35, half, 1.8);
    add(width + 0.18, 0.2, 0.35, 0, 3.6);

    this.waiting = textTexture(name, last ? '#ffffff' : '#ffc861', '#15181a', 1024, 160);
    this.stamped = textTexture(entrance ? 'ENTRANCE' : `${name}  STAMPED`, '#7fe0ae', '#15181a', 1024, 160);
    this.sign = new THREE.MeshBasicMaterial({ map: this.waiting, side: THREE.FrontSide });
    for (const turn of [0, Math.PI]) {
      const board = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width - 0.6, 4.2), 0.66), this.sign);
      board.position.set(0, 3.1, turn ? -0.1 : 0.1);
      board.rotation.y = turn;
      group.add(board);
    }

    const fade = canvasTexture(4, 64, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, 64);
      gradient.addColorStop(0, '#000');
      gradient.addColorStop(1, '#fff');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 4, 64);
    });
    fade.wrapT = THREE.ClampToEdgeWrapping;
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: last ? 0xffffff : 0xffb43a, alphaMap: fade, transparent: true, opacity: 0.4,
        side: THREE.DoubleSide, depthWrite: false, fog: false,
      }),
    );
    this.beam.position.y = 20.7;
    group.add(this.beam);
    scene.add(group);
  }

  setState(state: GateState): void {
    if (state === this.state) return;
    this.state = state;
    this.sign.map = state === 'stamped' ? this.stamped : this.waiting;
    this.sign.color.setScalar(state === 'waiting' ? 0.45 : 1);
    this.beam.visible = state === 'next';
  }

  pulse(time: number): void {
    this.beam.material.opacity = 0.36 + Math.sin(time * 2.4) * 0.08;
  }
}

const SPREAD = 34;

/** Lost paperwork on the wind. */
class Papers {
  object: THREE.InstancedMesh;
  private sheets: { x: number; y: number; z: number; spin: number; phase: number }[] = [];
  private dummy = new THREE.Object3D();

  constructor(random: () => number) {
    const material = new THREE.MeshLambertMaterial({ color: 0xf3efe2, side: THREE.DoubleSide, emissive: 0x55534b });
    this.object = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.21, 0.3), material, 90);
    this.object.frustumCulled = false;
    for (let i = 0; i < 90; i++) {
      this.sheets.push({ x: random() * SPREAD, y: random() * SPREAD, z: random() * SPREAD, spin: 0.6 + random() * 2, phase: random() * 7 });
    }
  }

  update(eye: THREE.Vector3, time: number): void {
    this.sheets.forEach((s, i) => {
      this.dummy.position.set(
        around(s.x + time * 1.6, eye.x),
        around(s.y - time * 0.35 + Math.sin(time * s.spin + s.phase) * 0.4, eye.y),
        around(s.z + time * 0.7, eye.z),
      );
      this.dummy.rotation.set(time * s.spin + s.phase, time * 0.7 + s.phase * 2, s.phase);
      this.dummy.updateMatrix();
      this.object.setMatrixAt(i, this.dummy.matrix);
    });
    this.object.instanceMatrix.needsUpdate = true;
  }
}

class Rain {
  object: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private drops: number[] = [];

  constructor(random: () => number) {
    const count = 700;
    for (let i = 0; i < count * 3; i++) this.drops.push(random() * SPREAD);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 6), 3));
    this.object = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xa9c4d4, transparent: true, opacity: 0.28 }));
    this.object.frustumCulled = false;
  }

  update(eye: THREE.Vector3, time: number, dt: number): void {
    this.object.visible = dt > 0; // frozen streaks look broken, so reduced motion hides them
    if (!this.object.visible) return;
    const position = this.object.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.drops.length / 3; i++) {
      const x = around(this.drops[i * 3]! + time * 2, eye.x);
      const y = around(this.drops[i * 3 + 1]! - time * 24, eye.y);
      const z = around(this.drops[i * 3 + 2]!, eye.z);
      position.setXYZ(i * 2, x, y, z);
      position.setXYZ(i * 2 + 1, x - 0.05, y + 0.6, z);
    }
    position.needsUpdate = true;
  }
}

/** Repeat a coordinate so it always falls within SPREAD / 2 of the eye. */
function around(value: number, eye: number): number {
  const offset = value - eye + SPREAD / 2;
  return eye - SPREAD / 2 + (((offset % SPREAD) + SPREAD) % SPREAD);
}

/** The runner you race: a see-through figure in an office coat. */
export class Ghost {
  object = new THREE.Group();
  private material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
  private limbs: THREE.Group[] = [];

  constructor() {
    const part = (w: number, h: number, d: number, x: number, y: number, parent: THREE.Object3D = this.object) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.material);
      mesh.position.set(x, y, 0);
      parent.add(mesh);
    };
    part(0.24, 0.27, 0.24, 0, 1.62);
    part(0.46, 0.68, 0.26, 0, 1.12);
    for (const [x, y, w, h] of [[-0.12, 0.78, 0.18, 0.78], [0.12, 0.78, 0.18, 0.78], [0.31, 1.42, 0.13, 0.62], [-0.31, 1.42, 0.13, 0.62]] as const) {
      const limb = new THREE.Group();
      limb.position.set(x, y, 0);
      part(w, h, w, 0, -h / 2, limb);
      this.object.add(limb);
      this.limbs.push(limb);
    }
  }

  setColor(color: number): void {
    this.material.color.set(color);
  }

  pose(x: number, y: number, z: number, yaw: number, time: number, distance: number): void {
    this.object.position.set(x, y, z);
    this.object.rotation.y = yaw;
    this.limbs.forEach((limb, i) => (limb.rotation.x = Math.sin(time * 11 + (i % 2) * Math.PI) * 0.8));
    // Fade when close, so it never blocks the view.
    this.material.opacity = 0.55 * Math.min(1, Math.max(0, (distance - 0.8) / 2.5));
    this.object.visible = this.material.opacity > 0.01;
  }
}

/** Your own arms, in a grey coat. */
export class Arms {
  object = new THREE.Group();
  private arms: THREE.Group[] = [];

  constructor(palette: Palette) {
    const coat = new THREE.MeshLambertMaterial({ color: palette.rain ? 0x2b3238 : 0x3d4247 });
    const cuff = new THREE.MeshLambertMaterial({ color: 0xd9d6cc });
    const skin = new THREE.MeshLambertMaterial({ color: 0xb98a6c });
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.rotation.set(rx, 0, rz);
        arm.add(mesh);
      };
      // Built pointing along -z from the elbow.
      add(new THREE.CylinderGeometry(0.045, 0.062, 0.34, 14), coat, 0, 0, -0.05, -Math.PI / 2);
      add(new THREE.CylinderGeometry(0.037, 0.037, 0.03, 14), cuff, 0, 0, -0.23, -Math.PI / 2);
      const palm = new THREE.SphereGeometry(0.043, 14, 10);
      palm.scale(1, 0.55, 1.2);
      add(palm, skin, 0, 0, -0.285);
      for (let f = 0; f < 4; f++) {
        add(new THREE.CapsuleGeometry(0.0105, 0.05, 4, 8), skin, (f - 1.5) * 0.021, -0.012, -0.345 + Math.abs(f - 1.4) * 0.006, -Math.PI / 2 - 0.45);
      }
      add(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), skin, -side * 0.046, -0.004, -0.3, -Math.PI / 2 - 0.2, side * 0.5);
      this.object.add(arm);
      this.arms.push(arm);
    }
  }

  /** `wallSide` is -1 for a wall on the left, 1 on the right, 0 for none. */
  pose(move: string, stride: number, effort: number, wallSide: number, ease: number): void {
    this.arms.forEach((arm, i) => {
      const side = i === 0 ? -1 : 1;
      const swing = Math.sin(stride + (i === 0 ? 0 : Math.PI));
      let [x, y, z, rx, ry] = [side * 0.27, -0.3 + swing * 0.05 * effort, -0.22 - swing * 0.13 * effort, 0.45 + swing * 0.3 * effort, side * 0.25];
      if (move === 'wall' && side === wallSide) [x, y, z, rx, ry] = [side * 0.36, -0.13, -0.32, 0.5, -side * 0.35];
      else if (move === 'climb') [x, y, z, rx, ry] = [side * 0.2, -0.12 + swing * 0.12, -0.3, 1, side * 0.1];
      else if (move === 'mantle') [x, y, z, rx, ry] = [side * 0.24, -0.27, -0.3, 0.15, side * 0.2];
      else if (move === 'slide') [x, y, z, rx, ry] = side < 0 ? [-0.36, -0.3, -0.22, 0.2, 0.5] : [0.25, -0.22, -0.3, 0.6, 0.35];
      else if (move === 'air') [x, y, z, rx, ry] = [side * 0.33, -0.27, -0.28, 0.5, -side * 0.2];
      arm.position.lerp(new THREE.Vector3(x, y, z), ease);
      arm.rotation.x += (rx - arm.rotation.x) * ease;
      arm.rotation.y += (ry - arm.rotation.y) * ease;
    });
  }
}

export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
    if (node instanceof THREE.InstancedMesh) node.dispose();
  });
}
