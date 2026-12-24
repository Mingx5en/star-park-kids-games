/* ==========================================================================
 * 小盒子 · 应用逻辑
 * 路由：#/home  #/cards/<分类>  #/quiz/<分类>  #/music
 *       #/memory #/shadow #/simon #/count #/timbre（由 js/games.js 承接）
 * 结构：状态 → 路由渲染 → 首页（最近在玩 + 领域网格）/ 识图卡片 / 找一找 / 八音盒
 * ========================================================================== */
(function () {
  'use strict';

  var LB = window.LB;
  var Sound = LB.Sound;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* 单词卡 8 色板：[亮色, 深一档]（与 docs/UI-DESIGN.md §2.1 一致） */
  var PALETTE = [
    ['#FFE3D6', '#FFB79E'],
    ['#FFF0C4', '#FFD06B'],
    ['#DDF4E4', '#8FD9AE'],
    ['#DCEEFF', '#94C8FF'],
    ['#EBE2FF', '#B9A1F5'],
    ['#FFE0EC', '#FFA6C4'],
    ['#D6F4F1', '#86DDD4'],
    ['#FFF6CF', '#EBD584']
  ];

  /* 白键：音名 / 唱名 / 浅色面 / 饱和面 / 底部厚边 */
  var WHITE_KEYS = [
    { note: 'C4', sol: 'do',  c: '#FFE1D8', s: '#FF8E77', e: '#E06A55' },
    { note: 'D4', sol: 're',  c: '#FFEBD0', s: '#FFAE5C', e: '#DE8A3A' },
    { note: 'E4', sol: 'mi',  c: '#FFF5C7', s: '#FFD25A', e: '#DEB03E' },
    { note: 'F4', sol: 'fa',  c: '#DDF4E2', s: '#7FD9A4', e: '#55B680' },
    { note: 'G4', sol: 'sol', c: '#D6F3EF', s: '#5ED6CB', e: '#3AB3A8' },
    { note: 'A4', sol: 'la',  c: '#D9EBFF', s: '#72B4FF', e: '#4A8FDB' },
    { note: 'B4', sol: 'si',  c: '#E8E0FF', s: '#A98CF5', e: '#8365D6' },
    { note: 'C5', sol: 'do',  c: '#FFE0EC', s: '#FF85AE', e: '#DB5C88' }
  ];

  /* 黑键：上压在 after（左侧白键索引）与 after+1 之间 */
  var BLACK_KEYS = [
    { note: 'C#4', after: 0 },
    { note: 'D#4', after: 1 },
    { note: 'F#4', after: 3 },
    { note: 'G#4', after: 4 },
    { note: 'A#4', after: 5 }
  ];

  /* 电脑键盘映射：A S D F G H J K → do re mi fa sol la si 高do；W E T Y U → 黑键 */
  var CODE_TO_NOTE = {
    KeyA: 'C4', KeyS: 'D4', KeyD: 'E4', KeyF: 'F4', KeyG: 'G4', KeyH: 'A4', KeyJ: 'B4', KeyK: 'C5',
    KeyW: 'C#4', KeyE: 'D#4', KeyT: 'F#4', KeyY: 'G#4', KeyU: 'A#4'
  };

  var QUIZ_LEN = 6;

  /* ------------------------------ 本地存储（静音 / 上次分类 / 音色） ------------------------------ */
  var store = {
    get: function (key, fallback) {
      try {
        var raw = window.localStorage.getItem('lb.' + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, val) {
      try { window.localStorage.setItem('lb.' + key, JSON.stringify(val)); } catch (e) {}
    }
  };

  var state = {
    screen: 'home',
    category: 'fruit',
    timbre: 'musicbox',
    muted: false
  };

  /* ------------------------------ 工具函数 ------------------------------ */
  function isValidCat(cat) {
    return LB.CATEGORIES.some(function (c) { return c.id === cat; });
  }
  function wordsOf(cat) {
    return LB.WORDS.filter(function (w) { return w.cat === cat; });
  }
  function colorOf(word) {
    var list = wordsOf(word.cat);
    var idx = 0;
    for (var i = 0; i < list.length; i++) { if (list[i].id === word.id) { idx = i; break; } }
    var p = PALETTE[idx % PALETTE.length];
    return { c: p[0], cs: p[1] };
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function reflow(el) { void el.offsetWidth; }

  /* ------------------------------ Toast ------------------------------ */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 3000);
  }

  /* 没有可用语音时只提示一次 */
  var voiceWarned = false;
  function warnIfNoVoice() {
    if (voiceWarned) return;
    if (!Sound.Speech.supported()) {
      voiceWarned = true;
      toast('这个浏览器不支持朗读，换个浏览器试试吧');
      return;
    }
    // 某些浏览器 voices 是异步加载的，稍等一下再判断
    setTimeout(function () {
      if (voiceWarned) return;
      if (!Sound.Speech.hasZh()) {
        voiceWarned = true;
        toast('没找到中文语音，建议用 Edge 或 Safari 打开');
      }
    }, 450);
  }

  /* ==========================================================================
   * 路由
   * ========================================================================== */
  function parseRoute() {
    var raw = String(window.location.hash || '').replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean);
    if (parts[0] === 'cards') {
      return { screen: 'cards', cat: isValidCat(parts[1]) ? parts[1] : state.category };
    }
    if (parts[0] === 'quiz') {
      return { screen: 'quiz', cat: isValidCat(parts[1]) ? parts[1] : state.category };
    }
    if (parts[0] === 'music') {
      return { screen: 'music' };
    }
    if (GAME_SCREENS.indexOf(parts[0]) >= 0) {
      return { screen: parts[0] };
    }
    return { screen: 'home' };
  }

  function go(hash) {
    if (window.location.hash === hash) {
      renderRoute();
    } else {
      window.location.hash = hash;
    }
  }

  function back() {
    if (state.screen === 'quiz') {
      go('#/cards/' + state.category);
    } else if (state.screen !== 'home') {
      go('#/home');
    }
  }

  var TITLES = {
    home: '小盒子', cards: '识图卡片', quiz: '找一找', music: '八音盒',
    memory: '翻翻乐', shadow: '找影子', simon: '听音模仿', count: '数一数', timbre: '听音辨乐器'
  };
  /* 由 js/games.js 承接的五个新游戏页面 */
  var GAME_SCREENS = ['memory', 'shadow', 'simon', 'count', 'timbre'];
  /* 页面 → 首页目录里的游戏 id（用于记录「最近在玩」） */
  var RECENT_IDS = {
    cards: 'cards', quiz: 'quiz', music: 'music',
    memory: 'memory', shadow: 'shadow', simon: 'simon', count: 'count', timbre: 'timbre'
  };

  function recordRecent(gameId) {
    var list = store.get('recent', []);
    if (!Array.isArray(list)) list = [];
    list = list.filter(function (x) { return x !== gameId; });
    list.unshift(gameId);
    store.set('recent', list.slice(0, 6));
  }

  function homeGames() {
    var flat = [];
    if (!LB.HOME || !LB.HOME.domains) return flat;
    LB.HOME.domains.forEach(function (d) {
      d.games.forEach(function (g) { flat.push(g); });
    });
    return flat;
  }

  function gameHash(g) {
    if (g.route === 'cards') return '#/cards/' + state.category;
    if (g.route === 'quiz') return '#/quiz/' + state.category;
    return g.hash || '#/home';
  }

  /* 首页：最近在玩（最多 2 个横排快捷卡）+ 全部游戏（按领域分组的图标网格） */
  function renderHome() {
    var flat = homeGames();
    var byId = {};
    flat.forEach(function (g) { byId[g.id] = g; });

    var recent = store.get('recent', []);
    if (!Array.isArray(recent)) recent = [];
    var seen = {};
    recent = recent.filter(function (id) {
      if (!byId[id] || seen[id]) return false;
      seen[id] = true;
      return true;
    });
    if (!recent.length) recent = ['cards', 'music'];
    var picks = recent.slice(0, 2);

    var recentBox = $('#home-recent');
    recentBox.innerHTML = '';
    picks.forEach(function (id) {
      var g = byId[id];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'game-card game-card--recent tint-' + g.tint;
      btn.setAttribute('data-go', gameHash(g));
      btn.setAttribute('data-game', g.id);
      btn.setAttribute('aria-label', g.name + '，' + g.en);

      var art = document.createElement('span');
      art.className = 'game-card__art';
      art.setAttribute('aria-hidden', 'true');
      var em = document.createElement('span');
      em.className = 'recent-emoji';
      em.textContent = g.icon;
      art.appendChild(em);

      var meta = document.createElement('span');
      meta.className = 'game-card__meta';
      var nm = document.createElement('span');
      nm.className = 'game-card__name';
      nm.textContent = g.name;
      var en = document.createElement('span');
      en.className = 'game-card__en';
      en.textContent = g.en + ' · ' + g.desc;
      meta.appendChild(nm);
      meta.appendChild(en);

      var goEl = document.createElement('span');
      goEl.className = 'game-card__go';
      goEl.setAttribute('aria-hidden', 'true');
      goEl.textContent = '→';

      btn.appendChild(art);
      btn.appendChild(meta);
      btn.appendChild(goEl);
      recentBox.appendChild(btn);
    });

    var total = $('#home-total');
    if (total) total.textContent = '共 ' + flat.length + ' 个 · 按领域分组';

    var domainsBox = $('#home-domains');
    domainsBox.innerHTML = '';
    LB.HOME.domains.forEach(function (d) {
      var block = document.createElement('div');
      block.className = 'domain-block';

      var head = document.createElement('div');
      head.className = 'domain-head';
      var ico = document.createElement('span');
      ico.className = 'domain-head__ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = d.icon;
      var nm = document.createElement('span');
      nm.className = 'domain-head__name';
      nm.textContent = d.zh;
      var cnt = document.createElement('span');
      cnt.className = 'domain-head__cnt';
      cnt.textContent = d.games.length + ' 个游戏';
      head.appendChild(ico);
      head.appendChild(nm);
      head.appendChild(cnt);

      var grid = document.createElement('div');
      grid.className = 'mini-games';
      d.games.forEach(function (g) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mini-game tint-' + g.tint;
        btn.setAttribute('data-go', gameHash(g));
        btn.setAttribute('data-game', g.id);
        btn.setAttribute('aria-label', g.name + '，' + g.desc);
        var ic = document.createElement('span');
        ic.className = 'mini-game__ico';
        ic.setAttribute('aria-hidden', 'true');
        ic.textContent = g.icon;
        var tx = document.createElement('span');
        tx.className = 'mini-game__text';
        var n = document.createElement('span');
        n.className = 'mini-game__name';
        n.textContent = g.name;
        var ds = document.createElement('span');
        ds.className = 'mini-game__desc';
        ds.textContent = g.desc;
        tx.appendChild(n);
        tx.appendChild(ds);
        btn.appendChild(ic);
        btn.appendChild(tx);
        grid.appendChild(btn);
      });

      block.appendChild(head);
      block.appendChild(grid);
      domainsBox.appendChild(block);
    });
  }

  function renderRoute() {
    var r = parseRoute();
    var prev = state.screen;

    // 离开页面时的清理
    if (prev === 'quiz' && r.screen !== 'quiz') {
      clearQuizTimers();
    }
    if (prev === 'music' && r.screen !== 'music') {
      stopSong();
    }
    if (GAME_SCREENS.indexOf(prev) >= 0) {
      if (LB.Games) LB.Games.leave(prev);
    }
    if (prev !== r.screen) {
      Sound.Speech.cancel();
    }
    if (r.screen === 'cards' && prev === 'cards') {
      // 同页切分类：停掉旧朗读与高亮
      Sound.Speech.cancel();
    }

    state.screen = r.screen;
    if (r.cat) state.category = r.cat;

    $$('.screen').forEach(function (s) { s.classList.remove('is-active'); });
    $('#page-title').textContent = TITLES[r.screen] || '小盒子';
    $('#btn-back').classList.toggle('is-hidden', r.screen === 'home');

    if (r.screen === 'home') {
      renderHome();
    } else if (r.screen === 'cards') {
      renderCards();
    } else if (r.screen === 'quiz') {
      startQuiz();
    } else if (GAME_SCREENS.indexOf(r.screen) >= 0) {
      if (LB.Games) LB.Games.enter(r.screen);
    }

    if (RECENT_IDS[r.screen]) recordRecent(RECENT_IDS[r.screen]);

    var target = $('#screen-' + r.screen);
    if (target) target.classList.add('is-active');
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  /* ==========================================================================
   * 页面二：识图卡片
   * ========================================================================== */
  var speakingEl = null;
  var speakingTimer = 0;

  function clearSpeaking() {
    if (speakingEl) {
      speakingEl.classList.remove('is-speaking');
      speakingEl = null;
    }
    clearTimeout(speakingTimer);
  }

  function onWordClick(word, btn) {
    Sound.unlock();
    Sound.sfx('tap');

    // 只让当前这张卡处于「朗读中」
    if (speakingEl && speakingEl !== btn) speakingEl.classList.remove('is-speaking');
    btn.classList.remove('is-speaking');
    reflow(btn);
    btn.classList.add('is-speaking');
    speakingEl = btn;

    clearTimeout(speakingTimer);
    speakingTimer = setTimeout(function () {
      btn.classList.remove('is-speaking');
      if (speakingEl === btn) speakingEl = null;
    }, 1800);

    Sound.Speech.say([
      { key: 'w_' + word.id + '_zh', text: word.zh, lang: 'zh' },
      { key: 'w_' + word.id + '_en', text: word.en, lang: 'en' }
    ]);
    warnIfNoVoice();
  }

  function renderCards() {
    clearSpeaking();

    var cat = state.category;
    $$('.tab').forEach(function (tab) {
      var on = tab.getAttribute('data-cat') === cat;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
    });

    var grid = $('#cards-grid');
    grid.innerHTML = '';
    wordsOf(cat).forEach(function (word, i) {
      var col = colorOf(word);

      var cell = document.createElement('div');
      cell.className = 'card-cell';
      cell.style.setProperty('--i', Math.min(i, 8));

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'word-card';
      btn.dataset.id = word.id;
      btn.style.setProperty('--c', col.c);
      btn.style.setProperty('--cs', col.cs);
      btn.setAttribute('aria-label', word.zh + '，' + word.en);

      var emoji = document.createElement('span');
      emoji.className = 'word-card__emoji';
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = word.emoji;

      var zh = document.createElement('span');
      zh.className = 'word-card__zh';
      zh.textContent = word.zh;

      var en = document.createElement('span');
      en.className = 'word-card__en';
      en.appendChild(document.createTextNode(word.en));

      var spk = document.createElement('span');
      spk.className = 'word-card__spk';
      spk.setAttribute('aria-hidden', 'true');
      spk.textContent = '🔊';
      en.appendChild(spk);

      btn.appendChild(emoji);
      btn.appendChild(zh);
      btn.appendChild(en);

      btn.addEventListener('click', function () { onWordClick(word, btn); });

      cell.appendChild(btn);
      grid.appendChild(cell);
    });
  }

  /* ==========================================================================
   * 页面三：找一找（听音找图）
   * ========================================================================== */
  var quiz = {
    list: [],        // 每题 { target, options }
    index: 0,
    score: 0,        // 一次答对的题数
    firstTry: true,
    locked: false,   // 答对后锁住，等待进入下一题
    timers: [],
    gen: 0           // 局号：防止上一局的语音 onend 回调串到新一局
  };

  function clearQuizTimers() {
    quiz.timers.forEach(function (t) { clearTimeout(t); });
    quiz.timers = [];
  }

  function startQuiz() {
    var pool = wordsOf(state.category);
    var count = Math.min(QUIZ_LEN, pool.length);
    var targets = shuffle(pool).slice(0, count);

    quiz.list = targets.map(function (target) {
      var distractors = shuffle(pool.filter(function (w) { return w.id !== target.id; })).slice(0, 3);
      return { target: target, options: shuffle([target].concat(distractors)) };
    });
    quiz.index = 0;
    quiz.score = 0;
    quiz.firstTry = true;
    quiz.locked = false;
    quiz.gen += 1;
    clearQuizTimers();
    clearSpeaking();
    $('#screen-quiz').classList.remove('has-done');

    var dots = $('#quiz-dots');
    dots.innerHTML = '';
    for (var i = 0; i < count; i++) {
      var d = document.createElement('span');
      d.className = 'dot';
      dots.appendChild(d);
    }

    $('#quiz-total').textContent = count;
    $('#quiz-done').hidden = true;
    $('#quiz-stage').hidden = false;
    $('#quiz-bar').hidden = false;
    renderQuestion();
  }

  function updateDots() {
    var onStage = !$('#quiz-stage').hidden;
    $$('#quiz-dots .dot').forEach(function (d, i) {
      d.classList.toggle('is-done', i < quiz.index);
      d.classList.toggle('is-now', onStage && i === quiz.index);
    });
  }

  function speakQuestion(q) {
    Sound.Speech.say([
      { key: 'q_quiz_' + q.target.id, text: '找一找，' + q.target.zh + '在哪里呀？', lang: 'zh', gap: 220 },
      { key: 'w_' + q.target.id + '_en', text: q.target.en, lang: 'en' }
    ]);
    warnIfNoVoice();
  }

  function renderQuestion() {
    var q = quiz.list[quiz.index];
    quiz.locked = false;
    quiz.firstTry = true;

    $('#quiz-qi').textContent = quiz.index + 1;
    $('#quiz-prompt').textContent = '找一找：' + q.target.zh;
    updateDots();

    var box = $('#quiz-options');
    box.innerHTML = '';
    box.classList.remove('has-result');

    q.options.forEach(function (word) {
      var col = colorOf(word);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-card';
      btn.dataset.id = word.id;
      btn.style.setProperty('--c', col.c);
      btn.style.setProperty('--cs', col.cs);
      btn.setAttribute('aria-label', word.zh);

      var em = document.createElement('span');
      em.className = 'option-card__emoji';
      em.setAttribute('aria-hidden', 'true');
      em.textContent = word.emoji;

      var zh = document.createElement('span');
      zh.className = 'option-card__zh';
      zh.textContent = word.zh;

      btn.appendChild(em);
      btn.appendChild(zh);
      btn.addEventListener('click', function () { onOptionClick(word, btn, q); });
      box.appendChild(btn);
    });

    speakQuestion(q);
  }

  var CONFETTI = ['🎉', '⭐', '✨', '🌟', '💫', '🎊'];

  function burstConfetti(anchor) {
    var layer = $('#confetti-layer');
    if (!layer || !anchor) return;
    var base = layer.getBoundingClientRect();
    var rect = anchor.getBoundingClientRect();
    var cx = rect.left - base.left + rect.width / 2;
    var cy = rect.top - base.top + rect.height / 2;

    for (var i = 0; i < 14; i++) {
      (function (idx) {
        var p = document.createElement('span');
        p.className = 'confetti';
        p.textContent = CONFETTI[idx % CONFETTI.length];
        var angle = (Math.PI * 2 * idx) / 14 + (Math.random() - 0.5) * 0.5;
        var dist = 80 + Math.random() * 90;
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
        p.style.setProperty('--dy', (Math.sin(angle) * dist - 30) + 'px');
        p.style.setProperty('--rot', Math.round((Math.random() * 2 - 1) * 180) + 'deg');
        p.style.setProperty('--dur', Math.round(750 + Math.random() * 300) + 'ms');
        p.style.animationDelay = Math.round(Math.random() * 60) + 'ms';
        layer.appendChild(p);
        setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 1400);
      })(i);
    }
  }

  function onOptionClick(word, btn, q) {
    Sound.unlock();
    if (quiz.locked) return;

    if (word.id === q.target.id) {
      quiz.locked = true;
      if (quiz.firstTry) quiz.score += 1;

      btn.classList.remove('is-wrong');
      btn.classList.add('is-correct');
      $('#quiz-options').classList.add('has-result');
      $('#screen-quiz').classList.add('has-done');

      Sound.sfx('correct');
      Sound.sfx('sparkle');
      var gen = quiz.gen;
      var nextDone = false;
      function nextQuestion() {
        if (nextDone || state.screen !== 'quiz' || quiz.gen !== gen) return;
        nextDone = true;
        quiz.index += 1;
        if (quiz.index >= quiz.list.length) finishQuiz();
        else renderQuestion();
      }
      // 等「答对啦！+ 英文词」说完再进下一题（最多兜底 3.2s），不截断语音
      var answerStarted = Sound.Speech.say([
        {
          key: quiz.firstTry ? 's_da_dui_la' : 's_dui_la',
          text: quiz.firstTry ? '答对啦！' : '对啦！',
          lang: 'zh', gap: 160
        },
        { key: 'w_' + word.id + '_en', text: word.en, lang: 'en' }
      ], {
        onend: function () {
          if (state.screen !== 'quiz' || quiz.gen !== gen) return;
          quiz.timers.push(setTimeout(nextQuestion, 150));
        }
      });
      quiz.timers.push(setTimeout(nextQuestion, answerStarted ? 3200 : 1200));
      burstConfetti(btn);
      updateDots();
    } else {
      quiz.firstTry = false;
      Sound.sfx('wrong');
      Sound.Speech.say([{ key: 's_zai_zhao', text: '再找找看', lang: 'zh' }]);

      btn.classList.remove('is-wrong');
      reflow(btn);
      btn.classList.add('is-wrong');
      var wrongBtn = btn;
      quiz.timers.push(setTimeout(function () { wrongBtn.classList.remove('is-wrong'); }, 520));
    }
  }

  function finishQuiz() {
    quiz.locked = true;
    updateDots();
    $('#screen-quiz').classList.add('has-done');
    $('#quiz-stage').hidden = true;
    $('#quiz-bar').hidden = true;

    Sound.sfx('win');
    Sound.Speech.say([Sound.Speech.scorePart(quiz.score)]);

    var total = quiz.list.length;
    var stars = $('#quiz-stars');
    stars.innerHTML = '';
    for (var i = 0; i < total; i++) {
      var s = document.createElement('span');
      s.textContent = i < quiz.score ? '⭐' : '☆';
      if (i >= quiz.score) s.className = 'off';
      s.style.setProperty('--i', i);
      stars.appendChild(s);
    }
    $('#quiz-score').textContent = '你一次答对了 ' + quiz.score + ' / ' + total + ' 题';
    $('#quiz-done').hidden = false;
  }

  /* ==========================================================================
   * 页面四：八音盒
   * ========================================================================== */
  var keyEls = {};          // 音名 → 琴键元素
  var litTimers = {};       // 儿歌高亮定时器
  var songTimers = [];      // 儿歌调度定时器
  var playingSongId = null;

  function buildPiano() {
    var box = $('#piano-keys');
    box.innerHTML = '';
    keyEls = {};

    WHITE_KEYS.forEach(function (k) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'key--white';
      el.dataset.note = k.note;
      el.style.setProperty('--kc', k.c);
      el.style.setProperty('--ks', k.s);
      el.style.setProperty('--ke', k.e);
      el.setAttribute('aria-label', k.sol + '，' + k.note);
      el.textContent = k.sol;
      bindKey(el, k.note);
      box.appendChild(el);
      keyEls[k.note] = el;
    });

    BLACK_KEYS.forEach(function (k) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'key--black';
      el.dataset.note = k.note;
      // 黑键中心对准左右白键交界：12.5% × (after+1)，黑键宽 8.6% → 左移 4.3%
      el.style.left = ((k.after + 1) * 12.5 - 4.3) + '%';
      el.setAttribute('aria-label', k.note);
      bindKey(el, k.note);
      box.appendChild(el);
      keyEls[k.note] = el;
    });
  }

  function bindKey(el, note) {
    var held = false;

    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;   // 忽略鼠标右键 / 中键，避免误触发
      e.preventDefault();
      held = true;
      if (el.setPointerCapture) {
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      }
      pressNote(note);
      el.classList.add('is-down');
    });

    function release() {
      if (!held) return;
      held = false;
      el.classList.remove('is-down');
    }
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);

    // 键盘 Tab 聚焦后按 Enter / 空格（click 的 detail 为 0）也能发声
    el.addEventListener('click', function (e) {
      if (e.detail === 0) {
        pressNote(note);
        lightKey(note, 220);
      }
    });
  }

  function pressNote(note, opts) {
    opts = opts || {};
    Sound.unlock();
    var freq = Sound.noteToFreq(note);
    Sound.playTone(freq, { timbre: state.timbre, when: opts.when, gain: 0.24 });
  }

  /* 让琴键亮一下（儿歌自动弹奏 / 试听）。用独立类 .is-lit，不干扰手指按住的状态 */
  function lightKey(note, ms) {
    var el = keyEls[note];
    if (!el) return;
    el.classList.add('is-lit');
    clearTimeout(litTimers[note]);
    litTimers[note] = setTimeout(function () { el.classList.remove('is-lit'); }, ms || 240);
  }

  function clearLit() {
    Object.keys(litTimers).forEach(function (n) { clearTimeout(litTimers[n]); });
    litTimers = {};
    $$('#piano-keys .is-lit').forEach(function (el) { el.classList.remove('is-lit'); });
  }

  function updateSongButton() {
    $$('.song-btn').forEach(function (btn) {
      var playing = btn.dataset.song === playingSongId;
      btn.classList.toggle('is-playing', playing);
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btn.textContent = playing ? ('⏹ 停止 · ' + btn.dataset.name) : (btn.dataset.icon + ' ' + btn.dataset.name);
    });
  }

  /* 只复位界面（自然播完后用：让最后一个音的余音自然衰减完） */
  function endSongUI() {
    songTimers.forEach(function (t) { clearTimeout(t); });
    songTimers = [];
    clearLit();
    playingSongId = null;
    updateSongButton();
  }

  /* 手动停止 / 切歌 / 离开页面：界面复位 + 立刻掐掉已排程的所有音符 */
  function stopSong() {
    endSongUI();
    Sound.stopChannel('song');
  }

  function playSong(songId) {
    var song = null;
    for (var i = 0; i < LB.SONGS.length; i++) {
      if (LB.SONGS[i].id === songId) { song = LB.SONGS[i]; break; }
    }
    if (!song) return;

    stopSong();

    var c = Sound.unlock();
    if (!c) {
      toast('这个浏览器还不支持发声');
      return;
    }

    var beat = 60 / song.tempo;          // 一拍多少秒
    var base = Sound.now();
    var t = base + 0.14;                 // 留一点起播余量，避免音符被吞

    song.notes.forEach(function (pair) {
      var note = pair[0];
      var beats = pair[1];
      var when = t;

      Sound.playTone(Sound.noteToFreq(note), { timbre: state.timbre, when: when, gain: 0.24, channel: 'song' });

      if (keyEls[note]) {
        var delay = Math.max(0, (when - base) * 1000);
        var litMs = Math.min(400, Math.max(150, beats * beat * 1000 * 0.85));
        songTimers.push(setTimeout((function (n, ms) {
          return function () { lightKey(n, ms); };
        })(note, litMs), delay));
      }
      t += beats * beat;
    });

    playingSongId = songId;
    updateSongButton();

    var totalMs = (t - base) * 1000 + 380;
    songTimers.push(setTimeout(function () { endSongUI(); }, totalMs));
  }

  function buildSongs() {
    var box = $('#song-row');
    box.innerHTML = '';
    LB.SONGS.forEach(function (song) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'song-btn';
      btn.dataset.song = song.id;
      btn.dataset.name = song.name;
      btn.dataset.icon = song.icon;
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = song.icon + ' ' + song.name;
      btn.addEventListener('click', function () {
        Sound.unlock();
        if (playingSongId === song.id) {
          Sound.sfx('pop');
          stopSong();
        } else {
          playSong(song.id);
        }
      });
      box.appendChild(btn);
    });
  }

  /* 电脑键盘弹奏 */
  window.addEventListener('keydown', function (e) {
    if (state.screen !== 'music') return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    var note = CODE_TO_NOTE[e.code];
    if (!note) return;
    var el = keyEls[note];
    if (el && !el.classList.contains('is-down')) {
      pressNote(note);
      el.classList.add('is-down');
    }
  });

  window.addEventListener('keyup', function (e) {
    var note = CODE_TO_NOTE[e.code];
    if (!note) return;
    var el = keyEls[note];
    if (el) el.classList.remove('is-down');
  });

  window.addEventListener('blur', function () {
    $$('#piano-keys .is-down').forEach(function (el) { el.classList.remove('is-down'); });
  });

  /* ==========================================================================
   * 全局按钮与初始化
   * ========================================================================== */
  function applyMute() {
    Sound.setMuted(state.muted);
    document.body.classList.toggle('is-muted', state.muted);
    var btn = $('#btn-sound');
    btn.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
    btn.setAttribute('aria-label', state.muted ? '打开声音' : '关闭声音');
    store.set('muted', state.muted);
  }

  function bindGlobal() {
    // 返回
    $('#btn-back').addEventListener('click', function () {
      Sound.unlock();
      Sound.sfx('pop');
      back();
    });

    // 声音开关
    $('#btn-sound').addEventListener('click', function () {
      state.muted = !state.muted;
      if (state.muted) stopSong();
      applyMute();
      if (!state.muted) {
        Sound.unlock();
        Sound.sfx('pop');
      }
    });

    // 首页游戏入口（data-go）
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-go]') : null;
      if (!t) return;
      Sound.unlock();
      Sound.sfx('tap');
      go(t.getAttribute('data-go'));
    });

    // 分类 Tab
    $$('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var cat = tab.getAttribute('data-cat');
        if (!isValidCat(cat)) return;
        Sound.unlock();
        Sound.sfx('pop');
        state.category = cat;
        store.set('category', cat);
        go('#/cards/' + cat);
      });
    });

    // 进入找一找
    $('#btn-quiz').addEventListener('click', function () {
      Sound.unlock();
      Sound.sfx('pop');
      go('#/quiz/' + state.category);
    });

    // 再听一遍
    $('#quiz-repeat').addEventListener('click', function () {
      Sound.unlock();
      if (state.screen !== 'quiz' || quiz.locked || !quiz.list.length) return;
      Sound.sfx('pop');
      speakQuestion(quiz.list[quiz.index]);
    });

    // 结束页按钮
    $('#quiz-again').addEventListener('click', function () {
      Sound.unlock();
      Sound.sfx('pop');
      startQuiz();
    });
    $('#quiz-back').addEventListener('click', function () {
      Sound.unlock();
      Sound.sfx('pop');
      go('#/cards/' + state.category);
    });

    // 音色切换
    $$('.chip[data-timbre]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var timbre = chip.getAttribute('data-timbre');
        state.timbre = timbre;
        store.set('timbre', timbre);
        $$('.chip[data-timbre]').forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        Sound.unlock();
        // 正在放儿歌时切换音色：先停掉旧音色的歌，避免两种音色混在一起
        if (playingSongId) stopSong();
        // 用当前音色试听一个 do
        Sound.playTone(Sound.noteToFreq('C5'), { timbre: state.timbre, gain: 0.24 });
        lightKey('C5', 240);
      });
    });

    // 琴键区禁止长按菜单
    $('#piano').addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // 路由
    window.addEventListener('hashchange', renderRoute);

    // 首次任意触摸解锁音频（iOS 自动播放策略）
    document.addEventListener('pointerdown', function () { Sound.unlock(); }, { once: true, passive: true });
  }

  function init() {
    // 读取本地记忆
    var savedCat = store.get('category', 'fruit');
    if (isValidCat(savedCat)) state.category = savedCat;
    var savedTimbre = store.get('timbre', 'musicbox');
    if (savedTimbre === 'musicbox' || savedTimbre === 'piano' || savedTimbre === 'xylophone') state.timbre = savedTimbre;
    state.muted = store.get('muted', false) === true;

    // 顶栏与数据一致
    $$('.chip[data-timbre]').forEach(function (c) {
      var on = c.getAttribute('data-timbre') === state.timbre;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    buildPiano();
    buildSongs();
    bindGlobal();
    applyMute();

    if (!window.location.hash) {
      // 首次打开默认首页（不写 history，file:// 下 replaceState 可能受限）
      state.screen = 'home';
    }
    renderRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
