import { describe, expect, it } from 'vitest';
import { FINAL_LINE, START, story, type AnswerKey, type Answers } from '../src/script';
import { buildNote, NOTE_LINES, NOTE_ORDER } from '../src/note';
import { SPRITES } from '../src/sprites';

const ids = Object.keys(story);
const edges = (id: string): string[] => {
  const node = story[id];
  return [...(node.choices ?? []).map((c) => c.to), ...(node.next ? [node.next] : [])];
};

describe('劇本節點圖', () => {
  it('起點存在', () => {
    expect(story[START]).toBeDefined();
  });

  it('所有 next / choice 目標都存在', () => {
    for (const id of ids) for (const t of edges(id)) expect(story[t], `${id} → ${t}`).toBeDefined();
  });

  it('每個節點都從起點可達', () => {
    const seen = new Set<string>([START]);
    const queue = [START];
    while (queue.length) for (const t of edges(queue.shift()!)) if (!seen.has(t)) seen.add(t), queue.push(t);
    expect([...ids].filter((id) => !seen.has(id))).toEqual([]);
  });

  it('沒有死路：非結局節點一定有出口；結局節點沒有出口（重玩由 UI 處理）', () => {
    for (const id of ids) {
      const node = story[id];
      if (node.end) {
        expect(edges(id), id).toEqual([]);
      } else {
        expect(edges(id).length, id).toBeGreaterThan(0);
        expect(Boolean(node.choices?.length) && Boolean(node.next), `${id} 同時有 choices 與 next`).toBe(false);
      }
      expect(node.lines.length, `${id} 沒有台詞`).toBeGreaterThan(0);
    }
  });

  it('沒有循環，且每一條路徑都走到結局', () => {
    let paths = 0;
    const walk = (id: string, stack: Set<string>, answers: Answers) => {
      expect(stack.has(id), `循環：${[...stack].join(' → ')} → ${id}`).toBe(false);
      const node = story[id];
      if (node.end) {
        paths++;
        // 每條路徑都回答了所有問題，卡片才完整
        for (const k of NOTE_ORDER) expect(answers[k], `缺少答案 ${k}`).toBeDefined();
        return;
      }
      const next = new Set(stack).add(id);
      if (node.choices) for (const c of node.choices) walk(c.to, next, { ...answers, [c.set.key]: c.set.value });
      else walk(node.next!, next, answers);
    };
    walk(START, new Set(), {});
    expect(paths).toBe(2 * 4 ** 5);
  });

  it('每題都有「其實我也不知道」的誠實選項（第一個選擇除外）', () => {
    for (const id of ids) {
      const c = story[id].choices;
      if (!c || id === START) continue;
      expect(c.some((x) => x.label === '其實我也不知道'), id).toBe(true);
    }
  });

  it('條件台詞參照的答案確實存在', () => {
    const values = collectValues();
    for (const id of ids)
      for (const l of story[id].lines)
        if (l.when) expect(values[l.when.key]?.includes(l.when.is), `${id}: ${l.text}`).toBe(true);
  });

  it('第一句台詞指定了表情、第一個節點指定了場景', () => {
    expect(story[START].scene).toBeDefined();
    expect(story[START].lines[0].expr).toBeDefined();
  });
});

function collectValues(): Partial<Record<AnswerKey, string[]>> {
  const out: Partial<Record<AnswerKey, string[]>> = {};
  for (const id of ids)
    for (const c of story[id].choices ?? []) (out[c.set.key] ??= []).includes(c.set.value) || out[c.set.key]!.push(c.set.value);
  return out;
}

describe('今晚留給自己的幾句話', () => {
  const values = collectValues();

  it('每一個可選的答案都有對應的句子', () => {
    for (const key of NOTE_ORDER) {
      expect(values[key], key).toBeDefined();
      for (const v of values[key]!) expect(NOTE_LINES[key][v], `${key}=${v}`).toBeTruthy();
    }
  });

  it('所有答案組合都能生成完整小卡', () => {
    let combos: Answers[] = [{}];
    for (const key of NOTE_ORDER) combos = combos.flatMap((a) => values[key]!.map((v) => ({ ...a, [key]: v })));
    expect(combos.length).toBe(2 * 4 ** 5);
    for (const a of combos) {
      const note = buildNote(a);
      expect(note.length).toBeGreaterThanOrEqual(NOTE_ORDER.length + 1);
      expect(note.at(-1)).toBe(FINAL_LINE);
      for (const line of note) {
        expect(line.trim().length).toBeGreaterThan(0);
        expect(line).not.toMatch(/undefined|null/);
      }
      expect(new Set(note).size).toBe(note.length);
    }
  });
});

describe('像素精靈', () => {
  it('每個精靈每列等寬、只用調色盤裡的顏色', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
      const w = rows[0].length;
      rows.forEach((r, i) => {
        expect(r.length, `${name} row ${i}`).toBe(w);
        expect(r, `${name} row ${i}`).toMatch(/^[.KSDWMCPAGVHv]+$/);
      });
    }
  });
});
