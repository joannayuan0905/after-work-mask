// 劇本資料：以節點圖（node graph）儲存。
// 每個節點有幾句台詞；最後若有 choices 就顯示選項，否則走到 next。
// 選項會記錄一個答案（set），最後用來生成「今晚留給自己的幾句話」。

export type Speaker = 'narr' | 'mask';
export type Expr = 'smile' | 'curious' | 'soft' | 'rest';
export type SceneId = 'wide' | 'close' | 'end';
export type AnswerKey = 'first' | 'body' | 'drain' | 'good' | 'useless' | 'tired';
export type Answers = Partial<Record<AnswerKey, string>>;

export interface Line {
  who: Speaker;
  text: string;
  /** 換面具表情（之後一直維持，直到下一次指定） */
  expr?: Expr;
  /** 只有在某個答案成立時才出現 */
  when?: { key: AnswerKey; is: string };
}

export interface Choice {
  label: string;
  to: string;
  set: { key: AnswerKey; value: string };
}

export interface StoryNode {
  /** 進入節點時切換鏡頭（會做暗場轉場） */
  scene?: SceneId;
  lines: Line[];
  choices?: Choice[];
  next?: string;
  /** 結局：顯示小卡 */
  end?: boolean;
}

export const TITLE = '下班以後，把臉放在桌上';
export const START = 'start';

export const UI = {
  tapToStart: '點一下開始',
  hint: '↑↓ 選擇　Enter／空白鍵 確認',
  noteTitle: '今晚留給自己的幾句話',
  replay: '再玩一次',
  save: '存成圖片',
  saved: '已存好了',
  mask: '面具',
  muteOn: '聲音：開',
  muteOff: '聲音：關',
  credit: '字型：俐方體11號 Cubic 11（OFL）',
} as const;

export const FINAL_LINE = '明天還要戴上它的話也沒關係，但今晚，你可以先做自己。';

const n = (text: string, extra: Partial<Line> = {}): Line => ({ who: 'narr', text, ...extra });
const m = (text: string, expr?: Expr, extra: Partial<Line> = {}): Line => ({
  who: 'mask',
  text,
  ...(expr ? { expr } : {}),
  ...extra,
});

