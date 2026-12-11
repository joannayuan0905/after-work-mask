// 全部用 Web Audio 即時合成，不用任何音檔。
// 音樂盒式的慢速琶音（約 70 BPM，Fmaj7 – Em7 – Dm7 – Cmaj7），三角波低音墊，一點延遲回音。

const BPM = 70;
const EIGHTH = 60 / BPM / 2;
const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.15;

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

// 和弦：根音（低音用）＋琶音音列（往上走再折返）
const CHORDS: { bass: number; arp: number[] }[] = [
  { bass: 41, arp: [65, 69, 72, 76, 79, 76, 72, 69] }, // Fmaj7
  { bass: 40, arp: [64, 67, 71, 74, 76, 74, 71, 67] }, // Em7
  { bass: 38, arp: [62, 65, 69, 72, 74, 72, 69, 65] }, // Dm7
  { bass: 36, arp: [60, 64, 67, 71, 72, 71, 67, 64] }, // Cmaj7
];
// 每兩輪加一點點五聲音階的旋律（第二輪），null = 休息
const MELODY: (number | null)[][] = [
  [81, null, null, null, 79, null, 76, null],
  [79, null, null, null, 76, null, null, null],
  [77, null, null, null, 76, null, 74, null],
  [76, null, null, null, null, null, 72, null],
];
const STEPS = CHORDS.length * 8 * 2;

export class Audio {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private sfx!: GainNode;
  private timer = 0;
  private step = 0;
  private nextTime = 0;
  muted: boolean;

  constructor() {
    this.muted = localStorage.getItem('awm-muted') === '1';
  }

  /** 第一次使用者互動時呼叫 */
  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.15;
    this.master.connect(ctx.destination);

    // 音樂匯流排：乾聲＋延遲回音（回授路徑上加低通，讓回音越來越柔）
    this.bus = ctx.createGain();
    this.bus.gain.value = 0.9;
    this.bus.connect(this.master);
    const delay = ctx.createDelay(2);
    delay.delayTime.value = EIGHTH * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2200;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.bus.connect(delay);
    delay.connect(damp);
    damp.connect(fb);
    fb.connect(delay);
    damp.connect(wet);
    wet.connect(this.master);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);

    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), LOOKAHEAD_MS);
  }

  setMuted(m: boolean) {
    this.muted = m;
    localStorage.setItem('awm-muted', m ? '1' : '0');
    if (this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.15, t, 0.05);
    }
  }

  stop() {
    clearInterval(this.timer);
  }

  private schedule() {
    const ctx = this.ctx!;
    while (this.nextTime < ctx.currentTime + SCHEDULE_AHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += EIGHTH;
      this.step = (this.step + 1) % STEPS;
    }
  }

  private playStep(step: number, t: number) {
    const pass = Math.floor(step / (CHORDS.length * 8));
    const bar = Math.floor(step / 8) % CHORDS.length;
    const i = step % 8;
    const chord = CHORDS[bar];
    // 琶音：音樂盒鈴聲
    this.bell(midi(chord.arp[i]), t, i === 0 ? 0.32 : 0.22, 1.6);
    // 第二輪疊一點旋律
    if (pass === 1) {
      const mel = MELODY[bar][i];
      if (mel !== null) this.bell(midi(mel), t + 0.01, 0.2, 2.4);
    }
    // 每小節開頭：低通三角波低音墊
    if (i === 0) this.pad(midi(chord.bass), t, EIGHTH * 8);
  }

  /** 音樂盒：正弦基音＋很淡、很快消失的高泛音，柔和起音、慢慢衰減 */
  private bell(freq: number, t: number, vol: number, decay: number, out?: AudioNode) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    g.connect(out ?? this.bus);
    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.value = freq;
    o1.connect(g);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(vol * 0.25, t);
    g2.gain.exponentialRampToValueAtTime(0.0005, t + decay * 0.25);
    g2.connect(out ?? this.bus);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2;
    o2.connect(g2);
    for (const o of [o1, o2]) {
      o.start(t);
      o.stop(t + decay + 0.05);
    }
  }

  private pad(freq: number, t: number, len: number) {
    const ctx = this.ctx!;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.5);
    g.gain.setValueAtTime(0.28, t + len - 0.6);
    g.gain.linearRampToValueAtTime(0, t + len + 0.2);
    f.connect(g);
    g.connect(this.bus);
    for (const mul of [1, 2]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq * mul;
      o.detune.value = mul === 2 ? 4 : 0;
      const og = ctx.createGain();
      og.gain.value = mul === 1 ? 1 : 0.3;
      o.connect(og);
      og.connect(f);
      o.start(t);
      o.stop(t + len + 0.3);
    }
  }

  /** 打字聲：很輕的濾波三角波，音高略有浮動；面具的聲音低一點，白天遇到的人在中間 */
  blip(voice: 'narr' | 'mask' | 'other') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const base = voice === 'mask' ? 330 : voice === 'other' ? 420 : 520;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = base * (1 + (Math.random() - 0.5) * 0.08);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    o.start(t);
    o.stop(t + 0.06);
  }

  /** 確認選項：兩聲輕輕的鈴 */
  chime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.bell(midi(84), t, 0.35, 1.2, this.sfx);
    this.bell(midi(91), t + 0.09, 0.28, 1.6, this.sfx);
  }

  /** 很短的一小段雜訊（敲擊聲的「喀」） */
  private noiseBurst(t: number, len: number, freq: number, q: number, vol: number) {
    const ctx = this.ctx!;
    const n = Math.ceil(ctx.sampleRate * len);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    src.start(t);
  }

  /** 很短的正弦「咚」，音高往下掉一點（木頭）或維持（陶瓷） */
  private knock(t: number, freq: number, drop: number, decay: number, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * drop, t + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    o.connect(g);
    g.connect(this.sfx);
    o.start(t);
    o.stop(t + decay + 0.02);
  }

  /**
   * 柔和的敲擊聲：
   * wood＝面具放上木頭桌、從牆上取下；ceramic＝面具「喀」一聲戴上；
   * lift＝戴上前那一下很輕的摩擦；switch＝檯燈開關。
   */
  click(kind: 'wood' | 'ceramic' | 'lift' | 'switch') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    if (kind === 'wood') {
      this.noiseBurst(t, 0.03, 900, 3, 0.9);
      this.knock(t, 420, 0.8, 0.09, 0.45);
    } else if (kind === 'ceramic') {
      this.noiseBurst(t, 0.015, 3200, 6, 0.6);
      this.knock(t, 1850, 1, 0.16, 0.18);
      this.knock(t, 2790, 1, 0.08, 0.08);
    } else if (kind === 'lift') {
      this.noiseBurst(t, 0.05, 1600, 1.2, 0.25);
    } else {
      this.noiseBurst(t, 0.012, 2400, 4, 0.7);
      this.knock(t, 1200, 0.7, 0.04, 0.25);
    }
  }

  /** 時間標題卡：三聲很輕的音樂盒鈴（F 大調的 F–A–C，跟背景音樂同調） */
  cardChime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.02;
    this.bell(midi(77), t, 0.16, 1.4, this.sfx);
    this.bell(midi(81), t + 0.14, 0.14, 1.4, this.sfx);
    this.bell(midi(84), t + 0.28, 0.13, 2.0, this.sfx);
  }
}
