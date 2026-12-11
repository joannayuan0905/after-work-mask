// 96×96 整數像素畫布。場景先畫進「調色盤索引」緩衝區，
// 再透過調色盤階梯（fade ramp）映射成顏色——暗場轉場就是整個調色盤一階一階往深色走。
import {
  PAL,
  type Key,
  type ExprKey,
  MASK_BIG,
  MASK_SMALL,
  CHIBI_SIT,
  CHIBI_SIT_SOFT,
  TEACUP,
  STEAM_BIG,
  CUP_SMALL,
  STEAM_SMALL,
  PENDANT,
  DESK_LAMP,
} from './sprites';
import type { SceneId } from './script';

export const GRID = 96;

/** 每個顏色往深色走的 5 階（0 = 原色，4 = 全暗）。全部只用調色盤裡的色。 */
const RAMP: Record<Key, Key[]> = {
  K: ['K', 'K', 'K', 'K', 'K'],
  S: ['S', 'S', 'K', 'K', 'K'],
  D: ['D', 'S', 'S', 'K', 'K'],
  W: ['W', 'H', 'H', 'K', 'K'],
  M: ['M', 'W', 'H', 'K', 'K'],
  C: ['C', 'P', 'M', 'W', 'K'],
  P: ['P', 'M', 'W', 'H', 'K'],
  A: ['A', 'M', 'W', 'H', 'K'],
  G: ['G', 'A', 'M', 'W', 'K'],
  V: ['V', 'v', 'S', 'K', 'K'],
  H: ['H', 'H', 'K', 'K', 'K'],
  v: ['v', 'S', 'K', 'K', 'K'],
};
export const FADE_STEPS = 4;

const KEYS = Object.keys(PAL) as Key[];
const RGB = KEYS.map((k) => {
  const h = PAL[k];
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
});
const IDX = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>;
const RAMP_IDX = KEYS.map((k) => RAMP[k].map((r) => IDX[r]));

export class PixelBuffer {
  buf = new Uint8Array(GRID * GRID);

  fill(c: Key) {
    this.buf.fill(IDX[c]);
  }
  set(x: number, y: number, c: Key) {
    if (x >= 0 && x < GRID && y >= 0 && y < GRID) this.buf[y * GRID + x] = IDX[c];
  }
  rect(x0: number, y0: number, x1: number, y1: number, c: Key) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c);
  }
  hline(x0: number, x1: number, y: number, c: Key) {
    this.rect(x0, y, x1, y, c);
  }
  vline(x: number, y0: number, y1: number, c: Key) {
    this.rect(x, y0, x, y1, c);
  }
  checker(x0: number, y0: number, x1: number, y1: number, c: Key, parity = 0) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((x + y) % 2 === parity) this.set(x, y, c);
  }
  sprite(rows: string[], x: number, y: number, shear?: (row: number) => number) {
    rows.forEach((r, j) => {
      const dx = shear ? shear(j) : 0;
      for (let i = 0; i < r.length; i++) if (r[i] !== '.') this.set(x + i + dx, y + j, r[i] as Key);
    });
  }
  /** 光錐：每 step 列左右各外擴 1px，邊緣是規則的像素階梯；可加棋盤格邊緣。 */
  cone(y0: number, y1: number, l: number, r: number, step: number, c: Key, fringe = 1, dither = false) {
    for (let y = y0; y <= y1; y++) {
      const gr = Math.floor((y - y0) / step);
      const lo = l - gr,
        hi = r + gr;
      for (let x = lo; x <= hi; x++) if (!dither || (x + y) % 2 === 0) this.set(x, y, c);
      for (let k = 1; k <= fringe; k++) for (const x of [lo - k, hi + k]) if ((x + y) % 2 === 0) this.set(x, y, c);
    }
  }

  blit(img: ImageData, fade = 0) {
    const d = img.data;
    const step = Math.max(0, Math.min(FADE_STEPS, fade));
    for (let i = 0; i < this.buf.length; i++) {
      const c = RGB[RAMP_IDX[this.buf[i]][step]];
      d[i * 4] = c[0];
      d[i * 4 + 1] = c[1];
      d[i * 4 + 2] = c[2];
      d[i * 4 + 3] = 255;
    }
  }
}

export interface SceneState {
  expr: ExprKey;
  steam: 0 | 1;
  /** 燈光閃一下：金色核心暫時降一階成琥珀 */
  flicker: boolean;
}

/** 好奇時歪頭：上半部往右推 1px、下半部往左 1px，手繪式的像素傾斜 */
const tilt = (rows: number) => (j: number) => (j < rows * 0.3 ? 1 : j > rows * 0.75 ? -1 : 0);

