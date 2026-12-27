/**
 * Who exports what inside `sim/`. Each file is owned by one author; import from these paths with these names.
 * Every function takes the live `State` first, changes it in place and pushes `GameEvent`s to `s.events`.
 *
 * sim/worldgen.ts   generate(seed: number, id: () => number): World
 * sim/physics.ts    moveBody(world, body, dt, opts?: { drop?: boolean; stepUp?: boolean; ghost?: boolean }): Contact     — tile collision; sets grounded/inLiquid/inWeb
 *                   type Contact = { left: boolean; right: boolean; up: boolean; down: boolean; tile: TileId; landed: number /* speed, 0 if none *\/ }
 * sim/liquid.ts     stepLiquid(s, dt)
 * sim/housing.ts    checkRoom(world, x, y): Room  (ok, lines, size, floor spot);  findRooms(s): Room[] near home
 * sim/dig.ts        digTile(s, x, y, by: 'hero' | 'double' | 'blast', seconds, tier): boolean — true if it broke; hitThing(s, thing, damage); placeItem(s, stack, x, y, wall): boolean; canPlace(...)
 *                   smartDig(s, dirX, dirY): Vec | null;  smartPlace(s, dirX, dirY, stack): Vec | null
 * sim/hero.ts       newHero(): Hero; stepHero(s, input, dt); hurtHero(s, damage, fromX, opts?: { fire?: boolean; pierce?: boolean }): boolean; respawn(s)
 * sim/combat.ts     strikes, stances, weapon effects, powers, doubles;  stepDoubles(s, dt); castPower(s, slot)
 * sim/foes.ts       spawnFoe(s, kind, x, y, opts?: { elite?: boolean }): Foe; stepFoes(s, dt); hurtFoe(s, foe, { damage, dx, dy, knock, how, crit, heavy }): boolean — false if turned away
 * sim/spawner.ts    stepSpawner(s, dt)
 * sim/shots.ts      fire(s, shot: Partial<Shot> & Pick<Shot, 'kind' | 'side' | 'x' | 'y' | 'vx' | 'vy' | 'damage'>): Shot; addZone(s, zone: Partial<Zone> & Pick<Zone, 'kind' | 'side' | 'x' | 'y' | 'r' | 'life' | 'damage'>): Zone; stepShots(s, dt) (moves both)
 * sim/bosses.ts     wakeBoss(s, boss): boolean; stepBoss(s, foe, dt) — called by stepFoes for bosses; stepBossRules(s, dt) (leaving, dusk warning); beatBoss(s, foe)
 * sim/bag.ts        newBag(); give(s, stack): number left over; take(s, id, n): boolean; count(s, id): number; craft/equip/chest functions behind `Game`; refresh(s) (recomputes hero.stats, sets, look)
 *                   picks are belt items: handPick(s), bestPick(s), lookPick(s) (in hand, else best: what tierOf uses), toBelt(s, slot); equip() on a pick takes it in hand
 * sim/loot.ts       dropFor(s, foe); spill(s, stack, x, y); spillWill(s, amount, x, y); stepDrops(s, dt); tileDrop(s, tile, x, y); thingDrop(s, thing); rollMod(s, luck)
 * sim/town.ts       stepTown(s, dt) (people move, arrive, take rooms); talk/buy/sell/reforge behind `Game`
 * sim/goals.ts      stepGoals(s, dt)
 * sim/save.ts       pack(s): string; unpack(text): State | null
 * sim/game.ts       createGame(save?: string | null, seed?: number): Game
 * data/items.ts     ITEMS: Record<ItemId, ItemInfo>; SETS: Record<SetId, SetInfo>; data/recipes.ts RECIPES: Recipe[]; data/mods.ts MODS; data/relics.ts RELICS, data/powers.ts POWERS ({ name, text, cooldown })
 * data/foes.ts      FOES: Record<FoeKind, { name; health; damage; defence; w; h; knock; ... }>; BOSSES: names and titles
 */
export {};
