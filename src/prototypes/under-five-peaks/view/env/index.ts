/** The world round the hero: ground, walls, liquids, things, distance, sky, weather, and the light on all of it. Reads the state, never writes it (except clearing `world.dirty`). */
import * as THREE from 'three';
import type { World } from '../../sim/grid';
import type { Frame, ViewPart } from '../../types';
import { LIGHT } from '../kit';
import { Backdrop } from './backdrop';
import { hourOf } from './clock';
import { LightGrid } from './light';
import { Liquids } from './liquid';
import { Terrain } from './terrain';
import { Things } from './things';
import { Weather } from './weather';

export class Environment implements ViewPart {
  readonly group = new THREE.Group();
  readonly terrain: Terrain; readonly light: LightGrid; private readonly backdrop = new Backdrop(); private readonly things: Things; private readonly liquids: Liquids; private readonly weather = new Weather();
  constructor(world: World) {
    this.terrain = new Terrain(world); this.light = new LightGrid(world); this.things = new Things(world); this.liquids = new Liquids(world);
    this.group.add(this.backdrop.group, this.terrain.group, this.things.group, this.liquids.group, this.weather.group);
  }
  update(frame: Frame): void {
    LIGHT.uTime.value = frame.time; const s = frame.state, hour = hourOf(s), biome = s.biome;
    const changed = this.terrain.update(frame); this.light.update(frame, hour, changed);
    this.things.update(frame, this.lightAt); this.liquids.update(frame); this.weather.update(frame, biome, hour); this.backdrop.update(frame, biome, hour);
  }
  /** Brightness of the tile at a point: 0 black, about 1 daylight. 0 when far off screen. */
  readonly lightAt = (x: number, y: number): number => this.light.at(x, y);
  /** Bright enough to count as seen, for the map. */
  revealed(x: number, y: number): boolean { return this.light.at(x, y) > 0.09; }
  /** A light for this frame only: call every frame while it burns. Strength about 0.5 for a spark, 1 for a fire. */
  addLamp(x: number, y: number, z: number, radius: number, hex: string, strength: number): void { this.light.addLamp(x, y, z, radius, hex, strength); }
  dispose(): void { this.terrain.dispose(); this.light.dispose(); this.things.dispose(); this.liquids.dispose(); this.weather.dispose(); this.backdrop.dispose(); this.group.removeFromParent(); }
}
