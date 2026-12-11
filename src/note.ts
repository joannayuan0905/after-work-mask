// 把玩家的回答編成一張溫柔的小卡。不貼標籤、不下判斷，只是把今晚說過的話還給你。
import { FINAL_LINE, type AnswerKey, type Answers } from './script';

export const NOTE_ORDER: AnswerKey[] = ['first', 'body', 'drain', 'good', 'useless', 'tired'];

export const NOTE_LINES: Record<AnswerKey, Record<string, string>> = {
  first: {
    tea: '先喘口氣，茶還熱著。',
    thanks: '辛苦了。這句話，也說給你自己聽。',
  },
  body: {
    lie: '今晚想躺著，就讓地板撐住你。',
    eat: '記得吃一點熱的，坐下來，慢慢吃。',
    bath: '去洗一個很久的熱水澡，把今天沖掉。',
    unknown: '還不知道身體想要什麼也沒關係，可以慢慢聽。',
  },
  drain: {
    msgs: '訊息可以等一等，你今天已經回得夠多了。',
    people: '你接住了很多人的心情，現在也接住你自己。',
    pretend: '假裝了一整天沒事，現在可以不用了。',
    unknown: '說不出哪裡累，也還是累，這樣就夠了。',
  },
  good: {
    wind: '那陣下班的晚風是真的，你有收到。',
    thanks: '有人跟你說謝謝，那句話可以收進口袋。',
    tea: '這杯茶，是今天的一件小小好事。',
    unknown: '今天平安回到家，也算一件好事。',
  },
  useless: {
    cat: '明天如果可以，就繞點遠路去看貓。',
    draw: '找一天畫張醜醜的畫，不用給任何人看。',
    window: '留一點時間，對著窗外發呆。',
    unknown: '明天的空格先空著，不用急著填。',
  },
  tired: {
    lighter: '累就是累，不需要理由。',
    strange: '休息會不習慣，但可以慢慢練習。',
    cry: '想哭的話就哭，眼淚也是在幫忙收拾。',
    unknown: '今晚就先試著，只是累一下。',
  },
};

export const MANY_UNKNOWNS = '今晚說了好幾次「不知道」，那也是一種誠實。';

export function buildNote(answers: Answers): string[] {
  const lines: string[] = [];
  let unknowns = 0;
  for (const key of NOTE_ORDER) {
    const value = answers[key];
    if (value === 'unknown') unknowns++;
    const line = value ? NOTE_LINES[key][value] : undefined;
    if (line) lines.push(line);
  }
  if (unknowns >= 3) lines.push(MANY_UNKNOWNS);
  lines.push(FINAL_LINE);
  return lines;
}
