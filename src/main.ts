import './style.css';
import {
  PixelBuffer,
  drawScene,
  FADE_STEPS,
  initialState,
  curtain,
  CURTAIN_MAX,
  stampCard,
  type CardBitmap,
  type SceneState,
} from './art';
import { Audio } from './audio';
import { buildNote, chosenMasks } from './note';
import { savePng } from './png';
import {
  MASKS,
  NAMES,
  SLOTS,
  SLOT_MASKS,
  START,
  TITLE,
  UI,
  isSlot,
  lineText,
  maskSay,
  maskTag,
  story,
  type Answers,
  type Choice,
  type Fx,
  type Line,
  type MaskId,
  type SceneId,
} from './script';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('art');
const ctx = canvas.getContext('2d')!;
const stage = $('stage');
const box = $('box');
const textEl = $('text');
const choicesEl = $<HTMLUListElement>('choices');
const moreEl = $('more');
const muteBtn = $<HTMLButtonElement>('mute');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ───────────────────────── 畫面
const pix = new PixelBuffer();
const img = ctx.createImageData(96, 96);
let scene: SceneId = 'morning';
let fade = 1;
let art: SceneState = { ...initialState() };
let curtainT = 0;
let curtainOpening = false;
let card: CardBitmap | null = null;
let lastKey = '';
let nextFlicker = performance.now() + 4000;
let flickerUntil = 0;

function frame(now: number) {
  art.steam = Math.floor(now / 650) % 2 === 0 ? 0 : 1;
  if (now > nextFlicker) {
    flickerUntil = now + 70 + Math.random() * 90;
    // 偶爾連閃兩下
    nextFlicker = now + (Math.random() < 0.25 ? 180 : 3500 + Math.random() * 6000);
  }
  art.flicker = now < flickerUntil;
  const key = JSON.stringify([scene, fade, curtainT, curtainOpening, card?.w ?? 0, art]);
  if (key !== lastKey) {
    lastKey = key;
    drawScene(pix, scene, art);
    if (curtainT > 0) curtain(pix, curtainT, curtainOpening);
    if (card) stampCard(pix, card);
    pix.blit(img, fade);
    ctx.putImageData(img, 0, 0);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** 四段暗場（同一個時間點裡的換鏡頭，例如遠景 → 特寫） */
async function fadeTo(next: SceneId, setup?: () => void) {
  for (let s = fade + 1; s <= FADE_STEPS; s++) (fade = s), await sleep(110);
  scene = next;
  setup?.();
  await sleep(240);
  for (let s = FADE_STEPS - 1; s >= 0; s--) (fade = s), await sleep(110);
}

// ── 標題卡：用 Cubic 11 在 12px 原生大小畫字、二值化，直接蓋進 96×96 的像素格裡
const cardCache = new Map<string, CardBitmap>();
const CARD_FONT = '12px Cubic11';

function rasterSegments(segs: string[]): { w: number; bits: Uint8Array }[] & { top: number; h: number } {
  const W = 200,
    H = 24,
    base = 17;
  let top = H,
    bottom = 0;
  const raw = segs.map((s) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.font = CARD_FONT;
    x.textBaseline = 'alphabetic';
    x.fillStyle = '#fff';
    x.fillText(s, 2, base);
    const d = x.getImageData(0, 0, W, H).data;
    const on = new Uint8Array(W * H);
    let l = W,
      r = -1;
    for (let y = 0; y < H; y++)
      for (let i = 0; i < W; i++)
        if (d[(y * W + i) * 4 + 3] >= 128) {
          on[y * W + i] = 1;
          l = Math.min(l, i);
          r = Math.max(r, i);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    return { on, l, r };
  });
  const h = Math.max(1, bottom - top + 1);
  const out = raw.map(({ on, l, r }) => {
    const w = Math.max(0, r - l + 1);
    const bits = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) bits[y * w + i] = on[(y + top) * W + l + i];
    return { w, bits };
  });
  return Object.assign(out, { top, h });
}

function cardBitmap(text: string): CardBitmap {
  const hit = cardCache.get(text);
  if (hit) return hit;
  const [time, place = ''] = text.split(' · ');
  const segs = rasterSegments([time, place]);
  const [a, b] = segs;
  const gap = 4,
    dot = 2;
  const oneLine = a.w + gap * 2 + dot + b.w;
  let res: CardBitmap;
  if (oneLine <= 90) {
    const w = oneLine,
      h = segs.h;
    const data = new Uint8Array(w * h);
    const put = (seg: { w: number; bits: Uint8Array }, x0: number, v: number) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < seg.w; x++) if (seg.bits[y * seg.w + x]) data[y * w + x0 + x] = v;
    };
    put(a, 0, 1);
    const dy = Math.floor(h / 2) - 1;
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      data[(dy + y) * w + a.w + gap + x] = 3;
    put(b, a.w + gap * 2 + dot, 2);
    res = { w, h, data };
  } else {
    // 太寬就疊成兩行：時間在上、地點在下
    const w = Math.max(a.w, b.w),
      h = segs.h * 2 + 4;
    const data = new Uint8Array(w * h);
    const put = (seg: { w: number; bits: Uint8Array }, y0: number, v: number) => {
      const x0 = Math.floor((w - seg.w) / 2);
      for (let y = 0; y < segs.h; y++)
        for (let x = 0; x < seg.w; x++) if (seg.bits[y * seg.w + x]) data[(y0 + y) * w + x0 + x] = v;
    };
    put(a, 0, 1);
    put(b, segs.h + 4, 2);
    res = { w, h, data };
  }
  cardCache.set(text, res);
  return res;
}

