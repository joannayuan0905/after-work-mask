// 把今天的三張面具和晚上的回答，編成一張溫柔的小卡。
// 不貼標籤、不下判斷：只說「你那時候是在保護什麼」，再把今晚說過的話還給你。
import { FINAL_LINE, SLOTS, type Answers, type MaskId, type ReflectKey } from './script';

export const REFLECT_ORDER: ReflectKey[] = ['heavy', 'tonight', 'bare'];

export const NOTE_MASK: Record<MaskId, string> = {
  yes: '說「沒問題，我來」的你，是想當一個靠得住的人。',
  sched: '說「先看排程」的你，是在替自己留一點力氣。',
  haha: '說「哈哈最近好忙」的你，是不想讓空氣變僵。',
  bright: '說「我也很好啊」的你，是想讓見面輕鬆一點。',
  listen: '一直聽朋友說話的你，是自己的故事還需要一點時間。',
  sticker: '用貼圖帶過的你，是先把軟軟的地方收好。',
  fine: '說「別擔心」的你，是在照顧一個很愛你的人。',
  nod: '說「知道了」的你，是想讓這一天安靜地結束。',
  dash: '先回房間的你，是還沒準備好回答那個問題。',
};

export const NOTE_REFLECT: Record<ReflectKey, Record<string, string>> = {
  heavy: {
    work: '「小忙而已」的那一刻很重，你還是撐到了下班。',
    friends: '「最近怎麼樣」很難回答，是因為你很在乎。',
    family: '在家人面前最想卸下，是因為那裡最想做自己。',
    unknown: '說不出哪一刻最重，也還是累了一整天。',
  },
  tonight: {
    sleep: '今晚什麼都不回也可以，訊息會等你。',
    warm: '吃點熱的、洗個熱水澡，讓身體先回到家。',
    honest: '想說的那句真心話，一句就好，不用很長。',
    unknown: '今晚不用決定什麼，把茶喝完就好。',
  },
  bare: {
    person: '會有一個人，讓你忘記要戴臉。',
    walk: '散步的時候，路燈不會問你進度。',
    desk: '這張桌子前面，永遠可以不戴面具。',
    unknown: '不用戴臉的地方，可以慢慢找。',
  },
};

export const MANY_UNKNOWNS = '今晚說了幾次「不知道」，那也是很誠實的回答。';

export function buildNote(answers: Answers): string[] {
  const lines: string[] = [];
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
