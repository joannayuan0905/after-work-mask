// 調色盤與手繪像素精靈（沿用 mask-pixel-samples/make_samples.py 的矩陣）。
// '.' = 透明。每列寬度必須一致（測試會檢查）。

export const PAL = {
  K: '#151626', // 深暮靛
  S: '#252842', // 石板藍
  D: '#3d4366', // 灰藍
  W: '#4a3531', // 深木
  M: '#735043', // 中木
  C: '#f0e6d2', // 奶油白
  P: '#e8c2a0', // 蜜桃膚
  A: '#e8b25c', // 琥珀燈
  G: '#f7dc94', // 柔金
  V: '#5d7d78', // 鼠尾草毛衣
  H: '#2b1e22', // 深棕（輪廓）
  v: '#435f5b', // 深鼠尾草（毛衣陰影）
} as const;

export type Key = keyof typeof PAL;

const g = (s: string): string[] => s.trim().split('\n').map((r) => r.trim());

// ── 面具（大，特寫用）：表情只改臉部第 7–15 列
const MASK_BIG_TOP = g(`
.......HHHHHHH.......
.....HHCCCCCCCHH.....
....HCCCCCCCCCCCH....
...HCCGCCCCCCCCCCH...
..HCCGCCCCCCCCCCCCH..
..HCCCCCCCCCCCCCCPH..
.HCCCCCCCCCCCCCCCCPH.
`);
const MASK_BIG_BOTTOM = g(`
..HCCCCCCCCCCCCCCPH..
...HCCCCCCCCCCCCPH...
...HCCCCCCCCCCCPPH...
....HCCCCCCCCCPPH....
.....HHCCCCCCPHH.....
.......HHHHHHH.......
`);
const BIG_FACES = {
  // 彎彎笑眼＋上揚的嘴（白天那張臉）
  smile: g(`
.HCCCHHHCCCCCHHHCCPH.
.HCCHCCCHCCCHCCCHCPH.
.HCCHCCCHCCCHCCCHCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCPPCCCCCCCCCCCPPPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCCCHCCCCCCCHCCCPH.
.HCCCCCHCCCCCHCCCPPH.
..HCCCCCHHHHHCCCCPH..
`),
  // 圓圓的豆豆眼＋小小的 o 嘴（好奇，會歪頭）
  curious: g(`
.HCCCCCCCCCCCCCCCCPH.
.HCCCHHCCCCCCCHHCCPH.
.HCCCHHCCCCCCCHHCCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCPPCCCCCCCCCCCPPPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCCCCCCCHCCCCCCCPH.
.HCCCCCCCHCHCCCCCPPH.
..HCCCCCCCHCCCCCCPH..
`),
  // 往下彎的閉眼（溫柔、睏）
  soft: g(`
.HCCCCCCCCCCCCCCCCPH.
.HCCHCCCHCCCHCCCHCPH.
.HCCCHHHCCCCCHHHCCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCPPCCCCCCCCCCCPPPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCCCCCHCCCHCCCCPPH.
..HCCCCCCHHHCCCCCPH..
`),
  // 一字閉眼＋一字嘴（安靜休息）
  rest: g(`
.HCCCCCCCCCCCCCCCCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCHHHHCCCCCHHHHCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCPPCCCCCCCCCCCPPPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCCCCCCCCCCCCCCCPH.
.HCCCCCCCHHHCCCCCPPH.
..HCCCCCCCCCCCCCCPH..
`),
};

// ── 面具（小，遠景用）
const MASK_SMALL_TOP = g(`
....HHHHH....
..HHCCCCCHH..
.HCCCCCCCCCH.
.HCCCCCCCCCH.
`);
const MASK_SMALL_BOTTOM = g(`
.HCCCCCCCPPH.
..HCCCCCPPH..
...HHCCPHH...
.....HHH.....
`);
const SMALL_FACES = {
  smile: g(`
HCCHHCCCHHCPH
HCHCCHCHCCHPH
HCCCCCCCCCCPH
HCPPCCCCCPPPH
HCCCHCCCHCCPH
.HCCCHHHCCPH.
`),
  curious: g(`
HCCCCCCCCCCPH
HCCHCCCCHCCPH
HCCCCCCCCCCPH
HCPPCCCCCPPPH
HCCCCCHCCCCPH
.HCCCHCHCCPH.
`),
  soft: g(`
HCCCCCCCCCCPH
HCHCCHCHCCHPH
HCCHHCCCHHCPH
HCPPCCCCCPPPH
HCCCHCCCHCCPH
.HCCCHHHCCPH.
`),
  rest: g(`
HCCCCCCCCCCPH
HCHHHCCHHHCPH
HCCCCCCCCCCPH
HCPPCCCCCPPPH
HCCCCCCCCCCPH
.HCCCHHHCCPH.
`),
};

export type ExprKey = keyof typeof BIG_FACES;
export const MASK_BIG = Object.fromEntries(
  Object.entries(BIG_FACES).map(([k, f]) => [k, [...MASK_BIG_TOP, ...f, ...MASK_BIG_BOTTOM]]),
) as Record<ExprKey, string[]>;
export const MASK_SMALL = Object.fromEntries(
  Object.entries(SMALL_FACES).map(([k, f]) => [k, [...MASK_SMALL_TOP, ...f, ...MASK_SMALL_BOTTOM]]),
) as Record<ExprKey, string[]>;

// ── 主角（Q 版，3/4 側面朝右，坐在凳子上）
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
const BODY_STOOL = g(`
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
.............HWWWH
.............HHHHH
`);
export const CHIBI_SIT = [...HEAD_R, ...BODY_STOOL];
export const CHIBI_SIT_SOFT = [...HEAD_R_SOFT, ...BODY_STOOL];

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

// ── 小茶杯（遠景、結局用）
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

export const SPRITES: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(MASK_BIG).map(([k, v]) => [`MASK_BIG.${k}`, v])),
  ...Object.fromEntries(Object.entries(MASK_SMALL).map(([k, v]) => [`MASK_SMALL.${k}`, v])),
  CHIBI_SIT,
  CHIBI_SIT_SOFT,
  TEACUP,
  'STEAM_BIG.0': STEAM_BIG[0],
  'STEAM_BIG.1': STEAM_BIG[1],
  CUP_SMALL,
  'STEAM_SMALL.0': STEAM_SMALL[0],
  'STEAM_SMALL.1': STEAM_SMALL[1],
  PENDANT,
  DESK_LAMP,
};
