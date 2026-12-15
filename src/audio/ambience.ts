import type { Ambience } from '../types';

/**
 * Ortam sesi motoru (WebAudio). Gerçek CC0/kamu malı kayıtlar (public/assets/audio, bkz. ATTRIBUTION.md) ffmpeg ile
 * kesintisiz döngüye çevrildi; yüklenince çalınır. Yüklenemezse (veya yüklenene kadar) sentez katmanı devrede kalır.
 * Ses yalnızca kullanıcı etkileşiminden sonra (Başla / Sesi başlat) açılır.
 */
class AmbienceEngine {
  ctx: AudioContext | null = null; real = false; fireS!: GainNode; windS!: GainNode; rainS!: GainNode; master!: GainNode; fire!: GainNode; wind!: GainNode; rain!: GainNode; verb!: GainNode; dry!: GainNode;
  private timers: number[] = []; private noise!: AudioBuffer; private brown!: AudioBuffer; private last: { amb: Ambience | null; on: boolean } = { amb: null, on: true };
  private crackleAmt = 1; private dropAmt = 0;
  get running() { return !!this.ctx && this.ctx.state === 'running'; }

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!Ctx) return;
    const c = (this.ctx = new Ctx()); const sr = c.sampleRate;
    const mk = (len: number, brown: boolean) => { const b = c.createBuffer(2, sr * len, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } } return b; };
    this.noise = mk(6, false); this.brown = mk(8, true);
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    // oda akustiği: sentetik darbe yanıtı (kısa, sıcak)
    const conv = c.createConvolver(); const irLen = Math.floor(sr * 1.6); const ir = c.createBuffer(2, irLen, sr);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3.2) * (i < 800 ? i / 800 : 1); }
    conv.buffer = ir; this.verb = c.createGain(); this.verb.gain.value = 0.22; this.dry = c.createGain(); this.dry.gain.value = 1;
    const bus = c.createGain(); bus.connect(this.dry); bus.connect(conv); conv.connect(this.verb); this.dry.connect(this.master); this.verb.connect(this.master);
    const loop = (buf: AudioBuffer) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0.2; s.loopEnd = buf.duration - 0.2; s.start(0, Math.random() * 4); return s; };
    const lfo = (freq: number, depth: number, target: AudioParam) => { const o = c.createOscillator(); o.frequency.value = freq; const g = c.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start(); };
    // ŞÖMİNE: düşük gümbürtü + hışırtı (çıtırtılar zamanlayıcıyla)
    this.fire = c.createGain(); this.fire.gain.value = 0; this.fire.connect(bus); this.fireS = c.createGain(); this.fireS.connect(this.fire);
    { const s = loop(this.brown); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; const g = c.createGain(); g.gain.value = 0.55; s.connect(lp); lp.connect(g); g.connect(this.fireS); lfo(0.23, 0.12, g.gain);
      const s2 = loop(this.noise); const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 3400; hp.Q.value = 0.6; const g2 = c.createGain(); g2.gain.value = 0.035; s2.connect(hp); hp.connect(g2); g2.connect(this.fireS); lfo(0.6, 0.02, g2.gain); }
    // RÜZGAR
    this.wind = c.createGain(); this.wind.gain.value = 0; this.wind.connect(bus); this.windS = c.createGain(); this.windS.connect(this.wind);
    { const s = loop(this.brown); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.9; const g = c.createGain(); g.gain.value = 0.7; s.connect(bp); bp.connect(g); g.connect(this.windS); lfo(0.07, 260, bp.frequency); lfo(0.11, 0.3, g.gain);
      const s2 = loop(this.noise); const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1100; hp.Q.value = 1.4; const g2 = c.createGain(); g2.gain.value = 0.05; s2.connect(hp); hp.connect(g2); g2.connect(this.windS); lfo(0.13, 0.04, g2.gain); lfo(0.05, 500, hp.frequency); }
    // YAĞMUR
    this.rain = c.createGain(); this.rain.gain.value = 0; this.rain.connect(bus); this.rainS = c.createGain(); this.rainS.connect(this.rain);
    { const s = loop(this.noise); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8500; const g = c.createGain(); g.gain.value = 0.16; s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.rainS); lfo(0.09, 0.03, g.gain);
      const s2 = loop(this.brown); const lp2 = c.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 900; const g2 = c.createGain(); g2.gain.value = 0.25; s2.connect(lp2); lp2.connect(g2); g2.connect(this.rainS); }
    // rastgele çıtırtı + damla darbeleri
    const burst = (dest: AudioNode, f: number, q: number, dur: number, gain: number) => {
      const t = c.currentTime; const s = c.createBufferSource(); s.buffer = this.noise; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = c.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(bp); bp.connect(g); g.connect(dest); s.start(t, Math.random() * 5, dur + 0.02);
    };
    this.timers.push(window.setInterval(() => {
      if (!this.real && this.fire.gain.value > 0.01) { const n = Math.random() < 0.55 ? 1 : 0; for (let i = 0; i < n; i++) { const big = Math.random() < 0.12; burst(this.fireS, 900 + Math.random() * 4200, 1.2 + Math.random() * 3, big ? 0.05 + Math.random() * 0.05 : 0.008 + Math.random() * 0.02, (big ? 0.5 : 0.18) * Math.random() + 0.04); } }
      if (!this.real && this.rain.gain.value > 0.01) for (let i = 0; i < 2; i++) if (Math.random() < 0.6) burst(this.rainS, 2500 + Math.random() * 5000, 4, 0.012, 0.05 * Math.random());
    }, 70));
    this.apply(this.last.amb, this.last.on);
    void c.resume();
    void this.loadReal();
  }
  /** Gerçek kayıtlar: kesintisiz döngü dosyaları (başı ve sonu çapraz geçişli); yüklenince sentez katmanı yumuşakça kapanır */
  private async loadReal() {
    const c = this.ctx; if (!c || this.real) return;
    const base = import.meta.env.BASE_URL || '/';
    const get = async (n: string) => { const r = await fetch(base + 'assets/audio/' + n); if (!r.ok) throw new Error(n); return c.decodeAudioData(await r.arrayBuffer()); };
    try {
      const [bed, crk, rn, wd] = await Promise.all([get('fire-bed.ogg'), get('fire-crackle.ogg'), get('rain-window.ogg'), get('wind-winter.ogg')]);
      const play = (buf: AudioBuffer, dest: AudioNode, gain: number, lp?: number) => {
        const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const g = c.createGain(); g.gain.value = gain; s.connect(g);
        if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.connect(f); f.connect(dest); } else g.connect(dest);
        s.start(0, Math.random() * buf.duration);
      };
      play(bed, this.fire, 0.55); play(crk, this.fire, 0.85); play(rn, this.rain, 1.0); play(wd, this.wind, 0.8, 5200);
      this.real = true; const t = c.currentTime; for (const g of [this.fireS, this.windS, this.rainS]) g.gain.setTargetAtTime(0, t, 0.8);
    } catch { /* gerçek kayıtlar yüklenemedi: sentez devam eder */ }
  }
  apply(a: Ambience | null, on = true) {
    this.last = { amb: a, on }; const c = this.ctx; if (!c || !a) return; const t = c.currentTime; const k = 0.6;
    this.master.gain.setTargetAtTime(on ? a.master : 0, t, k);
    this.fire.gain.setTargetAtTime(a.fireplace && a.fireSound ? a.fireVolume * 1.6 : 0, t, k);
    this.wind.gain.setTargetAtTime(a.windSound ? a.windVolume * 0.9 : 0, t, k);
    this.rain.gain.setTargetAtTime(a.rain && a.rainSound ? a.rainVolume * 1.3 : 0, t, k);
  }
}
export const audio = new AmbienceEngine();
