import { BossBody, REST, type Beats } from './body';
export class Loom extends BossBody { protected readonly beats: Beats = {}; protected idle() { return REST; } }
