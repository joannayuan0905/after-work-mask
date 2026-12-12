// 96×96 整數像素畫布。場景先畫進「調色盤索引」緩衝區，
// 再透過調色盤階梯（fade ramp）映射成顏色——暗場轉場就是整個調色盤一階一階往深色走。
import {
  PAL,
  type Key,
  type MaskId,
  MASK_SMALL,
  MASK_MED,
  CHIBI_SIT,
  CHIBI_SIT_SOFT,
  CHIBI_STAND,
  LEAD_STAND,
  FRIEND_SIT,
  MOM_SIT,
  FACE_AT,
  BUBBLE,
  BAG,
  TEACUP,
  STEAM_BIG,
  CUP_SMALL,
  STEAM_SMALL,
  PENDANT,
  PENDANT_OFF,
  DESK_LAMP,
  MONITOR,
  FRUIT,
  CHAIR,
  OFFICE_CHAIR,
  SIT_H,
  MASK_IDS,
  flip,
} from './sprites';
import type { SceneId, Slot } from './script';

export const GRID = 96;

/** 每個顏色往深色走的 5 階（0 = 原色，4 = 全暗）。全部只用調色盤裡的色。 */
const RAMP: Record<Key, Key[]> = {
  K: ['K', 'K', 'K', 'K', 'K'],
  S: ['S', 'S', 'K', 'K', 'K'],
  D: ['D', 'S', 'S', 'K', 'K'],
  B: ['B', 'D', 'S', 'K', 'K'],
  L: ['L', 'B', 'D', 'S', 'K'],
  W: ['W', 'H', 'H', 'K', 'K'],
  M: ['M', 'W', 'H', 'K', 'K'],
  R: ['R', 'M', 'W', 'H', 'K'],
  C: ['C', 'P', 'M', 'W', 'K'],
  P: ['P', 'M', 'W', 'H', 'K'],
  A: ['A', 'M', 'W', 'H', 'K'],
  G: ['G', 'A', 'M', 'W', 'K'],
  V: ['V', 'v', 'S', 'K', 'K'],
  v: ['v', 'S', 'K', 'K', 'K'],
  H: ['H', 'H', 'K', 'K', 'K'],
};
export const FADE_STEPS = 4;

export const KEYS = Object.keys(PAL) as Key[];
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
  /** 外框 1px＋內部填色 */
  box(x0: number, y0: number, x1: number, y1: number, line: Key, fill: Key) {
    this.rect(x0, y0, x1, y1, line);
    this.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, fill);
  }
  checker(x0: number, y0: number, x1: number, y1: number, c: Key, parity = 0) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if ((((x + y) % 2) + 2) % 2 === parity) this.set(x, y, c);
  }
  /** 畫精靈；shear 讓每一列左右偏移（歪頭、彎腰）；dim 讓整張往暗一階（沒在說話的面具） */
  sprite(rows: string[], x: number, y: number, shear?: (row: number) => number, dim = 0) {
    rows.forEach((r, j) => {
      const dx = shear ? shear(j) : 0;
      for (let i = 0; i < r.length; i++) {
        if (r[i] === '.') continue;
        const k = r[i] as Key;
        this.set(x + i + dx, y + j, dim ? RAMP[k][dim] : k);
      }
    });
  }
  /** 只畫輪廓剪影（面具「喀」一聲戴上時的閃光） */
  silhouette(rows: string[], x: number, y: number, c: Key) {
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) if (r[i] !== '.') this.set(x + i, y + j, c);
    });
  }
  /** 光錐：每 step 列左右各外擴 1px，邊緣是規則的像素階梯；可加棋盤格邊緣。 */
  cone(y0: number, y1: number, l: number, r: number, step: number, c: Key, fringe = 1) {
    for (let y = y0; y <= y1; y++) {
      const gr = Math.floor((y - y0) / step);
      const lo = l - gr,
        hi = r + gr;
      for (let x = lo; x <= hi; x++) this.set(x, y, c);
      for (let k = 1; k <= fringe; k++) for (const x of [lo - k, hi + k]) if ((x + y) % 2 === 0) this.set(x, y, c);
    }
  }

  /** 每個顏色的使用次數（測試用：檢查每個場景的色數） */
  colors(): Key[] {
    const seen = new Set<number>(this.buf);
    return [...seen].map((i) => KEYS[i]);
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
  /** 熱氣、點頭等兩格動畫 */
  steam: 0 | 1;
  /** 燈光閃一下：金色核心暫時降一階成琥珀 */
  flicker: boolean;
  /** 今天已經選好的面具 */
  masks: Partial<Record<Slot, MaskId>>;
  /** 白天場景：主角現在臉上戴的面具 */
  wearing: MaskId | null;
  /** 「喀」戴上面具的三格動畫：1 閃光、2 卡上、3 餘光；0 = 沒有 */
  beat: 0 | 1 | 2 | 3;
  /** 誰在說話（頭上冒對話泡泡、主管彎腰） */
  talk: 'me' | 'other' | null;
  /** 特寫：正在說話的那一格面具 */
  active: Slot | null;
  /** 回到房間：0 關燈、1 燈泡亮、2 光束、3 全亮 */
  lamp: 0 | 1 | 2 | 3;
  /** 回到房間：窗外全黑了沒 */
  night: boolean;
  /** 回到房間：已經放在桌上的面具張數 */
  laid: number;
  /** 出門前：已經從牆上取下的面具排數（0–3） */
  packed: number;
}