/** 百葉窗轉場＋置中的時間標題卡 */
async function blindsTo(next: SceneId, cardText: string, setup?: () => void) {
  curtainOpening = false;
  for (let t = curtainT + 1; t <= CURTAIN_MAX; t++) (curtainT = t), await sleep(22);
  scene = next;
  fade = 0;
  setup?.();
  card = cardBitmap(cardText);
  audio.cardChime();
  await sleep(1500);
  card = null;
  await sleep(160);
  curtainOpening = true;
  for (let t = CURTAIN_MAX - 1; t >= 0; t--) (curtainT = t), await sleep(22);
  curtainOpening = false;
}

// ───────────────────────── 版面：挑一個放得下的整數倍率
type Mode = 'title' | 'dialogue' | 'card';
let mode: Mode = 'title';
let cardLines: string[] = [];

/** 估計一段文字在對話框裡要幾行（半形字算半格） */
const width = (s: string) => [...s].reduce((a, c) => a + (c.charCodeAt(0) < 0x2e80 && c !== '…' && c !== '—' ? 0.5 : 1), 0);

/** 所有可能出現的台詞（依照選擇組出來的句子，把每種面具組合都算進去） */
function allLineTexts(line: Line): string[] {
  if (typeof line.text === 'string') return [line.text];
  const out: string[] = [];
  for (const w of SLOT_MASKS.work)
    for (const f of SLOT_MASKS.friends) for (const h of SLOT_MASKS.family) out.push(lineText(line, { work: w, friends: f, family: h }));
  return out;
}
const MAX_NAME = Math.max(...Object.values(MASKS).map((m) => width(m.name)), ...Object.values(NAMES).map(width)) + 1;
const shown = (l: Line, t: string) => (l.who === 'me' ? `（${t}）` : t);

/** 窄螢幕：面具選項的【名字】一行、說出口的那句另起一行（和 CSS 的 #box.split 一致） */
const SPLIT_BELOW_CPL = 20;
function choiceRows(c: Choice, cpl: number, rows: (s: string, indent?: number) => number) {
  if (!c.mask || cpl >= SPLIT_BELOW_CPL) return rows(c.label, 1.25);
  return rows(maskTag(c.mask), 1.25) + rows(maskSay(c.mask), 1.25);
}

