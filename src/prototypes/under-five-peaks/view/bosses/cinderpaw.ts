import { BossBody, REST, type Beats } from './body';
export class Cinderpaw extends BossBody { protected readonly beats: Beats = {}; protected idle() { return REST; } }
