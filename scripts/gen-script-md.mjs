// 從 src/script.ts 產生 SCRIPT.md（劇本全文）。用法：npm run script:md
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { story, START, TITLE, FINAL_LINE, UI } = await server.ssrLoadModule('/src/script.ts');
const { NOTE_LINES, NOTE_ORDER, MANY_UNKNOWNS } = await server.ssrLoadModule('/src/note.ts');
await server.close();

const SCENE = { wide: '鏡頭 A：遠景，回到家', close: '鏡頭 B：桌上特寫', end: '鏡頭 C：結局，暖光遠景' };
const EXPR = { smile: '微笑', curious: '歪頭好奇', soft: '溫柔閉眼', rest: '安靜休息' };
const KEY = { first: '第一個選擇', body: '身體想要', drain: '最耗電的', good: '還不錯的瞬間', useless: '沒用的小事', tired: '允許自己累' };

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

let md = `# 《${TITLE}》劇本\n\n> 本檔由 \`npm run script:md\` 從 \`src/script.ts\` 自動產生。遊戲內的劇本資料以 \`src/script.ts\` 為準。\n\n`;
md += `- 旁白＝第二人稱敘述；**面具**＝白天那張微笑的臉，像同事版本的你。\n- 〔表情〕＝面具切換表情；（若…）＝只在特定選擇後出現的台詞。\n\n`;
let chars = 0;
const count = (s) => (chars += [...s].filter((c) => /[㐀-鿿]/.test(c)).length);
for (const id of order) {
  const n = story[id];
  md += `## \`${id}\`${n.scene ? `　— ${SCENE[n.scene]}` : ''}\n\n`;
  for (const l of n.lines) {
    count(l.text);
    const who = l.who === 'mask' ? '**面具**：' : '';
    const expr = l.expr ? `〔${EXPR[l.expr]}〕` : '';
    const when = l.when ? `（若${KEY[l.when.key]}＝${l.when.is}）` : '';
    md += `- ${when}${expr}${who}${l.text}\n`;
  }
  if (n.choices) {
    md += `\n選項：\n\n`;
    for (const c of n.choices) {
      count(c.label);
      md += `- ▶ ${c.label}　→ \`${c.to}\`（記錄 ${KEY[c.set.key]}＝${c.set.value}）\n`;
    }
  }
  if (n.next) md += `\n→ \`${n.next}\`\n`;
  if (n.end) md += `\n→ 顯示小卡「${UI.noteTitle}」，按鈕：${UI.replay}／${UI.save}\n`;
  md += '\n';
}
md += `## 小卡「${UI.noteTitle}」\n\n依序把每一題的回答換成一句話，最後一句固定：\n\n`;
for (const k of NOTE_ORDER) {
  md += `**${KEY[k]}**\n\n`;
  for (const [v, s] of Object.entries(NOTE_LINES[k])) count(s), (md += `- ${v}：${s}\n`);
  md += '\n';
}
count(MANY_UNKNOWNS);
count(FINAL_LINE);
md += `若回答了三次以上「其實我也不知道」，加上：${MANY_UNKNOWNS}\n\n最後一句：**${FINAL_LINE}**\n`;
writeFileSync(new URL('../SCRIPT.md', import.meta.url), md);
console.log(`SCRIPT.md 已產生：${order.length} 個節點，全劇本約 ${chars} 個中文字。`);