export const story: Record<string, StoryNode> = {
  // ───────────── 1. 開場（遠景）
  start: {
    scene: 'wide',
    lines: [
      n('鑰匙轉了兩圈，門在身後關上。', { expr: 'smile' }),
      n('屋子裡很安靜，只有桌上那盞燈還醒著。'),
      n('你把白天戴了一整天的臉取下來，輕輕放在桌上。'),
      n('它還在微笑。笑得很標準，跟早上九點的時候一模一樣。'),
      n('洗澡、吃飯、回訊息、躺平……每一件事都在門口排隊。'),
      n('連決定「先做哪一件」，都覺得有點重。'),
    ],
    choices: [
      { label: '先倒杯熱茶，喘口氣', to: 'first_tea', set: { key: 'first', value: 'tea' } },
      { label: '跟它說聲辛苦了', to: 'first_thanks', set: { key: 'first', value: 'thanks' } },
    ],
  },
  first_tea: {
    lines: [
      n('你燒了水，把茶包放進杯子裡。'),
      n('熱氣冒上來，在臉前面停了一下，好像也在喘氣。'),
      n('你端著茶，在面具對面坐下。'),
    ],
    next: 'closeup',
  },
  first_thanks: {
    lines: [
      n('「……辛苦了。」你小聲說。'),
      n('對著一張面具講話，好像有點傻。'),
      n('但說出口的那一瞬間，肩膀好像往下鬆了一公分。'),
      n('你還是去倒了杯熱茶，在它對面坐下。'),
    ],
    next: 'closeup',
  },

  // ───────────── 2. 特寫：面具開口
  closeup: {
    scene: 'close',
    lines: [
      n('燈光落在桌面上，暖暖的一小圈。'),
      m('……喔，下班了？', 'curious'),
      n('你愣了一下。那個聲音很熟悉，像你自己，只是比較會講場面話。'),
      m('今天演得不錯耶。開會點頭點了十七次，我有幫你算。', 'smile'),
      m('現在不用微笑了。我的嘴角也想下班。', 'soft'),
      m('對了，剛剛那句辛苦了……我有聽到。謝謝。', 'soft', { when: { key: 'first', is: 'thanks' } }),
      m('茶好香。我不能喝，但我可以聞……好啦，其實也不能聞。', 'smile', {
        when: { key: 'first', is: 'tea' },
      }),
      m('既然都下班了，可以問你幾個問題嗎？', 'curious'),
      m('不是考核，不打分數，也沒有年終。答「不知道」也算數。', 'smile'),
    ],
    next: 'q_body',
  },

  // ───────────── 3. 五個小問題（分支後收束）
  q_body: {
    lines: [m('第一題。如果現在突然多出一整個晚上，你的身體其實最想要什麼？', 'curious')],
    choices: [
      { label: '躺著，什麼都不想', to: 'body_lie', set: { key: 'body', value: 'lie' } },
      { label: '好好吃一頓熱的', to: 'body_eat', set: { key: 'body', value: 'eat' } },
      { label: '洗一個很久的熱水澡', to: 'body_bath', set: { key: 'body', value: 'bath' } },
      { label: '其實我也不知道', to: 'body_unknown', set: { key: 'body', value: 'unknown' } },
    ],
  },
  body_lie: {
    lines: [m('躺著很好。讓地板替你撐一下，它今天比較閒。', 'soft')],
    next: 'q_drain',
  },
  body_eat: {
    lines: [
      m('熱的東西真的有用。胃暖了，心常常也會跟著回溫一點。', 'smile'),
      m('今天午餐是不是又站著扒完的？我都看到了。', 'curious'),
    ],
    next: 'q_drain',
  },
  body_bath: {
    lines: [m('好選擇。把今天沖掉，從頭髮開始，一路沖到腳趾。', 'smile')],
    next: 'q_drain',
  },
  body_unknown: {
    lines: [
      m('不知道也很正常。累的時候，身體說話會變得很小聲。', 'soft'),
      m('那我們就先把燈開著，慢慢聽。'),
    ],
    next: 'q_drain',
  },

  q_drain: {
    lines: [m('第二題。今天最耗電的，是哪一塊？', 'curious')],
    choices: [
      { label: '一直在回訊息', to: 'drain_msgs', set: { key: 'drain', value: 'msgs' } },
      { label: '接住很多人的情緒', to: 'drain_people', set: { key: 'drain', value: 'people' } },
      { label: '一直假裝沒事', to: 'drain_pretend', set: { key: 'drain', value: 'pretend' } },
      { label: '其實我也不知道', to: 'drain_unknown', set: { key: 'drain', value: 'unknown' } },
    ],
  },
  drain_msgs: {
    lines: [
      m('叮咚、叮咚、叮咚。', 'curious'),
      m('我現在一聽到通知聲，眉毛還會自己抬起來。我根本沒有眉毛。', 'smile'),
    ],
    next: 'q_good',
  },
  drain_people: {
    lines: [
      m('接住別人的情緒很費力。你今天大概幫很多人撐了傘。', 'soft'),
      m('雖然你自己的肩膀，也淋濕了一點。', 'rest'),
    ],
    next: 'q_good',
  },
  drain_pretend: {
    lines: [m('……這一題，我可能是共犯。', 'rest'), m('對不起，我笑得太熟練了。', 'soft')],
    next: 'q_good',
  },
  drain_unknown: {
    lines: [
      m('有時候沒有哪一件特別重，是全部加起來，才變成一整天。', 'soft'),
      m('說不出來，不代表你沒有累。'),
    ],
    next: 'q_good',
  },

  q_good: {
    lines: [m('第三題。今天有沒有哪一個很小的瞬間，其實還不錯？', 'curious')],
    choices: [
      { label: '下班路上的晚風', to: 'good_wind', set: { key: 'good', value: 'wind' } },
      { label: '有人跟我說謝謝', to: 'good_thanks', set: { key: 'good', value: 'thanks' } },
      { label: '現在這杯茶', to: 'good_tea', set: { key: 'good', value: 'tea' } },
      { label: '其實我也不知道', to: 'good_unknown', set: { key: 'good', value: 'unknown' } },
    ],
  },
  good_wind: {
    lines: [m('晚風是城市發給下班的人的小費。你有收到，很好。', 'smile')],
    next: 'q_useless',
  },
  good_thanks: {
    lines: [m('被謝謝的感覺，很像在口袋裡摸到零錢。小小的，但會笑。', 'smile')],
    next: 'q_useless',
  },
  good_tea: {
    lines: [m('對吧。它從剛剛就一直很努力在冒煙。', 'smile'), n('杯子上的熱氣，好像冒得更起勁了。')],
    next: 'q_useless',
  },
  good_unknown: {
    lines: [
      m('沒關係。不是每一天都要找到亮點。', 'soft'),
      m('能平安回到這張桌子前面，今天就算數了。'),
    ],
    next: 'q_useless',
  },

  q_useless: {
    lines: [m('第四題，輕鬆一點。如果明天沒有人幫你打分數，你想試什麼很小、很沒用的事？', 'curious')],
    choices: [
      { label: '繞遠路去看貓', to: 'useless_cat', set: { key: 'useless', value: 'cat' } },
      { label: '畫一張很醜的畫', to: 'useless_draw', set: { key: 'useless', value: 'draw' } },
      { label: '對著窗外發呆', to: 'useless_window', set: { key: 'useless', value: 'window' } },
      { label: '其實我也不知道', to: 'useless_unknown', set: { key: 'useless', value: 'unknown' } },
    ],
  },
  useless_cat: {
    lines: [m('很好，完全沒有生產力。我給一百——喔不對，說好不打分數的。', 'smile')],
    next: 'q_tired',
  },
  useless_draw: {
    lines: [m('醜醜的畫是最自由的畫。沒有人會叫你改第三版。', 'smile')],
    next: 'q_tired',
  },
  useless_window: {
    lines: [m('發呆其實很難，要很放鬆才做得到。雲每天都在練習。', 'soft')],
    next: 'q_tired',
  },
  useless_unknown: {
    lines: [
      m('想不到也沒關係。「想不到」本身，就是一個還沒被填滿的空格。', 'curious'),
      m('空格很好。空格可以放任何東西。', 'smile'),
    ],
    next: 'q_tired',
  },

  q_tired: {
    lines: [
      m('最後一題。', 'soft'),
      m('如果今晚，你允許自己就只是累——不用解釋，也不用覺得對不起誰——會怎麼樣？'),
    ],
    choices: [
      { label: '好像會輕鬆一點', to: 'tired_lighter', set: { key: 'tired', value: 'lighter' } },
      { label: '有點不習慣', to: 'tired_strange', set: { key: 'tired', value: 'strange' } },
      { label: '可能會想哭一下', to: 'tired_cry', set: { key: 'tired', value: 'cry' } },
      { label: '其實我也不知道', to: 'tired_unknown', set: { key: 'tired', value: 'unknown' } },
    ],
  },
  tired_lighter: {
    lines: [m('那就先輕鬆一點吧。罪惡感如果來了，請它抽號碼牌，明天再排。', 'smile')],
    next: 'goodnight',
  },
  tired_strange: {
    lines: [
      m('不習慣很正常。太久沒有放自己假，連休息都要重新學。', 'soft'),
      m('慢慢來，我陪你練習。'),
    ],
    next: 'goodnight',
  },
  tired_cry: {
    lines: [m('那就哭一下吧。', 'rest'), m('我不會說出去的。反正我認識的人，也只有你。', 'soft')],
    next: 'goodnight',
  },
  tired_unknown: {
    lines: [m('不知道的話，就先試試看。今晚只是練習，不用一次就會。', 'soft')],
    next: 'goodnight',
  },

  goodnight: {
    lines: [
      m('謝謝你回答。其實我只是想陪你坐一下。', 'soft'),
      n('茶涼了一點點，溫度剛好，可以一口喝下。'),
      m('我先在這裡躺著。明天早上，再看看要不要一起出門。', 'rest'),
    ],
    next: 'ending',
  },

  // ───────────── 4. 鏡像結局（暖光）
  ending: {
    scene: 'end',
    lines: [
      n('燈光好像比剛剛暖了一點。', { expr: 'rest' }),
      n('你把杯子放下，看著桌上那張安靜的臉。'),
      n('然後你拿出一張小卡，寫下今晚留給自己的幾句話。'),
    ],
    end: true,
  },
};
