/**
 * What the neighbours say. `talk()` takes the first group that applies with a line still unsaid, then goes round the small talk.
 * Groups come in order of urgency. The keeper is wrong about who you are and right about everything else.
 */
import type { NpcId, SetId } from '../ids';
import type { State } from '../types';

export interface Group { when: (s: State) => boolean; lines: string[] }
export interface Voice { name: string; hello: string; news: Group[]; /** about what you have on */ gear: Partial<Record<SetId, string>>; chat: string[]; barks: string[]; scared: string }

const beat = (id: State['beaten'][number]) => (s: State) => s.beaten.includes(id);
const night = (s: State) => s.night && !s.redMoon, red = (s: State) => s.redMoon;
const hurt = (s: State) => s.hero.health < s.hero.maxHealth * 0.35;
const homeless = (id: NpcId) => (s: State) => s.npcs.some(n => n.id === id && !n.home);

export const VOICES: Record<NpcId, Voice> = {
  keeper: {
    name: 'Old Slate',
    hello: "You're back. Five hundred years and not one letter. You're shorter than you were, but we'll say nothing about it.",
    news: [
      { when: s => s.boss !== null, lines: ["There is something very large behind you. I'd deal with that first."] },
      { when: red, lines: ["The moon has gone red. They'll all come at once tonight. Stand where they have to queue."] },
      { when: hurt, lines: ["You're leaking. Have a sip of that gourd. It fills up again if you leave it alone."] },
      { when: beat('oldkiln'), lines: ["So that's the last of them. The way out is open. You could go, you know. Your tea is getting cold either way.", "I've been thinking. The last one had a scar over his eye. You haven't. I expect it healed."] },
      { when: beat('loom'), lines: ["She's stopped spinning. I can hear the kiln from here now. He never slept, and he never finished himself. Take water."] },
      { when: beat('magistrate'), lines: ["Court is adjourned, then. Under it there's silk, and somebody down there who has been engaged for a very long time."] },
      { when: beat('cinderpaw'), lines: ["The abbot's bell has stopped. I'd got used to it. The yellow ground is below that, if you want to go and annoy the law."] },
      { when: s => s.tally.deaths > 0, lines: ['You were dead for a moment. You used to be better at not doing that. The shrine keeps your things for you, just not all your will.'] },
      { when: night, lines: ["It's dark out. Put torches where you mean to walk back. They stay lit. I've never asked why."] },
      { when: s => s.day >= 2 && s.npcs.length < 3, lines: ['A room needs walls, a back wall, a door, a light, a table and a chair. Build one and somebody will turn up in it. They always do.'] },
    ],
    gear: {
      rainkeeper: "That hat. She stood out there every night with it, waiting for someone. It wasn't you, was it?",
      porter: 'Let me look at you with a basket on. You carried a mountain once. Well, it carried you.',
      bellman: "I can't hear what you're saying over what you're wearing.",
      magpie: "Something shiny has gone from the shrine. I'm not accusing anybody with a tail.",
      magistrate: 'You always did want to be somebody at court. They put you in charge of the horses.',
      tombox: 'You used to be friends with an ox. It ended badly. I see you kept a memento.',
      paperflags: 'Flags, a crown, all of it. That is more like the old you. The neighbours moved out, last time.',
      emberheir: "You're on fire a little. You'd never have let that happen to the good cloak.",
    },
    chat: [
      "You said you'd be back by supper. I kept it warm for the first hundred years.",
      'I was carved here to hold up a pillar. The pillar went to look for work.',
      "Hold your strike and you'll keep swinging. When the little lights come on, hit something hard with them.",
      "Aim down when you strike hard. You'll go up. You did it to annoy the heavenly guards, mostly.",
      "If one of them shakes before it hits you, that's manners. Dodge late. Not very late.",
      "Anything you put in a chest near the bench, you can use at the bench. Don't carry the mountain around with you.",
      "Hold that incense and think of supper. It'll bring you home from the bottom of anything.",
      "There are ruined altars down there. The old you left bits of himself on them. I'd pick those up.",
      'The peaches make you harder to kill. They used to make people immortal. Standards have slipped.',
      "I don't sleep. I close my eyes so visitors feel comfortable leaving.",
    ],
    barks: ["Mind the step. There isn't one yet.", 'You used to be taller.', "Supper's at dusk."],
    scared: "I'm going to be a rock for a while.",
  },
  pedlar: {
    name: 'Auntie Markup',
    hello: "Is this your hut? It's mine now, we can discuss it. I sell things. I also buy things, but with less enthusiasm.",
    news: [
      { when: homeless('pedlar'), lines: ["My room has a hole in it. I'm not saying it was you. I'm saying the hole is pickaxe-shaped."] },
      { when: red, lines: ["Red moon. Prices are the same. Nobody's ever thanked me for that."] },
      { when: hurt, lines: ["You're bleeding on the stock. That's a persimmon you've bought."] },
      { when: beat('oldkiln'), lines: ["You've put out the furnace. Do you know what I paid for these gloves?"] },
      { when: beat('cinderpaw'), lines: ["You put the abbot down? He owed me for four hundred candles. I'll add it to yours."] },
      { when: s => s.hero.will > 400, lines: ['You jingle. I love that in a person.'] },
      { when: night, lines: ["We're open. We're always open. Shut the door."] },
    ],
    gear: {
      magpie: "That's my cousin's cape. She's not dead. She'll be wanting it, that's all.",
      porter: 'Seven Pass basket. Good make. I had one until I found out about hiring people.',
      rainkeeper: "Nice hat. I'd give you two for it. Two what is something we'd agree later.",
      magistrate: 'Your Honour. Those receipts were burned before I got here.',
      dunewalker: "You'll have sand in that. Leave it on the mat. I sell sand.",
      glazeguard: "Don't sit down. You break it, you bought it, and you're wearing it.",
    },
    chat: [
      'Everything in this pack has fallen off something. In one case, a cliff.',
      "I have a different curio each day. Yesterday's was better. It always is.",
      'I sold a man his own horse once. He was very pleased with it.',
      "You dig, they drop it, I sell it. That's an economy.",
      "There's a smith who'd come if you had a bronze bar to show her, and a room. She eats a lot. Budget for that.",
      "Never buy a map from a fox. That's free advice. The map is nine.",
    ],
    barks: ['Everything must go. Eventually.', 'You touch it, you hold it, you buy it.', 'I saw that.'],
    scared: "Not the face. It's the business.",
  },
  smith: {
    name: 'Fourhammer',
    hello: "You made a bar of bronze. I could smell it was your first. Give me what you're wearing and some will, and I'll hit it till it's different.",
    news: [
      { when: homeless('smith'), lines: ["No room, no forge. I'm not particular. I need a roof and a door that takes my shoulders."] },
      { when: red, lines: ["Good night for it. Bring me back whatever's left of you."] },
      { when: beat('loom'), lines: ["Ember next. It'll want to go out. Don't let it, and don't be nice to it."] },
      { when: beat('magistrate'), lines: ["Jade's a pig to work. I can say that."] },
      { when: beat('cinderpaw'), lines: ["You'll want sun-iron now. Bring six bars to an anvil and make a proper pick. That one's embarrassing us both."] },
      { when: hurt, lines: ["You're dented. I don't do people."] },
      { when: night, lines: ['I work nights. The neighbours love it.'] },
    ],
    gear: {
      bellman: "That helm's a B flat. Whoever hung it upside down knew what they were doing.",
      tombox: "Bone. You can't forge it. You can shout at it, and I do.",
      hundredrung: 'I counted the legs on that. Then one of them counted me.',
      glazeguard: "Pottery. You're wearing pottery. To a fight.",
      emberheir: "Gold's soft. It's for people who have someone else to stand in front.",
    },
    chat: [
      'Any blade has a temper. I just change whose.',
      "Heavy hits harder and swings slower. Swift's only swift. Gilded is luck, and I won't pretend otherwise.",
      'They called me Fourhammer because I own four hammers. People expect more of a story.',
      'I had a husband. He was a good anvil.',
      "Glazed guards don't care how fast you are. Charge up and hit them once like you mean it.",
      'Two bits of ore to a bar. It used to be three. I had a word with it.',
    ],
    barks: ['Stand back. Further.', 'Mm.', "That'll hold."],
    scared: 'Get it off my floor.',
  },
  brewer: {
    name: 'Granny Dregs',
    hello: "I followed the smell of burnt abbot. Sit. Drink this. If you can still see, we'll do business.",
    news: [
      { when: homeless('brewer'), lines: ["It's raining in my barrels, and it's an improvement. That's how I know I need a roof."] },
      { when: red, lines: ["Iron brew for tonight, I'd say. Drink it quickly. It sets."] },
      { when: hurt, lines: ["You're the colour of whey. Persimmon first. Then talk."] },
      { when: beat('loom'), lines: ["It gets hot below the silk. There's a gourd nobody's found the bottom of. It wants jade, silk and a still."] },
      { when: beat('magistrate'), lines: ['He used to buy from me. For his nerves, he said. He was made of sand. I never asked where it went.'] },
      { when: night, lines: ["Can't see out there? I've a drop of something. It's mostly bat."] },
    ],
    gear: {
      loesslion: "I danced behind a lion like that when I was young. Behind. You wouldn't want to have been behind.",
      moth: 'Come away from the lamp, love.',
      mantis: 'I knew a boy who married one of those. Nice wedding. Short.',
      rainkeeper: 'Shake that hat out before you lean over my vats.',
      paperflags: 'An opera hat. My sister ran off with one. He was all plume.',
    },
    chat: [
      "I'm not your granny. I'm somebody's. I lost the list.",
      "A sip in time. That's all I've got, I thought there'd be more to it.",
      "One gourd's for health, one's for luck, and one's for cleaning the other two.",
      'The secret is patience. The other secret is frogs.',
      "He used to steal my peaches, the last monkey. You've got honest hands. Pity.",
      'If it glows, you can brew it. If it blinks, ask it first.',
    ],
    barks: ["Don't stir that.", "It's supposed to be that colour.", 'Pardon the barrel.'],
    scared: "Oh, I'm too old to be eaten.",
  },
  tailor: {
    name: 'The Late Miss Lark',
    hello: 'I sang for the court. One bad note, and he was a man who liked things tidy. I do costumes now. Wear one thing, and look like another.',
    news: [
      { when: homeless('tailor'), lines: ["I can walk through walls, darling. It doesn't mean I don't want any."] },
      { when: red, lines: ['Red light suits everyone. Do go out in it.'] },
      { when: beat('oldkiln'), lines: ["You brought the house down. I mean that in both ways. There's a crack over my bed."] },
      { when: beat('loom'), lines: ["Nine fittings she had for that dress. I'd have told her at the second one. It was the sleeves."] },
      { when: hurt, lines: ["You're pale. It's working. Don't change a thing."] },
      { when: night, lines: ["I'm better by lamplight. I was always better by lamplight."] },
    ],
    gear: {
      paperflags: 'Four flags! Who are you playing? No. Let me guess. Yourself, but louder.',
      magistrate: "Take it off. I'm sorry. It's a very good hat. Take it off.",
      emberheir: 'Half a cloak. Bold. The other half would have been a mistake.',
      moth: "Soft shoulders, big sleeves, a little tragic. I couldn't have done it better alive.",
      porter: "It's honest. I'll say that for it. I won't say anything else for it.",
      hundredrung: "So many buttons. Oh. Oh, they're not buttons.",
      loesslion: 'The mane is wearing you. Let it. It has more experience.',
    },
    chat: [
      "Anything you have ever owned, I can make you look like you're wearing. I don't forget a hem.",
      'Never match your boots to your hat. People will think you live somewhere.',
      'I died in the third act. It was a four-act piece. They had to do the end without me.',
      'I can do the high note now. Nobody living can hear it. The bats are very kind.',
      'A good silhouette is one that people recognise from the back, leaving.',
      "You've a lovely posture for someone who was a rock.",
    ],
    barks: ['La.', 'Shoulders, darling.', "I'm only passing through."],
    scared: 'What are they going to do, kill me?',
  },
};
