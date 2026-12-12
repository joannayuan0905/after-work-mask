// 調色盤與手繪像素精靈。'.' = 透明。每列寬度必須一致（測試會檢查）。
// 每個場景只會用到其中 ≤12 色（測試會檢查）。

export const PAL = {
  K: '#151626', // 深暮靛
  S: '#252842', // 石板藍
  D: '#3d4366', // 灰藍
  B: '#687ca3', // 霧藍（黃昏天空、襯衫）
  L: '#a9c3cc', // 冷光（螢幕、窗邊亮光）
  W: '#4a3531', // 深木
  M: '#735043', // 中木
  R: '#a8645a', // 磚玫瑰（媽媽的開襟衫）
  C: '#f0e6d2', // 奶油白
  P: '#e8c2a0', // 蜜桃膚
  A: '#e8b25c', // 琥珀燈
  G: '#f7dc94', // 柔金
  V: '#5d7d78', // 鼠尾草毛衣
  v: '#435f5b', // 深鼠尾草（毛衣陰影）
  H: '#2b1e22', // 深棕（輪廓）
} as const;

export type Key = keyof typeof PAL;

const g = (s: string): string[] => s.trim().split('\n').map((r) => r.trim());
/** 左右翻轉（面向左） */
export const flip = (rows: string[]) => rows.map((r) => [...r].reverse().join(''));
/** 換色 */
export const recolor = (rows: string[], map: Partial<Record<Key, Key>>) =>
  rows.map((r) => r.replace(/[^.]/g, (c) => map[c as Key] ?? c));

// ───────────────────────── 九張面具
export type MaskId = 'yes' | 'sched' | 'haha' | 'bright' | 'ask' | 'joke' | 'fine' | 'nod' | 'dash';
export const MASK_IDS: MaskId[] = ['yes', 'sched', 'haha', 'bright', 'ask', 'joke', 'fine', 'nod', 'dash'];

// 小面具（11×9）：戴在臉上、遠景桌上、牆上。中間 7×5 是表情，'.' = 奶油白。
const SMALL_TOP = ['..HHHHHHH..', '.HCCCCCCCH.'];
const SMALL_BOTTOM = ['.HCCCCCPPH.', '..HHHHHHH..'];
// 中面具（15×14）：桌上特寫。中間 11×7 是表情。
const MED_TOP = ['....HHHHHHH....', '..HHCCCCCCCHH..', '.HCCCCCCCCCCCH.', '.HCGCCCCCCCCPH.'];
const MED_BOTTOM = ['.HCCCCCCCCCPPH.', '..HHCCCCCCPHH..', '....HHHHHHH....'];

type Px = [number, number, Key];
interface FaceDef {
  small: string;
  med: string;
  smallPx?: Px[];
  medPx?: Px[];
}

const FACES: Record<MaskId | 'rest', FaceDef> = {
  // 「好啊，明天早上前給你。」笑臉面具：彎彎笑眼＋張得很開的笑
  yes: {
    small: `
.H...H.
H.H.H.H
P.....P
.HHHHH.
..HPH..`,
    med: `
..H.....H..
.H.H...H.H.
...........
PP.......PP
..HHHHHHH..
...HPPPH...
....HHH....`,
  },
  // 「我還卡兩件，最快明天下午。」冷靜面具：細框眼鏡＋一字嘴
  sched: {
    small: `
DDD.DDD
.H...H.
.......
.......
..HHH..`,
    med: `
.DDDDDDDDD.
.D.H.D.H.D.
.DDD...DDD.
...........
...........
...HHHHH...
...........`,
  },
  // 「哈哈很會挑時間欸，我盡量。」圓場面具：瞇眼笑＋一滴汗
  haha: {
    small: `
.H...H.
H.H.H.H
P.....P
.H...H.
..HHH..`,
    smallPx: [
      [8, 1, 'D'],
      [8, 2, 'D'],
    ],
    med: `
..H.....H..
.H.H...H.H.
...........
PP.......PP
..H.....H..
...HHHHH...
...........`,
    medPx: [
      [12, 2, 'D'],
      [11, 3, 'D'],
      [12, 3, 'D'],
    ],
  },
  // 「很好啊！忙歸忙，但很充實。」報喜面具：星星眼＋大笑
  bright: {
    small: `
.A...A.
AAA.AAA
.A...A.
..HHH..
..HPH..`,
    med: `
..A.....A..
.AAA...AAA.
..A.....A..
...........
...HHHHH...
...HPPPH...
....HHH....`,
  },
  // 「先別講我，你跟阿哲後來咧？」反問面具：睜大的好奇眼睛＋小小的 o
  ask: {
    small: `
HH...HH
HH...HH
P.....P
...H...
.......`,
    med: `
.HH.....HH.
.HH.....HH.
...........
PP.......PP
.....H.....
....H.H....
.....H.....`,
  },
  // 「哪有以外啦。要不要點蛋糕？」自嘲面具：眨一隻眼＋貓咪嘴
  joke: {
    small: `
.H...H.
.H..H..
V....HV
.H.H.H.
..H.H..`,
    med: `
..H......H.
..H.....H..
.........H.
VV.......VV
...H.H.H...
....H.H....
...........`,
  },
  // 「有吃啦，我很好，你別擔心。」懂事面具：溫柔閉眼＋小小的笑
  fine: {
    small: `
H.H.H.H
.H...H.
P.....P
..H.H..
...H...`,
    med: `
.H.H...H.H.
..H.....H..
...........
PP.......PP
...H...H...
....HHH....
...........`,
  },
  // 「嗯嗯，我知道，我會想。」點頭面具：垂下的眼睛（畫的時候會往下點）
  nod: {
    small: `
.......
.......
PH...HP
.......
..HHH..`,
    med: `
...........
...........
.HHH...HHH.
PP.......PP
...........
....HHH....
...........`,
  },
  // 「我先去洗澡，等下要回訊息。」快閃面具：眼睛往旁邊瞄（門的方向）
  dash: {
    small: `
.......
..H..H.
..H..H.
P.....P
...HH..`,
    med: `
...........
...HH....HH
...HH....HH
PP.......PP
...........
.....HHH...
...........`,
  },
  // 結局：三張面具都閉上眼睛休息
  rest: {
    small: `
.......
HH...HH
P.....P
..H.H..
...H...`,
    med: `
...........
...........
.HHH...HHH.
PP.......PP
....H.H....
.....H.....
...........`,
  },
};