export const initialState = (): SceneState => ({
  steam: 0,
  flicker: false,
  masks: {},
  wearing: null,
  beat: 0,
  talk: null,
  active: null,
  lamp: 3,
  night: true,
  laid: 3,
  packed: 0,
});

const ORDER: Slot[] = ['work', 'friends', 'family'];
const chosen = (s: SceneState) => ORDER.map((k) => s.masks[k]).filter((x): x is MaskId => Boolean(x));

/** 主角（或其他人）頭上的對話泡泡；toLeft = 尾巴朝右下（泡泡在說話者左上方） */
function bubble(cv: PixelBuffer, x: number, y: number, toLeft: boolean) {
  cv.sprite(toLeft ? flip(BUBBLE) : BUBBLE, x, y);
}

/** 主角臉上的面具＋「喀」的三格動畫。(fx, fy) 是面具左上角。 */
function faceMask(cv: PixelBuffer, s: SceneState, fx: number, fy: number, mirrored: boolean) {
  const id = s.wearing;
  if (!id) return;
  const rows = mirrored ? flip(MASK_SMALL[id]) : MASK_SMALL[id];
  if (s.beat === 1) {
    // 閃光：面具的剪影從上方 3px 落下
    cv.silhouette(rows, fx, fy - 3, 'C');
    return;
  }
  cv.sprite(rows, fx, fy);
  if (s.beat === 2) {
    // 卡上的瞬間：四個角各一道小小的光
    for (const [x, y] of [
      [fx - 2, fy - 1],
      [fx - 3, fy - 2],
      [fx + 12, fy - 1],
      [fx + 13, fy - 2],
      [fx - 2, fy + 9],
      [fx - 3, fy + 10],
      [fx + 12, fy + 9],
      [fx + 13, fy + 10],
    ])
      cv.set(x, y, 'C');
  } else if (s.beat === 3) {
    cv.set(fx + 12, fy - 2, 'C');
  }
}

/** 椅子＋坐在上面的人：腳踩地板、椅子四腳落地，地上一排棋盤格影子。facingLeft = 面向左（椅背在右）。 */
function seated(cv: PixelBuffer, x: number, floorY: number, person: string[], chair: string[], facingLeft = false, shadow: Key = 'H') {
  cv.checker(x + 1, floorY + 1, x + 16, floorY + 1, shadow);
  cv.sprite(facingLeft ? flip(chair) : chair, x, floorY - chair.length);
  cv.sprite(person, x, floorY - SIT_H);
  return floorY - SIT_H;
}

