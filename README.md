# 小盒子 · 幼儿益智游戏盒（v0.2）

给 3–6 岁幼儿的零文字门槛益智游戏盒：打开就能点，点了就有声音和回应。现在是 **8 个游戏入口 + 首页「最近在玩」**。

## 怎么玩

**直接双击 `index.html`**（推荐 Edge 或 Chrome；iPad / iPhone 用 Safari）。纯静态、零依赖、零网络请求，断网也能玩。

> 手机上想分享给别人：把整个文件夹（`index.html` + `css/` + `js/`）放到任意静态托管（GitHub Pages / Gitee Pages / 对象存储等）即可得到一个链接。PWA 离线安装排在下一轮。

## 里面有什么（8 个入口）

首页 = **🕒 最近在玩**（最近玩过的 2 个，横排快捷卡）+ **🧩 全部游戏**（按领域分组）：

| 领域 | 游戏 | 怎么玩 |
| --- | --- | --- |
| 认知 | 🍎 **识图卡片** | 切「水果 / 蔬菜 / 食物」，点卡片弹跳并朗读「中文 → 英文」；右上「🎯 找一找」进入答题 |
| 认知 | 🎯 **找一找** | 6 题一轮，自动读题「找一找，XX 在哪里呀？」，4 选 1；答对变绿彩带，答错轻抖可重选 |
| 认知 | 🎴 **翻翻乐**（新） | 12 张牌 6 对，翻两张找相同的水果；配对成功朗读「苹果 apple」并留场，不一样 1 秒后安静翻回；全找到出「🎉 全部找到啦！」 |
| 认知 | 👤 **找影子**（新） | 上方一个彩色水果，3 个黑色剪影里找对的；点对后剪影「上色」变回彩色 + 彩带；6 题一轮，一次答对计分 |
| 数学 | 🔢 **数一数**（新） | 出现 1–10 个水果：点水果会响逐级升高的音阶帮孩子点数；从 3 个「数字 + 点数」选项里选总数；答对读「5 apples」 |
| 音乐 | 🎹 **八音盒** | 8 白键 + 5 黑键，多指同时按；3 种音色；3 首儿歌自动弹奏并点亮琴键，再点停止 |
| 音乐 | 🎼 **听音模仿**（新） | 八音盒弹一串音（2→6 个，共 5 关），照着按一遍；对了加一个音，按错温柔重播、不结束不扣分；顶部「再听一遍」 |
| 音乐 | 🎧 **听音辨乐器**（新） | 随机用八音盒 / 小钢琴 / 木琴弹一句小旋律，点「是哪个乐器」；6 题一轮，三种音色各 2 题；答对用该音色弹点赞小乐句 |

每个新游戏的结束页都有「再玩一次 / 回到首页」；回到首页后该游戏会置顶到「最近在玩」。

### 电脑键盘

**八音盒**：白键 `A S D F G H J K`（do–高 do）；黑键 `W E T Y U`。

| 白键 | A | S | D | F | G | H | J | K |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 音 | do (C4) | re (D4) | mi (E4) | fa (F4) | sol (G4) | la (A4) | si (B4) | 高 do (C5) |

| 黑键 | W | E | T | Y | U |
| --- | --- | --- | --- | --- | --- |
| 音 | C#4 | D#4 | F#4 | G#4 | A#4 |

**听音模仿**：`A S D F G H` 对应 do re mi fa sol la（只在「轮到你啦」时有效）。

## 语音与声音说明

- **朗读**默认用设备自带的语音合成（Web Speech API，`zh-CN` → `en-US`），不联网、不下载、不产生费用。已接入**录音包引擎**：`audio/voice/` 里放好 mp3 就自动优先播录音，某条缺失或加载失败会静默回退系统 TTS；目前录音文件待生成（清单见 `docs/VOICEOVER.md`、映射见 `js/voice-manifest.js`）。
- Windows 上 **Edge** 的中文自然语音比 Chrome 好听；iPad / iPhone 的 Safari 中文语音也很自然。
- 如果打开后没有朗读：先确认右上角喇叭不是静音；换 Edge / Safari 试试；部分安卓机或微信内置浏览器没有中文语音，会弹出一次提示（音效和画面仍正常）。
- 所有音效、乐器声、三首儿歌都是 Web Audio 实时合成的；只有人声朗读将来会换成录音 mp3。

