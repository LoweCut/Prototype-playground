/** The one atlas every small foe is painted from. 16 texels to a tile, flat colours, one darker edge. */
import { Atlas, type Patch, type Pixels } from '../kit';

export interface Sides { /** front edge at the left of the picture */ left: Patch; right: Patch }
export type Art = ReturnType<typeof paint>;

export function paint(atlas: Atlas) {
  const p = (w: number, h: number, draw: (p: Pixels) => void) => atlas.patch(w, h, draw);
  /** Flat cloth or hide: a dark hem, one lighter fold. */
  const plain = (c: string, dark: string, light = c, w = 8, h = 8) => p(w, h, (x) => x.fill(c).rect(1, 0, 1, h - 1, light).rect(0, h - 1, w, 1, dark).rect(w - 1, 0, 1, h, dark));
  const pic = (key: Record<string, string>, rows: string[]) => p(rows[0]!.length, rows.length, (x) => x.rows(0, 0, key, rows));
  /** Two sides of a head, drawn with the front at the left. `other` lets the second eye sit wrong. */
  const sides = (key: Record<string, string>, rows: string[], other = rows): Sides => ({ left: pic(key, rows), right: pic(key, other.map((r) => [...r].reverse().join(''))) });

  const eye = { w: '#d8cfb4', k: '#17131a' };
  return {
    // ---- frog
    frogSkin: p(12, 8, (x) => x.bands('#6f7d4a', '#6f7d4a', '#59683f').rows(1, 1, { d: '#4b5836' }, ['.dd...d...', '.dd......d', '......dd..'])),
    frogEye: pic({ ...eye, g: '#6f7d4a', d: '#4b5836', y: '#d9a441' }, ['gggg', 'yyyy', 'ykky', 'dkkd']),
    frogMouth: p(14, 6, (x) => x.fill('#8d9560').rows(0, 0, { g: '#6f7d4a', k: '#2b2a22' }, ['gggggggggggggg', 'kggggggggggggk', '.kkkkgggkkkkk.', '.....kkk......'])),
    oilBelly: p(12, 8, (x) => x.bands('#b0702c', '#f0a83e', '#ffd27a').rows(0, 0, { d: '#8a5424' }, ['dddddddddddd', '...d....d...', '...d....d...', '...d....d...', '...d....d...', '...d....d...', '...d....d...', 'dddddddddddd'])),
    leaf: p(16, 16, (x) => { x.fill('#5d7a4a'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; for (let r = 0; r < 9; r++) x.dot(Math.round(7.5 + Math.cos(a) * r), Math.round(7.5 + Math.sin(a) * r), '#86995c'); } x.rect(7, 7, 2, 2, '#a5a86c'); }),
    // ---- rats
    ratFur: plain('#74645a', '#564840', '#74645a'), ratFur2: plain('#8a7152', '#66523b', '#8a7152'),
    ratFace: sides({ ...eye, f: '#74645a', d: '#564840', p: '#8c7a6c' }, ['fffffffd', 'fdddfffd', 'fwkkfffd', 'fwkkfffd', 'pddffffd', 'ppffffdd', 'ppfffddd'], ['fffffffd', 'fffffffd', 'ffddfffd', 'ffwkfffd', 'pfddfffd', 'ppffffdd', 'ppfffddd']),
    archFace: sides({ ...eye, f: '#8a7152', d: '#66523b', p: '#a89070' }, ['fffffffd', 'fffffffd', 'fddddffd', 'fwkkfffd', 'pfffdffd', 'ppffffdd', 'ppfffddd'], ['fffffffd', 'fffffffd', 'ffdddffd', 'ffkkfffd', 'pfffffdd', 'ppffffdd', 'ppfffddd']),
    ear: pic({ f: '#74645a', p: '#b08478', d: '#564840' }, ['.fff.', 'fpppf', 'fpppf', 'fpp.f', '.fpf.', '.ddd.']),
    vest: p(10, 9, (x) => x.fill('#8a3a30').rows(0, 0, { d: '#5c2723', b: '#a89478', g: '#5f7060', s: '#c9b08a', y: '#c79a48' }, ['ddddbbdddd', '...dbbd...', '...dbbd.gg', '..ydbbd.gg', '...dbbd.ss', '..ydbbd...', '...dbbd...', '..ydbbd...', 'dddddddddd'])),
    vestSide: p(8, 9, (x) => x.fill('#8a3a30').rows(0, 0, { d: '#5c2723', g: '#5f7060', s: '#c9b08a' }, ['dddddddd', '........', '.sgggs..', '..ggg...', '.sgggs..', '........', '........', '........', 'dddddddd'])),
    vestE: p(8, 9, (x) => x.fill('#4a4468').rows(0, 0, { d: '#302b48', s: '#d9a441' }, ['ssssssss', '........', '...s....', '..s.s...', '...s....', '........', '........', 'ssssssss', 'dddddddd'])),
    smock: p(8, 10, (x) => x.fill('#a37c4a').rows(0, 0, { d: '#7a5a36', s: '#cfc0a0', r: '#7e4a30' }, ['dddddddd', '..d.....', '...d....', '....d...', 'rrrrrrrr', 'rrrrrrrr', '........', '.ss.....', '.ss.....', 'd.dd.ddd'])),
    straw: p(16, 8, (x) => x.fill('#b59a63').rows(0, 0, { d: '#8c7447', l: '#cdb67f' }, ['..d..l..d..l..d.', '.d..l..d..l..d..', 'd..l..d..l..d..l', 'dddddddddddddddd', '..d..l..d..l..d.', '.d..l..d..l..d..', 'd..l..d..l..d..l', 'dddddddddddddddd'])),
    iron: p(8, 6, (x) => x.fill('#7f8587').rows(0, 0, { l: '#b9bdb6', d: '#575c62', r: '#7e4a30' }, ['dddddddd', '.......d', '..r....d', '........', '........', 'llllllll'])),
    sandal: plain('#9a8458', '#6b5a3a', '#b59a63', 6, 4),
    // ---- wolf
    wolfFur: plain('#667078', '#464e58', '#667078'),
    wolfFace: sides({ ...eye, f: '#667078', d: '#464e58', p: '#a9aaa2', y: '#d2b25a' }, ['ffffffffd', 'fdddffffd', 'fdyykfffd', 'ffykkfffd', 'ppdddfffd', 'pppfffddd', 'pppppfddd'], ['ffffffffd', 'ffffffffd', 'fddddfffd', 'ffykkfffd', 'ppdddfffd', 'pppfffddd', 'pppppfddd']),
    lamellar: p(10, 10, (x) => { x.fill('#6a4436'); for (let y = 0; y < 10; y++) for (let i = 0; i < 10; i++) if (y % 3 === 2) x.dot(i, y, '#3c2a28'); else if ((i + (Math.floor(y / 3) % 2)) % 3 === 0) x.dot(i, y, y % 3 ? '#4e332c' : '#a8895a'); }),
    lamellarE: p(10, 10, (x) => { x.fill('#3b4a63'); for (let y = 0; y < 10; y++) for (let i = 0; i < 10; i++) if (y % 3 === 2) x.dot(i, y, '#222b40'); else if ((i + (Math.floor(y / 3) % 2)) % 3 === 0) x.dot(i, y, y % 3 ? '#2d394f' : '#d9a441'); }),
    guardCoat: p(8, 10, (x) => x.fill('#4a4f5c').rows(0, 0, { d: '#333743', c: '#b5a98c' }, ['dddddddd', '........', '........', 'c.c.c.c.', '........', '........', '........', '........', '.dd...dd', 'd.dd.d.d'])),
    // ---- crow
    feathers: p(8, 8, (x) => x.fill('#2f2f3c').rows(0, 0, { l: '#474a5c', d: '#1d1c26' }, ['l...l...', '........', 'd.ld.ld.', '........', '..l...l.', '........', 'ld.ld.ld', 'dddddddd'])),
    wing: pic({ a: '#3a3b4b', b: '#2f2f3c', d: '#1d1c26' }, ['aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'bbabbabbabba', 'bbdbbdbbdbbd', 'bbdbbdbbdbbd', 'bbdbbdbb.bbd', 'bbdb.dbb.bbd', '.bdb.db..bb.', '.bd...b...b.', '.b....b.....']),
    crowFace: sides({ ...eye, f: '#2f2f3c', g: '#6e6a70', r: '#a8653a' }, ['ffffff', 'gggfff', 'wwkgff', 'wkkgff', 'gggfff', 'ffffff'], ['ffffff', 'fggggf', 'fgwkgf', 'fggggf', 'ffffff', 'ffffff']),
    cassock: p(12, 10, (x) => x.fill('#a8783a').rows(0, 0, { d: '#7a5428', l: '#c2924e', g: '#6c6a58' }, ['dddddddddddd', 'l..d...d..l.', '...d...dggg.', 'ddddddddgggd', '.d...d..ggg.', '.d...d...d..', 'dddddddddddd', '...d...d...d', '...d.. d...d', 'd.dd..dd.d.d'])),
    cassockE: p(12, 10, (x) => x.fill('#7c2d28').rows(0, 0, { d: '#d9a441', l: '#98423a' }, ['dddddddddddd', 'l..d...d..l.', '...d...d....', 'dddddddddddd', '.d...d...d..', '.d...d...d..', 'dddddddddddd', '...d...d...d', '...d...d...d', 'dddddddddddd'])),
    // ---- lantern
    paper: p(24, 14, (x) => {
      x.bands('#c98a4a', '#eec27c', '#f3d69a', '#eec27c', '#b9743c');
      for (const y of [2, 5, 8, 11]) x.rect(0, y, 24, 1, '#c08a52');
      // One tired face, one eyebrow higher than the other, a brush drip under the eye.
      x.rows(6, 3, { k: '#2a1c1c', r: '#a83a2c' }, ['kkk.....kkk', '...k.......', '.kk......k.', 'kkkk....kkk', '.kk......k.', '.k.........', '.k..kkkk...', '...k...kk..', 'rr.......rr']);
    }),
    paperE: p(24, 14, (x) => {
      x.bands('#8d3a4a', '#d9727a', '#eea092', '#d9727a', '#7a2f44');
      for (const y of [2, 5, 8, 11]) x.rect(0, y, 24, 1, '#a34a56');
      x.rows(6, 2, { k: '#2a1420', y: '#ffdf9a' }, ['k.........k', '.kk.....kk.', '...........', 'kkkk...kkkk', '.yk.....yk.', '...........', '..k.....k..', '...kkkkk...', '...k.k.k...']);
    }),
    strip: pic({ a: '#e0c08a', b: '#b98a55', k: '#a83a2c' }, ['aaaaa', 'abaab', 'akkka', 'aakaa', 'akkka', 'aakaa', 'akaka', 'abaaa', 'aa.ab', 'a..a.', 'a....']),
    // ---- bat
    batFur: plain('#5a4048', '#3c2a34', '#5a4048', 8, 8),
    batFace: pic({ ...eye, f: '#5a4048', d: '#3c2a34', n: '#a8746a' }, ['ffffffff', 'dwwffwwd', 'dwkffkwd', 'ffffffff', 'fffnnfff', 'ffnddnff', 'fffwfwff', 'dddddddd']),
    batWing: pic({ m: '#7a4a48', d: '#3c2a34', l: '#91605a' }, ['dddddddddd', 'dmmdmmmdmm', 'dmmdmmmdmm', '.dmmdmmmdm', '.dmmdmlmdm', '..dmmdmmd.', '..d.mdmmd.', '....d..d..']),
    coin: pic({ y: '#d9a441', d: '#8f6426', k: '#2b2119' }, ['.yyyyy.', 'yydddyy', 'ydkkkdy', 'ydk.kdy', 'ydkkkdy', 'yydddyy', '.yyyyy.']),
    // ---- worm
    roofTiles: p(16, 8, (x) => { x.fill('#96603c'); for (let i = 0; i < 16; i += 4) { x.rect(i, 0, 1, 8, '#5f3a28').rect(i + 1, 0, 1, 8, '#b07a50'); } x.rect(0, 6, 16, 1, '#5f3a28').rect(0, 7, 16, 1, '#7a4a30'); }),
    roofTilesE: p(16, 8, (x) => { x.fill('#3f7d6e'); for (let i = 0; i < 16; i += 4) { x.rect(i, 0, 1, 8, '#24504a').rect(i + 1, 0, 1, 8, '#6aa08a'); } x.rect(0, 6, 16, 1, '#24504a').rect(0, 7, 16, 1, '#d9a441'); }),
    wormSkin: plain('#c8a272', '#94704a', '#c8a272', 8, 4),
    maskHalfL: pic({ s: '#a7a08c', d: '#6f6a5c', l: '#c4bda6', k: '#3c382f' }, ['..sslll', '.sssssl', 'dddssss', 'sssddss', 'skkksss', 'dssskks', 'ssssssd', 'ssssssd', 'dsssddd', '.dssssk', '..dsskk', '...ddss']),
    maskHalfR: pic({ s: '#a7a08c', d: '#6f6a5c', l: '#c4bda6', k: '#3c382f' }, ['lllss..', 'lssssk.', 'ssssdkk', 'ssdddks', 'ssskkkk', 'skkssss', 'dssssss', 'dssssss', 'dddssss', 'kkkssd.', 'kssdd..', 'sdd....']),
    // ---- ox
    oxHide: plain('#5c4a3c', '#3f3229', '#6c5848'),
    skullSide: sides({ b: '#cfc0a0', d: '#97876a', k: '#1a1518', r: '#d0603a' }, ['bbbbbbbbd', 'bbkkkbbbd', 'bkkkkkbbd', 'bkkrkkbbd', 'bbkkkbbdd', 'bbbbbbbdd', 'dbbbbdddd', 'kdkdkdddd'], ['bbbbbbbbd', 'bbbkkbbbd', 'bbkkkkbbd', 'bbkrkkbbd', 'bbbkkdbdd', 'bbbbbdbdd', 'dbbbdbddd', 'kdkdkdddd']),
    skullFront: pic({ b: '#cfc0a0', d: '#97876a', k: '#1a1518', r: '#b5382e' }, ['bbbbrbbbbb', 'bbbrrrbbbb', 'kkbbrbbbkk', 'kkbbbbbbkk', 'kkbbbbbbkb', 'bbbkbkbbbb', 'dbbkbkbbbd', 'dkdkdkdkdd']),
    kilt: p(12, 8, (x) => x.fill('#6e3b2c').rows(0, 0, { d: '#47261f', t: '#cdb98a', k: '#7c2d28', y: '#a8895a' }, ['yyyyyyyyyyyy', 'ddddddddddd.', '..tt...d.ttd', '..tk...d.ktd', '..tt...d.ttd', 'd.kt.d...tk.', 'd.tt.d...tt.', 'dd..ddd.d..d'])),
    stele: p(8, 14, (x) => x.fill('#7b7a74').rows(0, 0, { d: '#55544f', k: '#3a3936', l: '#99978c', m: '#6b7350' }, ['llllllll', 'l.....dd', '..kkk..d', '...k...d', '..kkk..d', '.......d', '..k.k..d', '..kkk..d', '...k...d', '.......d', 'mm.kkk.d', 'mmm.k..d', 'mmmm..dd', 'dddddddd'])),
    // ---- spiders
    chitin: plain('#3d3040', '#241c2a', '#54435a'), chitinE: plain('#4c3a28', '#2b2018', '#6e5638'),
    spiderFace: pic({ k: '#17131a', c: '#3d3040', e: '#d86a4a', d: '#241c2a' }, ['cccccccc', 'cecccecc', 'cccceccc', 'eecceecc', 'eecceedc', 'cccccccc', 'dkkdkkdd']),
    opera: pic({ w: '#ddd3bd', k: '#1c1620', r: '#a8322c', d: '#a89c88', g: '#c79a48' }, ['..ggggggggg..', '.gwwwrrrwwwg.', 'wwwwwrrrwwwww', 'kkkwwwrwwwkkk', 'wkkkkwrwkkkkw', 'wrkwkkwkkwkrw', 'wrrkkkwkkkrrw', 'wwrrrwwwwrrww', 'wwwrwwwwwwrww', '.wwwwwkwwwwd.', '.wwwkrrrkwwd.', '..wwwkkkwwd..', '...ddwwddd...', '.....ddd.....']),
    operaE: pic({ w: '#2c2a30', k: '#e0d6bc', r: '#d9a441', d: '#17151a', g: '#a8322c' }, ['..ggggggggg..', '.gwwwrrrwwwg.', 'wwwwwrrrwwwww', 'kkkwwwrwwwkkk', 'wkkkkwrwkkkkw', 'wrkwkkwkkwkrw', 'wrrkkkwkkkrrw', 'wwrrrwwwwrrww', 'wwwrwwwwwwrww', '.wwwwwkwwwwd.', '.wwwkrrrkwwd.', '..wwwkkkwwd..', '...ddwwddd...', '.....ddd.....']),
    // ---- moth
    mothWing: pic({ a: '#8d7a86', b: '#6d5a78', g: '#b59a4e', k: '#2e2434', c: '#d3c3a6' }, ['..aaaaaaaaaa..', '.agggaaagggaa.', 'aagbgaaagbgaaa', 'abgggbbbgggbba', 'abbbbbbbbbbbba', 'aabcccccccbbba', 'abbckkkkccbgba', 'aabckggkkcbgga', 'abbckkkkccbgba', 'aabcccccccbba.', '.abbbbgbbbbba.', '.aabbgggbbba..', '..gg.bgb.gg...', '..g...g...g...']),
    mothWingE: pic({ a: '#c9a24c', b: '#7c2d38', g: '#ecd9a0', k: '#1d1622', c: '#ecd9a0' }, ['..aaaaaaaaaa..', '.agggaaagggaa.', 'aagbgaaagbgaaa', 'abgggbbbgggbba', 'abbbbbbbbbbbba', 'aabcccccccbbba', 'abbckkkkccbgba', 'aabckggkkcbgga', 'abbckkkkccbgba', 'aabcccccccbba.', '.abbbbgbbbbba.', '.aabbgggbbba..', '..gg.bgb.gg...', '..g...g...g...']),
    mothFur: p(8, 8, (x) => x.bands('#d3c3a6', '#b8a68a').rows(0, 3, { p: '#6d5a78', g: '#b59a4e' }, ['pppppppp', 'pgppgppg', 'pppppppp'])),
    mothFace: pic({ f: '#d3c3a6', d: '#a8967a', k: '#2e2434', r: '#8a3a40' }, ['ffffff', 'kkffkk', 'krffkk', 'kkffrk', 'fddddf', 'ffddff']),
    // ---- mantis
    mantisSkin: plain('#7d8a55', '#566239', '#97a268'), mantisSkinE: plain('#a58f86', '#775f5c', '#c4aea0'),
    mantisFace: sides({ f: '#7d8a55', d: '#566239', y: '#d6c06a', k: '#1c1a16' }, ['ffffff', 'ddffff', 'yyydff', 'yykydf', 'yyyydf', 'dyydff', 'ffffdd'], ['ffffff', 'fddfff', 'fyyydf', 'fyykdf', 'fyyydf', 'ffddff', 'ffffdd']),
    robe: p(12, 12, (x) => x.fill('#c0b498').rows(0, 0, { r: '#b5382e', d: '#8f8468', k: '#7c2d28' }, ['dddddddddddd', '...d....d...', '....d..d....', '.....dd.....', 'rrrrrrrrrrrr', 'rkrrrrkrrrrr', 'kkkkkkkkkkkk', '..d.....d...', '..d.....d...', '..d..d..d...', 'd.d..d..d.d.', 'dd.ddd.dd.dd'])),
    robeE: p(12, 12, (x) => x.fill('#33303c').rows(0, 0, { r: '#d9a441', d: '#1e1c26', k: '#8f6426' }, ['dddddddddddd', '...d....d...', '....d..d....', '.....dd.....', 'rrrrrrrrrrrr', 'rkrrrrkrrrrr', 'kkkkkkkkkkkk', '..d.....d...', '..d.....d...', '..d..d..d...', 'd.d..d..d.d.', 'dd.ddd.dd.dd'])),
    scythe: p(6, 12, (x) => x.fill('#a9ae78').rows(0, 0, { l: '#dfe0b8', d: '#6b7346' }, ['l....d', 'll...d', 'l....d', 'll...d', 'l....d', 'll...d', 'l....d', 'll...d', 'l....d', 'll...d', 'l....d', 'dddddd'])),
    // ---- imp
    soot: plain('#3b3136', '#241d22', '#4d4046'),
    impFace: pic({ s: '#3b3136', k: '#120e12', d: '#241d22' }, ['ssssssss', 'kkssskkk', 'kkssskkk', 'ssssssss', 'sskkkkss', 'dddddddd']),
    pot: p(16, 8, (x) => x.fill('#8a5a40').rows(0, 0, { d: '#5e3a2c', l: '#a87456', k: '#3c2622' }, ['llllllllllllllll', 'dddddddddddddddd', '................', '..d.d.d.d.d.d.d.', '................', '.....kk.........', '......kk........', 'dddddddddddddddd'])),
    apron: p(8, 8, (x) => x.fill('#7c2d28').rows(0, 0, { d: '#551f1e', y: '#c79a48' }, ['dddddddd', 'd......d', 'd.yyyy.d', 'd.y..y.d', 'd..yy..d', 'd......d', 'd..d...d', 'dd.dd.dd'])),
    // ---- golem
    clay: plain('#a8623e', '#7a432c', '#bd7850'),
    /** Three-colour glaze running down over bare clay. */
    glaze: p(16, 14, (x) => { x.fill('#a8623e'); const c = ['#3f7d5e', '#3f7d5e', '#c98d34', '#c98d34', '#d8caa0', '#3f7d5e', '#c98d34', '#3f7d5e'], len = [11, 8, 12, 7, 10, 13, 6, 9]; c.forEach((k, i) => { x.rect(i * 2, 0, 2, len[i]!, k).dot(i * 2, len[i]!, k).rect(i * 2, 1, 1, 3, i === 4 ? '#efe6c6' : i % 2 ? '#dba84e' : '#62a07c'); }); }),
    glazeE: p(16, 14, (x) => { x.fill('#6b4a4c'); const c = ['#33456e', '#33456e', '#d8caa0', '#5d6fa0', '#33456e', '#d8caa0', '#33456e', '#5d6fa0'], len = [11, 8, 12, 7, 10, 13, 6, 9]; c.forEach((k, i) => { x.rect(i * 2, 0, 2, len[i]!, k).dot(i * 2, len[i]!, k).rect(i * 2, 1, 1, 3, '#8d9cc4'); }); }),
    /** Bare clay once the glaze is off, with the drips left as stains. */
    crazed: p(16, 14, (x) => x.fill('#8a5238').rows(0, 0, { d: '#5e3526', s: '#7a6a48' }, ['ss..sss...ss..s.', 's.d...s..d......', '...d....dd...d..', '....dd.d...dd...', '......d...d.....', '..d..d...d......', 'dd..d.....d..dd.', '...d.......dd...', '..d...d.....d...', '.d.....dd....d..', '.........d......', '....d.....d...d.', '...d.......d.d..', 'dddddddddddddddd'])),
    golemFace: sides({ c: '#a8623e', d: '#7a432c', k: '#24150f', w: '#d8caa0' }, ['cccccccccd', 'ddddcccccd', 'cddddccccd', 'cwkkwccccd', 'cwkkwccddd', 'ccwwccccdd', 'cccccccccd', 'ddddcccccd', 'kcccdddccd', 'cccccccddd'], ['cccccccccd', 'cccccccccd', 'cdddddcccd', 'dcwkwccccd', 'ccwkwccddd', 'cccwccccdd', 'cccccccccd', 'ddddcccccd', 'kcccdddccd', 'cccccccddd']),
    golemFront: pic({ c: '#a8623e', d: '#7a432c', k: '#24150f', w: '#d8caa0' }, ['cccccccccccc', 'ddddccccdddd', 'cddddccdddcc', 'wkkwcccwkwcc', 'wkkwcddcwkwc', 'cwwcccdccccc', 'ccccddddcccc', 'cddddddddddc', 'dckkkkkkkccd', 'dcccccccccdc']),
    // ---- elites
    pennant: pic({ a: '#d9a441', d: '#8f6426', k: '#2b2119' }, ['aaaaaaaaaaaa', 'akkkaaakaaad', 'aakaaakkkad.', 'akkkaaakad..', 'aakaakkkkad.', 'aakaaakaaaad', 'dddddddddddd']),
    plain,
  };
}
