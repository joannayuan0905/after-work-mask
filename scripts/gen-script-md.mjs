// 從 src/script.ts 產生 SCRIPT.md（劇本全文）。用法：npm run script:md
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { story, START, TITLE, FINAL_LINE, UI, MASKS, NAMES, SLOTS, SLOT_MASKS, lineText } = await server.ssrLoadModule(
  '/src/script.ts',
);
const { NOTE_MASK, NOTE_REFLECT, REFLECT_ORDER, MANY_UNKNOWNS } = await server.ssrLoadModule('/src/note.ts');
await server.close();

const SCENE = {
  morning: '早晨，門邊的面具牆',
  office: '辦公室，傍晚（冷色調）',
  friends: '咖啡廳，晚上（暖色調，琥珀吊燈）',
  family: '客廳，夜（媽媽在沙發上）',
  home: '回到房間（遠景）：黃昏 → 夜、開燈、放下面具',
  close: '桌上特寫：檯燈、熱茶、三張面具',
  end: '結局：更暖的房間',
};
const SLOT_NAME = { work: '職場', friends: '朋友', family: '家人' };
const KEY = { ...SLOT_NAME, heavy: '最想拿下來的瞬間', tonight: '今晚怎麼對待自己', bare: '不用戴臉的地方' };
const FX = { pack: '〔把面具一排一排從牆上取下，喀、喀、喀〕', lampOn: '〔開燈：燈泡、光束、光池一階一階亮起來〕', unpack: '〔三張面具一張一張放上木頭桌，喀、喀、喀〕' };

// 依照從起點出發的順序排列節點
const order = [];
const seen = new Set();
const queue = [START];
while (queue.length) {
  const id = queue.shift();
  if (seen.has(id)) continue;
  seen.add(id);
  order.push(id);
  const n = story[id];
  for (const c of n.choices ?? []) queue.push(c.to);
  if (n.next) queue.push(n.next);
}

const who = (l) => {
  if (l.who === 'mask') return `**${SLOT_NAME[l.slot]}的面具**：`;
  if (NAMES[l.who]) return `**${NAMES[l.who]}**：`;
  return '';
};
const sample = { work: 'yes', friends: 'ask', family: 'fine' };

let md = `# 《${TITLE}》劇本（v3）\n\n> 本檔由 \`npm run script:md\` 從 \`src/script.ts\` 自動產生。遊戲內的劇本資料以 \`src/script.ts\` 為準。\n\n`;
md += `- 旁白＝第二人稱敘述；（括號）＝心裡的聲音。\n`;
md += `- **職場／朋友／家人的面具**＝那一格你選的面具（白天戴在臉上時，就是你說出口的話；晚上在桌上時，它自己開口）。\n`;
md += `- 白天的選項格式：【面具名】「說出口的那一句」。每一句都是在那個場景裡、對著那個人，真的會說出口的話。\n`;
md += `- （若…）＝只在特定選擇後出現的台詞；〔…〕＝畫面上的小動作。\n- 有「時間標題卡」的節點用百葉窗轉場，其他換鏡頭用四段暗場。\n\n`;
md += `## 九張面具\n\n| 場景 | 面具 | 說出口的那一句 | 「原來我不是愛演，我只是……」 |\n| --- | --- | --- | --- |\n`;
for (const s of SLOTS) for (const id of SLOT_MASKS[s]) md += `| ${SLOT_NAME[s]} | ${MASKS[id].name} | 「${MASKS[id].quote}」 | ${MASKS[id].because} |\n`;
md += '\n';

let chars = 0;
const count = (s) => (chars += [...s].filter((c) => /[㐀-鿿]/.test(c)).length);
for (const id of order) {
  const n = story[id];
  md += `## \`${id}\`${n.scene ? `　— ${SCENE[n.scene]}` : ''}\n\n`;
  if (n.card) md += `> 時間標題卡：**${n.card}**\n\n`;
  for (const l of n.lines) {
    const dynamic = typeof l.text === 'function';
    const text = lineText(l, sample);
    count(text);
    const fx = l.fx ? `${FX[l.fx]} ` : '';
    const when = l.when ? `（若${KEY[l.when.key]}＝${MASKS[l.when.is]?.name ?? l.when.is}）` : '';
    const body = l.who === 'me' ? `（${text}）` : text;
    md += `- ${fx}${when}${who(l)}${body}${dynamic ? '　〔依照三張面具組成，例如這一句〕' : ''}\n`;
  }
  if (n.choices) {
    md += `\n選項：\n\n`;
    for (const c of n.choices) {
      count(c.label);
      md += `- ▶ ${c.label}　→ \`${c.to}\`（記錄 ${KEY[c.set.key]}＝${c.set.value}）\n`;
    }
  }
  if (n.next) md += `\n→ \`${n.next}\`\n`;
  if (n.end) md += `\n→ 顯示小卡「${UI.noteTitle}」，按鈕：${UI.save}／${UI.replay}\n`;
  md += '\n';
}
md += `## 小卡「${UI.noteTitle}」\n\n先說三張面具，再說今晚的三個回答，最後一句固定。\n\n**三張面具**\n\n`;
for (const s of SLOTS) for (const id of SLOT_MASKS[s]) count(NOTE_MASK[id]), (md += `- ${MASKS[id].name}：${NOTE_MASK[id]}\n`);
md += '\n';
for (const k of REFLECT_ORDER) {
  md += `**${KEY[k]}**\n\n`;
  for (const [v, s] of Object.entries(NOTE_REFLECT[k])) count(s), (md += `- ${v}：${s}\n`);
  md += '\n';
}
count(MANY_UNKNOWNS);
count(FINAL_LINE);
md += `若回答了兩次以上「其實我也不知道」，加上：${MANY_UNKNOWNS}\n\n最後一句：**${FINAL_LINE}**\n`;
writeFileSync(new URL('../SCRIPT.md', import.meta.url), md);
console.log(`SCRIPT.md 已產生：${order.length} 個節點，全劇本約 ${chars} 個中文字。`);
