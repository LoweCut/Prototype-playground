/** Five powers, each found on a ruined altar. Cooldown in seconds. */
import type { PowerId } from '../ids';

export interface PowerInfo { name: string; text: string; lore: string; cooldown: number }
export const POWERS: Record<PowerId, PowerInfo> = {
  bind: { name: 'Stay Put', cooldown: 20, text: 'Freezes foes near the pointer. You can stand on them.', lore: 'He said it to seven sisters in an orchard once, and went off to eat the fruit. They are still waiting to hear the end of the sentence.' },
  cloudstep: { name: 'Elsewhere', cooldown: 9, text: 'Jump ahead and leave a likeness behind. Your next hit is critical.', lore: 'The likeness is quite good. It has been invited to dinner twice.' },
  firering: { name: 'Fire Ring', cooldown: 26, text: 'A ring of fire that lights, mends you and keeps small foes out.', lore: 'Drawn round a priest and he was told to stay inside. He was a trusting man. He stepped out for soup.' },
  hairs: { name: 'Spare Hairs', cooldown: 32, text: 'Three small copies of you, who fight and dig.', lore: 'Chew, then blow. They have your temper and none of your memories. One of them always asks what the hole is for.' },
  boulder: { name: 'Old Stone', cooldown: 18, text: 'Roll as a boulder that crushes foes and breaks rock.', lore: "You were one for a long time, so it isn't hard. The hard part is wanting to stop." },
};
