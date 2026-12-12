import { describe, expect, it } from 'vitest';
import {
  FINAL_LINE,
  MASKS,
  SLOTS,
  SLOT_MASKS,
  START,
  isSlot,
  lineText,
  story,
  type AnswerKey,
  type Answers,
  type SceneId,
} from '../src/script';
import { buildNote, chosenMasks, MANY_UNKNOWNS, NOTE_MASK, NOTE_OPEN, NOTE_REFLECT, REFLECT_ORDER } from '../src/note';
import { MASK_IDS, MASK_MED, MASK_SMALL, PAL, SPRITES } from '../src/sprites';
import { KEYS, PixelBuffer, drawScene, initialState, type SceneState } from '../src/art';

const ids = Object.keys(story);
/** 半形字算半格（和 main.ts 的估算一致） */
const width = (t: string) => [...t].reduce((a, c) => a + (c.charCodeAt(0) < 0x2e80 && c !== '…' && c !== '—' ? 0.5 : 1), 0);
const edges = (id: string): string[] => {
  const node = story[id];
  return [...(node.choices ?? []).map((c) => c.to), ...(node.next ? [node.next] : [])];
};
const ALL_KEYS: AnswerKey[] = [...SLOTS, ...REFLECT_ORDER];

function collectValues(): Partial<Record<AnswerKey, string[]>> {
  const out: Partial<Record<AnswerKey, string[]>> = {};
  for (const id of ids)
    for (const c of story[id].choices ?? []) {
      const list = (out[c.set.key] ??= []);
      if (!list.includes(c.set.value)) list.push(c.set.value);
    }
  return out;
}
const values = collectValues();

/** 所有答案組合（三張面具 × 三個回家後的問題） */
function allCombos(keys: AnswerKey[] = ALL_KEYS): Answers[] {
  let combos: Answers[] = [{}];
  for (const key of keys) combos = combos.flatMap((a) => values[key]!.map((v) => ({ ...a, [key]: v })));
  return combos;
}

/** 從起點走出每一條路徑，回傳每條路徑的答案與看到的台詞 */
function walkAll(onPath: (answers: Answers, seen: string[], scenes: SceneId[]) => void) {
  const walk = (id: string, stack: string[], answers: Answers, seen: string[], scenes: SceneId[]) => {
    expect(stack.includes(id), `循環：${[...stack, id].join(' → ')}`).toBe(false);
    const node = story[id];
    const sc = node.scene ? [...scenes, node.scene] : scenes;
    const shown = [
      ...seen,
      ...node.lines.filter((l) => !l.when || answers[l.when.key] === l.when.is).map((l) => lineText(l, answers)),
    ];
    if (node.end) return onPath(answers, shown, sc);
    const next = [...stack, id];
    if (node.choices) for (const c of node.choices) walk(c.to, next, { ...answers, [c.set.key]: c.set.value }, shown, sc);
    else walk(node.next!, next, answers, shown, sc);
  };
  walk(START, [], {}, [], []);
}

