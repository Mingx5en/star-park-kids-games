/* 生成 audio/voice/manifest.json（只写清单，不生成音频）
 * 用法：node tools/gen-voice-manifest.mjs
 * 台词口径与 docs/VOICEOVER.md 定稿一致（Q1/Q2 已应用：0 题改安慰句、数一数剔除 3 个不可数词）
 */
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

global.window = global;
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
require(path.join(root, 'js/data.js'));
const W = global.LB.WORDS;

const UNCOUNTABLE = { noodles: 1, milk: 1, rice: 1, bread: 1, corn: 1, broccoli: 1 };
function pluralEn(en) {
  if (UNCOUNTABLE[en]) return en;
  if (/(s|x|z|ch|sh)$/.test(en)) return en + 'es';
  if (/[^aeiou]y$/.test(en)) return en.slice(0, -1) + 'ies';
  if (/(tomato|potato)$/.test(en)) return en + 'es';
  return en + 's';
}

const COUNT_SKIP = new Set(['rice', 'milk', 'noodles']); // Q2：数一数剔除 米饭/牛奶/面条

const entries = [];
const add = (key, file, text, lang, group, style, extra = {}) => entries.push({ key, file, text, lang, group, style, ...extra });

/* A 单词 56 + 复数 28（其中 6 条复用单数文件） */
for (const w of W) {
  add(`w_${w.id}_zh`, `words/w_${w.id}_zh.mp3`, w.zh, 'zh-CN', 'word', 'warm');
  add(`w_${w.id}_en`, `words/w_${w.id}_en.mp3`, w.en, 'en-US', 'word', 'clear');
}
for (const w of W) {
  const reuse = !!UNCOUNTABLE[w.en];
  const file = reuse ? `words/w_${w.id}_en.mp3` : `words/w_${w.id}_en_pl.mp3`;
  add(`w_${w.id}_en_pl`, file, pluralEn(w.en), 'en-US', 'plural', 'clear', reuse ? { reuse: true, note: '不变词，复用单数文件' } : {});
}

/* B 固定短句 16 */
const phrases = [
  ['s_dui_la', '对啦！', 'cheerful'],
  ['s_da_dui_la', '答对啦！', 'cheerful'],
  ['s_zai_zhao', '再找找看', 'gentle'],
  ['s_zai_shu', '再数一数吧', 'gentle'],
  ['s_mei_guanxi', '没关系，再听一遍', 'gentle'],
  ['s_gai_ni_la', '该你啦', 'cheerful'],
  ['s_quanbu', '太棒了，全部找到啦！', 'celebrate'],
  ['s_guan', '太棒了，你闯过了全部5关！', 'celebrate', '数字读「五」'],
  ['s_zai_ting', '再听一听，这是哪种乐器呀？', 'gentle'],
];
for (const [key, text, style, note] of phrases) add(key, `phrases/${key}.mp3`, text, 'zh-CN', 'phrase', style, note ? { note } : {});
add('s_score_0', 'phrases/s_score_0.mp3', '没关系，再来一次吧！', 'zh-CN', 'phrase', 'gentle', { note: 'Q1 定稿：0 题安慰句' });
for (let n = 1; n <= 6; n++) add(`s_score_${n}`, `phrases/s_score_${n}.mp3`, `太棒了！你一次答对了${n}题！`, 'zh-CN', 'phrase', 'celebrate');

/* C 找一找题目 28 */
for (const w of W) add(`q_quiz_${w.id}`, `prompts/q_quiz_${w.id}.mp3`, `找一找，${w.zh}在哪里呀？`, 'zh-CN', 'prompt', 'question');

/* D 找影子题目 28 */
for (const w of W) add(`q_shadow_${w.id}`, `prompts/q_shadow_${w.id}.mp3`, `${w.zh}的影子是哪一个？`, 'zh-CN', 'prompt', 'question');