// ───────────────────────── 0：出門前（早晨，門邊的面具牆）
function drawMorning(cv: PixelBuffer, s: SceneState) {
  cv.fill('D');
  const floorY = 80;
  cv.rect(0, floorY, 95, 95, 'S');
  cv.hline(0, 95, floorY, 'H');
  // 窗：霧藍的早晨，兩抹淡雲，地上一片斜斜的冷光
  cv.box(6, 10, 30, 42, 'H', 'B');
  cv.hline(9, 16, 16, 'L');
  cv.hline(19, 27, 24, 'L');
  cv.hline(11, 15, 31, 'L');
  cv.vline(18, 11, 41, 'H');
  cv.hline(5, 31, 43, 'C');
  for (let y = floorY + 2; y <= floorY + 9; y++) cv.checker(8 + (y - floorY), y, 26 + (y - floorY), y, 'L');
  // 面具牆：木頭洞洞板，三排三張
  cv.box(47, 11, 89, 50, 'H', 'W');
  cv.hline(48, 88, 12, 'M');
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const x = 50 + c * 13,
        y = 14 + r * 12;
      cv.set(x + 5, y - 1, 'H');
      if (r >= s.packed) cv.sprite(MASK_SMALL[MASK_IDS[r * 3 + c]], x, y);
      else cv.checker(x + 3, y + 2, x + 7, y + 4, 'M');
    }
  // 主角：站著，看著面具牆，手上提著包包
  cv.checker(30, floorY + 1, 46, floorY + 1, 'H');
  cv.sprite(CHIBI_STAND, 30, floorY - 30);
  cv.sprite(BAG, 43, floorY - 11);
}

// ───────────────────────── 1：辦公室（傍晚，冷色調）
function drawOffice(cv: PixelBuffer, s: SceneState) {
  cv.fill('D');
  const floorY = 80;
  cv.rect(0, floorY, 95, 95, 'S');
  cv.hline(0, 95, floorY, 'K');
  // 窗：灰藍的黃昏，地平線一抹冷光，遠處的大樓剪影
  cv.box(50, 8, 90, 38, 'H', 'B');
  cv.rect(51, 31, 89, 34, 'L');
  for (const [x0, x1, h] of [
    [51, 56, 9],
    [59, 63, 5],
    [66, 72, 12],
    [75, 79, 7],
    [82, 89, 10],
  ]) {
    cv.rect(x0, 37 - h, x1, 37, 'S');
    for (let y = 39 - h; y < 36; y += 3) cv.set(x0 + 2, y, 'L');
  }
  cv.vline(70, 9, 37, 'H');
  cv.hline(49, 91, 39, 'L');

  // 主管：站在桌子另一邊，說話時彎腰靠過來
  const lean = s.talk === 'other' ? 2 : 1;
  cv.sprite(LEAD_STAND, 63, 39, (j) => (j < 17 ? -lean : j < 21 ? -1 : 0));
  if (s.talk === 'other') bubble(cv, 52, 30, true);

  // 桌子（有擋板）
  cv.hline(22, 86, 62, 'M');
  cv.hline(22, 86, 63, 'M');
  cv.box(24, 64, 84, floorY - 1, 'H', 'W');
  cv.hline(25, 83, 65, 'M');
  // 螢幕＋那疊「小忙」
  cv.sprite(MONITOR, 27, 51);
  if (s.steam) cv.set(37, 53, 'B');
  cv.hline(30, 38, 62, 'L');
  cv.box(47, 57, 59, 61, 'H', 'C');
  cv.hline(48, 58, 59, 'L');
  // 辦公椅＋主角（霧藍椅背、五爪腳落地）
  const cx = 3;
  const py = seated(cv, cx, floorY, CHIBI_SIT, OFFICE_CHAIR, false, 'K');
  faceMask(cv, s, cx + FACE_AT.x, py + FACE_AT.y, false);
  if (s.talk === 'me') bubble(cv, cx + 18, py - 8, false);
}

