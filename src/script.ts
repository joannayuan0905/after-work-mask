// 劇本資料：以節點圖（node graph）儲存。
// 每個節點有幾句台詞；最後若有 choices 就顯示選項，否則走到 next。
// 選項會記錄一個答案（set）：三個場景各戴了哪一張面具，以及回家後的三個小問題。
import type { MaskId } from './sprites';

export type { MaskId };
export type Slot = 'work' | 'friends' | 'family';
export type ReflectKey = 'heavy' | 'tonight' | 'bare';
export type AnswerKey = Slot | ReflectKey;
export type Answers = Partial<Record<AnswerKey, string>>;
/** narr＝旁白；me＝心裡的聲音；lead／friend／mom＝白天遇到的人；mask＝某一格的面具（戴著時就是你說的話） */
export type Speaker = 'narr' | 'me' | 'lead' | 'friend' | 'mom' | 'mask';
export type SceneId = 'morning' | 'office' | 'friends' | 'family' | 'home' | 'close' | 'end';
/** 台詞出現前要先演完的小動作 */
export type Fx = 'pack' | 'lampOn' | 'unpack';

export interface Line {
  who: Speaker;
  /** 文字；也可以依照今天的選擇組出來 */
  text: string | ((a: Answers) => string);
  /** who = 'mask' 時，是哪一格的面具在說話 */
  slot?: Slot;
  /** 只有在某個答案成立時才出現 */
  when?: { key: AnswerKey; is: string };
  fx?: Fx;
}

export interface Choice {
  label: string;
  /** 白天的面具選項：哪一張面具（選單會把名字和說出口的那句分兩段排） */
  mask?: MaskId;
  to: string;
  set: { key: AnswerKey; value: string };
}

export interface StoryNode {
  /** 進入節點時切換場景 */
  scene?: SceneId;
  /** 有時間標題卡的話，用百葉窗轉場（否則用四段暗場） */
  card?: string;
  lines: Line[];
  choices?: Choice[];
  next?: string;
  /** 結局：顯示小卡 */
  end?: boolean;
}

export const TITLE = '下班以後，把臉放在桌上';
export const START = 'prologue';

export const UI = {
  tapToStart: '點一下開始',
  hint: '↑↓ 選擇　Enter／空白鍵 確認',
  noteTitle: '今晚留給自己的幾句話',
  replay: '再玩一次',
  save: '存成圖片',
  saved: '已存好了',
  me: '你',
  muteOn: '聲音：開',
  muteOff: '聲音：關',
  credit: '字型：俐方體11號 Cubic 11（OFL）',
} as const;

export const NAMES: Record<'lead' | 'friend' | 'mom', string> = { lead: '主管', friend: '朋友', mom: '媽媽' };

export const FINAL_LINE = '明天還要戴上它的話也沒關係，但今晚，你可以先做自己。';

// ───────────────────────── 九張面具
export interface MaskInfo {
  slot: Slot;
  /** 面具的名字 */
  name: string;
  /** 戴上它的時候，你真的說出口的那一句 */
  quote: string;
  /** 「原來我不是愛演，我只是……」後面接的那一小段 */
  because: string;
}

export const MASKS: Record<MaskId, MaskInfo> = {
  yes: { slot: 'work', name: '笑臉面具', quote: '好啊，明天早上前給你。', because: '不想讓任何人失望' },
  sched: { slot: 'work', name: '冷靜面具', quote: '我還卡兩件，最快明天下午。', because: '想替自己留一點力氣' },
  haha: { slot: 'work', name: '圓場面具', quote: '哈哈很會挑時間欸，我盡量。', because: '不想讓誰下不了台' },
  bright: { slot: 'friends', name: '報喜面具', quote: '很好啊！忙歸忙，但很充實。', because: '想讓難得的見面好好的' },
  ask: { slot: 'friends', name: '反問面具', quote: '先別講我，你跟阿哲後來咧？', because: '還不知道自己的事要從哪裡講起' },
  joke: { slot: 'friends', name: '自嘲面具', quote: '哪有以外啦。要不要點蛋糕？', because: '怕一認真講，就會停不下來' },
  fine: { slot: 'family', name: '懂事面具', quote: '有吃啦，我很好，你別擔心。', because: '不想讓媽媽睡不著' },
  nod: { slot: 'family', name: '點頭面具', quote: '嗯嗯，我知道，我會想。', because: '只剩下說「嗯」的力氣' },
  dash: { slot: 'family', name: '快閃面具', quote: '我先去洗澡，等下要回訊息。', because: '還沒準備好回答那個問題' },
};
export const SLOTS: Slot[] = ['work', 'friends', 'family'];
export const SLOT_MASKS: Record<Slot, MaskId[]> = {
  work: ['yes', 'sched', 'haha'],
  friends: ['bright', 'ask', 'joke'],
  family: ['fine', 'nod', 'dash'],
};
export const isSlot = (k: string): k is Slot => (SLOTS as string[]).includes(k);
export const maskTag = (id: MaskId) => `【${MASKS[id].name}】`;
export const maskSay = (id: MaskId) => `「${MASKS[id].quote}」`;
export const maskLabel = (id: MaskId) => maskTag(id) + maskSay(id);