## 文件结构

```
index.html          页面骨架（首页 + 8 个游戏页面的 section）
css/style.css       全部样式（设计令牌在 :root；v0.2 段落是首页改版 + 五个新游戏）
js/data.js          数据表：词库 LB.WORDS（28 词）、分类、儿歌 LB.SONGS、色板 LB.PALETTE、首页目录 LB.HOME
js/audio.js         音频引擎：Web Audio 合成音色（八音盒/小钢琴/木琴）+ 音效 + 录音包优先/系统 TTS 兜底
js/voice-manifest.js 录音键 → mp3 路径映射（由 tools/gen-voice-manifest.mjs 生成，共 232 键 / 226 文件）
audio/voice/        录音包目录：manifest.json（台词/风格/音色规格）+ 各子目录待放生成好的 mp3
tools/gen-voice-manifest.mjs 重新生成录音清单与映射
js/games.js         五个 P0 小游戏：翻翻乐、找影子、听音模仿、数一数、听音辨乐器（含共用彩带/进度点/完成面板）
js/app.js           路由、首页（最近在玩 + 领域网格）、识图卡片、找一找、八音盒
docs/PRD.md         产品需求（v0.2 第 1 包范围与验收见 §14）
docs/UI-DESIGN.md   UI 设计规范（v0.2 增量见 §9）
docs/GAME-IDEAS.md  13 个候选小游戏 + 同类产品参考（拍板结果见 §7）
docs/game-ideas.html 候选小游戏可视化看板
docs/refs/          13 张同类产品参考截图（公开网络截图，仅内部参考）
docs/.team/state.md 专家团迭代状态
```

## 怎么加词、加儿歌、调首页

- **加词**（`js/data.js` 的 `LB.WORDS`）：追加 `{ id: '唯一英文id', zh: '中文', en: 'english', emoji: '🍎', cat: 'fruit' }`；`cat` 取 `fruit` / `veg` / `food`。新词会自动进入识图卡片、找一找、翻翻乐、找影子、数一数（建议每个分类 ≥ 6 个词）。
- **加儿歌**（`LB.SONGS`）：追加 `{ id, name, icon, tempo, notes: [[音名, 拍数], ...] }`，音名落在 `C4`–`C5`；会同时进入八音盒儿歌与听音辨乐器的旋律池。
- **调首页目录**（`LB.HOME`）：`domains` 里每个 `game` 有 `id / name / icon / en / desc / tint(0–7) / hash 或 route`；新游戏加到这里就会出现在首页领域网格。

## 已知限制（v0.2）

- 配图用系统 Emoji，Windows / iPad / 安卓画风不统一；手绘 SVG 插画排在下一轮（v0.3）。
- 尚未做 PWA（无 manifest / Service Worker / 图标），还不能"添加到主屏幕离线安装"。
- iOS Safari 对非直接手势触发的朗读（自动读题、答对提示）是否放行需真机验证，各题已备好「🔊 再听」按钮兜底。
- 数一数遇到米饭 / 牛奶等不可数名词时中文「几个」略生硬；英文复数对 noodles / milk / rice / bread / corn / broccoli 保持原形。
- 没有任何账号、上传、广告、外链、统计；仅用 `localStorage` 记住静音开关、上次分类、音色与最近在玩（`lb.recent`）。

## 验证

无头 Edge + CDP 自动走查：**125 项断言全过，0 控制台报错**；390×844 / 768×1024 / 1280×800 所有页面无横向溢出（详见 `docs/.team/state.md`）。

## 文档

- 产品需求：[docs/PRD.md](docs/PRD.md)
- UI 设计：[docs/UI-DESIGN.md](docs/UI-DESIGN.md)
- 小游戏候选池（13 个候选 + 同类产品参考）：[docs/GAME-IDEAS.md](docs/GAME-IDEAS.md) · 可视化看板 [docs/game-ideas.html](docs/game-ideas.html)
- 音色清单与录制脚本（定稿 226 条；Q4=AI 生成、Q5=温柔妈妈声，待 API Key 生成音频）：[docs/VOICEOVER.md](docs/VOICEOVER.md) · 机器可读清单 [audio/voice/manifest.json](audio/voice/manifest.json)
- 参考截图：[docs/refs/](docs/refs/)（13 张，公开网络截图，仅内部参考）