function layout() {
  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const fs = vw < 340 ? 12 : 24;
  const lh = fs * 1.5;
  const padX = vw < 600 ? fs * 0.75 : fs * 1.5;
  const boxw = Math.min(vw - 16, 784);
  // 少算一格：行首不能放標點（line-break: strict）時，瀏覽器會提早換行
  const cpl = Math.max(6, Math.floor((boxw - 8 - padX * 2) / fs) - 1);
  const rows = (s: string, indent = 0) => Math.max(1, Math.ceil((width(s) + indent) / cpl));
  const boxFor = (n: number) => Math.ceil(n * lh + lh + 8);

  let need = 3;
  if (mode === 'card') {
    need = 1.25 + cardLines.reduce((a, l) => a + rows(l), 0) + 1.5;
  } else if (mode === 'dialogue') {
    for (const node of Object.values(story)) {
      for (const l of node.lines)
        for (const t of allLineTexts(l)) need = Math.max(need, rows(shown(l, t), l.who === 'mask' ? MAX_NAME : 0));
      if (node.choices) {
        const last = node.lines[node.lines.length - 1];
        const q = Math.max(...allLineTexts(last).map((t) => rows(shown(last, t), last.who === 'mask' ? MAX_NAME : 0)));
        need = Math.max(need, q + node.choices.reduce((a, c) => a + choiceRows(c, cpl, rows), 0));
      }
    }
  }
  let boxH = boxFor(need);
  const fits = (k: number, h: number) => k * 100 <= vw - 16 && k * 108 + h + 16 <= vh;
  let s = 0;
  for (let k = 8; k >= 1; k--)
    if (fits(k, boxH)) {
      s = k;
      break;
    }
  // 放不下（窄螢幕、小卡太長）：畫面至少保留 2 倍，對話框用剩下的空間，裡面可以捲動
  if (s < 2) {
    s = vw >= 216 ? 2 : 1;
    boxH = Math.max(boxFor(3), vh - 16 - 108 * s);
  }
  const top = Math.max(8, Math.floor((vh - (108 * s + boxH)) / 2));
  const root = document.documentElement.style;
  root.setProperty('--s', String(s));
  root.setProperty('--fs', `${fs}px`);
  root.setProperty('--lh', `${lh}px`);
  root.setProperty('--padx', `${padX}px`);
  root.setProperty('--boxw', `${boxw}px`);
  box.classList.toggle('split', cpl < SPLIT_BELOW_CPL);
  stage.style.paddingTop = `${top}px`;
  if (mode === 'card') {
    // 小卡：固定高度，按鈕釘在底部，文字太長就在上面捲
    box.style.height = `${boxH}px`;
    box.style.minHeight = '';
    box.style.maxHeight = '';
  } else {
    // 對話：高度貼著內容（短句就短），但不超過最長那句需要的高度
    box.style.height = '';
    box.style.minHeight = `${boxFor(2)}px`;
    box.style.maxHeight = `${boxH}px`;
  }
  box.classList.toggle('card', mode === 'card');
}
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);

// ───────────────────────── 聲音
const audio = new Audio();
const renderMute = () => {
  muteBtn.textContent = audio.muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', audio.muted ? UI.muteOff : UI.muteOn);
  muteBtn.title = audio.muted ? UI.muteOff : UI.muteOn;
};
muteBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.setMuted(!audio.muted);
  renderMute();
});
renderMute();

// ───────────────────────── 劇情狀態機
type State = 'title' | 'busy' | 'typing' | 'waiting' | 'choosing' | 'card';
let state: State = 'title';
let answers: Answers = {};
let nodeId = START;
let lines: Line[] = [];
let lineIdx = 0;
let sel = 0;
let options: { label: string; tag?: string; say?: string; act: () => void }[] = [];
let optionsShownAt = 0;
let typing: { full: string; i: number; timer: number; voice: 'narr' | 'mask' | 'other'; vis: HTMLElement; ghost: HTMLElement } | null =
  null;