/** 解開一句台詞（可能是依照選擇組出來的） */
export const lineText = (l: Line, a: Answers) => (typeof l.text === 'function' ? l.text(a) : l.text);

const n = (text: string, extra: Partial<Line> = {}): Line => ({ who: 'narr', text, ...extra });
const me = (text: string | ((a: Answers) => string), extra: Partial<Line> = {}): Line => ({ who: 'me', text, ...extra });
const lead = (text: string): Line => ({ who: 'lead', text });
const fr = (text: string): Line => ({ who: 'friend', text });
const mom = (text: string): Line => ({ who: 'mom', text });
const mk = (slot: Slot, text: string, extra: Partial<Line> = {}): Line => ({ who: 'mask', slot, text, ...extra });
/** 戴上面具的那一刻：說出口的就是選項上那一句 */
const say = (id: MaskId): Line => mk(MASKS[id].slot, MASKS[id].quote);
/** 只在這一格戴的是這張面具時才出現 */
const ifMask = (id: MaskId, text: string): Line => mk(MASKS[id].slot, text, { when: { key: MASKS[id].slot, is: id } });

const wear = (slot: Slot, prefix: string): Choice[] =>
  SLOT_MASKS[slot].map((id) => ({ label: maskLabel(id), mask: id, to: `${prefix}_${id}`, set: { key: slot, value: id } }));

const UNKNOWN = '其實我也不知道';

