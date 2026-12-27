import { BossBody, REST, type Beats } from './body';
export class OldKiln extends BossBody { protected readonly beats: Beats = {}; protected idle() { return REST; } }
