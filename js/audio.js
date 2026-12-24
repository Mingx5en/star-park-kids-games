/* ==========================================================================
 * 小盒子 · 音频引擎
 * 1) 音效与乐器：Web Audio API 实时合成（零音频文件）
 * 2) 朗读：Web Speech API（系统自带 TTS，中文 zh-CN → 英文 en-US）
 * 对外只暴露 LB.Sound
 * ========================================================================== */
(function () {
  'use strict';

  var A4 = 440;
  var NOTE_INDEX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };

  /* 音名 → 频率（十二平均律，A4=440Hz）：C4=261.63 C#4=277.18 … C5=523.25 */
  function noteToFreq(note) {
    var m = /^([A-G]#?)(-?\d)$/.exec(String(note || ''));
    if (!m) return A4;
    var midi = (parseInt(m[2], 10) + 1) * 12 + NOTE_INDEX[m[1]];
    return A4 * Math.pow(2, (midi - 69) / 12);
  }

  /* 三种音色：分音列 ratio（相对基频倍数）/ gain（相对音量）/ dur（衰减时长 秒） */
  var TIMBRES = {
    musicbox: {   // 八音盒：清亮铃音，泛音多、衰减快
      attack: 0.004,
      maxDur: 2.2,
      filter: 0,
      partials: [
        { ratio: 1.00, gain: 0.95, dur: 1.60, wave: 'sine' },
        { ratio: 2.00, gain: 0.34, dur: 1.00, wave: 'sine' },
        { ratio: 3.01, gain: 0.18, dur: 0.62, wave: 'sine' },
        { ratio: 4.02, gain: 0.10, dur: 0.36, wave: 'sine' },
        { ratio: 5.03, gain: 0.06, dur: 0.22, wave: 'sine' }
      ]
    },
    piano: {      // 小钢琴：三角波主体 + 低通，余音稍长
      attack: 0.006,
      maxDur: 2.6,
      filter: 1800,
      partials: [
        { ratio: 1.00, gain: 0.90, dur: 2.00, wave: 'triangle' },
        { ratio: 2.00, gain: 0.26, dur: 1.30, wave: 'sine' },
        { ratio: 3.00, gain: 0.12, dur: 0.70, wave: 'sine' },
        { ratio: 4.00, gain: 0.05, dur: 0.40, wave: 'sine' }
      ]
    },
    xylophone: {  // 木琴：基频 + 高次不谐和泛音，短促清脆
      attack: 0.002,
      maxDur: 0.9,
      filter: 0,
      partials: [
        { ratio: 1.00, gain: 0.90, dur: 0.55, wave: 'sine' },
        { ratio: 3.00, gain: 0.30, dur: 0.18, wave: 'sine' },
        { ratio: 6.20, gain: 0.13, dur: 0.08, wave: 'sine' }
      ]
    }
  };

  var ctx = null;
  var master = null;
  var comp = null;
  var muted = false;
  var channels = {};   // 命名声道：{ gain, sources[] }，用于整段停止（儿歌 / 乐器旋律）

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 24;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(comp);
      comp.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  /* 取一个命名声道（首次用到时创建） */
  function channelOf(name) {
    var c = ensure();
    if (!c) return null;
    if (!channels[name]) {
      try {
        var g = c.createGain();
        g.gain.value = 1;
        g.connect(master);
        channels[name] = { gain: g, sources: [] };
      } catch (e) { return null; }
    }
    return channels[name];
  }

  /* 立刻掐掉某声道上所有已排程 / 正在响的音符（用于停止儿歌、重播旋律） */
  function stopChannel(name) {
    var ch = channels[name];
    if (!ch) return;
    delete channels[name];
    var c = ctx;
    var t = c ? c.currentTime : 0;
    try {
      var g = ch.gain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0.0001, t + 0.03);
    } catch (e) {}
    ch.sources.slice().forEach(function (osc) {
      try { osc.onended = null; } catch (e) {}
      try { osc.stop(t + 0.04); } catch (e) {}
    });
    ch.sources = [];
    setTimeout(function () {
      try { ch.gain.disconnect(); } catch (e) {}
    }, 90);
  }

  /* 必须在用户手势里调用一次（iOS / Android 自动播放策略） */
  function unlock() {
    var c = ensure();
    if (!c) return null;
    if (c.state === 'suspended') {
      try { c.resume().catch(function () {}); } catch (e) {}
    }
    return c;
  }

  function now() {
    return ctx ? ctx.currentTime : 0;
  }

  /* 播放一个音
   * opts: { timbre: 'musicbox'|'piano'|'xylophone', when: AudioContext时间(秒), gain: 0~1, stretch: 衰减倍数 } */
  function playTone(freq, opts) {
    opts = opts || {};
    if (muted) return;
    var c = ensure();
    if (!c) return;
    if (c.state === 'suspended') {
      try { c.resume().catch(function () {}); } catch (e) {}
    }
    var timbre = TIMBRES[opts.timbre] || TIMBRES.musicbox;
    var t0 = (typeof opts.when === 'number') ? opts.when : c.currentTime + 0.006;
    var level = (typeof opts.gain === 'number') ? opts.gain : 0.22;
    var stretch = (typeof opts.stretch === 'number') ? opts.stretch : 1;
    try {
      var bus = c.createGain();
      bus.gain.value = level;
      var tail = bus;
      if (timbre.filter) {
        var f = c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = timbre.filter;
        f.Q.value = 0.6;
        bus.connect(f);
        tail = f;
      }
      var ch = opts.channel ? channelOf(opts.channel) : null;
      if (ch) tail.connect(ch.gain);
      else tail.connect(master);

      for (var i = 0; i < timbre.partials.length; i++) {
        var p = timbre.partials[i];
        var osc = c.createOscillator();
        osc.type = p.wave || 'sine';
        osc.frequency.value = freq * p.ratio;
        var g = c.createGain();
        var dur = Math.min(timbre.maxDur, p.dur * stretch);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, p.gain), t0 + timbre.attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(bus);
        if (ch) {
          ch.sources.push(osc);
          (function (node, chRef) {
            node.onended = function () {
              var k = chRef.sources.indexOf(node);
              if (k >= 0) chRef.sources.splice(k, 1);
            };
          })(osc, ch);
        }
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      }
    } catch (e) { /* 个别设备音频异常时静默跳过，不影响界面 */ }
  }

  /* 界面音效 */
  function sfx(name) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    var t = c.currentTime + 0.01;
    if (name === 'tap') {
      playTone(660, { timbre: 'xylophone', when: t, gain: 0.16, stretch: 0.5 });
      playTone(990, { timbre: 'xylophone', when: t + 0.02, gain: 0.06, stretch: 0.3 });
    } else if (name === 'pop') {
      playTone(520, { timbre: 'xylophone', when: t, gain: 0.14, stretch: 0.4 });
    } else if (name === 'correct') {
      ['C5', 'E5', 'G5'].forEach(function (n, i) {
        playTone(noteToFreq(n), { timbre: 'musicbox', when: t + i * 0.09, gain: 0.24 });
      });
    } else if (name === 'wrong') {
      playTone(noteToFreq('A3'), { timbre: 'piano', when: t, gain: 0.2, stretch: 0.35 });
      playTone(noteToFreq('G3'), { timbre: 'piano', when: t + 0.13, gain: 0.17, stretch: 0.35 });
    } else if (name === 'win') {
      ['C5', 'E5', 'G5', 'C6'].forEach(function (n, i) {
        playTone(noteToFreq(n), { timbre: 'musicbox', when: t + i * 0.1, gain: 0.22 });
      });
      ['C5', 'E5', 'G5', 'C6'].forEach(function (n) {
        playTone(noteToFreq(n), { timbre: 'musicbox', when: t + 0.46, gain: 0.09 });
      });
    } else if (name === 'sparkle') {
      ['C6', 'E6', 'G6'].forEach(function (n, i) {
        playTone(noteToFreq(n), { timbre: 'xylophone', when: t + i * 0.06, gain: 0.1, stretch: 0.6 });
      });
    }
  }

  /* ------------------------------------------------------------------------
   * 语音朗读
   * ---------------------------------------------------------------------- */
  var synth = (typeof window !== 'undefined' && 'speechSynthesis' in window) ? window.speechSynthesis : null;
  var voices = [];
  var keep = [];        // 防止 Chrome 垃圾回收 utterance 导致不朗读
  var seqToken = 0;     // 连点时让过期的延时朗读失效

  function refreshVoices() {
    if (!synth) return;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
  }
  if (synth) {
    refreshVoices();
    if (typeof synth.addEventListener === 'function') {
      try { synth.addEventListener('voiceschanged', refreshVoices); } catch (e) {}
    } else {
      synth.onvoiceschanged = refreshVoices;
    }
  }

  /* 选一个该语种最合适的系统语音 */
  function pickVoice(prefix) {
    if (!voices.length) refreshVoices();
    var p = prefix.toLowerCase();
    var list = [];
    for (var i = 0; i < voices.length; i++) {
      var lang = String(voices[i].lang || '').toLowerCase().replace('_', '-');
      if (lang.indexOf(p) === 0) list.push(voices[i]);
    }
    if (!list.length) return null;
    var prefs = p === 'zh'
      ? ['xiaoxiao', 'xiaoyi', 'yaoyao', 'huihui', 'tingting', '婷婷', '晓晓', 'lili', 'meijia', 'sin-ji', 'google']
      : ['aria', 'jenny', 'zira', 'samantha', 'google us english', 'david', 'mark', 'karen', 'daniel', 'google'];
    for (var k = 0; k < prefs.length; k++) {
      for (var j = 0; j < list.length; j++) {
        if (String(list[j].name || '').toLowerCase().indexOf(prefs[k]) >= 0) return list[j];
      }
    }
    for (var m = 0; m < list.length; m++) {
      if (list[m].localService) return list[m];
    }
    return list[0];
  }

  /* ------------------------------------------------------------------------
   * 录音包播放（audio/voice/*.mp3，映射表在 js/voice-manifest.js）
   * 优先播放录好的 mp3；某条缺失 / 加载失败 → 自动退回系统 TTS 读同一句
   * ---------------------------------------------------------------------- */
  var clipSeq = 0;
  var clipTimer = null;
  var currentClip = null;
  var clipMissing = {};   // 已确认缺失/损坏的 key，之后直接走 TTS

  function stopClips() {
    clipSeq += 1;
    if (clipTimer) { clearTimeout(clipTimer); clipTimer = null; }
    if (currentClip) {
      try {
        currentClip.onended = null;
        currentClip.onerror = null;
        currentClip.pause();
      } catch (e) {}
      currentClip = null;
    }
  }

  function startClips(parts, opts) {
    opts = opts || {};
    stopClips();
    var my = clipSeq;

    function fallbackFrom(idx) {
      if (my !== clipSeq || muted) return;
      stopClips();
      var rest = [];
      for (var i = idx; i < parts.length; i++) {
        rest.push({ text: parts[i].text, lang: parts[i].lang });
      }
      if (rest.length) speakTts(rest, opts);
    }

    function step(i) {
      if (my !== clipSeq || muted) return;
      if (i >= parts.length) {
        if (typeof opts.onend === 'function') opts.onend();
        return;
      }
      var p = parts[i];
      var map = (window.LB && LB.VOICE_FILES) ? LB.VOICE_FILES : null;
      var src = (map && p.key) ? map[p.key] : null;
      if (!src || clipMissing[p.key]) { fallbackFrom(i); return; }

      var a;
      try { a = new Audio(src); } catch (e) { fallbackFrom(i); return; }
      a.preload = 'auto';
      currentClip = a;
      var settled = false;

      function fail() {
        if (settled) return;
        settled = true;
        if (p.key) clipMissing[p.key] = true;
        if (currentClip === a) currentClip = null;
        fallbackFrom(i);
      }

      a.onerror = fail;
      a.onended = function () {
        if (settled || my !== clipSeq) return;
        settled = true;
        currentClip = null;
        var gap = typeof p.gap === 'number' ? p.gap : 150;
        clipTimer = setTimeout(function () {
          clipTimer = null;
          step(i + 1);
        }, gap);
      };

      var pr;
      try { pr = a.play(); } catch (e) { fail(); return; }
      if (pr && typeof pr.then === 'function') {
        pr.then(function () {}, function () { fail(); });
      }
    }

    step(0);
  }

  /* 系统 TTS 顺序朗读（录音缺失时的兜底）。items: [{ text, lang: 'zh' | 'en' }] */
  function speakTts(items, opts) {
    opts = opts || {};
    if (muted || !synth) return;
    seqToken += 1;
    keep = [];
    try { synth.cancel(); } catch (e) {}
    var seq = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].text) seq.push(items[i]);
    }
    if (!seq.length) return;

    var my = seqToken;
    // 延迟一点再排队：部分浏览器 cancel 后立刻 speak 会被吞掉
    setTimeout(function () {
      if (muted || my !== seqToken) return;
      for (var n = 0; n < seq.length; n++) {
        (function (it, isLast) {
          try {
            var u = new SpeechSynthesisUtterance(String(it.text));
            var isEn = it.lang === 'en';
            u.lang = isEn ? 'en-US' : 'zh-CN';
            var v = pickVoice(isEn ? 'en' : 'zh');
            if (v) u.voice = v;
            u.rate = it.rate || (isEn ? 0.8 : 0.85);
            u.pitch = it.pitch || 1.08;
            u.volume = 1;
            if (isLast && typeof opts.onend === 'function') u.onend = opts.onend;
            keep.push(u);
            synth.speak(u);
          } catch (e) {}
        })(seq[n], n === seq.length - 1);
      }
    }, 40);
  }

  var Speech = {
    supported: function () { return !!synth; },
    hasZh: function () { return !!pickVoice('zh'); },
    hasEn: function () { return !!pickVoice('en'); },
    refresh: refreshVoices,

    cancel: function () {
      stopClips();
      seqToken += 1;
      keep = [];
      if (!synth) return;
      try { synth.cancel(); } catch (e) {}
    },

    /* 优先播录音：parts = [{ key, text, lang, gap? }]；缺录音自动回退 TTS
     * 返回 true = 已开始朗读（会用 opts.onend 通知结束）；false = 静音/无内容，未朗读 */
    say: function (parts, opts) {
      if (muted) return false;
      Speech.cancel();
      var list = [];
      for (var i = 0; i < parts.length; i++) {
        if (parts[i] && parts[i].text) list.push(parts[i]);
      }
      if (!list.length) return false;
      startClips(list, opts);
      return true;
    },

    /* 计分游戏通关句（0 题单独安慰句，其余 1–6 题） */
    scorePart: function (score) {
      if (!score) return { key: 's_score_0', text: '没关系，再来一次吧！', lang: 'zh' };
      return {
        key: 's_score_' + score,
        text: '太棒了！你一次答对了' + score + '题！',
        lang: 'zh'
      };
    },

    /* 兼容旧调用：纯文本走系统 TTS（录音包未命中时的兜底） */
    speak: function (items, opts) {
      if (muted || !synth) return;
      Speech.cancel();
      speakTts(items, opts);
    }
  };

  function setMuted(v) {
    muted = !!v;
    stopClips();
    if (master) {
      try { master.gain.value = muted ? 0 : 0.9; } catch (e) {}
    }
    if (muted && synth) {
      Speech.cancel();
      try { synth.pause(); synth.resume(); } catch (e) {}
    }
  }

  LB.Sound = {
    noteToFreq: noteToFreq,
    ensure: ensure,
    unlock: unlock,
    now: now,
    playTone: playTone,
    stopChannel: stopChannel,
    sfx: sfx,
    setMuted: setMuted,
    isMuted: function () { return muted; },
    Speech: Speech
  };
})();