function build(top: string[], mids: string, bottom: string[], px: Px[] = []): string[] {
  const rows = [...top, ...g(mids).map((m) => `HC${m.replace(/\./g, 'C')}PH`), ...bottom];
  for (const [x, y, c] of px) rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1);
  return rows;
}

export const MASK_SMALL = Object.fromEntries(
  Object.entries(FACES).map(([k, f]) => [k, build(SMALL_TOP, f.small, SMALL_BOTTOM, f.smallPx)]),
) as Record<MaskId | 'rest', string[]>;
export const MASK_MED = Object.fromEntries(
  Object.entries(FACES).map(([k, f]) => [k, build(MED_TOP, f.med, MED_BOTTOM, f.medPx)]),
) as Record<MaskId | 'rest', string[]>;

// ───────────────────────── 人物（Q 版，先畫成面向右，需要時再翻轉）
// 主角：深木色頭髮、呆毛
const HEAD_R = g(`
........HH........
.........H........
.....HHHHHH.......
...HHWWWWWWHH.....
..HWWWWWWWWWWH....
.HWWMMWWWWWWWWH...
.HWMMWWWWWWWWWWH..
HWWWWWWWWWWWWWWWH.
HWWWWWWWWWWWWWWWH.
HWWWWWWWWPWWWPWWH.
HWWWWWPPPPPWPPPPH.
HWWWPPPPPPPPPPPPH.
HWWWPPPPPHPPPPHPH.
HWWWPPPPPHPPPPHPH.
.HWWPPPPPPPWWPPH..
..HHHPPPPPPPPPH...
....HHHHHHHHHH....
`);
// 結局：眼睛換成放鬆的彎線
const HEAD_R_SOFT = HEAD_R.map((r, i) =>
  i === 12 ? 'HWWWPPPPPPPPPPPPH.' : i === 13 ? 'HWWWPPPPHHPPPHHPH.' : r,
);
// 主管：整齊的短髮＋細框眼鏡
const HEAD_LEAD = g(`
..................
..................
.....HHHHHHH......
...HHHHHHHHHHH....
..HHHWWHHHHHHHH...
.HHHWWHHHHHHHHHH..
.HHHHHHHHHHHHHHH..
HHHHHHHHHHHHHHHHH.
HHHHHHHHHHHHPPPPH.
HHHHHPPPPPPPPPPPH.
HHHHPPPPPPPPPPPPH.
HHHPPPPPHHHHHHHHH.
HHHPPPPPHPHPPHPHH.
HHHPPPPPHHHPPHHHH.
.HHPPPPPPPPPPPPH..
..HHHPPPPPHHPPH...
....HHHHHHHHHH....
`);
// 朋友：鮑伯頭＋金色小髮夾
const HEAD_FRIEND = g(`
..................
......HHHHH.......
....HHWWWWWHH.....
...HWWWWWWWWWH....
..HWWWWWWWWWWWH...
.HWWGGWWWWWWWWWH..
.HWWGGWWWWWWWWWWH.
HWWWWWWWWWWWWWWWH.
HWWWWWWWWWWWWWWWH.
HWWWWWWWWPWWWWPWH.
HWWWWWPPPPPPPPPPH.
HWWWPPPPPPPPPPPPH.
HWWWPPPPPHPPPPHPH.
HWWWPPPPPHPPPPHPH.
HWWWPPPPPPPPPPPH..
HWWWHPPPPPPHPPH...
.HHH.HHHHHHHHH....
`);
// 媽媽：盤起來的髮髻、一撮白髮、笑瞇瞇的眼睛
const HEAD_MOM = g(`
......HHHH........
.....HWWWWH.......
.....HHWWHH.......
...HHWWWWWWHH.....
..HWWWCWWWWWWH....
.HWWWCWWWWWWWWH...
.HWWCWWWWWWWWWWH..
HWWWWWWWWWWWWWWWH.
HWWWWWWWWWWWWWWWH.
HWWWWWWWWPWWWPWWH.
HWWWWWPPPPPPPPPPH.
HWWWPPPPPPPPPPPPH.
HWWWPPPPHPHPPHPHH.
HWWWPPPPPPPPPPPPH.
.HWWPPPPPPPPRRPH..
..HHHPPPPPPPPPH...
....HHHHHHHHHH....
`);