const SOCIAL: SceneId[] = ['office', 'friends', 'family'];

function speakerName(line: Line): { name: string; cls: string } | null {
  if (line.who === 'mask' && line.slot) {
    const id = answers[line.slot] as MaskId | undefined;
    return id ? { name: MASKS[id].name, cls: 'mask' } : null;
  }
  if (line.who === 'lead' || line.who === 'friend' || line.who === 'mom') return { name: NAMES[line.who], cls: 'person' };
  return null;
}

function typeLine(line: Line) {
  const full = shown(line, lineText(line, answers));
  // 畫面：誰在說話
  art.talk = line.who === 'mask' && SOCIAL.includes(scene) ? 'me' : ['lead', 'friend', 'mom'].includes(line.who) ? 'other' : null;
  art.active = scene === 'close' && line.who === 'mask' ? (line.slot ?? null) : null;

  textEl.replaceChildren();
  textEl.className = line.who === 'me' ? 'inner' : '';
  const who = speakerName(line);
  if (who) {
    const n = document.createElement('span');
    n.className = `name ${who.cls}`;
    n.textContent = `${who.name}：`;
    textEl.append(n);
  }
  // 先把整句用隱形字排好，再一個字一個字顯示——對話框一開始就是最後的高度，不會跳動
  const vis = document.createElement('span');
  const ghost = document.createElement('span');
  ghost.className = 'ghost';
  ghost.textContent = full;
  textEl.append(vis, ghost);
  moreEl.classList.remove('on');
  choicesEl.replaceChildren();
  const node = story[nodeId];
  if (lineIdx === lines.length - 1 && node.choices) prepareChoices(node.choices);

  state = 'typing';
  const voice = line.who === 'mask' ? 'mask' : line.who === 'narr' || line.who === 'me' ? 'narr' : 'other';
  typing = { full, i: 0, timer: 0, voice, vis, ghost };
  const chars = [...full];
  const tick = () => {
    if (!typing) return;
    const t = typing;
    t.i++;
    t.vis.textContent = chars.slice(0, t.i).join('');
    t.ghost.textContent = chars.slice(t.i).join('');
    const ch = chars[t.i - 1];
    if (!/[\s，。、？！…—「」：；（）～]/.test(ch) && t.i % 2 === 1) audio.blip(t.voice);
    if (t.i >= chars.length) return finishTyping();
    const delay = /[。？！]/.test(ch) ? 260 : /[，、：；…—]/.test(ch) ? 140 : 42;
    t.timer = window.setTimeout(tick, delay);
  };
  typing.timer = window.setTimeout(tick, 60);
}

function finishTyping() {
  if (!typing) return;
  clearTimeout(typing.timer);
  typing.vis.textContent = typing.full;
  typing.ghost.textContent = '';
  typing = null;
  const node = story[nodeId];
  if (lineIdx === lines.length - 1 && node.choices) {
    state = 'choosing';
    choicesEl.classList.remove('pending');
    optionsShownAt = performance.now();
  } else {
    state = 'waiting';
    moreEl.classList.add('on');
  }
}

function renderOptions(row = false, pending = false) {
  choicesEl.className = [row ? 'row' : '', pending ? 'pending' : ''].join(' ').trim();
  choicesEl.replaceChildren(
    ...options.map((o, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      const cur = document.createElement('span');
      cur.className = 'cursor';
      const label = document.createElement('span');
      if (o.tag && o.say) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = o.tag;
        const say = document.createElement('span');
        say.className = 'say';
        say.textContent = o.say;
        label.append(tag, say);
      } else label.textContent = o.label;
      li.append(cur, label);
      li.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') select(i);
      });
      li.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state !== 'choosing' && state !== 'card') return;
        select(i);
        confirm();
      });
      return li;
    }),
  );
  select(0);
  optionsShownAt = performance.now();
}