describe('劇本節點圖', () => {
  it('起點存在，而且有場景和標題卡', () => {
    expect(story[START]).toBeDefined();
    expect(story[START].scene).toBeDefined();
    expect(story[START].card).toBeDefined();
  });

  it('所有 next / choice 目標都存在', () => {
    for (const id of ids) for (const t of edges(id)) expect(story[t], `${id} → ${t}`).toBeDefined();
  });

  it('每個節點都從起點可達', () => {
    const seen = new Set<string>([START]);
    const queue = [START];
    while (queue.length) for (const t of edges(queue.shift()!)) if (!seen.has(t)) seen.add(t), queue.push(t);
    expect(ids.filter((id) => !seen.has(id))).toEqual([]);
  });

  it('沒有死路：非結局節點一定有出口；結局節點沒有出口（重玩由 UI 處理）', () => {
    const ends = ids.filter((id) => story[id].end);
    expect(ends).toEqual(['ending']);
    for (const id of ids) {
      const node = story[id];
      if (node.end) expect(edges(id), id).toEqual([]);
      else {
        expect(edges(id).length, id).toBeGreaterThan(0);
        expect(Boolean(node.choices?.length) && Boolean(node.next), `${id} 同時有 choices 與 next`).toBe(false);
      }
      expect(node.lines.length, `${id} 沒有台詞`).toBeGreaterThan(0);
    }
  });

  it('沒有循環，每一條路徑都走到結局，而且路上回答了所有問題', () => {
    let paths = 0;
    walkAll((answers) => {
      paths++;
      for (const k of ALL_KEYS) expect(answers[k], `缺少答案 ${k}`).toBeDefined();
    });
    expect(paths).toBe(3 ** 3 * 4 ** 3);
  });

  it('每條路徑的場景順序：出門前 → 職場 → 朋友 → 家人 → 房間 → 特寫 → 結局', () => {
    const want: SceneId[] = ['morning', 'office', 'friends', 'family', 'home', 'close', 'end'];
    walkAll((_a, _s, scenes) => expect(scenes).toEqual(want));
  });

  it('時間標題卡的格式與順序', () => {
    const cards = ['prologue', 'office', 'friends', 'family', 'room'].map((id) => story[id].card);
    expect(cards).toEqual(['07:50 · 出門前', '17:40 · 辦公室', '19:30 · 咖啡廳', '21:15 · 客廳', '22:40 · 回到房間']);
    for (const id of ids) if (story[id].card) expect(story[id].card).toMatch(/^\d\d:\d\d · \S+$/);
  });

  it('三個白天場景各有三張面具可以選，選項顯示名字和那一句話', () => {
    for (const slot of SLOTS) {
      const nodes = ids.filter((id) => story[id].choices?.some((c) => c.set.key === slot));
      expect(nodes.length, slot).toBe(1);
      const choices = story[nodes[0]].choices!;
      expect(choices.map((c) => c.set.value)).toEqual(SLOT_MASKS[slot]);
      for (const c of choices) {
        const m = MASKS[c.set.value as keyof typeof MASKS];
        expect(m.slot).toBe(slot);
        // 格式：【面具名】「說出口的那一句」——名字和台詞分開
        expect(c.label).toBe(`【${m.name}】「${m.quote}」`);
        expect(c.mask).toBe(c.set.value);
        // 戴上之後，說出口的就是選項上那一句
        const first = story[c.to].lines[0];
        expect(first.who, c.to).toBe('mask');
        expect(first.slot, c.to).toBe(slot);
        expect(first.text, c.to).toBe(m.quote);
      }
    }
  });

  it('白天場景的關鍵台詞都在', () => {
    const all = ids.flatMap((id) => story[id].lines.map((l) => (typeof l.text === 'string' ? l.text : '')));
    expect(all.join('')).toContain('應該很快吧');
    expect(all).toContain('你最近過得怎麼樣？');
    expect(all).toContain('感覺好久沒聽你聊工作以外的事了。');
    expect(all.join('')).toContain('吃飽沒');
    expect(all).toContain('原來我不是愛演，我只是……');
  });

  it('面對面的場景裡，面具選項都是說出口的話：沒有傳訊息、貼圖，也沒有用引號包起來的動作描述', () => {
    for (const id of Object.keys(MASKS) as (keyof typeof MASKS)[]) {
      const q = MASKS[id].quote;
      expect(q, id).not.toMatch(/貼圖|傳訊|已讀|按讚|專心聽|點頭|微笑/);
      expect(q, id).toMatch(/[。！？]$/);
      expect([...MASKS[id].name].length, id).toBeLessThanOrEqual(5);
      // 375px 手機：【名字】一行，「台詞」一行放 10 個全形字、兩行內放得下
      expect([...`「${q}」`].length, id).toBeLessThanOrEqual(16);
      // 桌機：【名字】「台詞」一行放得下
      expect([...`【${MASKS[id].name}】「${q}」`].length, id).toBeLessThanOrEqual(22);
    }
  });

  it('面具選項前的最後一句很短（手機上一行），問題和三個選項才放得進對話框', () => {
    for (const id of ['office', 'friends', 'family']) {
      const last = story[id].lines.at(-1)!;
      expect(width(lineText(last, {})), id).toBeLessThanOrEqual(10);
    }
  });

  it('回家後的每一題都有「其實我也不知道」的誠實選項', () => {
    for (const id of ids) {
      const c = story[id].choices;
      if (!c || isSlot(c[0].set.key)) continue;
      expect(c.some((x) => x.label === '其實我也不知道'), id).toBe(true);
    }
  });

  it('條件台詞參照的答案確實存在；每張面具在特寫裡都有說出自己的理由', () => {
    for (const id of ids)
      for (const l of story[id].lines)
        if (l.when) expect(values[l.when.key]?.includes(l.when.is), `${id}: ${String(l.text)}`).toBe(true);
    for (const m of MASK_IDS) {
      const own = story.desk.lines.filter((l) => l.when?.is === m);
      expect(own.length, m).toBeGreaterThanOrEqual(2);
      expect(own.every((l) => l.who === 'mask' && l.slot === MASKS[m].slot), m).toBe(true);
    }
  });

  it('面具說話的台詞一定指定了是哪一格', () => {
    for (const id of ids) for (const l of story[id].lines) if (l.who === 'mask') expect(l.slot, `${id}`).toBeDefined();
  });

  it('每一條路徑上，依照選擇組出來的台詞都完整（沒有 undefined）', () => {
    walkAll((_a, seen) => {
      for (const t of seen) {
        expect(t.trim().length).toBeGreaterThan(0);
        expect(t).not.toMatch(/undefined|null|NaN/);
      }
    });
  });
});

