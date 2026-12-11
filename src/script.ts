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
  /** 面具會說的那一句 */
  quote: string;
  /** 「原來我不是愛演，我只是……」後面接的那一小段 */
  because: string;
}

export const MASKS: Record<MaskId, MaskInfo> = {
  yes: { slot: 'work', name: '笑臉面具', quote: '沒問題，我來', because: '想當一個靠得住的人' },
  sched: { slot: 'work', name: '專業冷靜面具', quote: '先看排程', because: '想替自己留一點力氣' },
  haha: { slot: 'work', name: '打圓場微笑面具', quote: '哈哈最近好忙', because: '不想讓辦公室的空氣變僵' },
  bright: { slot: 'friends', name: '開朗報喜面具', quote: '我也很好啊！', because: '想讓難得的見面輕鬆一點' },
  listen: { slot: 'friends', name: '好聽眾面具', quote: '專心聽你說', because: '還沒準備好說自己的故事' },
  sticker: { slot: 'friends', name: '輕巧抽離面具', quote: '貼圖先帶過', because: '想先把軟軟的地方收好' },
  fine: { slot: 'family', name: '懂事報平安面具', quote: '別擔心，我都很好', because: '不想讓愛我的人擔心' },
  nod: { slot: 'family', name: '溫順點頭面具', quote: '嗯嗯好、知道了', because: '想讓這一天安安靜靜地結束' },
  dash: { slot: 'family', name: '禮貌快閃面具', quote: '等下還有事', because: '還沒準備好回答那個問題' },
};
export const SLOTS: Slot[] = ['work', 'friends', 'family'];
export const SLOT_MASKS: Record<Slot, MaskId[]> = {
  work: ['yes', 'sched', 'haha'],
  friends: ['bright', 'listen', 'sticker'],
  family: ['fine', 'nod', 'dash'],
};
export const isSlot = (k: string): k is Slot => (SLOTS as string[]).includes(k);
export const maskLabel = (id: MaskId) => `${MASKS[id].name}：「${MASKS[id].quote}」`;

/** 解開一句台詞（可能是依照選擇組出來的） */
export const lineText = (l: Line, a: Answers) => (typeof l.text === 'function' ? l.text(a) : l.text);

const n = (text: string, extra: Partial<Line> = {}): Line => ({ who: 'narr', text, ...extra });
const me = (text: string | ((a: Answers) => string), extra: Partial<Line> = {}): Line => ({ who: 'me', text, ...extra });
const lead = (text: string): Line => ({ who: 'lead', text });
const fr = (text: string): Line => ({ who: 'friend', text });
const mom = (text: string): Line => ({ who: 'mom', text });
const mk = (slot: Slot, text: string, extra: Partial<Line> = {}): Line => ({ who: 'mask', slot, text, ...extra });
/** 只在這一格戴的是這張面具時才出現 */
const ifMask = (id: MaskId, text: string): Line => mk(MASKS[id].slot, text, { when: { key: MASKS[id].slot, is: id } });

const wear = (slot: Slot, prefix: string): Choice[] =>
  SLOT_MASKS[slot].map((id) => ({ label: maskLabel(id), to: `${prefix}_${id}`, set: { key: slot, value: id } }));

const UNKNOWN = '其實我也不知道';