function select(i: number) {
  if (!options.length) return;
  sel = (i + options.length) % options.length;
  [...choicesEl.children].forEach((li, k) => {
    li.classList.toggle('sel', k === sel);
    li.setAttribute('aria-selected', String(k === sel));
  });
}

function prepareChoices(choices: Choice[]) {
  options = choices.map((c) => ({
    label: c.label,
    ...(c.mask ? { tag: maskTag(c.mask), say: maskSay(c.mask) } : {}),
    act: () => void choose(c),
  }));
  renderOptions(false, true);
}

async function choose(c: Choice) {
  answers[c.set.key] = c.set.value;
  choicesEl.replaceChildren();
  if (isSlot(c.set.key)) {
    art.masks = { ...art.masks, [c.set.key]: c.set.value as MaskId };
    await clickOn(c.set.value as MaskId);
  } else {
    audio.chime();
  }
  void enterNode(c.to);
}

/** 「喀」：戴上面具的三格動畫 */
async function clickOn(id: MaskId) {
  art.talk = null;
  art.wearing = id;
  art.beat = 1;
  audio.click('lift');
  await sleep(90);
  art.beat = 2;
  audio.click('ceramic');
  await sleep(120);
  art.beat = 3;
  await sleep(140);
  art.beat = 0;
  await sleep(380);
}

function confirm() {
  if (state !== 'choosing' && state !== 'card') return;
  // 避免快速連按把「跳過文字」的那一下，誤當成選擇
  if (performance.now() - optionsShownAt < 300) return;
  const o = options[sel];
  if (!o) return;
  if (state === 'choosing') {
    state = 'busy';
    options = [];
  } else audio.chime();
  o.act();
}

/** 台詞前的小動作 */
async function runFx(fx: Fx) {
  if (fx === 'pack') {
    for (let r = 1; r <= 3; r++) {
      await sleep(260);
      art.packed = r;
      audio.click('wood');
    }
    await sleep(200);
  } else if (fx === 'lampOn') {
    await sleep(200);
    audio.click('switch');
    art.lamp = 1;
    fade = 1;
    await sleep(200);
    art.lamp = 2;
    await sleep(180);
    fade = 0;
    await sleep(160);
    art.lamp = 3;
    await sleep(200);
  } else if (fx === 'unpack') {
    for (let i = 1; i <= 3; i++) {
      await sleep(320);
      art.laid = i;
      audio.click('wood');
    }
    await sleep(200);
  }
}

/** 進入某個場景時，畫面的初始狀態 */
function setupScene(next: SceneId) {
  art.talk = null;
  art.active = null;
  art.beat = 0;
  if (SOCIAL.includes(next)) art.wearing = null;
  if (next === 'morning') art.packed = 0;
  if (next === 'home') {
    // 剛進房間：天剛暗、燈還沒開、面具還在包包裡
    art.night = false;
    art.lamp = 0;
    art.laid = 0;
    fade = 1;
  }
}

async function enterNode(id: string) {
  state = 'busy';
  nodeId = id;
  const node = story[id];
  lines = node.lines.filter((l) => !l.when || answers[l.when.key] === l.when.is);
  lineIdx = 0;
  if (node.scene && (node.scene !== scene || fade > 0 || node.card)) {
    choicesEl.replaceChildren();
    moreEl.classList.remove('on');
    textEl.replaceChildren();
    const next = node.scene;
    if (node.card) await blindsTo(next, node.card, () => setupScene(next));
    else await fadeTo(next, () => setupScene(next));
    if (next === 'home') {
      // 黃昏 → 夜：窗外最後一抹光一階一階暗下來
      await sleep(350);
      art.night = true;
      fade = 2;
      await sleep(450);
    }
  }
  await startLine();
}

async function startLine() {
  const line = lines[lineIdx];
  if (line.fx) {
    state = 'busy';
    textEl.replaceChildren();
    moreEl.classList.remove('on');
    await runFx(line.fx);
  }
  typeLine(line);
}

