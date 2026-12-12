// 把小卡畫成 PNG：先在 1 倍大小用 12px 的 Cubic 11 畫字，
// 把抗鋸齒的半透明像素全部二值化（≥50% 就填滿），再用最近鄰放大 3 倍——完全沒有模糊邊。
import { paintSprite } from './art';
import { MASK_SMALL, PAL, type MaskId } from './sprites';

const FONT = '12px Cubic11, "Noto Sans CJK TC", sans-serif';
const UNIT = 3;
const W = 216;
const PAD = 14;
const LH = 16;
const NO_LINE_START = '，。、？！…」』）：；';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of text) {
    if (cur && ctx.measureText(cur + ch).width > maxW && !NO_LINE_START.includes(ch)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

function notch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x + n, y, w - 2 * n, h);
  ctx.fillRect(x, y + n, w, h - 2 * n);
}

export async function savePng(title: string, lines: string[], gameTitle: string, masks: MaskId[]) {
  await document.fonts?.load(FONT).catch(() => undefined);

  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = FONT;
  const textW = W - PAD * 2;
  const body = lines.map((l, i) => ({ rows: wrap(measure, l, textW), gold: i === lines.length - 1 }));
  const rowCount = body.reduce((a, b) => a + b.rows.length, 0);
  const H = PAD + 9 + 8 + LH + 6 + rowCount * LH + (lines.length - 1) * 4 + 10 + LH + PAD;

  // 1 倍底圖
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const b = base.getContext('2d')!;
  b.fillStyle = PAL.K;
  b.fillRect(0, 0, W, H);
  // 雙層像素框＋缺角
  notch(b, 2, 2, W - 4, H - 4, 2, PAL.C);
  notch(b, 4, 4, W - 8, H - 8, 2, PAL.D);
  notch(b, 5, 5, W - 10, H - 10, 2, PAL.K);
  // 今天戴過的三張面具，並排在最上面
  const mw = 11,
    gap = 4;
  const total = masks.length * mw + (masks.length - 1) * gap;
  masks.forEach((id, i) => paintSprite(b, MASK_SMALL[id], Math.floor((W - total) / 2) + i * (mw + gap), PAD, 1));

  // 文字層（透明底），之後二值化
  const t = document.createElement('canvas');
  t.width = W;
  t.height = H;
  const tc = t.getContext('2d')!;
  tc.font = FONT;
  tc.textBaseline = 'top';
  let y = PAD + 9 + 8;
  const center = (s: string) => Math.round((W - tc.measureText(s).width) / 2);
  tc.fillStyle = PAL.G;
  tc.fillText(title, center(title), y);
  y += LH + 6;
  for (const para of body) {
    tc.fillStyle = para.gold ? PAL.G : PAL.C;
    for (const r of para.rows) {
      tc.fillText(r, PAD, y);
      y += LH;
    }
    y += 4;
  }
  y += 6;
  tc.fillStyle = PAL.D;
  const foot = `《${gameTitle}》`;
  tc.fillText(foot, center(foot), y);

  const data = tc.getImageData(0, 0, W, H);
  const d = data.data;
  // getImageData 回傳的是未預乘的顏色，只要把 alpha 二值化
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 128 ? 255 : 0;
  snapToPalette(d);
  tc.putImageData(data, 0, 0);
  b.drawImage(t, 0, 0);

  // 最近鄰放大
  const out = document.createElement('canvas');
  out.width = W * UNIT;
  out.height = H * UNIT;
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = false;
  o.drawImage(base, 0, 0, out.width, out.height);

  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title}.png`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** 把不透明像素吸附到最近的調色盤顏色，保證輸出只有調色盤色 */
function snapToPalette(d: Uint8ClampedArray) {
  const pal = Object.values(PAL).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let best = pal[0],
      bd = Infinity;
    for (const p of pal) {
      const dist = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2;
      if (dist < bd) (bd = dist), (best = p);
    }
    d[i] = best[0];
    d[i + 1] = best[1];
    d[i + 2] = best[2];
  }
}
