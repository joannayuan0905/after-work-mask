import './style.css';
import { PixelBuffer, drawScene, FADE_STEPS, type SceneState } from './art';
import { Audio } from './audio';
import { buildNote } from './note';
import { savePng } from './png';
import { START, TITLE, UI, story, type Answers, type Choice, type Line, type SceneId } from './script';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('art');
const ctx = canvas.getContext('2d')!;
const box = $('box');
const textEl = $('text');
const choicesEl = $<HTMLUListElement>('choices');
const moreEl = $('more');
const muteBtn = $<HTMLButtonElement>('mute');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ───────────────────────── 畫面
const pix = new PixelBuffer();
const img = ctx.createImageData(96, 96);
let scene: SceneId = 'wide';
let fade = 2;
const art: SceneState = { expr: 'smile', steam: 0, flicker: false };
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
  const key = `${scene}|${fade}|${art.expr}|${art.steam}|${art.flicker}`;
  if (key !== lastKey) {
    lastKey = key;
    drawScene(pix, scene, art);
    pix.blit(img, fade);
    ctx.putImageData(img, 0, 0);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

async function fadeTo(next: SceneId) {
  for (let s = fade + 1; s <= FADE_STEPS; s++) (fade = s), await sleep(110);
  scene = next;
  await sleep(240);
  for (let s = FADE_STEPS - 1; s >= 0; s--) (fade = s), await sleep(110);
}

// ───────────────────────── 版面：挑一個放得下的整數倍率
type Mode = 'title' | 'dialogue' | 'card';
let mode: Mode = 'title';
let cardLines: string[] = [];

function layout() {
  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const fs = vw < 340 ? 12 : 24;
  const lh = fs * 1.5;
  const boxw = Math.min(vw - 16, 784);
  const cpl = Math.max(6, Math.floor((boxw - 8 - fs * 3) / fs));
  const rows = (s: string, indent = 0) => Math.max(1, Math.ceil((s.length + indent) / cpl));

  let lines = 3;
  if (mode === 'card') {
    lines = 1 + cardLines.reduce((a, l) => a + rows(l), 0) + 1.5;
  } else if (mode === 'dialogue') {
    for (const node of Object.values(story)) {
      for (const l of node.lines) lines = Math.max(lines, rows(l.text, l.who === 'mask' ? 3 : 0));
      if (node.choices) {
        const last = node.lines[node.lines.length - 1];
        const q = rows(last.text, last.who === 'mask' ? 3 : 0);
        lines = Math.max(lines, q + node.choices.reduce((a, c) => a + rows(c.label, 1.25), 0));
      }
    }
  }
  let boxH = Math.ceil(lines * lh + lh * 1.5 + 8);

  let s = 1;
  for (let k = 8; k >= 1; k--) {
    if (k * 100 <= vw - 16 && k * 100 + k * 4 + boxH + 16 <= vh) {
      s = k;
      break;
    }
  }
  // 小卡太長（窄螢幕）：畫面至少保留 2 倍，小卡改成可捲動
  if (s < 2 && vw >= 216) {
    s = 2;
    boxH = Math.max(lh * 4, vh - 16 - 104 * s - 4);
  }
  const root = document.documentElement.style;
  root.setProperty('--s', String(s));
  root.setProperty('--fs', `${fs}px`);
  root.setProperty('--lh', `${lh}px`);
  root.setProperty('--boxw', `${boxw}px`);
  box.style.height = `${boxH}px`;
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
let options: { label: string; act: () => void }[] = [];
let optionsShownAt = 0;
let typing: { full: string; i: number; timer: number; who: Line['who'] } | null = null;

function setText(who: Line['who'] | null, text: string, extraClass = '') {
  textEl.replaceChildren();
  if (who === 'mask') {
    const n = document.createElement('span');
    n.id = 'name';
    n.textContent = `${UI.mask}：`;
    n.style.color = 'var(--A)';
    textEl.append(n);
  }
  const span = document.createElement('span');
  if (extraClass) span.className = extraClass;
  span.textContent = text;
  textEl.append(span);
  return span;
}

function typeLine(line: Line) {
  if (line.expr) art.expr = line.expr;
  const span = setText(line.who, '');
  choicesEl.replaceChildren();
  moreEl.classList.remove('on');
  state = 'typing';
  typing = { full: line.text, i: 0, timer: 0, who: line.who };
  const tick = () => {
    if (!typing) return;
    const t = typing;
    t.i++;
    span.textContent = t.full.slice(0, t.i);
    const ch = t.full[t.i - 1];
    if (!/[\s，。、？！…—「」：；]/.test(ch) && t.i % 2 === 1) audio.blip(t.who);
    if (t.i >= t.full.length) return finishTyping();
    const delay = /[。？！]/.test(ch) ? 260 : /[，、：；…—]/.test(ch) ? 140 : 42;
    t.timer = window.setTimeout(tick, delay);
  };
  typing.timer = window.setTimeout(tick, 60);
}

function finishTyping() {
  if (!typing) return;
  clearTimeout(typing.timer);
  const last = textEl.lastElementChild as HTMLElement;
  last.textContent = typing.full;
  typing = null;
  const node = story[nodeId];
  if (lineIdx === lines.length - 1 && node.choices) showChoices(node.choices);
  else {
    state = 'waiting';
    moreEl.classList.add('on');
  }
}

function renderOptions(row = false) {
  choicesEl.className = row ? 'row' : '';
  choicesEl.replaceChildren(
    ...options.map((o, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      const cur = document.createElement('span');
      cur.className = 'cursor';
      li.append(cur, o.label);
      li.addEventListener('pointerenter', () => select(i));
      li.addEventListener('click', (e) => {
        e.stopPropagation();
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

function showChoices(choices: Choice[]) {
  state = 'choosing';
  moreEl.classList.remove('on');
  options = choices.map((c) => ({
    label: c.label,
    act: () => {
      answers[c.set.key] = c.set.value;
      void enterNode(c.to);
    },
  }));
  renderOptions();
}

function confirm() {
  if (state !== 'choosing' && state !== 'card') return;
  // 避免快速連按把「跳過文字」的那一下，誤當成選擇
  if (performance.now() - optionsShownAt < 300) return;
  const o = options[sel];
  if (!o) return;
  audio.chime();
  if (state === 'choosing') {
    state = 'busy';
    options = [];
  }
  o.act();
}

async function enterNode(id: string) {
  state = 'busy';
  nodeId = id;
  const node = story[id];
  lines = node.lines.filter((l) => !l.when || answers[l.when.key] === l.when.is);
  lineIdx = 0;
  if (node.scene && (node.scene !== scene || fade > 0)) {
    choicesEl.replaceChildren();
    moreEl.classList.remove('on');
    setText(null, '');
    // 先把這個節點的第一個表情設好，暗場時一起換
    const firstExpr = lines.find((l) => l.expr)?.expr;
    const go = fadeTo(node.scene);
    if (firstExpr) setTimeout(() => (art.expr = firstExpr), 110 * (FADE_STEPS - fade) + 50);
    await go;
  }
  typeLine(lines[0]);
}

function advance() {
  if (state === 'typing') return finishTyping();
  if (state !== 'waiting') return;
  moreEl.classList.remove('on');
  if (lineIdx < lines.length - 1) {
    lineIdx++;
    return typeLine(lines[lineIdx]);
  }
  const node = story[nodeId];
  if (node.end) return showCard();
  if (node.next) void enterNode(node.next);
}

// ───────────────────────── 結局小卡
function showCard() {
  state = 'card';
  cardLines = buildNote(answers);
  mode = 'card';
  layout();
  textEl.replaceChildren();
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
  options = [
    { label: UI.replay, act: () => void replay() },
    {
      label: UI.save,
      act: () => {
        void savePng(UI.noteTitle, cardLines, TITLE).then(() => {
          const li = choicesEl.children[1];
          if (li) li.lastChild!.textContent = UI.saved;
        });
      },
    },
  ];
  renderOptions(true);
}

async function replay() {
  state = 'busy';
  answers = {};
  art.expr = 'smile';
  textEl.replaceChildren();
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

document.getElementById('stage')!.addEventListener('click', () => {
  if (state === 'title') return startGame();
  advance();
});

showTitle();
void document.fonts?.load(`24px Cubic11`).then(layout);