// ───────────────────────── 2：咖啡店（晚上，暖色調）
function drawFriends(cv: PixelBuffer, s: SceneState) {
  cv.fill('S');
  const floorY = 80;
  // 護牆板：中木腰線＋灰藍線框的方格板（底色和牆一樣暗，人物的褲子和椅子才看得清楚）；地板：深木地板＋深棕縫
  cv.hline(0, 95, 58, 'M');
  cv.hline(0, 95, 59, 'H');
  for (let x = -6; x < 96; x += 16) {
    cv.hline(x + 2, x + 13, 62, 'D');
    cv.hline(x + 2, x + 13, floorY - 3, 'D');
    cv.vline(x + 2, 62, floorY - 3, 'D');
    cv.vline(x + 13, 62, floorY - 3, 'D');
  }
  cv.rect(0, floorY, 95, 95, 'W');
  cv.hline(0, 95, floorY, 'H');
  for (const [x0, y] of [
    [6, 85],
    [40, 88],
    [70, 84],
    [22, 92],
    [80, 91],
  ])
    cv.hline(x0, x0 + 9, y, 'H');
  // 窗外：夜色與一顆路燈
  cv.box(4, 12, 28, 44, 'M', 'K');
  cv.vline(16, 13, 43, 'M');
  cv.set(9, 20, 'G');
  cv.set(23, 31, 'A');
  // 串燈
  for (let x = 0; x < 96; x++) {
    const y = 5 + Math.round(2 * Math.sin(((x % 32) / 32) * Math.PI));
    cv.set(x, y, 'H');
    if (x % 8 === 4) cv.set(x, y + 1, (x / 8) % 2 < 1 ? 'G' : 'A');
  }
  // 吊燈＋光：琥珀平塗光錐、柔金核心、棋盤格邊緣
  const lx = 42;
  cv.vline(lx + 5, 0, 21, 'H');
  cv.cone(28, 61, lx + 3, lx + 8, 4, 'A', 1);
  cv.cone(28, 61, lx + 5, lx + 6, 6, s.flicker ? 'A' : 'G', 1);
  cv.sprite(PENDANT, lx, 21);
  if (s.flicker) cv.hline(lx + 4, lx + 7, 27, 'A');
  // 小圓桌：中木桌面＋深棕輪廓，桌腳落地
  cv.hline(32, 64, 61, 'H');
  cv.hline(33, 63, 62, 'M');
  cv.hline(38, 58, 62, 'A');
  cv.hline(42, 54, 62, s.flicker ? 'A' : 'G');
  cv.hline(32, 64, 63, 'H');
  cv.rect(46, 64, 49, floorY - 2, 'H');
  cv.rect(47, 64, 48, floorY - 2, 'M');
  cv.rect(41, floorY - 1, 54, floorY - 1, 'H');
  cv.hline(42, 53, floorY - 2, 'H');
  cv.hline(43, 52, floorY - 2, 'M');
  cv.checker(40, floorY + 1, 55, floorY + 1, 'H');
  // 兩杯飲料
  cv.sprite(CUP_SMALL, 36, 56);
  cv.sprite(STEAM_SMALL[s.steam], 37, 50);
  cv.sprite(flip(CUP_SMALL), 52, 56);

  // 兩張木頭椅＋兩個人
  const cx = 14,
    fx = 65;
  const py = seated(cv, cx, floorY, CHIBI_SIT, CHAIR);
  faceMask(cv, s, cx + FACE_AT.x, py + FACE_AT.y, false);
  seated(cv, fx, floorY, FRIEND_SIT, CHAIR, true);
  if (s.talk === 'other') bubble(cv, fx - 9, py - 9, true);
  if (s.talk === 'me') bubble(cv, cx + 17, py - 9, false);
}