function advance() {
  if (state === 'typing') return finishTyping();
  if (state !== 'waiting') return;
  moreEl.classList.remove('on');
  if (lineIdx < lines.length - 1) {
    lineIdx++;
    void startLine();
    return;
  }
  const node = story[nodeId];
  if (node.end) return showCard();
  if (node.next) void enterNode(node.next);
}

// ───────────────────────── 結局小卡
function showCard() {
  state = 'card';
  art.talk = null;
  cardLines = buildNote(answers);
  mode = 'card';
  layout();
  textEl.replaceChildren();
  textEl.className = 'note';
  const t = document.createElement('div');
  t.className = 'title';
  t.textContent = UI.noteTitle;
  textEl.append(t);
  cardLines.forEach((l, i) => {
    const d = document.createElement('div');
    d.textContent = l;
    if (i === cardLines.length - 1) d.className = 'gold';
    textEl.append(d);
  });
  textEl.scrollTop = 0;
  // 小卡太長、要往下捲的時候，右下角閃一個 ▼
  const hint = () => moreEl.classList.toggle('on', textEl.scrollHeight - textEl.scrollTop - textEl.clientHeight > 4);
  textEl.onscroll = hint;
  requestAnimationFrame(hint);
  const masks = chosenMasks(answers);
  options = [
    {
      label: UI.save,
      act: () => {
        void savePng(UI.noteTitle, cardLines, TITLE, masks).then(() => {
          const li = choicesEl.children[0];
          if (li) li.lastChild!.textContent = UI.saved;
        });
      },
    },
    { label: UI.replay, act: () => void replay() },
  ];
  renderOptions(true);
}

async function replay() {
  state = 'busy';
  answers = {};
  art = { ...initialState() };
  textEl.replaceChildren();
  textEl.className = '';
  textEl.onscroll = null;
  moreEl.classList.remove('on');
  choicesEl.replaceChildren();
  mode = 'dialogue';
  layout();
  await enterNode(START);
}

// ───────────────────────── 標題畫面
function showTitle() {
  mode = 'title';
  layout();
  textEl.replaceChildren();
  const t = document.createElement('div');
  t.className = 'title';
  t.textContent = `《${TITLE}》`;
  const tap = document.createElement('div');
  tap.className = 'blink';
  tap.textContent = `▼ ${UI.tapToStart}`;
  const hint = document.createElement('div');
  hint.className = 'small';
  hint.textContent = `${UI.hint}　／　${UI.credit}`;
  textEl.append(t, tap, hint);
}

function startGame() {
  if (state !== 'title') return;
  state = 'busy';
  audio.start();
  mode = 'dialogue';
  layout();
  void enterNode(START);
}

// ───────────────────────── 輸入：鍵盤、滑鼠、觸控
document.addEventListener('keydown', (e) => {
  const k = e.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(k)) e.preventDefault();
  if (e.repeat && (k === 'Enter' || k === ' ')) return;
  if (state === 'title') {
    if (k === 'Enter' || k === ' ') startGame();
    return;
  }
  if (state === 'choosing' || state === 'card') {
    if (k === 'ArrowUp' || k === 'ArrowLeft') select(sel - 1);
    else if (k === 'ArrowDown' || k === 'ArrowRight') select(sel + 1);
    if (k.startsWith('Arrow')) choicesEl.children[sel]?.scrollIntoView({ block: 'nearest' });
    else if (k === 'Enter' || k === ' ' || k === 'z') confirm();
    return;
  }
  if (k === 'Enter' || k === ' ' || k === 'z') advance();
});

stage.addEventListener('click', () => {
  if (state === 'title') return startGame();
  advance();
});

// 測試／除錯用：在網址加上 ?debug 可以讀到目前狀態
if (new URLSearchParams(location.search).has('debug'))
  Object.assign(window, { __awm: () => ({ state, nodeId, scene, answers, art, slots: SLOTS }) });

showTitle();
void document.fonts?.load(CARD_FONT).then(layout);