// ───────────────────────── A：遠景（到家）／ C：結局（同一間房，光更暖、距離更近）
function drawRoom(cv: PixelBuffer, s: SceneState, warm: boolean) {
  const floorY = 80;
  cv.fill('S');
  cv.rect(0, floorY, 95, 95, 'K');
  cv.hline(0, 95, floorY, 'D');
  for (const [x0, y] of [
    [4, 86],
    [52, 90],
    [78, 85],
    [26, 93],
  ])
    cv.hline(x0, x0 + 7, y, 'S');

  const lampX = 62;
  const core: Key = s.flicker ? 'A' : 'G';
  cv.vline(lampX + 5, 0, 20, 'H');
  // 光束：遠景是深木色平塗；結局內層換成中木色，整體暖一階（仍是平塗）
  cv.cone(28, 63, lampX + 3, lampX + 8, 3, 'W', 1);
  if (warm) cv.cone(29, 63, lampX + 4, lampX + 7, 4, s.flicker ? 'W' : 'M', 1);
  cv.sprite(PENDANT, lampX, 21);
  if (s.flicker) cv.hline(lampX + 4, lampX + 7, 27, 'A');

  // 桌子
  const tx0 = 40,
    tx1 = 86,
    ty = 64;
  cv.hline(tx0, tx1, ty, 'M');
  cv.hline(tx0, tx1, ty + 1, 'M');
  cv.hline(tx0, tx1, ty + 2, 'W');
  cv.hline(tx0 + 1, tx1 - 1, ty + 3, 'H');
  // 桌面上的光池：琥珀＋金色核心＋棋盤格邊緣（結局更寬）
  const w = warm ? 4 : 0;
  cv.hline(lampX - 7 - w, lampX + 18 + w, ty, 'A');
  cv.hline(lampX - 5 - w, lampX + 16 + w, ty + 1, 'A');
  cv.hline(lampX - 1 - w, lampX + 12 + w, ty, core);
  if (warm) cv.hline(lampX + 1, lampX + 10, ty + 1, core);
  cv.checker(lampX - 10 - w, ty, lampX - 8 - w, ty + 1, 'A');
  cv.checker(lampX + 19 + w, ty, Math.min(tx1, lampX + 21 + w), ty + 1, 'A');
  for (const x of [tx0 + 2, tx1 - 3]) {
    cv.rect(x, ty + 3, x + 1, floorY - 1, 'W');
    cv.vline(x + 1, ty + 4, floorY - 1, 'H');
  }
  cv.checker(tx0 + 4, floorY + 1, tx1 - 4, floorY + 1, 'H');
  // 結局：地板上也落了一小塊暖光
  if (warm) cv.checker(lampX - 6, floorY + 2, lampX + 18, floorY + 3, 'W', 1);

  // 面具
  const expr: ExprKey = s.expr;
  cv.sprite(MASK_SMALL[expr], lampX, ty - 14, expr === 'curious' ? tilt(14) : undefined);
  cv.checker(lampX + 2, ty - 1, lampX + 11, ty - 1, 'M');

  // 茶杯（倒了茶之後才在桌上）
  if (warm) {
    cv.sprite(CUP_SMALL, 46, ty - 6);
    cv.sprite(STEAM_SMALL[s.steam], 47, ty - 12);
  }

  // 凳子＋主角：結局時坐得離桌子近一點
  const cx = warm ? 21 : 14,
    seat = 67;
  cv.hline(cx + 3, cx + 14, seat, 'M');
  cv.hline(cx + 3, cx + 14, seat + 1, 'W');
  cv.rect(cx + 4, seat + 2, cx + 5, floorY - 1, 'W');
  cv.rect(cx + 12, seat + 2, cx + 13, floorY - 1, 'W');
  cv.hline(cx + 6, cx + 11, seat + 7, 'H');
  cv.checker(cx + 3, floorY + 1, cx + 14, floorY + 1, 'H');
  cv.sprite(warm ? CHIBI_SIT_SOFT : CHIBI_SIT, cx, seat - 25);
}

// ───────────────────────── B：桌上特寫
function drawClose(cv: PixelBuffer, s: SceneState) {
  cv.fill('K');
  const top = 68;
  cv.rect(0, top, 95, top + 5, 'M');
  cv.hline(0, 95, top, 'W');
  cv.rect(0, top + 6, 95, top + 11, 'W');
  cv.hline(0, 95, top + 12, 'H');

  const lx = 8,
    ly = top - 21;
  const core: Key = s.flicker ? 'A' : 'G';
  // 修正後的光束：兩階平塗——外層琥珀、內層柔金，邊緣一排乾淨的棋盤格
  cv.cone(ly + 8, top - 1, lx + 3, lx + 12, 1, 'A', 1);
  cv.cone(ly + 8, top - 1, lx + 5, lx + 10, 2, core, 1);
  // 桌面光池
  cv.rect(lx - 5, top + 1, lx + 33, top + 4, 'A');
  cv.rect(lx + 1, top + 1, lx + 25, top + 3, core);
  cv.checker(lx + 34, top + 1, lx + 36, top + 4, 'A');
  cv.checker(lx - 7, top + 1, lx - 6, top + 4, 'A');
  cv.hline(lx - 5, lx + 33, top + 5, 'M');
  cv.sprite(DESK_LAMP, lx, ly);
  if (s.flicker) cv.hline(lx + 5, lx + 10, ly + 7, 'A');
  // 幾顆飄在光裡的小灰塵
  cv.set(lx + 24, top - 13, 'A');
  cv.set(lx + 19, top - 7, 'G');

  // 面具（靠在桌緣，吃到燈光）
  const mx = 38;
  cv.hline(mx + 4, mx + 18, top + 4, 'H');
  cv.sprite(MASK_BIG[s.expr], mx, top + 4 - 22, s.expr === 'curious' ? tilt(22) : undefined);
  // 茶杯＋兩格熱氣
  const cx = 70;
  cv.hline(cx + 1, cx + 12, top + 2, 'H');
  cv.sprite(TEACUP, cx, top + 2 - 11);
  cv.sprite(STEAM_BIG[s.steam], cx + 1, top + 2 - 22);
}

export function drawScene(cv: PixelBuffer, scene: SceneId, s: SceneState) {
  if (scene === 'close') drawClose(cv, s);
  else drawRoom(cv, s, scene === 'end');
}

/** 給「存成圖片」用：把精靈畫到一般 2D context 上 */
export function paintSprite(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, unit: number) {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      if (r[i] === '.') continue;
      ctx.fillStyle = PAL[r[i] as Key];
      ctx.fillRect(x + i * unit, y + j * unit, unit, unit);
    }
  });
}