describe('今晚留給自己的幾句話', () => {
  it('每一個可選的答案都有對應的句子', () => {
    for (const id of MASK_IDS) expect(NOTE_MASK[id], id).toBeTruthy();
    for (const key of REFLECT_ORDER) {
      expect(values[key], key).toBeDefined();
      for (const v of values[key]!) expect(NOTE_REFLECT[key][v], `${key}=${v}`).toBeTruthy();
    }
  });

  it('所有面具 × 回答組合都能生成完整小卡', () => {
    const combos = allCombos();
    expect(combos.length).toBe(27 * 64);
    for (const a of combos) {
      const note = buildNote(a);
      const unknowns = REFLECT_ORDER.filter((k) => a[k] === 'unknown').length;
      expect(note.length).toBe(1 + 3 + 3 + (unknowns >= 2 ? 1 : 0) + 1);
      // 開頭一句，先說三張面具（依序），再說今晚的回答，最後一句固定
      expect(note[0]).toBe(NOTE_OPEN);
      expect(note.slice(1, 4)).toEqual(SLOTS.map((s) => NOTE_MASK[a[s] as keyof typeof NOTE_MASK]));
      expect(note.slice(4, 7)).toEqual(REFLECT_ORDER.map((k) => NOTE_REFLECT[k][a[k]!]));
      expect(note.includes(MANY_UNKNOWNS)).toBe(unknowns >= 2);
      expect(note.at(-1)).toBe(FINAL_LINE);
      for (const line of note) {
        expect(line.trim().length).toBeGreaterThan(0);
        expect(line).not.toMatch(/undefined|null/);
      }
      expect(new Set(note).size).toBe(note.length);
      expect(chosenMasks(a)).toEqual(SLOTS.map((s) => a[s]));
    }
  });

  it('最後一句是約定好的那句話', () => {
    expect(FINAL_LINE).toBe('明天還要戴上它的話也沒關係，但今晚，你可以先做自己。');
  });

  it('小卡不貼標籤、不說教', () => {
    const banned = /應該|必須|焦慮|憂鬱|症|假裝的你|虛偽|你要學會|療癒|擁抱自己|內在小孩|做自己就好|勇敢/;
    for (const s of [NOTE_OPEN, MANY_UNKNOWNS, ...Object.values(NOTE_MASK), ...REFLECT_ORDER.flatMap((k) => Object.values(NOTE_REFLECT[k]))])
      expect(s).not.toMatch(banned);
  });
});