// 坐姿身體（主角的毛衣；腳在右邊）
const BODY_SIT = g(`
.....HVVVVVVH.....
....HVVVVVVVVH....
....HVvVVVVVVVH...
....HVvVVVVVVVH...
....HVvvVVVVPPH...
....HvvvvvvHPPH...
....HDDDDDDDDDDDH.
....HDDDDDDDDDDDDH
.....HHHHHHHHHDDDH
..............HDDH
..............HDDH
..............HDDH
..............HDDH
..............HDDH
..............HDDH
.............HWWWH
.............HHHHH
`);
// 站姿身體
const BODY_STAND = g(`
.....HVVVVVVH.....
....HVVVVVVVVH....
...HVvVVVVVVVVH...
...HVvVVVVVVVVH...
...HVvVVVVVVVVH...
...HPvvVVVVVVPH...
...HPHvvvvvvHPH...
.....HDDDDDDH.....
.....HDDDDDDH.....
.....HDDHHDDH.....
.....HDDHHDDH.....
.....HDDHHDDH.....
....HHHHHHHHHH....
`);
// 主管：霧藍襯衫＋識別證
const BODY_LEAD = g(`
.....HBBBBBBH.....
....HBBBCBBBBH....
...HBBBBCBBBBBH...
...HBBBBCBBBBBH...
...HBBBBLBBBBBH...
...HPBBBBBBBBPH...
...HPHBBBBBBHPH...
.....HSSSSSSH.....
.....HSSSSSSH.....
.....HSSHHSSH.....
.....HSSHHSSH.....
.....HSSHHSSH.....
....HHHHHHHHHH....
`);

export const CHIBI_SIT = [...HEAD_R, ...BODY_SIT];
export const CHIBI_SIT_SOFT = [...HEAD_R_SOFT, ...BODY_SIT];
export const CHIBI_STAND = [...HEAD_R, ...BODY_STAND];
export const LEAD_STAND = flip([...HEAD_LEAD, ...BODY_LEAD]);
export const FRIEND_SIT = flip([...HEAD_FRIEND, ...recolor(BODY_SIT, { V: 'A', v: 'M' })]);
export const MOM_SIT = [...HEAD_MOM, ...recolor(BODY_SIT, { V: 'R', v: 'M' })];
/** 坐姿人物的高度：放在 floorY - SIT_H，腳剛好踩在地板上；椅面在 SIT_SEAT 那一列 */
export const SIT_H = CHIBI_SIT.length;
export const SIT_SEAT = HEAD_R.length + 8;

// ───────────────────────── 椅子（面向右：椅背在左；坐姿人物放在同一個 x，椅子放在 floorY - CHAIR.length）
// 木頭咖啡椅：中木＋深棕輪廓，四隻腳都踩在地上
export const CHAIR = g(`
.HHH..............
.HMH..............
.HMH..............
.HMH..............
.HMH..............
.HMH..............
.HMH..............
.HMH..............
.HMH..............
.HMH..............
.HMHHHHHHHHHHHHH..
.HMMMMMMMMMMMMMMH.
.HHHHHHHHHHHHHHHH.
.HMH.......HMH....
.HMH.......HMH....
.HMH.......HMH....
.HMHHHHHHHHHMH....
.HMH.......HMH....
.HHH.......HHH....
`);
// 辦公椅：霧藍椅墊＋深靛骨架、五爪腳
export const OFFICE_CHAIR = g(`
KKKK..............
KBBK..............
KBBK..............
KBBK..............
KBBK..............
KBBK..............
KBBK..............
KBBK..............
KKKK..............
.KK...............
.KKKKKKKKKKKKKKK..
.KBBBBBBBBBBBBBBK.
.KKKKKKKKKKKKKKKK.
.......KSK........
.......KSK........
.......KSK........
.......KSK........
..KKKKKKKKKKKKK...
..K.....K.....K...
`);