export const story: Record<string, StoryNode> = {
  // ───────────── 0. 序：出門前
  prologue: {
    scene: 'morning',
    card: '07:50 · 出門前',
    lines: [
      n('早上七點五十。門邊的牆上，掛著一排面具。'),
      n('上班用的、見朋友用的、回家用的。每一張都洗得很乾淨，笑得很整齊。'),
      n('你一張一張取下來，收進包包。動作很熟練，像在帶便當。', { fx: 'pack' }),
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
      n('下午五點四十，窗外的天空慢慢變成灰藍色。'),
      n('你正要寄出今天最後一封信。一個影子靠了過來。'),
      lead('欸，這個你順手幫我看一下。'),
      lead('小忙而已，明天前應該還好吧？'),
      n('桌上多了一疊資料。厚度不太像「小忙」。'),
      n('包包裡的面具們，好像同時醒了過來。今天，要戴哪一張？'),
    ],
    choices: wear('work', 'work'),
  },
  work_yes: {
    lines: [
      mk('work', '沒問題，我來！明天早上給你。'),
      lead('太好了，就知道找你最快。'),
      n('主管拍拍你的肩膀，心滿意足地走了。'),
      n('那疊資料留在桌上，安安靜靜的，好像比剛剛又厚了一點。'),
      me('說出口的時候很輕鬆。現在才覺得有點重。'),
    ],
    next: 'friends',
  },
  work_sched: {
    lines: [
      mk('work', '我先看一下排程，晚點回你，可以嗎？'),
      lead('喔……好，也是。那你看完再跟我說。'),
      n('主管愣了半秒，然後點點頭。天沒有塌下來。'),
      me('心跳得比平常快一點。原來說「等一下」，要用這麼多力氣。'),
    ],
    next: 'friends',
  },
  work_haha: {
    lines: [
      mk('work', '哈哈，最近真的好忙喔……我盡量啦！'),
      lead('哈哈辛苦了，那就先交給你囉！'),
      n('大家都笑了。笑聲圓圓的，剛好把那句「其實我做不完」包起來。'),
      me('好像答應了，又好像沒有。反正，先過了再說。'),
    ],
    next: 'friends',
  },

  // ───────────── 2. 朋友
  friends: {
    scene: 'friends',
    card: '19:30 · 聚會',
    lines: [
      n('七點半，巷口那間小小的咖啡店。'),
      n('好久不見的朋友，已經幫你點好一杯熱拿鐵。'),
      fr('欸你終於來了！'),
      fr('你最近過得怎麼樣？感覺都沒什麼動靜。'),
      n('很簡單的問題。偏偏，最難回答。'),
    ],
    choices: wear('friends', 'fr'),
  },
  fr_bright: {
    lines: [
      mk('friends', '我也很好啊！工作很充實，週末還有出去走走！'),
      fr('真的嗎？那就好！你看起來氣色不錯欸。'),
      n('你說的都是真的。只是挑了比較亮的那幾件。'),
      me('「出去走走」，是走到樓下的便利商店。也算走走吧。'),
    ],
    next: 'family',
  },
  fr_listen: {
    lines: [
      mk('friends', '我還好啦，先說你！上次那件事後來呢？'),
      fr('啊對！我跟你說喔，那件事超扯的——'),
      n('朋友講了一個小時。你點頭、驚呼，在對的地方笑。'),
      me('聽別人的故事很好。自己的那一個，就先放在杯子後面。'),
    ],
    next: 'family',
  },
  fr_sticker: {
    lines: [
      mk('friends', '嘿嘿，就那樣啦～你呢你呢？'),
      n('你比了一個讚。很像傳了一張貼圖。'),
      fr('哈哈什麼啦。好啦，你沒事就好。'),
      me('話題輕輕地滑走了。像一個沒有被拆開的包裹。'),
    ],
    next: 'family',
  },

  // ───────────── 3. 家人長輩
  family: {
    scene: 'family',
    card: '21:15 · 客廳',
    lines: [
      n('九點十五分，你推開家門。'),
      n('客廳的燈還亮著。媽媽坐在沙發上，桌上有一盤切好的柳丁。'),
      mom('怎麼又這麼晚？'),
      mom('工作別太累，要多吃一點。'),
      mom('那個事，進度怎麼樣了？'),
      n('「那個事」。媽媽沒有說是哪一件，但你們都知道。'),
    ],
    choices: wear('family', 'home'),
  },
  home_fine: {
    lines: [
      mk('family', '別擔心啦，我都很好。那個事也在慢慢弄了。'),
      mom('好啦，你說好就好。柳丁吃兩片再進去。'),
      n('你吃了兩片。很甜。'),
      me('「我都很好」說得很順。順到媽媽沒有再多問一句。'),
    ],
    next: 'room',
  },
  home_nod: {
    lines: [
      mk('family', '嗯嗯好，知道了，我會多吃。'),
      mom('每次都說知道了……好啦，早點睡。'),
      n('媽媽嘆了一口很輕的氣，又把盤子往你這邊推了一點。'),
      me('其實想多說一點的。只是今天剩下的力氣，只夠說「嗯」。'),
    ],
    next: 'room',
  },
  home_dash: {
    lines: [
      mk('family', '等下還有事要處理，我先進房間喔！'),
      mom('喔……好。那柳丁幫你留著。'),
      n('關上房門前，你聽見客廳的電視被轉小聲了一點。'),
      me('那個問題被留在客廳了。柳丁也是。'),
    ],
    next: 'room',
  },

  // ───────────── 4. 回到房間（遠景）
  room: {
    scene: 'home',
    card: '22:40 · 回到房間',
    lines: [
      n('十點四十。房門在身後輕輕關上。'),
      n('窗外的天，不知道什麼時候已經全黑了。'),
      n('喀。你打開桌上那盞燈。', { fx: 'lampOn' }),
      n('你把今天戴過的三張臉，一張一張取下來，放在木頭桌上。', { fx: 'unpack' }),
      n('它們排成一排，在燈下安安靜靜的。看起來比白天小了一點。'),
      n('你泡了一杯熱茶，在桌前坐下。'),
    ],
    next: 'desk',
  },

  // ───────────── 5. 桌上特寫：三張面具輪流說話
  desk: {
    scene: 'close',
    lines: [
      n('燈光落在桌面上，暖暖的一小圈。茶的熱氣慢慢往上飄。'),
      mk('work', '……喔，下班了？'),
      mk('friends', '下班了。'),
      mk('family', '終於下班了。'),
      n('那些聲音很熟悉。像你自己，只是比較會講場面話。'),

      ifMask('yes', '今天那句「沒問題，我來」，是我說的。'),
      ifMask('yes', '其實你說的時候，已經很累了。我的嘴角有感覺到。'),
      ifMask('yes', '但你還是想當那個靠得住的人。不是愛表現，是不想讓任何人失望。'),
      ifMask('sched', '今天是我幫你說「先看排程」的。'),
      ifMask('sched', '我的表情很穩，是因為你在後面撐著。你的心跳，我都有聽到。'),
      ifMask('sched', '那不是冷淡。你只是想替自己留一點力氣，給真正要緊的事。'),
      ifMask('haha', '哈哈。……喔不對，下班了，不用哈哈了。'),
      ifMask('haha', '今天那句「最近好忙」，是我幫你打的圓場。'),
      ifMask('haha', '你不是在逃避。你只是不想讓辦公室的空氣變僵，那裡大家都已經夠累了。'),

      ifMask('bright', '我今天報了好多喜。有幾件，是我們一起稍微放大的。'),
      ifMask('bright', '但你不是在騙朋友。只是好久沒見了，想讓這一次見面，輕輕鬆鬆的。'),
      ifMask('listen', '我今天一直在聽。點頭點到脖子有點酸。'),
      ifMask('listen', '你把自己的故事先放在杯子後面，不是不信任誰。它只是還需要一點時間。'),
      ifMask('sticker', '我今天的工作，是當一張會動的貼圖。'),
      ifMask('sticker', '你不是不在乎朋友。你只是想先把軟軟的那一塊收好，等它沒那麼痛了，再拿出來。'),

      ifMask('fine', '「別擔心，我都很好」——這句我說過好多次了。'),
      ifMask('fine', '你不是在說謊。你只是太知道，媽媽聽到壞消息，會整晚睡不著。'),
      ifMask('fine', '你是用這句話，在照顧一個很愛你的人。'),
      ifMask('nod', '嗯嗯、好、知道了。我今天點頭點得很溫順。'),
      ifMask('nod', '你不是不在乎媽媽說的話。是今天剩下的力氣，只夠讓這一天安安靜靜地結束。'),
      ifMask('dash', '我是負責快閃的那張。今天的速度，大概是年度最佳。'),
      ifMask('dash', '你不是想逃離家人。你只是還沒準備好回答「那個事」，怕一停下來，軟軟的地方會被碰到。'),

      n('你看著桌上的三張臉，看了很久。'),
      me('原來我不是愛演，我只是……'),
      me(
        (a) =>
          `${MASKS[a.work as MaskId]?.because}，${MASKS[a.friends as MaskId]?.because}，也${MASKS[a.family as MaskId]?.because}。`,
      ),
      mk('work', '欸，換我們問你了。不用答對，這裡沒有主管。'),
    ],
    next: 'q_heavy',
  },

  // ───────────── 6. 三個小問題（分支後收束）
  q_heavy: {
    lines: [mk('friends', '今天哪一個瞬間，你最想偷偷把我們拿下來？')],
    choices: [
      { label: '主管說「小忙而已」的時候', to: 'heavy_work', set: { key: 'heavy', value: 'work' } },
      { label: '朋友問「最近怎麼樣」的時候', to: 'heavy_friends', set: { key: 'heavy', value: 'friends' } },
      { label: '媽媽問「那個事」的時候', to: 'heavy_family', set: { key: 'heavy', value: 'family' } },
      { label: UNKNOWN, to: 'heavy_unknown', set: { key: 'heavy', value: 'unknown' } },
    ],
  },
  heavy_work: {
    lines: [mk('work', '那疊資料真的不太小。'), mk('work', '你能撐到下班，還記得寄出最後那封信，已經很厲害了。')],
    next: 'q_tonight',
  },
  heavy_friends: {
    lines: [mk('friends', '那一題真的很難。'), mk('friends', '正因為很在乎這個朋友，才會不知道從哪裡說起。')],
    next: 'q_tonight',
  },
  heavy_family: {
    lines: [mk('family', '媽媽的問題總是很短，答案總是很長。'), mk('family', '在最親的人面前最想拿下來，大概是因為，那裡最想當真的自己。')],
    next: 'q_tonight',
  },
  heavy_unknown: {
    lines: [mk('friends', '不知道也沒關係。'), mk('friends', '有時候不是哪一刻特別重，是一整天加起來，才變成這個重量。')],
    next: 'q_tonight',
  },

  q_tonight: {
    lines: [mk('family', '那今晚剩下的時間，你想怎麼對待自己？')],
    choices: [
      { label: '什麼都不回，早點睡', to: 'tonight_sleep', set: { key: 'tonight', value: 'sleep' } },
      { label: '吃點熱的，洗個熱水澡', to: 'tonight_warm', set: { key: 'tonight', value: 'warm' } },
      { label: '傳一句真心話給某個人', to: 'tonight_honest', set: { key: 'tonight', value: 'honest' } },
      { label: UNKNOWN, to: 'tonight_unknown', set: { key: 'tonight', value: 'unknown' } },
    ],
  },
  tonight_sleep: {
    lines: [mk('family', '好。訊息明天也還會在，它們很有耐心。')],
    next: 'q_bare',
  },
  tonight_warm: {
    lines: [mk('family', '熱水跟熱湯，是大人最好用的兩種魔法。'), mk('work', '而且都不用開會。')],
    next: 'q_bare',
  },
  tonight_honest: {
    lines: [mk('family', '一句就好，不用很長。'), mk('family', '說不定對方，也在等一句真的。')],
    next: 'q_bare',
  },
  tonight_unknown: {
    lines: [mk('family', '那就先什麼都不決定。'), mk('family', '坐在這裡，把這杯茶喝完，也是一種對待。')],
    next: 'q_bare',
  },

  q_bare: {
    lines: [mk('work', '最後一題。如果有一個地方，可以不用戴任何一張臉——你希望是哪裡？')],
    choices: [
      { label: '在某個信任的人身邊', to: 'bare_person', set: { key: 'bare', value: 'person' } },
      { label: '一個人散步的路上', to: 'bare_walk', set: { key: 'bare', value: 'walk' } },
      { label: '就是這張桌子前面', to: 'bare_desk', set: { key: 'bare', value: 'desk' } },
      { label: UNKNOWN, to: 'bare_unknown', set: { key: 'bare', value: 'unknown' } },
    ],
  },
  bare_person: {
    lines: [mk('work', '那個人如果出現了，你會知道的。'), mk('work', '因為在那個人面前，你會忘記要戴臉。')],
    next: 'goodnight',
  },
  bare_walk: {
    lines: [mk('work', '散步很好。路燈不會問你進度，晚風也不會。')],
    next: 'goodnight',
  },
  bare_desk: {
    lines: [mk('work', '那我們就把這裡留給你。'), mk('work', '每天晚上，這張桌子跟這盞燈，都會在這裡。')],
    next: 'goodnight',
  },
  bare_unknown: {
    lines: [mk('work', '那就先空著吧。'), mk('work', '「不知道」，也是一個很誠實的地方。')],
    next: 'goodnight',
  },

  goodnight: {
    lines: [
      mk('friends', '謝謝你今天帶著我們出門。'),
      mk('family', '也謝謝你，現在把我們放下來。'),
      mk('work', '我們先在這裡躺一下。明天的事，明天再說。'),
      n('茶涼了一點點，溫度剛好，可以一口喝下。'),
    ],
    next: 'ending',
  },

  // ───────────── 7. 結局（暖光）
  ending: {
    scene: 'end',
    lines: [
      n('燈光好像比剛剛暖了一點。'),
      n('三張面具並排躺在桌上，閉著眼睛，像在休息。'),
      n('你拿出一張小卡，寫下今晚留給自己的幾句話。'),
    ],
    end: true,
  },
};
