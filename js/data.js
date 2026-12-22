/* ==========================================================================
 * 小盒子 · 数据表
 * 想加词 / 加儿歌只需改这个文件：词库是 LB.WORDS，儿歌是 LB.SONGS。
 * 新增词条格式：{ id: '唯一英文id', zh: '中文', en: 'english', emoji: '🍎', cat: 'fruit' }
 * cat 取值：fruit（水果） / veg（蔬菜） / food（食物）
 * ========================================================================== */
window.LB = window.LB || {};

/* 分类（顺序即页面 Tab 顺序） */
LB.CATEGORIES = [
  { id: 'fruit', zh: '水果', icon: '🍎' },
  { id: 'veg',   zh: '蔬菜', icon: '🥕' },
  { id: 'food',  zh: '食物', icon: '🍞' }
];

/* 词库：3 类共 28 个词。卡片配色按词条在分类内的顺序循环取 8 色板。 */
LB.WORDS = [
  /* ---------- 水果 10 ---------- */
  { id: 'apple',      zh: '苹果',   en: 'apple',      emoji: '🍎', cat: 'fruit' },
  { id: 'banana',     zh: '香蕉',   en: 'banana',     emoji: '🍌', cat: 'fruit' },
  { id: 'grape',      zh: '葡萄',   en: 'grape',      emoji: '🍇', cat: 'fruit' },
  { id: 'watermelon', zh: '西瓜',   en: 'watermelon', emoji: '🍉', cat: 'fruit' },
  { id: 'strawberry', zh: '草莓',   en: 'strawberry', emoji: '🍓', cat: 'fruit' },
  { id: 'orange',     zh: '橙子',   en: 'orange',     emoji: '🍊', cat: 'fruit' },
  { id: 'peach',      zh: '桃子',   en: 'peach',      emoji: '🍑', cat: 'fruit' },
  { id: 'pear',       zh: '梨',     en: 'pear',       emoji: '🍐', cat: 'fruit' },
  { id: 'pineapple',  zh: '菠萝',   en: 'pineapple',  emoji: '🍍', cat: 'fruit' },
  { id: 'cherry',     zh: '樱桃',   en: 'cherry',     emoji: '🍒', cat: 'fruit' },

  /* ---------- 蔬菜 8 ---------- */
  { id: 'carrot',     zh: '胡萝卜', en: 'carrot',     emoji: '🥕', cat: 'veg' },
  { id: 'broccoli',   zh: '西兰花', en: 'broccoli',   emoji: '🥦', cat: 'veg' },
  { id: 'tomato',     zh: '西红柿', en: 'tomato',     emoji: '🍅', cat: 'veg' },
  { id: 'corn',       zh: '玉米',   en: 'corn',       emoji: '🌽', cat: 'veg' },
  { id: 'cucumber',   zh: '黄瓜',   en: 'cucumber',   emoji: '🥒', cat: 'veg' },
  { id: 'eggplant',   zh: '茄子',   en: 'eggplant',   emoji: '🍆', cat: 'veg' },
  { id: 'potato',     zh: '土豆',   en: 'potato',     emoji: '🥔', cat: 'veg' },
  { id: 'pumpkin',    zh: '南瓜',   en: 'pumpkin',    emoji: '🎃', cat: 'veg' },

  /* ---------- 食物 10 ---------- */
  { id: 'bread',      zh: '面包',   en: 'bread',      emoji: '🍞', cat: 'food' },
  { id: 'egg',        zh: '鸡蛋',   en: 'egg',        emoji: '🥚', cat: 'food' },
  { id: 'rice',       zh: '米饭',   en: 'rice',       emoji: '🍚', cat: 'food' },
  { id: 'noodles',    zh: '面条',   en: 'noodles',    emoji: '🍜', cat: 'food' },
  { id: 'dumpling',   zh: '饺子',   en: 'dumpling',   emoji: '🥟', cat: 'food' },
  { id: 'pizza',      zh: '披萨',   en: 'pizza',      emoji: '🍕', cat: 'food' },
  { id: 'hamburger',  zh: '汉堡',   en: 'hamburger',  emoji: '🍔', cat: 'food' },
  { id: 'milk',       zh: '牛奶',   en: 'milk',       emoji: '🥛', cat: 'food' },
  { id: 'cookie',     zh: '饼干',   en: 'cookie',     emoji: '🍪', cat: 'food' },
  { id: 'cake',       zh: '蛋糕',   en: 'cake',       emoji: '🎂', cat: 'food' }
];