/** 小面具戴在頭上的位置（相對於人物精靈左上角；面向右） */
export const FACE_AT = { x: 5, y: 8 };
export const HEAD_ROWS = HEAD_R.length;

// ───────────────────────── 小物件
// 對話泡泡（尾巴在左下）
export const BUBBLE = g(`
.HHHHHHH.
HCCCCCCCH
HCHCHCHCH
HCCCCCCCH
.HHCHHHH.
..HH.....
`);

// 包包（掛在主角身邊）
export const BAG = g(`
...HHH...
..H...H..
.HHHHHHH.
HMMMMMMMH
HMMMAMMMH
HWWWWWWWH
.HHHHHHH.
`);

// ── 茶杯（大，特寫用）
export const TEACUP = g(`
.HHHHHHHHHH....
HMMMMMMMMMMH...
HCCCCCCCCCCHHH.
HCCCCCCCCCPHCCH
HCCCCCCCCCPHHCH
.HCCCCCCCCPHCH.
.HCCCCCCCPPHH..
..HCCCCCPPH....
HHHHHHHHHHHHH..
HCCCCCCCCCCPH..
.HHHHHHHHHHH...
`);
// 兩格交替的熱氣
export const STEAM_BIG = [
  g(`
...C.......
..C....C...
..C...C....
...C...C...
....C...C..
...C....C..
..C....C...
..C.....C..
...C.......
`),
  g(`
....C......
...C...C...
..C.....C..
..C....C...
...C..C....
....C..C...
...C....C..
...C...C...
..C........
`),
];

// ── 小茶杯（遠景、咖啡店、結局用）
export const CUP_SMALL = g(`
HHHHHHH..
HMMMMMHHH
HCCCCPH.H
HCCCCPHHH
.HCCPPH..
..HHHH...
`);
export const STEAM_SMALL = [
  g(`
.C..
..C.
.C.C
C..C
.C..
`),
  g(`
..C.
.C..
C.C.
C..C
..C.
`),
];

// ── 吊燈（遠景）
export const PENDANT = g(`
.....HH.....
....HAAH....
..HHAGAAHH..
.HAGAAAAAMH.
HAAAAAAAAAMH
HHHHHHHHHHHH
...HGGGGH...
`);
// 關燈時的吊燈
export const PENDANT_OFF = recolor(PENDANT, { A: 'M', G: 'W' });

// ── 小檯燈（特寫）
export const DESK_LAMP = g(`
....HHHHHHHH....
..HHAAAAAAAAHH..
.HAAGGAAAAAAAMH.
.HAGAAAAAAAAAMH.
HAAAAAAAAAAAAAMH
HAAAAAAAAAAAAMMH
HHHHHHHHHHHHHHHH
....HGGGGGGH....
......HMWH......
......HMWH......
......HMWH......
......HMWH......
......HMWH......
......HMWH......
......HMWH......
......HMWH......
......HMWH......
......HMWH......
...HHHHHHHHHH...
..HMMMMMMMMMMH..
..HWWWWWWWWWWH..
`);

// ── 辦公室螢幕
export const MONITOR = g(`
HHHHHHHHHHHHHH
HLLLLLLLLLLLLH
HLBBBBBLLLLLLH
HLLLLLLLLLLLLH
HLBBBBBBBBLLLH
HLLLLLLLLLLLLH
HLBBBBLLLLLLLH
HLLLLLLLLLLLLH
HHHHHHHHHHHHHH
.....HSSH.....
....HHHHHH....
`);

// ── 橘子盤（客廳）
export const FRUIT = g(`
..HHH.HHH..
.HAAAHAAAH.
HHHHHHHHHHH
HCCCCCCCCCH
.HHHHHHHHH.
`);

export const SPRITES: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(MASK_SMALL).map(([k, v]) => [`MASK_SMALL.${k}`, v])),
  ...Object.fromEntries(Object.entries(MASK_MED).map(([k, v]) => [`MASK_MED.${k}`, v])),
  CHIBI_SIT,
  CHIBI_SIT_SOFT,
  CHIBI_STAND,
  LEAD_STAND,
  FRIEND_SIT,
  MOM_SIT,
  BUBBLE,
  BAG,
  TEACUP,
  'STEAM_BIG.0': STEAM_BIG[0],
  'STEAM_BIG.1': STEAM_BIG[1],
  CUP_SMALL,
  'STEAM_SMALL.0': STEAM_SMALL[0],
  'STEAM_SMALL.1': STEAM_SMALL[1],
  PENDANT,
  PENDANT_OFF,
  DESK_LAMP,
  MONITOR,
  FRUIT,
  CHAIR,
  OFFICE_CHAIR,
};