describe('像素精靈與場景', () => {
  it('坐著的人腳踩地板；椅子的腳落在地板上方那一列，而且和地板不同色', () => {
    const cv = new PixelBuffer();
    const at = (x: number, y: number) => KEYS[cv.buf[y * 96 + x]];
    const masks = { work: 'yes', friends: 'ask', family: 'fine' } as SceneState['masks'];
    // [場景, 人物左上 x, 椅子／沙發腳的 x]
    const cases: [SceneId, number, number[]][] = [
      ['office', 3, [5, 9]],
      ['friends', 14, [16, 26]],
      ['friends', 65, [81, 71]],
      ['home', 14, [16, 26]],
      ['end', 21, [23, 33]],
    ];
    for (const [scene, x, legs] of cases) {
      drawScene(cv, scene, { ...initialState(), masks, wearing: 'yes' });
      const floor = at(1, 90);
      // 鞋底（深棕輪廓）就在地板線上面一列
      const shoe = scene === 'friends' && x === 65 ? x + 2 : x + 15;
      expect(at(shoe, 79), `${scene}@${x} 鞋底`).toBe('H');
      for (const lx of legs) {
        expect(at(lx, 79), `${scene}@${x} 椅腳 ${lx}`).not.toBe(floor);
        expect(at(lx, 78), `${scene}@${x} 椅腳 ${lx}`).not.toBe(at(lx, 50));
      }
    }
  });

  it('燈光都是暖色：咖啡廳、客廳、房間的光錐用琥珀／柔金，不是深木色', () => {
    const cv = new PixelBuffer();
    const at = (x: number, y: number) => KEYS[cv.buf[y * 96 + x]];
    const warm = ['A', 'G', 'C'];
    const probes: [SceneId, number, number][] = [
      ['friends', 47, 45],
      ['family', 8, 50],
      ['home', 67, 45],
      ['end', 67, 45],
      ['close', 17, 62],
    ];
    for (const [scene, x, y] of probes) {
      drawScene(cv, scene, { ...initialState() });
      expect(warm, `${scene} (${x},${y}) = ${at(x, y)}`).toContain(at(x, y));
    }
  });

  it('每個精靈每列等寬、只用調色盤裡的顏色', () => {
    const keys = Object.keys(PAL).join('');
    const re = new RegExp(`^[.${keys}]+$`);
    for (const [name, rows] of Object.entries(SPRITES)) {
      const w = rows[0].length;
      rows.forEach((r, i) => {
        expect(r.length, `${name} row ${i}`).toBe(w);
        expect(r, `${name} row ${i}`).toMatch(re);
      });
    }
  });

  it('九張面具都有小、中兩種尺寸，而且長得都不一樣', () => {
    for (const id of MASK_IDS) {
      expect(MASK_SMALL[id].length).toBe(9);
      expect(MASK_MED[id].length).toBe(14);
    }
    expect(new Set(MASK_IDS.map((id) => MASK_SMALL[id].join())).size).toBe(9);
    expect(new Set(MASK_IDS.map((id) => MASK_MED[id].join())).size).toBe(9);
  });

  it('每個場景、每種面具組合與狀態，都只用 ≤12 色', () => {
    const scenes: SceneId[] = ['morning', 'office', 'friends', 'family', 'home', 'close', 'end'];
    const cv = new PixelBuffer();
    const maskCombos = allCombos(SLOTS);
    for (const scene of scenes)
      for (const m of maskCombos)
        for (const extra of [
          {},
          { flicker: true, steam: 1 },
          { talk: 'me', active: 'work', beat: 2 },
          { talk: 'other', active: 'family', beat: 1, lamp: 1, night: false, laid: 1, packed: 2 },
          { active: 'friends', beat: 3, lamp: 0, laid: 0, packed: 3 },
        ] as Partial<SceneState>[]) {
          const slot = scene === 'office' ? 'work' : scene === 'friends' ? 'friends' : 'family';
          const s: SceneState = { ...initialState(), masks: m as SceneState['masks'], wearing: m[slot] as never, ...extra };
          drawScene(cv, scene, s);
          const used = cv.colors();
          expect(used.length, `${scene} ${JSON.stringify(m)} ${JSON.stringify(extra)}: ${used.join('')}`).toBeLessThanOrEqual(12);
          expect(used.length, scene).toBeGreaterThanOrEqual(8);
        }
  });
});
