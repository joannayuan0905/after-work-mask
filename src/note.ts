// 把今天的三張面具和晚上的回答，寫成一封只給自己的短信。
// 不貼標籤、不下判斷、不教你怎麼做：只說出你那時候在扛什麼，再把今晚說過的話還給你。
import { FINAL_LINE, SLOTS, type Answers, type MaskId, type ReflectKey } from './script';

export const REFLECT_ORDER: ReflectKey[] = ['heavy', 'tonight', 'bare'];

/** 開頭：每一張小卡都一樣 */
export const NOTE_OPEN = '你今天說了很多句話。這幾句，只說給你聽。';

export const NOTE_MASK: Record<MaskId, string> = {
  yes: '你答應得那麼漂亮，熬夜的卻是你。今晚，也替那個人倒一杯水。',
  sched: '說「最快明天下午」的時候，你手心有汗。那是你第一次，把自己排進行程裡。',
  haha: '你把一個「不」笑成了「盡量」。那個笑很體貼，只是它不必每次都由你來笑。',
  bright: '你給了朋友一個很亮的晚上。哪天你暗暗地去見她，她也還會在。',
  ask: '你問「後來咧」的時候是真心的。總有一天，也輪到她問你的後來。',
  joke: '你用一塊蛋糕把自己帶過去。她有吃出來，她只是陪你吃完。',
  fine: '「我都很好」是你送媽媽的。這張小卡，是送你自己的。',
  nod: '那幾個「嗯」，裝了愛，也裝了累。兩樣都很重，你都帶回家了。',
  dash: '你先回了房間。那個問題不會跑掉，你也不用今晚就有答案。',
};

export const NOTE_REFLECT: Record<ReflectKey, Record<string, string>> = {
  heavy: {
    work: '那件「很快」的事，一點都不快。你還是做了，我看見了。',
    friends: '最難開口的地方，通常是最在乎的地方。',
    family: '最想在家裡卸下臉，是因為你想在那裡被認出來。',
    unknown: '說不出哪一刻最重，是因為你扛了一整天。',
  },
  tonight: {
    sleep: '今晚什麼都不回也沒關係。訊息會等你，世界也會。',
    warm: '吃點熱的，泡個熱水澡。身體先回到家，心會慢一點跟上。',
    honest: '那句真心話，一句就好。寫得不好也沒關係，是真的就好。',
    unknown: '你今天替很多人決定了很多事。今晚，有一件事不用決定。',
  },
  bare: {
    person: '會有一個人，讓你忘記自己有戴臉。你值得等到那個人。',
    walk: '走路回家的那一段是你的。路燈不會問你進度。',
    desk: '這張桌子、這盞燈，每天晚上都在。不用預約，也不用打扮。',
    unknown: '不用戴臉的地方還沒找到，代表你還在找。這樣很好。',
  },
};

export const MANY_UNKNOWNS = '今晚你說了好幾次「不知道」。那是你今天最誠實的幾句話。';

export function buildNote(answers: Answers): string[] {
  const lines: string[] = [NOTE_OPEN];
  for (const slot of SLOTS) {
    const id = answers[slot] as MaskId | undefined;
    if (id && NOTE_MASK[id]) lines.push(NOTE_MASK[id]);
  }
  let unknowns = 0;
  for (const key of REFLECT_ORDER) {
    const value = answers[key];
    if (value === 'unknown') unknowns++;
    const line = value ? NOTE_REFLECT[key][value] : undefined;
    if (line) lines.push(line);
  }
  if (unknowns >= 2) lines.push(MANY_UNKNOWNS);
  lines.push(FINAL_LINE);
  return lines;
}

/** 小卡上要畫的三張面具（依照職場、朋友、家人的順序） */
export const chosenMasks = (answers: Answers): MaskId[] =>
  SLOTS.map((s) => answers[s] as MaskId | undefined).filter((x): x is MaskId => Boolean(x));