/* --------------------------------------------------------------------------
 * 儿歌旋律：全部落在 C4–C5 一个八度内（对应八音盒 8 个白键）
 * notes 格式：[音名, 拍数]，拍数 1 = 一拍，2 = 两拍，0.5 = 半拍
 * tempo 为每分钟拍数
 * -------------------------------------------------------------------------- */
LB.SONGS = [
  {
    id: 'twinkle',
    name: '小星星',
    icon: '⭐',
    tempo: 112,
    notes: [
      ['C4', 1], ['C4', 1], ['G4', 1], ['G4', 1], ['A4', 1], ['A4', 1], ['G4', 2],
      ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 1], ['D4', 1], ['C4', 2],
      ['G4', 1], ['G4', 1], ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 2],
      ['G4', 1], ['G4', 1], ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 2],
      ['C4', 1], ['C4', 1], ['G4', 1], ['G4', 1], ['A4', 1], ['A4', 1], ['G4', 2],
      ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['D4', 1], ['D4', 1], ['C4', 2]
    ]
  },
  {
    id: 'ode',
    name: '欢乐颂',
    icon: '🌈',
    tempo: 110,
    notes: [
      ['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1],
      ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1],
      ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
      ['E4', 1.5], ['D4', 0.5], ['D4', 2],
      ['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1],
      ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1],
      ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
      ['D4', 1.5], ['C4', 0.5], ['C4', 2]
    ]
  },
  {
    id: 'mary',
    name: '小羊羔',
    icon: '🐑',
    tempo: 108,
    notes: [
      ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1],
      ['E4', 1], ['E4', 1], ['E4', 2],
      ['D4', 1], ['D4', 1], ['D4', 2],
      ['E4', 1], ['G4', 1], ['G4', 2],
      ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1],
      ['E4', 1], ['E4', 1], ['E4', 1], ['E4', 1],
      ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 1],
      ['C4', 4]
    ]
  }
];

/* --------------------------------------------------------------------------
 * 单词卡 8 色板：[亮色, 深一档]（与 docs/UI-DESIGN.md §2.1 一致）
 * -------------------------------------------------------------------------- */
LB.PALETTE = [
  ['#FFE3D6', '#FFB79E'],
  ['#FFF0C4', '#FFD06B'],
  ['#DDF4E4', '#8FD9AE'],
  ['#DCEEFF', '#94C8FF'],
  ['#EBE2FF', '#B9A1F5'],
  ['#FFE0EC', '#FFA6C4'],
  ['#D6F4F1', '#86DDD4'],
  ['#FFF6CF', '#EBD584']
];

/* --------------------------------------------------------------------------
 * 首页目录：领域 → 游戏
 * hash 为进入游戏的地址；route 为 'cards' / 'quiz' 时由代码拼上当前分类
 * tint 取 0–7，对应 css 里的 .tint-0 ~ .tint-7 卡片配色
 * -------------------------------------------------------------------------- */
LB.HOME = {
  domains: [
    {
      id: 'cognition', zh: '认知', icon: '🧠',
      games: [
        { id: 'cards',  name: '识图卡片', icon: '🍎', en: 'Look & Listen', desc: '点图听中英文', route: 'cards', tint: 0 },
        { id: 'quiz',   name: '找一找',   icon: '🎯', en: 'Find It',       desc: '听音找图',     route: 'quiz',  tint: 1 },
        { id: 'memory', name: '翻翻乐',   icon: '🎴', en: 'Memory Match',  desc: '翻牌配对',     hash: '#/memory', tint: 2 },
        { id: 'shadow', name: '找影子',   icon: '👤', en: 'Shadow Match',  desc: '看影识物',     hash: '#/shadow', tint: 3 }
      ]
    },
    {
      id: 'math', zh: '数学', icon: '🧮',
      games: [
        { id: 'count', name: '数一数', icon: '🔢', en: 'Counting', desc: '数数有几个', hash: '#/count', tint: 4 }
      ]
    },
    {
      id: 'music', zh: '音乐', icon: '🎵',
      games: [
        { id: 'music',  name: '八音盒',     icon: '🎹', en: 'Music Box',         desc: '弹琴听儿歌',   hash: '#/music',  tint: 5 },
        { id: 'simon',  name: '听音模仿',   icon: '🎼', en: 'Listen & Repeat',   desc: '照着弹一遍',   hash: '#/simon',  tint: 6 },
        { id: 'timbre', name: '听音辨乐器', icon: '🎧', en: 'Guess the Timbre',  desc: '听声猜乐器',   hash: '#/timbre', tint: 7 }
      ]
    }
  ]
};
