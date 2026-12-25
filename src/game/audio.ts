import { SkinRarity, WeaponCategory, WeaponId } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('stick_strike_muted');
      if (saved === 'true') this.muted = true;
    } catch {
      // ignore storage errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    try {
      localStorage.setItem('stick_strike_muted', String(m));
    } catch {
      // ignore
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private gainForDistance(dist: number): number {
    if (dist <= 90) return 1;
    if (dist >= 1750) return 0.05;
    return Math.max(0.05, 1 - (dist - 90) / 1660);
  }

  public playGunshot(weaponId: WeaponId, distFromListener: number): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    if (this.ctx.state === 'suspended') return;
    const vol = this.gainForDistance(distFromListener);
    if (vol <= 0.03) return;

    const now = this.ctx.currentTime;

    if (weaponId === 'knife') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.Q.value = 1.5;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.1);
      return;
    }

    // Punchy low-end transient
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    let baseFreq = 160;
    let duration = 0.14;
    let filterFreq = 2200;
    let master = 0.28;

    if (weaponId === 'ak47' || weaponId === 'sg553') {
      baseFreq = weaponId === 'ak47' ? 135 : 150;
      duration = 0.17;
      filterFreq = 2450;
      master = 0.34;
    } else if (weaponId === 'm4a4' || weaponId === 'aug') {
      baseFreq = weaponId === 'aug' ? 178 : 185;
      duration = 0.13;
      filterFreq = 2800;
      master = 0.28;
    } else if (weaponId === 'm4a1s') {
      baseFreq = 235;
      duration = 0.095;
      filterFreq = 1550;
      master = 0.19;
    } else if (weaponId === 'famas' || weaponId === 'galil') {
      baseFreq = weaponId === 'famas' ? 195 : 155;
      duration = 0.14;
      filterFreq = 2600;
      master = 0.28;
    } else if (weaponId === 'awp') {
      baseFreq = 92;
      duration = 0.36;
      filterFreq = 3200;
      master = 0.48;
    } else if (weaponId === 'scar20' || weaponId === 'g3sg1') {
      baseFreq = weaponId === 'scar20' ? 110 : 104;
      duration = 0.26;
      filterFreq = 3100;
      master = 0.40;
    } else if (weaponId === 'scout') {
      baseFreq = 115;
      duration = 0.24;
      filterFreq = 3000;
      master = 0.38;
    } else if (
      weaponId === 'nova' ||
      weaponId === 'mag7' ||
      weaponId === 'sawedoff' ||
      weaponId === 'xm1014'
    ) {
      baseFreq = weaponId === 'sawedoff' ? 86 : weaponId === 'xm1014' ? 105 : 96;
      duration = weaponId === 'xm1014' ? 0.21 : 0.28;
      filterFreq = 1950;
      master = weaponId === 'xm1014' ? 0.36 : 0.42;
    } else if (weaponId === 'negev' || weaponId === 'm249') {
      baseFreq = weaponId === 'm249' ? 132 : 162;
      duration = 0.145;
      filterFreq = 2600;
      master = 0.31;
    } else if (weaponId === 'deagle' || weaponId === 'r8') {
      baseFreq = weaponId === 'r8' ? 104 : 120;
      duration = weaponId === 'r8' ? 0.27 : 0.22;
      filterFreq = 2950;
      master = weaponId === 'r8' ? 0.42 : 0.38;
    } else if (weaponId === 'usp' || weaponId === 'mp5sd') {
      baseFreq = weaponId === 'mp5sd' ? 275 : 260;
      duration = 0.08;
      filterFreq = 1400;
      master = 0.18;
    } else if (
      weaponId === 'glock' ||
      weaponId === 'p2000' ||
      weaponId === 'p250' ||
      weaponId === 'dualies'
    ) {
      baseFreq =
        weaponId === 'p250'
          ? 195
          : weaponId === 'p2000'
          ? 200
          : weaponId === 'dualies'
          ? 205
          : 210;
      duration = 0.10;
      filterFreq = 2400;
      master = 0.23;
    } else if (weaponId === 'fiveseven' || weaponId === 'tec9') {
      baseFreq = weaponId === 'fiveseven' ? 220 : 180;
      duration = 0.105;
      filterFreq = 2750;
      master = 0.25;
    } else if (weaponId === 'cz75') {
      baseFreq = 235;
      duration = 0.085;
      filterFreq = 2650;
      master = 0.22;
    } else if (
      weaponId === 'mp9' ||
      weaponId === 'mac10' ||
      weaponId === 'mp7' ||
      weaponId === 'ump45' ||
      weaponId === 'bizon' ||
      weaponId === 'p90'
    ) {
      baseFreq =
        weaponId === 'ump45'
          ? 185
          : weaponId === 'mac10'
          ? 245
          : weaponId === 'p90'
          ? 240
          : 225;
      duration = weaponId === 'ump45' ? 0.10 : 0.085;
      filterFreq = 2750;
      master = 0.22;
    }

    osc.type =
      weaponId === 'awp' ||
      weaponId === 'nova' ||
      weaponId === 'mag7' ||
      weaponId === 'sawedoff' ||
      weaponId === 'xm1014'
        ? 'sawtooth'
        : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + duration * 0.75);

    oscGain.gain.setValueAtTime(master * vol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.8);
    osc.connect(oscGain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);

    // Filtered noise crack
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + duration);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(master * 0.9 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter).connect(nGain).connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  public playHeadshotDink(dist: number): void {
    if (this.muted || !this.ctx) return;
    const vol = this.gainForDistance(dist);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2150, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.11);
    gain.gain.setValueAtTime(0.26 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playHitConfirm(isArmor: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isArmor ? 680 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.06);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playReload(): void {
    this.playReloadStage('mag_out', 'rifle');
  }

  public playReloadStage(
    stage: 'mag_out' | 'mag_in' | 'bolt_rack',
    category: WeaponCategory
  ): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const isHeavy =
      category === 'sniper' || category === 'lmg' || category === 'shotgun';
    const baseGain = isHeavy ? 0.14 : 0.105;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (stage === 'mag_out') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isHeavy ? 420 : 540, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.07);
      gain.gain.setValueAtTime(baseGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else if (stage === 'mag_in') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(isHeavy ? 260 : 340, now);
      osc.frequency.setValueAtTime(isHeavy ? 520 : 690, now + 0.035);
      gain.gain.setValueAtTime(baseGain * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else {
      // bolt_rack
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(isHeavy ? 620 : 820, now);
      osc.frequency.exponentialRampToValueAtTime(isHeavy ? 1150 : 1480, now + 0.055);
      gain.gain.setValueAtTime(baseGain * 0.78, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    }
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        stage === 'bolt_rack' ? 2400 : stage === 'mag_in' ? 1400 : 1000,
        now
      );
      filter.Q.value = 1.8;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(baseGain * 0.85, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      noise.connect(filter).connect(nGain).connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 0.075);
    }
  }

  public playCaseTick(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.022);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playCaseReveal(rarity: SkinRarity): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes =
      rarity === 'gold_rare'
        ? [523.25, 659.25, 783.99, 1046.5]
        : rarity === 'covert'
        ? [493.88, 622.25, 739.99, 987.77]
        : rarity === 'classified'
        ? [440, 554.37, 659.25]
        : rarity === 'restricted'
        ? [392, 493.88, 587.33]
        : [349.23, 440];

    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = rarity === 'gold_rare' || rarity === 'covert' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playEmptyClick(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playFootstep(dist: number): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const vol = this.gainForDistance(dist) * 0.45;
    if (vol < 0.03) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.06);
  }

  public playFlashbang(intensity: number): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Bang
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    noise.connect(gain).connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.36);

    if (intensity > 0.25) {
      // High-pitch tinnitus ring scaled by how badly player was flashed
      const ring = this.ctx.createOscillator();
      const rGain = this.ctx.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(3400, now);
      rGain.gain.setValueAtTime(0.09 * intensity, now);
      rGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.8 * intensity);
      ring.connect(rGain).connect(this.ctx.destination);
      ring.start(now);
      ring.stop(now + 1.85);
    }
  }

  public playSmokePop(dist: number): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const vol = this.gainForDistance(dist);
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.Q.value = 0.7;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.7);
  }

  public playHeExplosion(dist: number): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const vol = this.gainForDistance(dist);
    if (vol <= 0.03) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    oGain.gain.setValueAtTime(0.45 * vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(oGain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.55);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.42 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    noise.connect(filter).connect(nGain).connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.6);
  }

  public playMolotovIgnite(dist: number): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const vol = this.gainForDistance(dist);
    if (vol <= 0.03) return;
    const now = this.ctx.currentTime;

    // Glass shatter pop + flame whoosh
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.45);
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.52);
  }

  public playBombBeep(urgent: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 2550 : 2100, now);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playBombPlanted(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [880, 1174, 1568].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.14, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.14);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.15);
    });
  }

  public playExplosion(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(80, now + 1.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 1.25);
  }

  public playRoundEnd(won: boolean): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99] : [392.0, 349.23, 293.66];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      gain.gain.setValueAtTime(0.13, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.25);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
  }

  public playBuy(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(980, now + 0.05);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playKillConfirm(headshot: boolean): void {
    if (this.muted || !this.ctx || this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const freqs = headshot ? [920, 1420] : [620, 880];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      const t0 = now + idx * 0.042;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * (headshot ? 1.12 : 1.04), t0 + 0.09);
      gain.gain.setValueAtTime(headshot ? 0.13 : 0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + (headshot ? 0.18 : 0.11));
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + (headshot ? 0.19 : 0.12));
    });
  }
}

export const soundEngine = new SoundEngine();