/* E 数一数题目 25（剔除 3 词） */
for (const w of W) {
  if (COUNT_SKIP.has(w.id)) continue;
  add(`q_count_${w.id}`, `prompts/q_count_${w.id}.mp3`, `数一数，有几个${w.zh}？`, 'zh-CN', 'prompt', 'question');
}

/* F 找影子答对 28 */
for (const w of W) add(`ok_shadow_${w.id}`, `answers/ok_shadow_${w.id}.mp3`, `对啦！这是${w.zh}`, 'zh-CN', 'answer', 'cheerful');

/* G 乐器答对 3 */
for (const [t, name] of [['musicbox', '八音盒'], ['piano', '小钢琴'], ['xylophone', '木琴']]) {
  add(`ok_timbre_${t}`, `answers/ok_timbre_${t}.mp3`, `对啦！这是${name}`, 'zh-CN', 'answer', 'cheerful');
}

/* H 数一数拼接原子 42：中文数量 10 + 英文数字 10 + 英文复数已在 A 组计入 */
const ZH_NUM = ['', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十'];
const ZH_GE = ['', '一个', '两个', '三个', '四个', '五个', '六个', '七个', '八个', '九个', '十个']; // 口语变调
const EN_NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
for (let n = 1; n <= 10; n++) {
  add(`n_zh_${n}`, `nums/n_zh_${n}.mp3`, ZH_GE[n], 'zh-CN', 'num', 'clear', { note: `数量词，数字 ${ZH_NUM[n]} + 个` });
  add(`n_en_${n}`, `nums/n_en_${n}.mp3`, EN_NUM[n], 'en-US', 'num', 'clear');
}

const manifest = {
  version: '1.0',
  generated: '2026-12-24',
  status: 'script-locked; 音频待生成（Q4=AI 生成，Q5=温柔妈妈声）',
  voice: {
    role: '温柔妈妈声',
    gender: 'female',
    language: 'zh-CN + en-US',
    description: '28–35 岁温柔妈妈，中低偏柔、气声少、带微笑；比播音慢约 10–15%。同一音色贯穿全部条目。',
    aiBaseline: { rate: '-8%', pitch: '-3Hz', zhSpeed: '约 3.7 字/秒', enSpeed: '约 1.9 音节/秒' }
  },
  format: { container: 'mp3', sampleRate: 44100, channels: 1, bitrate: '96-128kbps', loudness: '-16 LUFS', truePeak: '-1 dBFS' },
  baseDir: 'audio/voice/',
  counts: {
    entries: entries.length,
    files: entries.filter(e => !e.reuse).length,
    reused: entries.filter(e => e.reuse).length
  },
  dialogue: {
    countAnswer: {
      zh: ['s_dui_la', 'n_zh_{n}', 'w_{id}_zh'],
      en: ['n_en_{n}', 'w_{id}_en_pl'],
      gapMs: 240
    }
  },
  countPool: W.filter(w => !COUNT_SKIP.has(w.id)).map(w => w.id),
  entries
};
mkdirSync(path.join(root, 'audio/voice'), { recursive: true });
writeFileSync(path.join(root, 'audio/voice/manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

/* 同步生成供浏览器 <script> 直接加载的映射（file:// 下 fetch 不可用，必须走 JS 文件） */
const filesMap = {};
for (const e of entries) filesMap[e.key] = 'audio/voice/' + e.file;
const jsOut = `/* 自动生成，勿手改：node tools/gen-voice-manifest.mjs
 * key → 录音文件相对路径；某 key 对应文件不存在时引擎会自动回退系统 TTS。
 * 共 ${Object.keys(filesMap).length} 个键，${manifest.counts.files} 个 mp3 文件。
 */
window.LB = window.LB || {};
LB.VOICE_FILES = ${JSON.stringify(filesMap, null, 2)};
`;
writeFileSync(path.join(root, 'js/voice-manifest.js'), jsOut);
console.log('entries', manifest.counts.entries, 'files', manifest.counts.files, 'reuse', manifest.counts.reused);