export const story: Record<string, StoryNode> = {
  // ───────────── 0. 序：出門前
  prologue: {
    scene: 'morning',
    card: '07:50 · 出門前',
    lines: [
      n('早上七點五十。門邊的牆上，掛著一排面具。'),
      n('上班的、見朋友的、回家的。每一張都洗得很乾淨，笑得很整齊。'),
      n('你一張一張取下來，收進包包。熟練得像在裝便當。', { fx: 'pack' }),
      n('包包重了一點點。你沒有多想。'),
      n('「今天也拜託了。」你小聲說。'),
      n('面具們沒有回答。它們一向很專業。'),
    ],
    next: 'office',
  },

  // ───────────── 1. 職場
  office: {
    scene: 'office',
    card: '17:40 · 辦公室',
    lines: [
      n('五點四十。窗外的天，從白慢慢變成灰藍。'),
      n('你按下今天最後一封信的寄出，手已經伸向包包。'),
      lead('欸，你還在喔？太好了。'),
      lead('這份簡報幫我順一下，客戶明天一早要看。'),
      lead('應該很快吧，你做這個最順手了。'),
      n('一疊列印稿放到你的鍵盤上。第一頁的檔名寫著「最終版_v7」。'),
      n('他不是壞人。他只是也很趕，而你剛好還沒走。'),
      n('包包裡的面具們，同時醒了過來。'),
      n('時鐘跳到 17:41。'),
    ],
    choices: wear('work', 'work'),
  },
  work_yes: {
    lines: [
      say('yes'),
      lead('讚啦，就知道找你最穩。'),
      n('他敲了兩下你的隔板，走了。腳步很輕快。'),
      n('你把剛背上肩的包包，又放了回去。'),
      me('「最穩」是稱讚。只是每聽到一次，就要多留一個小時。'),
    ],
    next: 'friends',
  },
  work_sched: {
    lines: [
      say('sched'),
      lead('喔……明天下午喔。'),
      n('他停了一秒，像在心裡把什麼東西重排一遍。'),
      lead('好啦，那我先跟客戶喬一下。'),
      me('天沒有塌。可是一路走到捷運站，心跳都還沒慢下來。'),
    ],
    next: 'friends',
  },
  work_haha: {
    lines: [
      say('haha'),
      lead('哈哈歹勢啦，那就拜託你囉！'),
      n('兩個人都笑了。笑完，那疊紙還是在你的鍵盤上。'),
      me('「盡量」是很好用的兩個字。翻成白話是：今晚大概要做完。'),
    ],
    next: 'friends',
  },

  // ───────────── 2. 朋友
  friends: {
    scene: 'friends',
    card: '19:30 · 咖啡廳',
    lines: [
      n('七點半，巷口那間小咖啡廳。你遲到了十分鐘。'),
      n('大學室友已經坐在窗邊。桌上兩杯拿鐵，一杯是你的。'),
      fr('欸你來了！熱拿鐵、少糖，對吧？'),
      n('她還記得。隔了這麼久，她還記得。'),
      fr('你最近過得怎麼樣？'),
      fr('感覺好久沒聽你聊工作以外的事了。'),
      n('她是真的想知道。'),
    ],
    choices: wear('friends', 'fr'),
  },
  fr_bright: {
    lines: [
      say('bright'),
      fr('真的喔？那就好。你看起來氣色不錯欸。'),
      n('你說的都是真的。只是挑了比較亮的那幾件講。'),
      me('她鬆了一口氣的樣子很好看。好看到，你更不敢改口了。'),
    ],
    next: 'family',
  },
  fr_ask: {
    lines: [
      say('ask'),
      fr('齁，你不要問，一講就停不下來——'),
      n('她講了一個小時。你在對的地方點頭，在對的地方笑。'),
      fr('欸不對，怎麼又都是我在講。'),
      me('你說「沒關係啊，我愛聽」。這句是真的。只是不是全部。'),
    ],
    next: 'family',
  },
  fr_joke: {
    lines: [
      say('joke'),
      fr('哈哈你很誇張欸。好啦，巴斯克分一半。'),
      n('蛋糕來了。你們搶最後一口，笑得隔壁桌都回頭。'),
      n('她的問題，也被一起切成小塊，吃掉了。'),
      me('出門時她說下次換你講。你說好。你們都知道，下次也會點蛋糕。'),
    ],
    next: 'family',
  },

  // ───────────── 3. 家人長輩
  family: {
    scene: 'family',
    card: '21:15 · 客廳',
    lines: [
      n('九點十五，你推開家門。'),
      n('電視開著，在播一齣沒有人在看的八點檔。媽媽在剝橘子。'),
      mom('回來啦？吃飽沒？'),
      mom('又這麼晚。你們公司是沒有別人了喔？'),
      n('她把剝好的一半遞過來，眼睛還看著電視。'),
      mom('啊你之後到底有什麼打算？要一直這樣下去喔？'),
      n('每一題都是因為愛你。每一題，都按在今天最痠的地方。'),
      n('電視裡有人在笑。'),
    ],
    choices: wear('family', 'home'),
  },
  home_fine: {
    lines: [
      say('fine'),
      mom('好啦，你說好就好。'),
      n('她又塞了一瓣橘子給你。很甜。'),
      me('晚餐是一個飯糰，在電腦前吃的。這種事，就不用讓她知道了。'),
    ],
    next: 'room',
  },
  home_nod: {
    lines: [
      say('nod'),
      mom('每次都說會想……好啦，不要太晚睡。'),
      n('她嘆了一口很小的氣，把盤子往你那邊推了一點。'),
      me('其實想過。想過很多次。只是今天剩下的力氣，只夠說「嗯」。'),
    ],
    next: 'room',
  },
  home_dash: {
    lines: [
      say('dash'),
      mom('喔，好。橘子幫你留著。'),
      n('關上房門前，你聽見電視被轉小聲了一點。'),
      me('那個問題被留在客廳了。橘子也是。'),
    ],
    next: 'room',
  },

  // ───────────── 4. 回到房間（遠景）
  room: {
    scene: 'home',
    card: '22:40 · 回到房間',
    lines: [
      n('十點四十。房門在身後關上。'),
      n('窗外不知道什麼時候，已經全黑了。'),
      n('喀。你打開桌上那盞燈。', { fx: 'lampOn' }),
      n('你把今天戴過的三張臉，一張一張拿下來，放在桌上。', { fx: 'unpack' }),
      n('它們在燈下排成一排。看起來比白天小。'),
      n('你泡了一杯熱茶，坐下來。'),
    ],
    next: 'desk',
  },

  // ───────────── 5. 桌上特寫：三張面具輪流說話
  desk: {
    scene: 'close',
    lines: [
      n('燈光落在桌上，暖暖的一小圈。茶的熱氣慢慢往上飄。'),
      mk('work', '……下班了喔？'),
      mk('friends', '下班了。'),
      mk('family', '終於。'),
      n('那些聲音很熟。像你，只是比你會講場面話。'),

      ifMask('yes', '「明天早上前給你」是我說的。說的時候，你的肩膀已經在痛了。'),
      ifMask('yes', '你不是不會拒絕。你是怕一拒絕，大家就會發現：原來你也會累。'),
      ifMask('yes', '靠得住的人很好。只是很少有人想到，他也需要靠一下。'),
      ifMask('sched', '「最快明天下午」，我講得很穩。穩是我的工作，發抖是你的。'),
      ifMask('sched', '他停頓的那一秒，你在心裡跟他道歉了十次。'),
      ifMask('sched', '可是你守住的不只是一個下午。是「我的時間也算數」那一點點。'),
      ifMask('haha', '哈哈。……喔，下班了，不用哈哈了。'),
      ifMask('haha', '我笑得很好吧？那個笑讓所有人都不尷尬。除了你。'),
      ifMask('haha', '「盡量」沒有說好，也沒有說不。你把那個「不」，留給半夜的自己扛。'),

      ifMask('bright', '我今天很亮。亮到她看不見我後面那一片。'),
      ifMask('bright', '你沒有騙她。你只是想讓難得的見面，是一個好的晚上。'),
      ifMask('bright', '可是你也發現了吧。她越放心，你就越孤單一點。'),
      ifMask('ask', '「你跟阿哲後來咧？」那是我問的，問得很真心。'),
      ifMask('ask', '這招最好用。大家都覺得被在乎，沒有人發現你一句都沒講到自己。'),
      ifMask('ask', '你讓人靠得很近，又剛好看不到，你裡面空空的。'),
      ifMask('joke', '我是負責點蛋糕的那張。今天的巴斯克，很好吃。'),
      ifMask('joke', '你把自己講成一個笑話，因為笑話不會被追問。'),
      ifMask('joke', '她其實有看出來。她只是陪你，把那塊蛋糕吃完。'),

      ifMask('fine', '「我都很好」這句，我說得比誰都熟。'),
      ifMask('fine', '你不是在騙媽媽。你是太知道，她聽到一點點壞消息，就會整晚翻來翻去。'),
      ifMask('fine', '懂事是你送她的禮物。只是包裝的時候，你把自己也包進去了。'),
      ifMask('nod', '嗯。嗯嗯。我今天只會說這個。'),
      ifMask('nod', '你不是沒在聽。是她每一題都問對了，而你今天沒力氣答對。'),
      ifMask('nod', '那個「嗯」裡面有愛，也有很多很多的累。兩個都是真的。'),
      ifMask('dash', '我是負責走到房門口的那張。今天走得特別快。'),
      ifMask('dash', '你不是在躲她。你是怕再多坐一分鐘，就得說出一個你自己也還沒有的答案。'),
      ifMask('dash', '她沒有追進來。她把橘子留著，那是她的方式。'),

      n('你看著桌上的三張臉，看了很久。'),
      me('原來我不是愛演，我只是……'),
      me(
        (a) =>
          `${MASKS[a.work as MaskId]?.because}，${MASKS[a.friends as MaskId]?.because}，也${MASKS[a.family as MaskId]?.because}。`,
      ),
      mk('work', '換我們問你了。不用答對，這裡沒有主管。'),
    ],
    next: 'q_heavy',
  },

  // ───────────── 6. 三個小問題（分支後收束）
  q_heavy: {
    lines: [mk('friends', '今天哪一刻，你最想偷偷把我們拿下來？')],
    choices: [
      { label: '他說「應該很快吧」', to: 'heavy_work', set: { key: 'heavy', value: 'work' } },
      { label: '她說「好久沒聽你聊」', to: 'heavy_friends', set: { key: 'heavy', value: 'friends' } },
      { label: '媽媽問「有什麼打算」', to: 'heavy_family', set: { key: 'heavy', value: 'family' } },
      { label: UNKNOWN, to: 'heavy_unknown', set: { key: 'heavy', value: 'unknown' } },
    ],
  },
  heavy_work: {
    lines: [mk('work', '「應該很快吧」。講的人很快，做的人不快。'), mk('work', '你連最後一封信都記得寄出去。這種人，很少有人記得謝謝他。')],
    next: 'q_tonight',
  },
  heavy_friends: {
    lines: [mk('friends', '那一題最難，因為她是真的想聽。'), mk('friends', '在不在乎的人面前戴臉，很容易。難的是在乎的人。')],
    next: 'q_tonight',
  },
  heavy_family: {
    lines: [mk('family', '媽媽的問題都很短，答案都很長。'), mk('family', '最想在家裡拿下來，大概是因為，那裡是你最想被認出來的地方。')],
    next: 'q_tonight',
  },
  heavy_unknown: {
    lines: [
      mk('friends', '說不出來，很正常。'),
      mk('friends', '就像搬家搬到最後，你也說不出是哪一箱最重。只知道手很痠。'),
      mk('friends', '你今天，搬了一整天。'),
    ],
    next: 'q_tonight',
  },

  q_tonight: {
    lines: [mk('family', '那今晚剩下的時間，你想怎麼對自己？')],
    choices: [
      { label: '什麼都不回，早點睡', to: 'tonight_sleep', set: { key: 'tonight', value: 'sleep' } },
      { label: '吃點熱的，洗個熱水澡', to: 'tonight_warm', set: { key: 'tonight', value: 'warm' } },
      { label: '傳一句真心話給某個人', to: 'tonight_honest', set: { key: 'tonight', value: 'honest' } },
      { label: UNKNOWN, to: 'tonight_unknown', set: { key: 'tonight', value: 'unknown' } },
    ],
  },
  tonight_sleep: {
    lines: [mk('family', '好。訊息明天也還在，它們很有耐心。'), mk('family', '你今天已經回應夠多人了。')],
    next: 'q_bare',
  },
  tonight_warm: {
    lines: [mk('family', '熱水跟熱湯，是大人最好用的兩種魔法。'), mk('work', '而且都不用開會。')],
    next: 'q_bare',
  },
  tonight_honest: {
    lines: [mk('family', '一句就好，不用寫得很好。'), mk('family', '說不定對方，也一直在等你先開口。')],
    next: 'q_bare',
  },
  tonight_unknown: {
    lines: [
      mk('family', '那就先不要決定。'),
      mk('family', '你今天替好多人決定了好多事。今晚，可以有一件事不用決定。'),
    ],
    next: 'q_bare',
  },

  q_bare: {
    lines: [mk('work', '最後一題。如果有一個地方，可以不用戴任何一張臉——你希望是哪裡？')],
    choices: [
      { label: '在某個信任的人旁邊', to: 'bare_person', set: { key: 'bare', value: 'person' } },
      { label: '一個人走路回家的路上', to: 'bare_walk', set: { key: 'bare', value: 'walk' } },
      { label: '就是這張桌子前面', to: 'bare_desk', set: { key: 'bare', value: 'desk' } },
      { label: UNKNOWN, to: 'bare_unknown', set: { key: 'bare', value: 'unknown' } },
    ],
  },
  bare_person: {
    lines: [mk('work', '那個人出現的時候，你會知道的。'), mk('work', '因為在那個人旁邊，你會忘記自己有戴。')],
    next: 'goodnight',
  },
  bare_walk: {
    lines: [mk('work', '走路很好。路燈不會問你進度，晚風也不會問你打算。')],
    next: 'goodnight',
  },
  bare_desk: {
    lines: [mk('work', '那這裡就留給你。'), mk('work', '這盞燈每天晚上都會亮。不用預約，也不用打扮。')],
    next: 'goodnight',
  },
  bare_unknown: {
    lines: [
      mk('work', '那就先空著。'),
      mk('friends', '還在找的人，才會說不知道。'),
      mk('friends', '會找，就表示你還相信有那個地方。我們也相信。'),
    ],
    next: 'goodnight',
  },

  goodnight: {
    lines: [
      mk('friends', '謝謝你今天帶我們出門。'),
      mk('family', '也謝謝你，現在把我們放下來。'),
      mk('work', '我們先躺一下。明天的事，明天再說。'),
      n('茶涼了一點，剛好可以一口喝完。'),
    ],
    next: 'ending',
  },

  // ───────────── 7. 結局（暖光）
  ending: {
    scene: 'end',
    lines: [
      n('燈好像比剛剛暖了一點。'),
      n('三張面具並排躺著，閉著眼睛。'),
      n('你拿出一張小卡，寫下今晚留給自己的幾句話。'),
    ],
    end: true,
  },
};
