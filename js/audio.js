// Web Audio API によるCICプロシージャル音響エンジン（前作『TACTICAL COMMAND』準拠マルチトラックBGM＆SE）
window.CIC = window.CIC || {};

window.CIC.Audio = (function () {
  let ctx = null;
  let masterGain = null;
  let bgmBus = null;
  let seMuted = false;
  let bgmMuted = false;
  let volume = 0.65;
  let bgmTimer = null;
  let bgmNextTime = 0;
  let bgmStep = 0;
  let bgmMode = 'BRIEFING'; // 'BRIEFING' | 'NORMAL' | 'BOSS'
  const lastPlayed = {};

  try {
    const savedVol = localStorage.getItem('tactical_command_cic_vol_v1');
    if (savedVol !== null && !Number.isNaN(Number(savedVol))) {
      volume = Math.max(0, Math.min(1, Number(savedVol)));
    }
    const savedSeMute = localStorage.getItem('tactical_command_cic_se_mute_v1');
    if (savedSeMute === '1') seMuted = true;
    const savedBgmMute = localStorage.getItem('tactical_command_cic_bgm_mute_v1');
    if (savedBgmMute === '1') bgmMuted = true;
  } catch (e) { /* ignore */ }

  function getOutputNode(c) {
    if (!masterGain || masterGain.context !== c) {
      masterGain = c.createGain();
      masterGain.gain.setValueAtTime(volume, c.currentTime);
      // 同時発音時の音割れ・音圧暴れを抑えるダイナミクスコンプレッサー（TD準拠）
      const comp = c.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, c.currentTime);
      comp.knee.setValueAtTime(18, c.currentTime);
      comp.ratio.setValueAtTime(4, c.currentTime);
      comp.attack.setValueAtTime(0.005, c.currentTime);
      comp.release.setValueAtTime(0.15, c.currentTime);
      masterGain.connect(comp);
      comp.connect(c.destination);
    }
    return masterGain;
  }

  // BGM専用エフェクトバス（高域を丸めるローパス＋薄い空間ディレイ残響で聴き疲れを軽減）
  function getBgmOutputNode(c) {
    const master = getOutputNode(c);
    if (!bgmBus || bgmBus.context !== c) {
      const input = c.createGain();
      input.gain.setValueAtTime(0.76, c.currentTime);

      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2500, c.currentTime);
      lp.Q.setValueAtTime(0.6, c.currentTime);

      const delay = c.createDelay(0.6);
      delay.delayTime.setValueAtTime(0.28, c.currentTime);
      const fb = c.createGain();
      fb.gain.setValueAtTime(0.20, c.currentTime);
      const wet = c.createGain();
      wet.gain.setValueAtTime(0.18, c.currentTime);

      input.connect(lp);
      lp.connect(master);
      lp.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(master);

      bgmBus = input;
    }
    return bgmBus;
  }

  function ensureContext(forBgm) {
    if (forBgm ? bgmMuted : seMuted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function canPlay(key, minMs) {
    const now = performance.now();
    if (lastPlayed[key] && now - lastPlayed[key] < minMs) return false;
    lastPlayed[key] = now;
    return true;
  }

  const noiseBufferCache = {};
  function createNoiseBuffer(c, duration) {
    const durKey = `${c.sampleRate}_${Math.round((duration || 0.06) * 1000)}`;
    if (noiseBufferCache[durKey]) return noiseBufferCache[durKey];
    const bufferSize = Math.max(1, Math.floor(c.sampleRate * duration));
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBufferCache[durKey] = buffer;
    return buffer;
  }

  function playTone(freq, duration, type, gainVal, slideTo, delaySec) {
    const c = ensureContext(false);
    if (!c) return;
    const out = getOutputNode(c);
    const now = c.currentTime + (delaySec || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(gainVal || 0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  // 無線ノイズ（短いホワイトノイズバースト）
  function playRadioStatic(duration, volumeVal) {
    const c = ensureContext(false);
    if (!c) return;
    const out = getOutputNode(c);
    const dur = duration || 0.06;
    const noise = c.createBufferSource();
    noise.buffer = createNoiseBuffer(c, dur);

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 1.5;

    const gain = c.createGain();
    gain.gain.setValueAtTime(volumeVal || 0.035, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start();
  }

  // ==================== マルチトラック戦術BGM ====================
  const BGM_PATTERNS = {
    NORMAL: {
      tickMs: 210,
      bass: [
        110, 110, 0, 110, 110, 0, 130.8, 110,
        87.3, 87.3, 0, 87.3, 87.3, 0, 110, 87.3,
        98.0, 98.0, 0, 98.0, 98.0, 0, 123.5, 98.0,
        82.4, 82.4, 0, 82.4, 98.0, 0, 123.5, 98.0
      ],
      lead: [
        440, 0, 523.3, 587.3, 659.3, 0, 587.3, 523.3,
        440, 0, 349.2, 440, 523.3, 0, 440, 0,
        392.0, 0, 493.9, 587.3, 659.3, 0, 784.0, 659.3,
        587.3, 0, 523.3, 493.9, 440, 0, 0, 0
      ]
    },
    BOSS: {
      tickMs: 165,
      bass: [
        73.4, 73.4, 87.3, 73.4, 73.4, 73.4, 110, 98,
        73.4, 73.4, 87.3, 73.4, 65.4, 65.4, 82.4, 98,
        73.4, 73.4, 87.3, 73.4, 73.4, 73.4, 110, 130.8,
        116.5, 116.5, 110, 98, 87.3, 82.4, 73.4, 0
      ],
      lead: [
        587.3, 0, 622.3, 587.3, 523.3, 0, 440, 0,
        587.3, 0, 698.5, 659.3, 587.3, 0, 523.3, 0,
        880, 0, 784, 698.5, 659.3, 0, 587.3, 659.3,
        698.5, 0, 659.3, 587.3, 523.3, 587.3, 0, 0
      ]
    },
    BRIEFING: {
      tickMs: 285,
      bass: [
        82.4, 0, 0, 0, 82.4, 0, 98.0, 0,
        65.4, 0, 0, 0, 65.4, 0, 73.4, 0,
        73.4, 0, 0, 0, 73.4, 0, 82.4, 0,
        61.7, 0, 0, 0, 73.4, 0, 0, 0
      ],
      lead: [
        329.6, 0, 392.0, 0, 493.9, 0, 0, 0,
        261.6, 0, 329.6, 0, 392.0, 0, 0, 0,
        293.7, 0, 370.0, 0, 440.0, 0, 0, 0,
        392.0, 0, 329.6, 0, 293.7, 0, 0, 0
      ]
    }
  };

  function scheduleBgmStep(c, out, now, step, mode) {
    const isBoss = mode === 'BOSS';
    const isBrief = mode === 'BRIEFING';
    const p = BGM_PATTERNS[mode] || BGM_PATTERNS.NORMAL;

    // 1. キックドラム
    if ((!isBrief && (step % 4 === 0 || (isBoss && step % 8 === 6))) || (isBrief && step % 8 === 0)) {
      const kOsc = c.createOscillator();
      const kGain = c.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(isBrief ? 88 : 115, now);
      kOsc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
      kGain.gain.setValueAtTime(isBrief ? 0.05 : 0.10, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      kOsc.connect(kGain);
      kGain.connect(out);
      kOsc.start(now);
      kOsc.stop(now + 0.14);
    }

    // 2. スネア＆ハイハット
    if (!isBrief && step % 4 === 2) {
      const sn = c.createBufferSource();
      sn.buffer = createNoiseBuffer(c, 0.08);
      const sf = c.createBiquadFilter();
      sf.type = 'highpass';
      sf.frequency.setValueAtTime(1200, now);
      const sg = c.createGain();
      sg.gain.setValueAtTime(0.05, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      sn.connect(sf);
      sf.connect(sg);
      sg.connect(out);
      sn.start(now);
    } else if (step % 2 === 1 && (!isBrief || step % 4 === 3)) {
      const hh = c.createBufferSource();
      hh.buffer = createNoiseBuffer(c, 0.03);
      const hf = c.createBiquadFilter();
      hf.type = 'highpass';
      hf.frequency.setValueAtTime(5500, now);
      const hg = c.createGain();
      hg.gain.setValueAtTime(isBrief ? 0.011 : 0.02, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      hh.connect(hf);
      hf.connect(hg);
      hg.connect(out);
      hh.start(now);
    }

    // 3. シンセベース
    const bFreq = p.bass[step];
    if (bFreq > 0) {
      const bOsc = c.createOscillator();
      const bFilter = c.createBiquadFilter();
      const bGain = c.createGain();
      bOsc.type = isBrief ? 'triangle' : 'sawtooth';
      bOsc.frequency.setValueAtTime(bFreq, now);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(isBoss ? 520 : (isBrief ? 280 : 380), now);
      bGain.gain.setValueAtTime(isBrief ? 0.05 : 0.062, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + (isBrief ? 0.45 : 0.19));
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(out);
      bOsc.start(now);
      bOsc.stop(now + (isBrief ? 0.48 : 0.20));
    }

    // 4. 戦術リードメロディ
    const lFreq = p.lead[step];
    if (lFreq > 0) {
      const lOsc = c.createOscillator();
      const lFilter = c.createBiquadFilter();
      const lGain = c.createGain();
      lOsc.type = isBoss ? 'sawtooth' : (isBrief ? 'sine' : 'triangle');
      lOsc.frequency.setValueAtTime(lFreq, now);
      lFilter.type = 'lowpass';
      lFilter.frequency.setValueAtTime(isBrief ? 1100 : 1600, now);
      lGain.gain.setValueAtTime(isBoss ? 0.048 : (isBrief ? 0.038 : 0.056), now);
      lGain.gain.exponentialRampToValueAtTime(0.001, now + (isBrief ? 0.48 : 0.28));
      lOsc.connect(lFilter);
      lFilter.connect(lGain);
      lGain.connect(out);
      lOsc.start(now);
      lOsc.stop(now + (isBrief ? 0.50 : 0.30));
    }
  }

  // Web Audio currentTime ベースのルックアヘッド方式シーケンサー（タブ復帰時のリズム崩れ防止）
  function startBgm(mode) {
    if (mode) bgmMode = mode;
    if (bgmMuted) return;
    const cInit = ensureContext(true);
    if (bgmTimer) return;
    bgmNextTime = cInit ? cInit.currentTime + 0.05 : 0;

    bgmTimer = setInterval(() => {
      if (bgmMuted) return;
      const c = ensureContext(true);
      if (!c || c.state !== 'running') return;
      const out = getBgmOutputNode(c);
      const p = BGM_PATTERNS[bgmMode] || BGM_PATTERNS.NORMAL;
      const stepSec = (p.tickMs || 210) / 1000;

      // バックグラウンドタブ復帰等で過去時刻が大きく溜まった場合は現在時刻へ安全リセット
      if (bgmNextTime < c.currentTime - 0.25) {
        bgmNextTime = c.currentTime + 0.04;
      }

      const lookAheadSec = 0.12;
      let guard = 0;
      while (bgmNextTime < c.currentTime + lookAheadSec && guard < 4) {
        const step = bgmStep % 32;
        scheduleBgmStep(c, out, bgmNextTime, step, bgmMode);
        bgmNextTime += stepSec;
        bgmStep++;
        guard++;
      }
    }, 25);
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function setBgmMode(mode) {
    if (bgmMode === mode && bgmTimer) return;
    bgmMode = mode;
    if (!bgmMuted) {
      stopBgm();
      startBgm(mode);
    }
  }

  // 作戦開始・進軍ラッパ（ビューグルコール）
  function chargeBugle() {
    const c = ensureContext(false);
    if (!c) return;
    const out = getOutputNode(c);
    const now = c.currentTime;
    const notes = [
      { f: 392.00, t: 0.00, d: 0.11, v: 0.11 },
      { f: 523.25, t: 0.11, d: 0.11, v: 0.12 },
      { f: 659.25, t: 0.22, d: 0.11, v: 0.13 },
      { f: 783.99, t: 0.33, d: 0.24, v: 0.14 },
      { f: 659.25, t: 0.59, d: 0.12, v: 0.13 },
      { f: 783.99, t: 0.72, d: 0.40, v: 0.15 }
    ];
    notes.forEach((n) => {
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(n.f * 2.1, now + n.t);
      flt.Q.setValueAtTime(1.2, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(n.v, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(flt);
      flt.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  // 勝利ファンファーレ
  function victoryFanfare() {
    const c = ensureContext(false);
    if (!c) return;
    const out = getOutputNode(c);
    const now = c.currentTime;
    const notes = [
      { f: 523.25, t: 0.00, d: 0.14, v: 0.12 },
      { f: 659.25, t: 0.14, d: 0.14, v: 0.12 },
      { f: 783.99, t: 0.28, d: 0.14, v: 0.13 },
      { f: 1046.5, t: 0.42, d: 0.34, v: 0.15 },
      { f: 783.99, t: 0.80, d: 0.16, v: 0.12 },
      { f: 1046.5, t: 0.98, d: 0.90, v: 0.16 }
    ];
    notes.forEach((n) => {
      const osc = c.createOscillator();
      const flt = c.createBiquadFilter();
      const gain = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2200, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(n.v, now + n.t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(flt);
      flt.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
    [261.63, 329.63, 392.0, 523.25].forEach((f) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.98);
      gain.gain.setValueAtTime(0.001, now + 0.98);
      gain.gain.linearRampToValueAtTime(0.055, now + 1.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.98);
      osc.stop(now + 1.95);
    });
  }

  // 敗北・撤退ジングル
  function defeatJingle() {
    const c = ensureContext(false);
    if (!c) return;
    const out = getOutputNode(c);
    const now = c.currentTime;
    [
      { f: 392.0, t: 0.0, d: 0.25 },
      { f: 349.23, t: 0.26, d: 0.25 },
      { f: 311.13, t: 0.52, d: 0.28 },
      { f: 261.63, t: 0.82, d: 0.65 }
    ].forEach((n) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.11, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  // 開発・投資・購入コイン音
  function cashRegister() {
    playTone(987.77, 0.09, 'sine', 0.11, null, 0);
    playTone(1318.51, 0.24, 'sine', 0.13, null, 0.065);
  }

  return {
    startBgm: startBgm,
    stopBgm: stopBgm,
    setBgmMode: setBgmMode,
    setVolume: function (v) {
      volume = Math.max(0, Math.min(1, v));
      try { localStorage.setItem('tactical_command_cic_vol_v1', String(volume)); } catch (e) { /* ignore */ }
      if (ctx && masterGain) masterGain.gain.setValueAtTime(volume, ctx.currentTime);
    },
    getVolume: function () { return volume; },
    setMuted: function (flag) {
      seMuted = !!flag;
      try { localStorage.setItem('tactical_command_cic_se_mute_v1', seMuted ? '1' : '0'); } catch (e) { /* ignore */ }
    },
    isMuted: function () {
      return seMuted;
    },
    setBgmMuted: function (flag) {
      bgmMuted = !!flag;
      try { localStorage.setItem('tactical_command_cic_bgm_mute_v1', bgmMuted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (bgmMuted) stopBgm();
      else startBgm(bgmMode);
    },
    isBgmMuted: function () {
      return bgmMuted;
    },
    warn: function () {
      playTone(320, 0.09, 'sawtooth', 0.07, 220, 0);
      playTone(260, 0.11, 'sawtooth', 0.07, 180, 0.08);
    },
    click: function () {
      playTone(880, 0.035, 'square', 0.035, 660);
    },
    commTx: function () {
      playTone(980, 0.05, 'sine', 0.06, null, 0);
      playTone(1240, 0.05, 'sine', 0.06, null, 0.06);
    },
    commRoger: function () {
      playTone(880, 0.08, 'triangle', 0.07, null, 0);
      playTone(1320, 0.08, 'triangle', 0.07, null, 0.07);
    },
    radioLog: function () {
      if (!canPlay('radio', 200)) return;
      // 軍用無線スクエルチ音（ザッ…ピッ！のリアルなCIC通信感）
      playRadioStatic(0.055, 0.028);
      playTone(1580, 0.022, 'sine', 0.018, 1280, 0.03);
    },
    phoneRing: function () {
      if (!canPlay('phone', 600)) return;
      // 司令室デスク直通電話の着信ベル音（ジリリッ・ジリリッ！）
      for (let r = 0; r < 2; r++) {
        const base = r * 0.34;
        for (let i = 0; i < 4; i++) {
          playTone(i % 2 === 0 ? 1120 : 1420, 0.045, 'square', 0.045, null, base + i * 0.055);
        }
      }
    },
    decisionAlert: function () {
      playTone(620, 0.08, 'triangle', 0.065, null, 0);
      playTone(840, 0.10, 'triangle', 0.065, null, 0.085);
    },
    urgentAlert: function () {
      if (!canPlay('urgent', 250)) return;
      playTone(980, 0.12, 'sawtooth', 0.055, 760, 0);
      playTone(980, 0.14, 'sawtooth', 0.055, 760, 0.14);
    },
    approve: function () {
      playTone(520, 0.06, 'sine', 0.06, null, 0);
      playTone(780, 0.09, 'sine', 0.06, null, 0.065);
    },
    reject: function () {
      playTone(340, 0.09, 'sawtooth', 0.05, 210);
    },
    artillery: function () {
      playRadioStatic(0.32, 0.11);
      playTone(110, 0.35, 'sawtooth', 0.09, 38);
    },
    sonarPing: function () {
      playTone(1480, 0.22, 'sine', 0.045, 1460);
    },
    revokeAuthority: function () {
      playTone(440, 0.12, 'square', 0.065, 220, 0);
      playTone(220, 0.18, 'square', 0.065, 150, 0.13);
    },
    chargeBugle: chargeBugle,
    victoryFanfare: victoryFanfare,
    defeatJingle: defeatJingle,
    cashRegister: cashRegister
  };
})();