// ───────────────────────── 3：客廳（夜，媽媽在沙發上）
function drawFamily(cv: PixelBuffer, s: SceneState) {
  cv.fill('S');
  const floorY = 80;
  cv.rect(0, floorY, 95, 95, 'K');
  cv.hline(0, 95, floorY - 1, 'H');
  cv.hline(0, 95, floorY, 'W');
  // 立燈：琥珀平塗光錐、棋盤格邊緣，地上一圈暖光
  cv.cone(35, floorY - 2, 8, 12, 6, 'A', 1);
  cv.checker(1, floorY + 1, 19, floorY + 2, 'A');
  cv.hline(6, 14, 27, 'H');
  cv.rect(5, 28, 15, 32, 'A');
  cv.hline(4, 16, 33, 'H');
  cv.hline(7, 13, 34, s.flicker ? 'A' : 'C');
  cv.vline(10, 35, floorY - 2, 'H');
  cv.hline(7, 13, floorY - 1, 'H');
  // 牆上的小相框
  cv.box(51, 28, 61, 37, 'M', 'D');
  cv.rect(54, 32, 55, 36, 'C');
  cv.rect(57, 33, 58, 36, 'R');
  // 沙發：椅背、坐墊、扶手、短腳都落在地板上
  const seatY = floorY - 9;
  cv.box(19, 50, 49, seatY + 1, 'H', 'W');
  cv.hline(20, 48, 51, 'M');
  cv.box(17, seatY, 51, floorY - 3, 'H', 'M');
  cv.hline(18, 50, seatY + 1, 'R');
  cv.box(14, 58, 21, floorY - 3, 'H', 'M');
  cv.hline(15, 20, 59, 'R');
  cv.box(47, 58, 54, floorY - 3, 'H', 'M');
  cv.hline(48, 53, 59, 'R');
  for (const x of [16, 52]) cv.rect(x, floorY - 2, x + 1, floorY - 1, 'H');
  cv.checker(15, floorY + 1, 53, floorY + 1, 'H');
  // 媽媽：坐在坐墊上，腳踩地板
  const my = floorY - SIT_H;
  cv.sprite(MOM_SIT, 23, my);
  if (s.talk === 'other') bubble(cv, 38, my - 9, false);
  // 茶几＋橘子
  cv.sprite(FRUIT, 57, 65);
  cv.hline(55, 69, 70, 'H');
  cv.hline(56, 68, 70, 'M');
  cv.hline(55, 69, 71, 'H');
  for (const x of [56, 67]) {
    cv.rect(x, 72, x + 1, floorY - 1, 'H');
    cv.vline(x, 72, floorY - 2, 'M');
  }
  cv.checker(56, floorY + 1, 69, floorY + 1, 'H');
  // 門口＋剛進門的主角（面向左），門檻一道中木
  cv.box(73, 26, 94, floorY - 1, 'M', 'K');
  cv.hline(74, 93, 27, 'W');
  cv.hline(73, 94, floorY, 'M');
  const px = 75,
    py = floorY - 30;
  cv.sprite(flip(CHIBI_STAND), px, py);
  cv.sprite(flip(BAG), px + 12, py + 13);
  faceMask(cv, s, px + 18 - FACE_AT.x - 11, py + FACE_AT.y, true);
  if (s.talk === 'me') bubble(cv, px - 8, py - 9, true);
}

