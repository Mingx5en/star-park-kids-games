/* ==========================================================================
 * 小盒子 · 五个 P0 小游戏（第 1 包：记忆与耳朵包）
 *   翻翻乐 memory   记忆配对（复用词库卡片 / 朗读 / 彩带）
 *   找影子 shadow   剪影 3 选 1（复用词库 / 朗读）
 *   听音模仿 simon  八音盒 Simon（复用三套合成音色 / 高亮）
 *   数一数 count    1–10 点数（复用词库 emoji / 朗读 / 音阶音效）
 *   听音辨乐器 timbre 听旋律猜音色（复用三套合成音色 / 儿歌旋律）
 * 对外只暴露 LB.Games.enter(name) / LB.Games.leave(name)
 * ========================================================================== */
(function () {
  'use strict';

  var LB = window.LB;
  var Sound = LB.Sound;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function reflow(el) { void el.offsetWidth; }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ------------------------------ 每个游戏的定时器池 ------------------------------ */
  var timers = {};
  var active = null;        // 当前在前台的游戏名
  var session = 0;          // 进入/离开游戏的会话号：防止延迟的语音 onend 回调串场到下一局
  function addTimer(game, fn, ms) {
    if (!timers[game]) timers[game] = [];
    var id = setTimeout(fn, ms);
    timers[game].push(id);
    return id;
  }
  function clearTimers(game) {
    var list = timers[game] || [];
    list.forEach(function (id) { clearTimeout(id); });
    timers[game] = [];
  }

  /* 等这句语音播完（onend）再执行 fn：语音被静音/不支持时用 1200ms 兜底；
   * 语音已开始但迟迟等不到 onend 时用 fallbackMs 兜底（长答案句靠它保底） */
  function afterSpeech(parts, game, fallbackMs, delayMs, fn) {
    var called = false;
    var mySession = session;
    function run() {
      if (called) return;
      called = true;
      if (mySession !== session || active !== game) return;
      fn();
    }
    var started = Sound.Speech.say(parts, {
      onend: function () {
        if (mySession !== session || active !== game) return;
        addTimer(game, run, delayMs);
      }
    });
    addTimer(game, run, started ? fallbackMs : 1200);
  }

  /* ------------------------------ 共用小工具 ------------------------------ */
  function wordColor(word) {
    var list = LB.WORDS.filter(function (w) { return w.cat === word.cat; });
    var idx = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === word.id) { idx = i; break; }
    }
    var p = (LB.PALETTE || [['#FFE3D6', '#FFB79E']])[idx % 8];
    return { c: p[0], cs: p[1] };
  }

  var CONFETTI = ['🎉', '⭐', '✨', '🌟', '💫', '🎊'];

  /* 在 layer 内、以 anchor 中心为起点炸开彩带（anchor 为空则用 layer 中心） */
  function burstIn(layer, anchor, count) {
    if (!layer) return;
    var base = layer.getBoundingClientRect();
    var cx, cy;
    if (anchor && anchor.getBoundingClientRect) {
      var r = anchor.getBoundingClientRect();
      cx = r.left - base.left + r.width / 2;
      cy = r.top - base.top + r.height / 2;
    } else {
      cx = base.width / 2;
      cy = base.height / 2;
    }
    var n = count || 12;
    for (var i = 0; i < n; i++) {
      (function (idx) {
        var p = document.createElement('span');
        p.className = 'confetti';
        p.textContent = CONFETTI[idx % CONFETTI.length];
        var angle = (Math.PI * 2 * idx) / n + (Math.random() - 0.5) * 0.5;
        var dist = 70 + Math.random() * 80;
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
        p.style.setProperty('--dy', (Math.sin(angle) * dist - 26) + 'px');
        p.style.setProperty('--rot', Math.round((Math.random() * 2 - 1) * 160) + 'deg');
        p.style.setProperty('--dur', Math.round(720 + Math.random() * 260) + 'ms');
        p.style.animationDelay = Math.round(Math.random() * 50) + 'ms';
        layer.appendChild(p);
        setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 1300);
      })(i);
    }
  }

  function buildDots(box, total) {
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < total; i++) {
      var d = document.createElement('span');
      d.className = 'dot';
      box.appendChild(d);
    }
  }

  function updateDots(box, index, currentDone) {
    if (!box) return;
    var dots = box.querySelectorAll('.dot');
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('is-done', i < index || (i === index && !!currentDone));
      dots[i].classList.toggle('is-now', i === index && !currentDone);
    }
  }

  /* 完成面板：prefix 取 sh / ct / tb */
  function showDone(prefix, opts) {
    var box = $('#' + prefix + '-done');
    if (!box) return;
    if (opts.emoji) {
      var em = box.querySelector('.done-panel__emoji');
      if (em) em.textContent = opts.emoji;
    }
    if (opts.title) {
      var ti = box.querySelector('.done-panel__title');
      if (ti) ti.textContent = opts.title;
    }
    if (typeof opts.score === 'number') {
      var stars = box.querySelector('.done-panel__stars');
      if (stars) {
        stars.innerHTML = '';
        for (var i = 0; i < opts.total; i++) {
          var s = document.createElement('span');
          s.textContent = i < opts.score ? '⭐' : '☆';
          if (i >= opts.score) s.className = 'off';
          s.style.setProperty('--i', i);
          stars.appendChild(s);
        }
      }
    }
    if (opts.sub) {
      var sub = box.querySelector('.done-panel__sub');
      if (sub) sub.textContent = opts.sub;
    }
    box.hidden = false;
  }

  /* 英文名词复数（数一数答对后读「5 apples」） */
  var UNCOUNTABLE = { noodles: 1, milk: 1, rice: 1, bread: 1, corn: 1, broccoli: 1 };
  function pluralEn(en) {
    if (UNCOUNTABLE[en]) return en;
    if (/(s|x|z|ch|sh)$/.test(en)) return en + 'es';
    if (/(tomato|potato)$/.test(en)) return en + 'es';
    if (/[^aeiou]y$/.test(en)) return en.slice(0, -1) + 'ies';
    return en + 's';
  }

  /* 数一数：中文数量词 / 英文数字（与录音包拼接口径一致） */
  var COUNT_ZH = ['', '一个', '两个', '三个', '四个', '五个', '六个', '七个', '八个', '九个', '十个'];
  var COUNT_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

  /* 数一数词池剔除不可数/量词不搭的 3 个词（Q2 定稿，与录音清单一致） */
  var COUNT_SKIP = { rice: 1, milk: 1, noodles: 1 };

  /* ==========================================================================
   * 1. 翻翻乐 · Memory Match
   * ========================================================================== */
  var Memory = {
    PAIRS: 6,
    deck: [],
    open: [],
    lock: false,
    found: 0,

    enter: function () { this.newGame(); },
    leave: function () {
      clearTimers('memory');
      this.lock = true;
      this.open = [];
    },

    newGame: function () {
      clearTimers('memory');
      var self = this;
      var picks = shuffle(LB.WORDS).slice(0, this.PAIRS);
      var cards = [];
      picks.forEach(function (w) {
        var col = wordColor(w);
        cards.push({ word: w, c: col.c, cs: col.cs });
        cards.push({ word: w, c: col.c, cs: col.cs });
      });
      this.deck = shuffle(cards);
      this.open = [];
      this.lock = false;
      this.found = 0;

      $('#mem-found').textContent = '0';
      $('#mem-pairs').textContent = String(this.PAIRS);
      $('#mem-done').hidden = true;
      var grid = $('#mem-grid');
      grid.hidden = false;
      grid.innerHTML = '';

      this.deck.forEach(function (card, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mem-card';
        btn.dataset.idx = String(idx);
        btn.dataset.word = card.word.id;
        btn.setAttribute('aria-label', '卡片 ' + (idx + 1));

        var inner = document.createElement('span');
        inner.className = 'mem-card__inner';
        inner.setAttribute('aria-hidden', 'true');

        var back = document.createElement('span');
        back.className = 'mem-face mem-face--back';
        back.innerHTML = '<span class="mem-face__q">?</span>';

        var front = document.createElement('span');
        front.className = 'mem-face mem-face--front';
        front.style.setProperty('--c', card.c);
        front.style.setProperty('--cs', card.cs);

        var em = document.createElement('span');
        em.className = 'mem-face__emoji';
        em.textContent = card.word.emoji;
        var zh = document.createElement('span');
        zh.className = 'mem-face__zh';
        zh.textContent = card.word.zh;

        front.appendChild(em);
        front.appendChild(zh);
        inner.appendChild(back);
        inner.appendChild(front);
        btn.appendChild(inner);
        btn.addEventListener('click', function () { self.onClick(idx, btn); });
        grid.appendChild(btn);
      });
    },

    onClick: function (idx, btn) {
      if (this.lock) return;
      if (btn.classList.contains('is-open') || btn.classList.contains('is-matched')) return;
      var card = this.deck[idx];
      Sound.unlock();
      Sound.sfx('pop');
      btn.classList.add('is-open');
      this.open.push({ idx: idx, btn: btn });

      // 翻开第一张：读这个词
      if (this.open.length === 1) {
        Sound.Speech.say([
          { key: 'w_' + card.word.id + '_zh', text: card.word.zh, lang: 'zh' },
          { key: 'w_' + card.word.id + '_en', text: card.word.en, lang: 'en' }
        ]);
        return;
      }

      var a = this.open[0];
      var b = this.open[1];
      var wa = this.deck[a.idx].word;
      var wb = this.deck[b.idx].word;
      var self = this;
      this.lock = true;

      if (wa.id === wb.id) {
        // 配对成功：停留一下再合上背面、亮出配对态
        addTimer('memory', function () {
          a.btn.classList.remove('is-open');
          a.btn.classList.add('is-matched');
          a.btn.disabled = true;
          b.btn.classList.remove('is-open');
          b.btn.classList.add('is-matched');
          b.btn.disabled = true;
          self.open = [];
          self.found += 1;
          $('#mem-found').textContent = String(self.found);
          Sound.sfx('correct');
          Sound.Speech.say([
            { key: 's_dui_la', text: '对啦！', lang: 'zh', gap: 160 },
            { key: 'w_' + wa.id + '_zh', text: wa.zh, lang: 'zh' },
            { key: 'w_' + wa.id + '_en', text: wa.en, lang: 'en' }
          ]);
          burstIn($('#mem-confetti'), b.btn, 8);
          if (self.found >= self.PAIRS) {
            // 最后一对：保持锁定，等「对啦！苹果 apple」读完再出完成面板（兜底 2.4s）
            self.lock = true;
            addTimer('memory', function () { self.finish(); }, 2400);
          } else {
            self.lock = false;
          }
        }, 380);
      } else {
        Sound.Speech.say([
          { key: 'w_' + wb.id + '_zh', text: wb.zh, lang: 'zh' },
          { key: 'w_' + wb.id + '_en', text: wb.en, lang: 'en' }
        ]);
        addTimer('memory', function () {
          a.btn.classList.remove('is-open');
          b.btn.classList.remove('is-open');
          self.open = [];
          self.lock = false;
        }, 1050);
      }
    },

    finish: function () {
      this.lock = true;
      $('#mem-grid').hidden = true;
      $('#mem-done').hidden = false;
      $('#mem-done-sub').textContent = '你翻开了 ' + this.PAIRS + ' 对卡片';
      Sound.sfx('win');
      Sound.Speech.say([{ key: 's_quanbu', text: '太棒了，全部找到啦！', lang: 'zh' }]);
    }
  };

  /* ==========================================================================
   * 2. 找影子 · Shadow Match
   * ========================================================================== */
  var Shadow = {
    TOTAL: 6,
    rounds: [],
    index: 0,
    score: 0,
    q: null,
    firstTry: true,
    locked: false,

    enter: function () { this.start(); },
    leave: function () {
      clearTimers('shadow');
      this.locked = true;
      this.q = null;
    },

    start: function () {
      clearTimers('shadow');
      var targets = shuffle(LB.WORDS).slice(0, this.TOTAL);
      this.rounds = targets.map(function (target) {
        var others = shuffle(LB.WORDS.filter(function (w) { return w.id !== target.id; })).slice(0, 2);
        return { target: target, opts: shuffle([target].concat(others)) };
      });
      this.index = 0;
      this.score = 0;
      this.locked = false;
      $('#sh-total').textContent = String(this.TOTAL);
      $('#sh-done').hidden = true;
      $('#sh-stage').hidden = false;
      buildDots($('#sh-dots'), this.TOTAL);
      this.render();
    },

    render: function () {
      clearTimers('shadow');
      var q = this.rounds[this.index];
      this.q = q;
      this.locked = false;
      this.firstTry = true;

      $('#sh-qi').textContent = String(this.index + 1);
      updateDots($('#sh-dots'), this.index, false);
      $('#sh-target').textContent = q.target.emoji;
      $('#sh-prompt').textContent = q.target.zh + '的影子是哪一个？';

      var opts = $('#sh-opts');
      opts.innerHTML = '';
      opts.classList.remove('has-result');
      var self = this;
      q.opts.forEach(function (word) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shadow-opt';
        btn.dataset.id = word.id;
        btn.setAttribute('aria-label', '影子选项');
        var sil = document.createElement('span');
        sil.className = 'shadow-opt__sil';
        sil.setAttribute('aria-hidden', 'true');
        sil.textContent = word.emoji;
        btn.appendChild(sil);
        btn.addEventListener('click', function () { self.onPick(word, btn); });
        opts.appendChild(btn);
      });

      addTimer('shadow', function () { self.speakQuestion(); }, 280);
    },

    speakQuestion: function () {
      if (!this.q) return;
      Sound.Speech.say([
        { key: 'q_shadow_' + this.q.target.id, text: this.q.target.zh + '的影子是哪一个？', lang: 'zh' }
      ]);
    },

    onPick: function (word, btn) {
      Sound.unlock();
      if (this.locked || !this.q) return;
      var q = this.q;
      var self = this;
      // 先清掉本题还没触发的定时器（尤其 280ms 的自动读题，避免答对后又被题目盖掉）
      clearTimers('shadow');
      $$('#sh-opts .is-wrong').forEach(function (b) { b.classList.remove('is-wrong'); });

      if (word.id === q.target.id) {
        this.locked = true;
        if (this.firstTry) this.score += 1;
        btn.classList.add('is-right');
        $('#sh-opts').classList.add('has-result');
        Sound.sfx('correct');
        addTimer('shadow', function () { Sound.sfx('sparkle'); }, 140);
        burstIn($('#sh-confetti'), btn, 10);
        updateDots($('#sh-dots'), this.index, true);
        // 等「对啦！这是… + 英文词」说完再进下一题（最长兜底 3.2s），不截断语音
        afterSpeech([
          { key: 'ok_shadow_' + word.id, text: '对啦！这是' + word.zh, lang: 'zh', gap: 200 },
          { key: 'w_' + word.id + '_en', text: word.en, lang: 'en' }
        ], 'shadow', 3200, 160, function () {
          self.index += 1;
          if (self.index >= self.rounds.length) self.finish();
          else self.render();
        });
      } else {
        this.firstTry = false;
        Sound.sfx('wrong');
        Sound.Speech.say([{ key: 's_zai_zhao', text: '再找找看', lang: 'zh' }]);
        btn.classList.remove('is-wrong');
        reflow(btn);
        btn.classList.add('is-wrong');
        addTimer('shadow', function () { btn.classList.remove('is-wrong'); }, 520);
      }
    },

    finish: function () {
      this.locked = true;
      this.q = null;
      $('#sh-stage').hidden = true;
      updateDots($('#sh-dots'), this.index, true);
      showDone('sh', {
        emoji: '🏆',
        title: '太棒了！',
        score: this.score,
        total: this.rounds.length,
        sub: '你一次答对了 ' + this.score + ' / ' + this.rounds.length + ' 题'
      });
      Sound.sfx('win');
      Sound.Speech.say([Sound.Speech.scorePart(this.score)]);
    }
  };

  /* ==========================================================================
   * 3. 听音模仿 · Music Box Simon
   * ========================================================================== */
  var SIMON_KEYS = [
    { note: 'C4', sol: 'do',  c: '#FFE1D8', s: '#FF8E77', e: '#E06A55', pc: 'A' },
    { note: 'D4', sol: 're',  c: '#FFEBD0', s: '#FFAE5C', e: '#DE8A3A', pc: 'S' },
    { note: 'E4', sol: 'mi',  c: '#FFF5C7', s: '#FFD25A', e: '#DEB03E', pc: 'D' },
    { note: 'F4', sol: 'fa',  c: '#DDF4E2', s: '#7FD9A4', e: '#55B680', pc: 'F' },
    { note: 'G4', sol: 'sol', c: '#D6F3EF', s: '#5ED6CB', e: '#3AB3A8', pc: 'G' },
    { note: 'A4', sol: 'la',  c: '#D9EBFF', s: '#72B4FF', e: '#4A8FDB', pc: 'H' }
  ];
  var SIMON_PC = { KeyA: 'C4', KeyS: 'D4', KeyD: 'E4', KeyF: 'F4', KeyG: 'G4', KeyH: 'A4' };

  var Simon = {
    MAX_ROUNDS: 5,
    STEP_MS: 580,   // 两个音之间的间隔
    LIT_MS: 360,    // 每个音点亮时长
    LEAD_MS: 520,   // 起播前留白
    seq: [],
    round: 1,
    inputIdx: 0,
    phase: 'idle',  // idle | listen | input | success | wait | done
    built: false,

    enter: function () {
      this.build();
      this.newGame();
    },
    leave: function () {
      clearTimers('simon');
      this.phase = 'idle';
      this.clearVisual();
    },

    build: function () {
      if (this.built) return;
      var box = $('#si-keys');
      box.innerHTML = '';
      var self = this;
      SIMON_KEYS.forEach(function (k) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'simon-key';
        btn.dataset.note = k.note;
        btn.style.setProperty('--kc', k.c);
        btn.style.setProperty('--ks', k.s);
        btn.style.setProperty('--ke', k.e);
        btn.setAttribute('aria-label', k.sol + '，' + k.note);

        var sol = document.createElement('span');
        sol.className = 'simon-key__sol';
        sol.textContent = k.sol;
        var pc = document.createElement('span');
        pc.className = 'simon-key__pc';
        pc.textContent = k.pc;
        btn.appendChild(sol);
        btn.appendChild(pc);

        btn.addEventListener('pointerdown', function (e) {
          if (e.button > 0) return;   // 忽略鼠标右键 / 中键
          e.preventDefault();
          self.onKey(k.note, btn);
        });
        // 键盘 Tab 聚焦后按回车 / 空格（click 的 detail 为 0）
        btn.addEventListener('click', function (e) {
          if (e.detail === 0) self.onKey(k.note, btn);
        });
        box.appendChild(btn);
      });
      this.built = true;
    },

    keyEl: function (note) {
      return $('#si-keys .simon-key[data-note="' + note + '"]');
    },

    randNote: function () {
      return SIMON_KEYS[Math.floor(Math.random() * SIMON_KEYS.length)].note;
    },

    newGame: function () {
      clearTimers('simon');
      this.clearVisual();
      this.round = 1;
      this.seq = [this.randNote(), this.randNote()];
      this.inputIdx = 0;
      this.phase = 'idle';
      $('#si-done').hidden = true;
      $('#si-keys').hidden = false;
      $('#si-replay').hidden = false;
      this.updateHead();
      var self = this;
      addTimer('simon', function () { self.playSeq(); }, 420);
    },

    updateHead: function () {
      $('#si-round').textContent = String(this.round);
      $('#si-len').textContent = String(this.seq.length);
    },

    setStatus: function (text) {
      $('#si-status').textContent = text;
    },

    clearVisual: function () {
      $$('#si-keys .simon-key').forEach(function (el) {
        el.classList.remove('is-lit', 'is-down', 'is-wrong');
      });
    },

    /* 依次弹出一串音并点亮琴键，播完进入「轮到你」 */
    playSeq: function () {
      clearTimers('simon');
      Sound.Speech.cancel();   // 重播时掐掉上一句提示语，避免和旋律叠在一起
      this.clearVisual();
      this.phase = 'listen';
      this.inputIdx = 0;
      this.setStatus('仔细听……');
      var self = this;
      var step = this.STEP_MS;
      var lead = this.LEAD_MS;

      this.seq.forEach(function (note, i) {
        addTimer('simon', function () {
          self.lightKey(note, self.LIT_MS);
          Sound.playTone(Sound.noteToFreq(note), { timbre: 'musicbox', gain: 0.26, when: Sound.now() + i * 0.001 + 0.02 });
        }, lead + i * step);
      });

      var endAt = lead + (this.seq.length - 1) * step + this.LIT_MS + 160;
      addTimer('simon', function () {
        if (self.phase !== 'listen') return;
        self.phase = 'input';
        self.inputIdx = 0;
        self.setStatus('轮到你啦！照着按一遍');
        Sound.Speech.say([{ key: 's_gai_ni_la', text: '该你啦', lang: 'zh' }]);
      }, endAt);
    },

    lightKey: function (note, ms) {
      var el = this.keyEl(note);
      if (!el) return;
      el.classList.add('is-lit');
      addTimer('simon', function () { el.classList.remove('is-lit'); }, ms);
    },

    onKey: function (note, el) {
      if (this.phase !== 'input' || !el) return;
      Sound.unlock();
      Sound.playTone(Sound.noteToFreq(note), { timbre: 'musicbox', gain: 0.26 });
      el.classList.add('is-down');
      var self = this;
      addTimer('simon', function () { el.classList.remove('is-down'); }, 170);

      if (note === this.seq[this.inputIdx]) {
        this.inputIdx += 1;
        if (this.inputIdx >= this.seq.length) {
          // 本关通过
          this.phase = 'success';
          this.setStatus('答对啦！');
          Sound.sfx('correct');
          Sound.Speech.say([{ key: 's_da_dui_la', text: '答对啦！', lang: 'zh' }]);
          burstIn($('#si-confetti'), el, 10);
          if (this.round >= this.MAX_ROUNDS) {
            addTimer('simon', function () { self.finish(); }, 1000);
          } else {
            addTimer('simon', function () {
              self.round += 1;
              self.seq.push(self.randNote());   // 在上一关基础上追加一个音
              self.updateHead();
              self.setStatus('准备好，听下一串……');
              addTimer('simon', function () { self.playSeq(); }, 420);
            }, 1150);
          }
        }
      } else {
        // 按错：不结束、不降关，温柔提示并重播这一串
        this.phase = 'wait';
        Sound.sfx('wrong');
        this.setStatus('没关系，再听一遍');
        el.classList.remove('is-wrong');
        reflow(el);
        el.classList.add('is-wrong');
        // 等「没关系，再听一遍」说完再自动重播这一串，避免语音和旋律互相盖
        addTimer('simon', function () { el.classList.remove('is-wrong'); }, 1650);
        afterSpeech([{ key: 's_mei_guanxi', text: '没关系，再听一遍', lang: 'zh' }], 'simon', 3800, 180, function () {
          if (self.phase === 'wait') self.playSeq();
        });
      }
    },

    replay: function () {
      if (this.phase === 'input' || this.phase === 'wait') {
        Sound.unlock();
        Sound.sfx('pop');
        this.playSeq();
      }
    },

    finish: function () {
      this.phase = 'done';
      this.clearVisual();
      $('#si-keys').hidden = true;
      $('#si-replay').hidden = true;
      this.setStatus('');
      $('#si-score').textContent = '你闯过了全部 ' + this.MAX_ROUNDS + ' 关，是小音乐家啦！';
      $('#si-done').hidden = false;
      Sound.sfx('win');
      Sound.Speech.say([{ key: 's_guan', text: '太棒了，你闯过了全部' + this.MAX_ROUNDS + '关！', lang: 'zh' }]);
    }
  };

  /* ==========================================================================
   * 4. 数一数 · Counting
   * ========================================================================== */
  var Count = {
    TOTAL: 6,
    rounds: [],
    index: 0,
    score: 0,
    round: null,
    firstTry: true,
    locked: false,
    counted: 0,

    enter: function () { this.start(); },
    leave: function () {
      clearTimers('count');
      this.locked = true;
      this.round = null;
    },

    start: function () {
      clearTimers('count');
      var pool = LB.WORDS.filter(function (w) { return !COUNT_SKIP[w.id]; });
      var words = shuffle(pool).slice(0, this.TOTAL);
      this.rounds = [];
      for (var i = 0; i < this.TOTAL; i++) {
        // 难度递进：前 2 题 1–4，中间 2 题 2–7，最后 2 题 4–10
        var range = i < 2 ? [1, 4] : (i < 4 ? [2, 7] : [4, 10]);
        var n = range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));
        var opts = [n];
        var cand = shuffle([n - 2, n - 1, n + 1, n + 2, n - 3, n + 3]).filter(function (x) {
          return x >= 1 && x <= 10;
        });
        for (var k = 0; k < cand.length && opts.length < 3; k++) {
          if (opts.indexOf(cand[k]) < 0) opts.push(cand[k]);
        }
        this.rounds.push({ word: words[i], n: n, opts: shuffle(opts) });
      }
      this.index = 0;
      this.score = 0;
      this.locked = false;
      $('#ct-total').textContent = String(this.TOTAL);
      $('#ct-done').hidden = true;
      $('#ct-stage').hidden = false;
      buildDots($('#ct-dots'), this.TOTAL);
      this.render();
    },

    render: function () {
      clearTimers('count');
      var r = this.rounds[this.index];
      this.round = r;
      this.locked = false;
      this.firstTry = true;
      this.counted = 0;

      $('#ct-qi').textContent = String(this.index + 1);
      updateDots($('#ct-dots'), this.index, false);
      $('#ct-prompt').textContent = '数一数，有几个' + r.word.zh + '？';

      var fruits = $('#ct-fruits');
      fruits.innerHTML = '';
      var self = this;
      for (var i = 0; i < r.n; i++) {
        var s = document.createElement('button');
        s.type = 'button';
        s.className = 'count-fruit';
        s.setAttribute('aria-label', r.word.zh + ' ' + (i + 1));
        s.textContent = r.word.emoji;
        s.style.setProperty('--rot', Math.round(Math.random() * 16 - 8) + 'deg');
        s.style.setProperty('--dy', Math.round(Math.random() * 10 - 5) + 'px');
        s.addEventListener('click', function () { self.tapFruit(this); });
        fruits.appendChild(s);
      }

      var opts = $('#ct-opts');
      opts.innerHTML = '';
      opts.classList.remove('has-result');
      r.opts.forEach(function (num) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'count-opt';
        btn.dataset.num = String(num);
        btn.setAttribute('aria-label', String(num));
        var b = document.createElement('span');
        b.className = 'count-opt__num';
        b.textContent = String(num);
        var pips = document.createElement('span');
        pips.className = 'count-opt__pips';
        pips.setAttribute('aria-hidden', 'true');
        for (var k = 0; k < num; k++) pips.appendChild(document.createElement('i'));
        btn.appendChild(b);
        btn.appendChild(pips);
        btn.addEventListener('click', function () { self.onPick(num, btn); });
        opts.appendChild(btn);
      });

      addTimer('count', function () { self.speakPrompt(); }, 240);
    },

    speakPrompt: function () {
      if (!this.round) return;
      Sound.Speech.say([
        { key: 'q_count_' + this.round.word.id, text: '数一数，有几个' + this.round.word.zh + '？', lang: 'zh' }
      ]);
    },

    /* 点水果：跳一下 + 响一个逐级升高的音，帮孩子边点边数 */
    tapFruit: function (el) {
      Sound.unlock();
      if (!this.round || this.locked) return;
      if (el.classList.contains('is-counted')) return;
      el.classList.add('is-counted');
      this.counted += 1;
      var freq = Sound.noteToFreq('C4') * Math.pow(2, (this.counted - 1) / 12);
      Sound.playTone(freq, { timbre: 'musicbox', gain: 0.2, stretch: 0.55 });
    },

    onPick: function (num, btn) {
      Sound.unlock();
      if (this.locked || !this.round) return;
      var r = this.round;
      var self = this;
      // 先清掉本题未触发的定时器（含 240ms 自动读题），并收掉上一轮的错误红边
      clearTimers('count');
      $$('#ct-opts .is-wrong').forEach(function (b) { b.classList.remove('is-wrong'); });

      if (num === r.n) {
        this.locked = true;
        if (this.firstTry) this.score += 1;
        btn.classList.add('is-correct');
        $('#ct-opts').classList.add('has-result');

        // 所有水果排队跳一遍
        $$('#ct-fruits .count-fruit').forEach(function (f, i) {
          f.style.animationDelay = (i * 70) + 'ms';
          f.classList.remove('is-counted');
          reflow(f);
          f.classList.add('is-counted');
        });

        Sound.sfx('correct');
        addTimer('count', function () { Sound.sfx('sparkle'); }, 150);
        burstIn($('#ct-confetti'), btn, 12);
        updateDots($('#ct-dots'), this.index, true);
        // 等「对啦！五个苹果 five apples」整段读完再进下一题（兜底 4.2s）
        afterSpeech([
          { key: 's_dui_la', text: '对啦！', lang: 'zh', gap: 180 },
          { key: 'n_zh_' + r.n, text: COUNT_ZH[r.n], lang: 'zh', gap: 140 },
          { key: 'w_' + r.word.id + '_zh', text: r.word.zh, lang: 'zh', gap: 280 },
          { key: 'n_en_' + r.n, text: COUNT_EN[r.n], lang: 'en', gap: 140 },
          { key: 'w_' + r.word.id + '_en_pl', text: pluralEn(r.word.en), lang: 'en' }
        ], 'count', 4200, 160, function () {
          self.index += 1;
          if (self.index >= self.rounds.length) self.finish();
          else self.render();
        });
      } else {
        this.firstTry = false;
        Sound.sfx('wrong');
        Sound.Speech.say([{ key: 's_zai_shu', text: '再数一数吧', lang: 'zh' }]);
        btn.classList.remove('is-wrong');
        reflow(btn);
        btn.classList.add('is-wrong');
        addTimer('count', function () { btn.classList.remove('is-wrong'); }, 520);
      }
    },

    finish: function () {
      this.locked = true;
      this.round = null;
      $('#ct-stage').hidden = true;
      updateDots($('#ct-dots'), this.index, true);
      showDone('ct', {
        emoji: '🏆',
        title: '太棒了！',
        score: this.score,
        total: this.rounds.length,
        sub: '你一次答对了 ' + this.score + ' / ' + this.rounds.length + ' 题'
      });
      Sound.sfx('win');
      Sound.Speech.say([Sound.Speech.scorePart(this.score)]);
    }
  };

  /* ==========================================================================
   * 5. 听音辨乐器 · Guess the Timbre
   * ========================================================================== */
  var TIMBRE_META = {
    musicbox: { name: '八音盒' },
    piano: { name: '小钢琴' },
    xylophone: { name: '木琴' }
  };

  /* 从儿歌里随机截 4 个连续的音当小乐句 */
  function makeMotif() {
    var song = LB.SONGS[Math.floor(Math.random() * LB.SONGS.length)];
    var notes = song.notes;
    var len = 4;
    var start = Math.floor(Math.random() * Math.max(1, notes.length - len));
    var out = [];
    for (var i = 0; i < len; i++) out.push(notes[(start + i) % notes.length][0]);
    return out;
  }

  var Timbre = {
    TOTAL: 6,
    rounds: [],
    index: 0,
    score: 0,
    round: null,
    firstTry: true,
    locked: false,

    enter: function () { this.start(); },
    leave: function () {
      clearTimers('timbre');
      this.locked = true;
      this.round = null;
      Sound.stopChannel('timbre');
      var p = $('#tb-play');
      if (p) p.classList.remove('is-playing');
    },

    start: function () {
      clearTimers('timbre');
      // 三种音色各出 2 题，打乱；避免连续 3 题同一种
      var ids = shuffle(['musicbox', 'musicbox', 'piano', 'piano', 'xylophone', 'xylophone']);
      for (var i = 2; i < ids.length; i++) {
        if (ids[i] === ids[i - 1] && ids[i] === ids[i - 2]) {
          for (var j = i + 1; j < ids.length; j++) {
            if (ids[j] !== ids[i]) {
              var tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
              break;
            }
          }
        }
      }
      this.rounds = ids.map(function (id) { return { timbre: id, motif: makeMotif() }; });
      this.index = 0;
      this.score = 0;
      this.locked = false;
      $('#tb-total').textContent = String(this.TOTAL);
      $('#tb-done').hidden = true;
      $('#tb-stage').hidden = false;
      buildDots($('#tb-dots'), this.TOTAL);
      this.render();
    },

    render: function () {
      clearTimers('timbre');
      Sound.stopChannel('timbre');
      var r = this.rounds[this.index];
      this.round = r;
      this.locked = false;
      this.firstTry = true;
      $('#tb-qi').textContent = String(this.index + 1);
      updateDots($('#tb-dots'), this.index, false);
      $('#tb-opts').classList.remove('has-result');
      $('#tb-play').classList.remove('is-playing');
      $$('#tb-opts .timbre-opt').forEach(function (b) { b.classList.remove('is-correct', 'is-wrong'); });
      var self = this;
      addTimer('timbre', function () { self.playRound(); }, 340);
    },

    playRound: function () {
      var r = this.round;
      if (!r || this.locked) return;
      Sound.unlock();
      // 重播前先停掉上一遍旋律、清掉旧的定时器（含自动重播 / 播放态复位）
      clearTimers('timbre');
      Sound.stopChannel('timbre');
      Sound.Speech.cancel();
      var beatSec = 0.36;
      var base = Sound.now() + 0.12;
      var t = base;
      r.motif.forEach(function (note) {
        Sound.playTone(Sound.noteToFreq(note), { timbre: r.timbre, when: t, gain: 0.26, channel: 'timbre' });
        t += beatSec;
      });
      var durMs = (t - Sound.now()) * 1000 + 150;
      var player = $('#tb-play');
      player.classList.add('is-playing');
      addTimer('timbre', function () { player.classList.remove('is-playing'); }, durMs);
    },

    onPick: function (timbre, btn) {
      Sound.unlock();
      if (this.locked || !this.round) return;
      var r = this.round;
      var self = this;
      // 先停掉还在响的旋律、清掉待触发的自动重播 / 播放态定时器，并清掉旧红边
      clearTimers('timbre');
      Sound.stopChannel('timbre');
      this.attempt = (this.attempt || 0) + 1;
      var attempt = this.attempt;
      $('#tb-play').classList.remove('is-playing');
      $$('#tb-opts .is-wrong').forEach(function (b) { b.classList.remove('is-wrong'); });

      if (timbre === r.timbre) {
        this.locked = true;
        if (this.firstTry) this.score += 1;
        btn.classList.add('is-correct');
        $('#tb-opts').classList.add('has-result');
        Sound.sfx('correct');
        addTimer('timbre', function () { Sound.sfx('sparkle'); }, 150);
        burstIn($('#tb-confetti'), btn, 10);
        updateDots($('#tb-dots'), this.index, true);

        // 先念「对啦！这是…」，念完用正确音色弹上扬小乐句，再进下一题
        afterSpeech([{ key: 'ok_timbre_' + r.timbre, text: '对啦！这是' + TIMBRE_META[r.timbre].name, lang: 'zh' }], 'timbre', 3400, 200, function () {
          var up = r.timbre === 'xylophone' ? ['C5', 'E5', 'G5'] : ['C5', 'E5', 'G5', 'C6'];
          var t = Sound.now() + 0.06;
          up.forEach(function (n) {
            Sound.playTone(Sound.noteToFreq(n), { timbre: r.timbre, when: t, gain: 0.24, channel: 'timbre' });
            t += 0.11;
          });
          addTimer('timbre', function () {
            self.index += 1;
            if (self.index >= self.rounds.length) self.finish();
            else self.render();
          }, 760);
        });
      } else {
        this.firstTry = false;
        Sound.sfx('wrong');
        btn.classList.remove('is-wrong');
        reflow(btn);
        btn.classList.add('is-wrong');
        addTimer('timbre', function () { btn.classList.remove('is-wrong'); }, 520);
        // 答错：先说完「再听一听…」，说完再自动重播一次（期间手动点重播会作废本次等待）
        afterSpeech([{ key: 's_zai_ting', text: '再听一听，这是哪种乐器呀？', lang: 'zh' }], 'timbre', 4200, 180, function () {
          if (self.locked || self.round !== r || self.attempt !== attempt) return;
          self.playRound();
        });
      }
    },

    finish: function () {
      this.locked = true;
      this.round = null;
      $('#tb-play').classList.remove('is-playing');
      $('#tb-stage').hidden = true;
      updateDots($('#tb-dots'), this.index, true);
      showDone('tb', {
        emoji: '🏆',
        title: '太棒了！',
        score: this.score,
        total: this.rounds.length,
        sub: '你一次答对了 ' + this.score + ' / ' + this.rounds.length + ' 题'
      });
      Sound.sfx('win');
      Sound.Speech.say([Sound.Speech.scorePart(this.score)]);
    }
  };

  /* ==========================================================================
   * 事件绑定与对外出口
   * ========================================================================== */
  var GAMES = { memory: Memory, shadow: Shadow, simon: Simon, count: Count, timbre: Timbre };

  function bind() {
    // 翻翻乐
    $('#mem-restart').addEventListener('click', function () {
      Sound.unlock(); Sound.sfx('pop'); Memory.newGame();
    });
    $('#mem-again').addEventListener('click', function () {
      Sound.unlock(); Sound.sfx('pop'); Memory.newGame();
    });

    // 找影子
    $('#sh-repeat').addEventListener('click', function () {
      Sound.unlock();
      if (active !== 'shadow' || !Shadow.q || Shadow.locked) return;
      Sound.sfx('pop');
      Shadow.speakQuestion();
    });
    $('#sh-again').addEventListener('click', function () {
      Sound.unlock(); Sound.sfx('pop'); Shadow.start();
    });

    // 听音模仿
    $('#si-replay').addEventListener('click', function () {
      if (active !== 'simon') return;
      Simon.replay();
    });
    $('#si-again').addEventListener('click', function () {
      Sound.unlock(); Sound.sfx('pop');
      if (active === 'simon') Simon.newGame();
    });

    // 数一数
    $('#ct-repeat').addEventListener('click', function () {
      Sound.unlock();
      if (active !== 'count' || !Count.round || Count.locked) return;
      Sound.sfx('pop');
      Count.speakPrompt();
    });
    $('#ct-again').addEventListener('click', function () {
      Sound.unlock(); Sound.sfx('pop'); Count.start();
    });

    // 听音辨乐器
    $('#tb-play').addEventListener('click', function () {
      if (active !== 'timbre') return;
      Sound.unlock();
      if (!Timbre.round || Timbre.locked) return;
      Timbre.playRound();
    });
    $$('#tb-opts .timbre-opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (active !== 'timbre') return;
        Timbre.onPick(btn.getAttribute('data-timbre'), btn);
      });
    });
    $('#tb-again').addEventListener('click', function () {
      Sound.unlock(); Sound.sfx('pop'); Timbre.start();
    });

    // 电脑键盘玩「听音模仿」：A S D F G H 对应 do re mi fa sol la
    window.addEventListener('keydown', function (e) {
      if (active !== 'simon') return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      var note = SIMON_PC[e.code];
      if (!note || Simon.phase !== 'input') return;
      var el = Simon.keyEl(note);
      Simon.onKey(note, el);
      if (el) el.classList.add('is-down');
    });
    window.addEventListener('keyup', function (e) {
      if (active !== 'simon') return;
      var note = SIMON_PC[e.code];
      if (!note) return;
      var el = Simon.keyEl(note);
      if (el) el.classList.remove('is-down');
    });
    window.addEventListener('blur', function () {
      $$('#si-keys .simon-key').forEach(function (el) { el.classList.remove('is-down'); });
    });
  }

  LB.Games = {
    enter: function (name) {
      active = name;
      session += 1;
      var g = GAMES[name];
      if (g && g.enter) g.enter();
    },
    leave: function (name) {
      var g = GAMES[name];
      if (g && g.leave) g.leave();
      if (active === name) active = null;
      session += 1;
    },
    /* 调试/自动化走查用的只读句柄（不参与界面） */
    _debug: GAMES
  };

  bind();
})();
