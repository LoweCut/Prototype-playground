/** Small things carried in one hand: torches, lanterns, blocks, food. The grip is the origin, up is +Y. */
import * as THREE from 'three';
import type { ItemId } from '../../ids';
import { Atlas, Build } from '../kit';

export interface Prop { id: ItemId; group: THREE.Group; light: boolean; update?(time: number): void; dispose(): void }
/** face, dark edge */
const BLOCK: Partial<Record<ItemId, readonly [string, string]>> = {
  dirt: ['#6e5644', '#4c3a2e'], stone: ['#7a7f86', '#565b62'], clay: ['#9a6650', '#6f4638'], sand: ['#c2a468', '#977c48'], loess: ['#a37c4a', '#785832'], snow: ['#d4dae0', '#8794a8'], silkstone: ['#6d5a78', '#4a3a50'], basalt: ['#45414c', '#2c2a30'], temple: ['#8a8472', '#5f5a4c'], ice: ['#a9c4d0', '#7391a4'], glowcap: ['#5a8a84', '#3a5c5c'],
  planks: ['#8f6a48', '#644732'], bamboo: ['#a08e58', '#6f6238'], brick: ['#8a4c3e', '#5e322a'], rooftile: ['#4d6470', '#34444e'], platform: ['#8f6a48', '#644732'], 'wall.planks': ['#6e5138', '#4c3626'], 'wall.bamboo': ['#7f7146', '#574c2e'], 'wall.brick': ['#6c3b32', '#48261f'],
};
const FOOD: Partial<Record<ItemId, readonly [string, string]>> = { peach: ['#e0a08a', '#6a7a42'], persimmon: ['#d3702e', '#5d6b46'], ironbrew: ['#6a6f78', '#c9b48a'], swiftbrew: ['#5f9a80', '#c9b48a'], nightbrew: ['#4d4a78', '#c9b48a'], coldember: ['#5c6878', '#a9c4d0'], crackedbell: ['#a9834a', '#76572e'] };

export function buildProp(id: ItemId): Prop {
  const atlas = new Atlas(64, 3), group = new THREE.Group(), b = new Build(), block = BLOCK[id], food = FOOD[id]; let light = false, flame: THREE.Mesh | null = null;
  if (id === 'torch' || id === 'homeincense') {
    light = id === 'torch'; b.box({ at: [0, -0.22, 0], size: [0.12, 0.62, 0.12], taper: 1.25, from: 'base', color: '#6e4d36' }).box({ at: [0, 0.3, 0], size: [0.2, 0.17, 0.2], taper: 1.1, color: '#c9b48a' });
    flame = new Build().lathe({ profile: [[0.05, 0], [0.14, 0.12], [0.09, 0.28], [0, 0.46]], sides: 5, color: '#ff8a3c', glow: 1 }).lathe({ at: [0, 0.01, 0.06], profile: [[0.03, 0], [0.09, 0.1], [0, 0.27]], sides: 4, color: '#ffe2a0', glow: 1 }).mesh(atlas); flame.position.y = 0.36; group.add(flame);
  } else if (id === 'lantern' || id === 'bridallantern') { light = true; b.box({ at: [0, 0.02, 0.12], size: [0.08, 0.08, 0.5], color: '#6e4d36' }).lathe({ at: [0, -0.52, 0.34], profile: [[0.1, 0], [0.2, 0.12], [0.2, 0.32], [0.1, 0.44]], sides: 6, color: id === 'lantern' ? '#ffc46b' : '#d9707a', glow: 0.9 }).box({ at: [0, -0.06, 0.34], size: [0.16, 0.08, 0.16], color: '#4a3430' }); }
  else if (food) b.lathe({ at: [0, 0, 0.04], profile: [[0.07, -0.14], [0.2, -0.02], [0.18, 0.14], [0.05, 0.24]], sides: 7, color: food[0] }).box({ at: [0.04, 0.26, 0.04], rot: [0, 0, -0.5], size: [0.18, 0.08, 0.1], color: food[1] });
  else { const [face, edge] = block ?? ['#8f6a48', '#644732'], flat = id === 'platform' ? 0.16 : id.startsWith('wall.') ? 0.5 : 0.46, deep = id.startsWith('wall.') ? 0.14 : 0.46, p = atlas.patch(8, 8, (q) => q.fill(face).rect(0, 7, 8, 1, edge).rect(7, 0, 1, 8, edge).dot(2, 2, edge).dot(5, 4, edge).dot(1, 5, edge)); b.box({ at: [0, 0.14, 0.02], rot: [0.12, 0.3, 0.06], size: [0.46, flat, deep], taper: 0.95, patch: p, faces: { bottom: edge } }); }
  if (b.triangles) group.add(b.mesh(atlas));
  return { id, group, light, update(time) { if (flame) { const s = Math.sin(time * 19) * 0.12 + Math.sin(time * 31) * 0.08; flame.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5); flame.rotation.z = Math.sin(time * 11) * 0.12; } }, dispose() { group.traverse((n) => { if (n instanceof THREE.Mesh) n.geometry.dispose(); }); group.removeFromParent(); atlas.dispose(); } };
}