// ───────────────────────── 4：回到房間（遠景）／ 6：結局（同一間房，光更暖、距離更近）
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

  // 窗：黃昏剩下最後一抹光 → 全黑的夜
  cv.box(9, 10, 31, 34, 'W', s.night ? 'K' : 'D');
  if (s.night) {
    cv.set(14, 15, 'G');
    cv.set(25, 26, 'C');
    cv.rect(23, 14, 24, 15, 'C');
    cv.set(22, 15, 'C');
    cv.set(23, 16, 'C');
  } else {
    cv.rect(10, 31, 30, 33, 'A');
    cv.hline(10, 30, 30, 'M');
  }
  cv.vline(20, 11, 33, 'W');
  cv.hline(8, 32, 35, 'M');

  const lampX = 62;
  const lamp = warm ? 3 : s.lamp;
  const core: Key = s.flicker ? 'A' : 'G';
  cv.vline(lampX + 5, 0, 20, 'H');
  // 光束：琥珀平塗＋棋盤格邊緣；結局多一層柔金核心，整體暖一階（仍是平塗）
  if (lamp >= 2) cv.cone(28, 63, lampX + 3, lampX + 8, 3, 'A', 1);
  if (lamp >= 3) cv.cone(28, 63, lampX + 5, lampX + 6, warm ? 4 : 7, core, warm ? 1 : 0);
  cv.sprite(lamp >= 1 ? PENDANT : PENDANT_OFF, lampX, 21);
  if (s.flicker && lamp >= 1) cv.hline(lampX + 4, lampX + 7, 27, 'A');

  // 桌子
  const tx0 = 40,
    tx1 = 86,
    ty = 64;
  cv.hline(tx0, tx1, ty, 'M');
  cv.hline(tx0, tx1, ty + 1, 'M');
  cv.hline(tx0, tx1, ty + 2, 'W');
  cv.hline(tx0 + 1, tx1 - 1, ty + 3, 'H');
  // 桌面上的光池：琥珀＋金色核心＋棋盤格邊緣（結局更寬）
  if (lamp >= 1) {
    const w = warm ? 4 : lamp === 1 ? -6 : 0;
    cv.hline(lampX - 7 - w, lampX + 18 + w, ty, 'A');
    if (lamp >= 2) cv.hline(lampX - 5 - w, lampX + 16 + w, ty + 1, 'A');
    if (lamp >= 3) {
      cv.hline(lampX - 1 - w, lampX + 12 + w, ty, core);
      if (warm) cv.hline(lampX + 1, lampX + 10, ty + 1, core);
      cv.checker(lampX - 10 - w, ty, lampX - 8 - w, ty + 1, 'A');
      cv.checker(lampX + 19 + w, ty, Math.min(tx1, lampX + 21 + w), ty + 1, 'A');
    }
  }
  for (const x of [tx0 + 2, tx1 - 4]) {
    cv.rect(x, ty + 3, x + 2, floorY - 1, 'H');
    cv.vline(x + 1, ty + 4, floorY - 2, 'M');
  }
  cv.checker(tx0 + 4, floorY + 1, tx1 - 4, floorY + 1, 'H');
  // 結局：地板上也落了一小塊暖光
  if (warm) cv.checker(lampX - 6, floorY + 2, lampX + 18, floorY + 3, 'W', 1);

  // 今天的三張面具，一張一張放上桌（結局時閉上眼睛）
  const masks = chosen(s).slice(0, warm ? 3 : s.laid);
  masks.forEach((id, i) => {
    const x = 50 + i * 12;
    cv.sprite(MASK_SMALL[warm ? 'rest' : id], x, ty - 9);
  });

  // 茶杯（倒了茶之後才在桌上）
  if (warm) {
    cv.sprite(CUP_SMALL, 41, ty - 6);
    cv.sprite(STEAM_SMALL[s.steam], 42, ty - 12);
  }

  // 木頭椅＋主角：結局時坐得離桌子近一點
  const cx = warm ? 21 : 14;
  seated(cv, cx, floorY, warm ? CHIBI_SIT_SOFT : CHIBI_SIT, CHAIR);
}

// ───────────────────────── 5：桌上特寫（三張面具、檯燈、熱茶）
function drawClose(cv: PixelBuffer, s: SceneState) {
  cv.fill('K');
  const top = 68;
  cv.rect(0, top, 95, top + 5, 'M');
  cv.hline(0, 95, top, 'W');
  cv.rect(0, top + 6, 95, top + 11, 'W');
  cv.hline(0, 95, top + 12, 'H');

  const lx = 3,
    ly = top - 21;
  const core: Key = s.flicker ? 'A' : 'G';
  // 光束：兩階平塗——外層琥珀、內層柔金，邊緣一排乾淨的棋盤格
  cv.cone(ly + 8, top - 1, lx + 3, lx + 12, 1, 'A', 1);
  cv.cone(ly + 8, top - 1, lx + 5, lx + 10, 2, core, 1);
  // 桌面光池
  cv.rect(0, top + 1, lx + 40, top + 4, 'A');
  cv.rect(0, top + 1, lx + 30, top + 3, core);
  cv.checker(lx + 41, top + 1, lx + 44, top + 4, 'A');
  cv.hline(0, lx + 40, top + 5, 'M');
  cv.sprite(DESK_LAMP, lx, ly);
  if (s.flicker) cv.hline(lx + 5, lx + 10, ly + 7, 'A');
  // 幾顆飄在光裡的小灰塵
  cv.set(lx + 22, top - 30, 'A');
  cv.set(lx + 17, top - 38, 'G');

  // 三張面具：說話的那張微微抬起、全亮；其他兩張稍暗
  chosen(s).forEach((id, i) => {
    const slot = ORDER[i];
    const x = 22 + i * 17;
    const speaking = s.active === slot;
    const dim = s.active && !speaking ? 1 : 0;
    // 溫順點頭面具說話時會一直點頭
    const bob = speaking ? (id === 'nod' ? s.steam : 0) - 1 : 0;
    cv.hline(x + 3, x + 11, top + 4, 'H');
    cv.sprite(MASK_MED[id], x, top + 4 - 14 + bob, undefined, dim);
    if (speaking) {
      cv.set(x + 14, top - 13, 'G');
      cv.set(x + 15, top - 14, 'G');
    }
  });
  // 茶杯＋兩格熱氣
  const cx = 78;
  cv.hline(cx + 1, cx + 12, top + 2, 'H');
  cv.sprite(TEACUP, cx, top + 2 - 11);
  cv.sprite(STEAM_BIG[s.steam], cx + 1, top + 2 - 22);
}

export function drawScene(cv: PixelBuffer, scene: SceneId, s: SceneState) {
  if (scene === 'morning') drawMorning(cv, s);
  else if (scene === 'office') drawOffice(cv, s);
  else if (scene === 'friends') drawFriends(cv, s);
  else if (scene === 'family') drawFamily(cv, s);
  else if (scene === 'close') drawClose(cv, s);
  else drawRoom(cv, s, scene === 'end');
}

// ───────────────────────── 轉場
/** 百葉窗：12 片葉片、每片 8 列，由上往下錯開一格一格關上。t = 0（全開）… CURTAIN_MAX（全關） */
export const CURTAIN_MAX = 8 + 11;
export function curtain(cv: PixelBuffer, t: number, opening: boolean) {
  for (let b = 0; b < 12; b++) {
    const k = Math.max(0, Math.min(8, t - b));
    for (let r = 0; r < k; r++) {
      // 關上時葉片由上往下長；打開時由下往上收，像百葉窗翻轉
      const row = opening ? b * 8 + 7 - r : b * 8 + r;
      cv.hline(0, 95, row, 'K');
    }
  }
}

/** 標題卡：1 = 柔金（時間）、2 = 奶油白（地點）、3 = 灰藍（裝飾點） */
export interface CardBitmap {
  w: number;
  h: number;
  data: Uint8Array;
}
const CARD_COLORS: Key[] = ['K', 'G', 'C', 'D'];
export function stampCard(cv: PixelBuffer, card: CardBitmap) {
  const x0 = Math.floor((GRID - card.w) / 2),
    y0 = Math.floor((GRID - card.h) / 2) - 2;
  for (let y = 0; y < card.h; y++)
    for (let x = 0; x < card.w; x++) {
      const v = card.data[y * card.w + x];
      if (v) cv.set(x0 + x, y0 + y, CARD_COLORS[v]);
    }
  // 下面一排小點
  for (let i = -3; i <= 3; i++) cv.set(48 + i * 2, y0 + card.h + 5, i === 0 ? 'A' : 'D');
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
