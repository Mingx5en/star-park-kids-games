# 小盒子 · 音色清单与录制脚本（定稿 v1.1）

> 更新：2026-12-24 16:36 ｜ 状态：**台词已锁定（226 条 / 232 个键）**，音频待生成；代码接入见 §8。
> 依据：`js/audio.js`（Speech L177–269）、`js/app.js`（5 处 `Speech.speak`）、`js/games.js`（19 处）、`js/data.js`（28 词）。
> 机器可读版：`audio/voice/manifest.json`（由 `node tools/gen-voice-manifest.mjs` 生成，改词库后可重跑）。

## 0. 拍板结果（2026-12-24）

| 编号 | 问题 | 定稿 |
| --- | --- | --- |
| Q1 | 「一次答对 0 题」通关句 | **改台词**：`s_score_0` = 「没关系，再来一次吧！」；1–6 题不变 |
| Q2 | 数一数词池剔除 米饭／牛奶／面条 | **剔除**，E 组从 28 条变 25 条，数一数词池 28 → 25 |
| Q3 | 制作方案 | **方案二**：固定句整句录，数一数答对用原子拼接 |
| Q4 | 谁来生成 | **AI 语音生成**（同一音色、同一参数贯穿全部条目） |
| Q5 | 音色风格 | **温柔妈妈声**（替换原「幼教姐姐」） |

**最终数字：226 个 mp3 文件**（232 个语义键，其中 6 个不变复数复用单数文件）。预计净时长 5–6 分钟、mp3 合计约 4–6 MB。

## 1. 音色设定卡：温柔妈妈声

| 项 | 定稿 | 说明 |
| --- | --- | --- |
| 角色 | **28–35 岁温柔妈妈**，女性 | 不是老师上课、不是播音员、不是甜腻童声；像妈妈蹲下来陪孩子玩：亲近、耐心、带微笑 |
| 音色 | 中低偏柔的女声，气声少、音色干净不尖 | 避免高亮「小老师」嗓；避免偏低沉的御姐嗓 |
| 语速 | 比标准女声慢约 10–15%，约 3.7 字/秒；英文约 1.9 音节/秒 | AI 参数基线：中文 `rate -8%`、`pitch -3Hz`（不同服务语义不同，按听感校准） |
| 英语 | 美式（General American），单词读慢读清，尾辅音 /t k s/ 收出来 | 与现 `en-US` 一致；妈妈声读英文别刻意卷舌夸张 |
| 情绪基线 | 温暖 + 微笑，音量稳定；鼓励句喜形于色但不尖叫；错误句更轻更慢 | 见 §2 分组情绪表 |
| 铁律 | **226 条必须是同一个音色、同一模型/版本、同一增益、同一天生成** | 中途换音色或换模型版本，孩子一听就出戏 |

**AI 配音服务参考（任选其一，不绑定）**

| 服务 | 温柔妈妈声候选 | 备注 |
| --- | --- | --- |
| 微软 Azure Speech | `zh-CN-XiaoxiaoNeural`（晓晓）+ 风格 `gentle` / `affectionate`；语速 `-8%`、音高 `-3Hz` | 支持 SSML 逐句 `<mstts:express-as>` 与 `<phoneme>` 纠音，质量稳 |
| 火山引擎 / 豆包语音 | 选「温柔/温暖」女声，情绪选「亲切」 | 国内直连快 |
| 硅基流动 / CosyVoice 等 OpenAI 兼容接口 | 选温柔女声；同 model + voice | 可批量跑 |
| 剪映 / 即梦 等手动工具 | 选温柔女声，逐句或整段导出再切 | 适合少量试听，226 条手工切较累 |

> 我这边（本机）**没装任何 TTS 工具**，且实测微软 Edge 在线语音接口返回 `403 Invalid Request`（16:38 探测），所以**需要你给一个可用的 AI 配音服务/API Key**（或你在剪映等工具里生成后把 mp3 放进 `audio/voice/` 对应目录），我才能批量跑完；收到 key 后脚本 `tools/tts-generate.mjs` 可一键生成、裁剪、归一、校验。

## 2. AI 生成参数（按风格标签，manifest 里每条都带 `style`）

| style | 用在哪 | 情绪/语气 | 语速 | 备注 |
| --- | --- | --- | --- | --- |
| `warm` | A 组中文单词（56 条里的中文 28） | 温柔、清晰、略慢，像指着东西告诉宝宝 | -10% | 词尾不要拖长音 |
| `clear` | A 组英文单词、H 组数字 | 清晰、稳定、无情绪起伏 | -10% | 英文按美式；数字 one–ten 咬清 |
| `question` | C/D/E 题目句 | 好奇、上扬尾音、像真的在问 | -6% | 尾音微扬，不要变成疑问到尖锐 |
| `cheerful` | 「对啦！」「答对啦！」「该你啦」、F 组、G 组 | 眼睛发亮的开心、带笑 | -4% | 不超过 2.2 秒，不拖腔 |
| `gentle` | 「再找找看」「再数一数吧」「没关系，再听一遍」「再听一听…」`s_score_0` | 温柔安慰、轻一点、慢一点 | -10% | 绝不能有责备/不耐烦感 |
| `celebrate` | 「太棒了，全部找到啦！」「太棒了，你闯过了全部5关！」`s_score_1..6` | 最热烈的庆祝，可略提音量 | -4% | 有笑意、不尖叫 |

**每句生成后的统一后处理**：裁掉首尾静音（句首留 40 ms、句尾留 150 ms）→ 响度归一（-16 LUFS，真峰 -1 dBFS）→ 转 mp3 44.1 kHz 单声道 96–128 kbps → 检查时长（单词 ≤1.3 s、短句 ≤2.4 s、题目 ≤3.2 s）。

## 3. 易错读音表（AI 生成前按此校正／加 SSML 注音）

AI 合成中文最容易翻车的多音字与词，**生成后必须人工听这 20 条**：

| 词/句 | 正确读法 | 常见错误 |
| --- | --- | --- |
| 数一数 | shǔ yi shǔ | shù yī shù |
| 再数一数吧 | zài shǔ yi shǔ ba | shù |
| 有几个 | yǒu jǐ ge | jǐ gè（ge 轻声） |
| 一个 / 十个 | yí ge / shí ge | 重读「个」 |
| 两个 | liǎng ge | liǎng gè |
| 找一找 | zhǎo yi zhǎo | zhǎo yī zhǎo |
| 在哪里 | zài nǎ lǐ | — |
| 影子 | yǐng zi（轻声） | yǐng zǐ |
| 乐器 | yuè qì | lè qì |
| 八音盒 | bā yīn hé | — |
| 木琴 / 小钢琴 | mù qín / xiǎo gāng qín | — |
| 答对啦 / 该你啦 / 太棒了 | dá duì la / gāi nǐ la / tài bàng le（啦/了轻声） | 重读 la/le |
| 没关系 | méi guān xi（系轻声） | méi guān xì |
| 再听一听 | zài tīng yi tīng | tīng yī tīng |
| 胡萝卜 | hú luó bo（卜轻声） | hú luó bǔ |
| 葡萄 / 茄子 / 橙子 / 草莓 | pú tao / qié zi / chéng zi / cǎo méi | 吞字、轻声错位 |
| 西红柿 / 西兰花 / 黄瓜 | xī hóng shì / xī lán huā / huáng gua | 瓜读成 gūa |
| 饼干 | bǐng gān | bǐng gǎn |
| 披萨 / 汉堡 / 饺子 | pī sà / hàn bǎo / jiǎo zi | — |
| 一次答对了 1–6 题 | 读汉字「一题」…「六题」 | 读成阿拉伯数字「1」 |

**英文注意**：broccoli /ˈbrɑːkəli/、strawberry /ˈstrɔːberi/、watermelon /ˈwɔːtərmelən/、pineapple /ˈpaɪnæpl/、cucumber /ˈkjuːkʌmbər/、hamburger /ˈhæmbɜːrɡər/；复数尾音：peaches /ɪz/、oranges /ɪz/、tomatoes /z/、potatoes /z/、cakes /s/。

## 4. 文件命名与目录

```
audio/voice/
├─ manifest.json          232 键（含 6 个 reuse 别名）→ 226 个 mp3 文件
├─ words/    w_{id}_zh.mp3  w_{id}_en.mp3  w_{id}_en_pl.mp3   (56 + 22 = 78)
├─ phrases/  s_*.mp3                                        (16)
├─ prompts/  q_quiz_{id}.mp3  q_shadow_{id}.mp3  q_count_{id}.mp3  (28+28+25 = 81)
├─ answers/  ok_shadow_{id}.mp3  ok_timbre_{musicbox|piano|xylophone}.mp3  (28+3 = 31)
└─ nums/     n_zh_{1..10}.mp3  n_en_{1..10}.mp3              (20)
```

- 全部小写英文 id（取自 `data.js` 词条 id），**不要中文文件名**。
- 6 个不变复数（broccoli / corn / bread / rice / noodles / milk）manifest 里 `reuse: true` 且 `file` 指向单数 mp3，**不需要另录**。
- 交付格式：mp3 44.1 kHz 单声道 96–128 kbps（iOS Safari / 安卓 / 桌面全兼容，不用 ogg）；WAV 母版放 `audio-masters/`（不入库）。

## 5. 录制清单（定稿 226 条）

### A. 单词（56 条：28 中文 + 28 英文）

朗读要求：`warm`（中文）/`clear`（英文）；中文词与英文词分别独立成文件；英文首字母不拖长音，尾辅音收清。复用到识图卡片点读、翻翻乐、找一找答对跟读、找影子答对、数一数答对。

| # | id | 中文（`_zh`） | 英文单数（`_en`） | 英文复数（`_en_pl`，22 新录 + 6 复用） |
| ---: | --- | --- | --- | --- |
| 1 | apple | 苹果 | apple | apples |
| 2 | banana | 香蕉 | banana | bananas |
| 3 | grape | 葡萄 | grape | grapes |
| 4 | watermelon | 西瓜 | watermelon | watermelons |
| 5 | strawberry | 草莓 | strawberry | strawberries |
| 6 | orange | 橙子 | orange | oranges |
| 7 | peach | 桃子 | peach | peaches |
| 8 | pear | 梨 | pear | pears |
| 9 | pineapple | 菠萝 | pineapple | pineapples |
| 10 | cherry | 樱桃 | cherry | cherries |
| 11 | carrot | 胡萝卜 | carrot | carrots |
| 12 | broccoli | 西兰花 | broccoli | 复用单数 |
| 13 | tomato | 西红柿 | tomato | **tomatoes** |
| 14 | corn | 玉米 | corn | 复用单数 |
| 15 | cucumber | 黄瓜 | cucumber | cucumbers |
| 16 | eggplant | 茄子 | eggplant | eggplants |
| 17 | potato | 土豆 | potato | **potatoes** |
| 18 | pumpkin | 南瓜 | pumpkin | pumpkins |
| 19 | bread | 面包 | bread | 复用单数 |
| 20 | egg | 鸡蛋 | egg | eggs |
| 21 | rice | 米饭 | rice | 复用单数 |
| 22 | noodles | 面条 | noodles | 复用单数 |
| 23 | dumpling | 饺子 | dumpling | dumplings |
| 24 | pizza | 披萨 | pizza | pizzas |
| 25 | hamburger | 汉堡 | hamburger | hamburgers |
| 26 | milk | 牛奶 | milk | 复用单数 |
| 27 | cookie | 饼干 | cookie | cookies |
| 28 | cake | 蛋糕 | cake | cakes |

> 现有 `pluralEn()` 把 tomato / potato 拼成 `tomatos` / `potatos`，接录音引擎时一并修成 `tomatoes` / `potatoes`（如上加粗）。

### B. 固定短句（16 条，`phrases/`）

| 编号 | 文件 | 台词 | style | 触发场景 |
| --- | --- | --- | --- | --- |
| B01 | `s_dui_la` | 对啦！ | cheerful | 翻翻乐配对、找一找重试后答对、数一数答对开头（拼接） |
| B02 | `s_da_dui_la` | 答对啦！ | cheerful | 找一找一次答对、听音模仿过关 |
| B03 | `s_zai_zhao` | 再找找看 | gentle | 找一找、找影子答错 |
| B04 | `s_zai_shu` | 再数一数吧 | gentle | 数一数答错 |
| B05 | `s_mei_guanxi` | 没关系，再听一遍 | gentle | 听音模仿按错 |
| B06 | `s_gai_ni_la` | 该你啦 | cheerful | 听音模仿轮到孩子按 |
| B07 | `s_quanbu` | 太棒了，全部找到啦！ | celebrate | 翻翻乐通关 |
| B08 | `s_guan` | 太棒了，你闯过了全部 5 关！ | celebrate | 听音模仿通关（数字读「五」） |
| B09 | `s_zai_ting` | 再听一听，这是哪种乐器呀？ | gentle | 听音辨乐器答错 |
| B10 | `s_score_0` | **没关系，再来一次吧！** | gentle | 4 个计分游戏通关且 0 题一次答对（Q1 改） |
| B11–B16 | `s_score_1` … `s_score_6` | 太棒了！你一次答对了 1／2／3／4／5／6 题！ | celebrate | 找一找 / 找影子 / 数一数 / 乐器通关共用 |

### C. 找一找 · 题目（28 条，`prompts/q_quiz_{id}`）

`找一找，{中文词}在哪里呀？`（style `question`，尾音轻上扬）；播完自动接 A 组英文单词 `_en`，**不重复录英文**。

| 批 | 文案 | 条数 |
| --- | --- | ---: |
| C1–C28 | 找一找，苹果／香蕉／葡萄／西瓜／草莓／橙子／桃子／梨／菠萝／樱桃／胡萝卜／西兰花／西红柿／玉米／黄瓜／茄子／土豆／南瓜／面包／鸡蛋／米饭／面条／饺子／披萨／汉堡／牛奶／饼干／蛋糕 在哪里呀？ | 28 |

### D. 找影子 · 题目（28 条，`prompts/q_shadow_{id}`）

`{中文词}的影子是哪一个？`（style `question`，清晰略慢、尾音上扬）。

| 批 | 文案 | 条数 |
| --- | --- | ---: |
| D1–D28 | 苹果／香蕉／……／蛋糕（同 A 组 28 词顺序）的影子是哪一个？ | 28 |

### E. 数一数 · 题目（25 条，`prompts/q_count_{id}`）

`数一数，有几个{中文词}？`（style `question`）。**已剔除 米饭、牛奶、面条**，其余 25 词：

| 批 | 文案 | 条数 |
| --- | --- | ---: |
| E1–E25 | 数一数，有几个 苹果／香蕉／葡萄／西瓜／草莓／橙子／桃子／梨／菠萝／樱桃／胡萝卜／西兰花／西红柿／玉米／黄瓜／茄子／土豆／南瓜／面包／鸡蛋／饺子／披萨／汉堡／饼干／蛋糕？ | 25 |

### F. 找影子 · 答对整句（28 条，`answers/ok_shadow_{id}`）

`对啦！这是{中文词}`（style `cheerful`，`这是` 后稍顿再说词）；随后自动接 A 组英文单词 `_en`。整句录，不做拼接。

| 批 | 文案 | 条数 |
| --- | --- | ---: |
| F1–F28 | 对啦！这是苹果／香蕉／……／蛋糕 | 28 |

### G. 听音辨乐器 · 答对（3 条，`answers/ok_timbre_{timbre}`）

| 文件 | 台词 | style |
| --- | --- | --- |
| `ok_timbre_musicbox` | 对啦！这是八音盒 | cheerful |
| `ok_timbre_piano` | 对啦！这是小钢琴 | cheerful |
| `ok_timbre_xylophone` | 对啦！这是木琴 | cheerful |

### H. 数一数 · 答对拼接原子（42 条文件：20 条 nums + 22 条复数已在 A 计入）

播放顺序（代码按序连播，句间 240 ms）：

- 中文：`s_dui_la` → `n_zh_{n}` → `w_{id}_zh`（例：「对啦！」「五个」「苹果」）
- 英文：`n_en_{n}` → `w_{id}_en_pl`（不变词复用单数文件）（例：「five」「apples」）

| 子组 | 文件 | 内容 | style | 条数 |
| --- | --- | --- | --- | ---: |
| H1 中文数量词 | `nums/n_zh_1..10` | 一个、两个、三个、四个、五个、六个、七个、八个、九个、十个（按口语变调） | clear | 10 |
| H2 英文数字 | `nums/n_en_1..10` | one, two, three, four, five, six, seven, eight, nine, ten | clear | 10 |
| H3 英文复数 | `words/w_{id}_en_pl`（22 个新文件） | A 组表格「英文复数」列中非复用项 | clear | 22 |

> 数字后**不要**带「个」以外的尾音；H1 读「两个」不是「二个」。

## 6. 清单总表（勾选用）

| 组 | 内容 | 文件数 | 目录 | 打勾 |
| --- | --- | ---: | --- | --- |
| A | 28 词 × 中/英 | 56 | `words/w_{id}_zh.mp3`、`w_{id}_en.mp3` | ☐ |
| B | 固定短句 + 通关句 0–6 题 | 16 | `phrases/s_*.mp3` | ☐ |
| C | 找一找题目 28 | 28 | `prompts/q_quiz_{id}.mp3` | ☐ |
| D | 找影子题目 28 | 28 | `prompts/q_shadow_{id}.mp3` | ☐ |
| E | 数一数题目 25 | 25 | `prompts/q_count_{id}.mp3` | ☐ |
| F | 找影子答对整句 28 | 28 | `answers/ok_shadow_{id}.mp3` | ☐ |
| G | 乐器答对 3 | 3 | `answers/ok_timbre_*.mp3` | ☐ |
| H | 中文数量词 10 + 英文数字 10 + 英文复数 22 | 42 | `nums/`、`words/` | ☐ |
| **合计** |  | **226** |  |  |
| — | 音效 / 三音色 / 儿歌 | 0 | 继续 Web Audio 合成 | — |

## 7. 生成与校验流水线（音频就绪后执行）

1. 读 `audio/voice/manifest.json` → 按 `text + lang + style` 调用 AI TTS → 原始输出到 `audio/voice/_raw/`（不入库）。
2. 后处理：去首尾静音（首 40 ms / 尾 150 ms）、-16 LUFS 归一、转 44.1 kHz 单声道 mp3 96–128 kbps，写入 manifest 指定 `file` 路径。
3. 质检脚本（待写）：① 226 个文件齐全、无 0 字节；② 时长区间检查；③ 峰值 ≤ -1 dBFS；④ 抽样/全量试听（至少 20 条易错读音 + 20 条随机）；⑤ 检查 6 个 reuse 键对应的单数文件存在。
4. 生成一份 `audio/voice/qa-report.md` 记录通过情况与试听备注。

## 8. 代码接入预告（待音频入库后改，本轮先锁定清单）

1. `js/audio.js`：保留 `Speech.speak` 作为**兜底**；新增按 key 播放录音队列（HTMLAudioElement，顺序 `ended` 推进 + 句间间隔，`file://` 可用）；`muted` / `cancel()` / 首次手势解锁沿用现有机制；某个 mp3 缺失或加载失败 → 自动退回 TTS 读原文本。
2. 24 处 `Speech.speak` 调用改为传 key（由 `manifest.json` 的 key 规则生成）：单词 `w_{id}_zh/_en`、题目 `q_*_{id}`、答对 `ok_*`、通关 `s_score_{score}`、数一数答对拼接 `s_dui_la + n_zh_{n} + w_{id}_zh` / `n_en_{n} + w_{id}_en_pl`。
3. 修 `pluralEn` 的 tomato/potato → tomatoes/potatoes；数一数词池按 Q2 应用剔除 3 词。
4. 预加载：进页面只加载该页音频组；`README.md` / `docs/PRD.md` 音色方案同步；`audio-masters/`、`audio/voice/_raw/` 加入 `.gitignore`。

## 9. 下一步（需要你）

**给我一个可用的 AI 配音服务/API Key**（或你用剪映/即梦等生成后把 mp3 放进对应目录）。告诉我这三项即可开跑：

| 需要 | 示例 |
| --- | --- |
| 服务/接口 | Azure Speech / 火山引擎 / 硅基流动 / OpenAI 兼容 `/v1/audio/speech` / 其他 |
| Key 与区域/Base URL | 如 `eastasia` + key；或 `https://api.xxx.com/v1` + key |
| 音色 ID | 如晓晓 `zh-CN-XiaoxiaoNeural`（+ 风格 `gentle`），或服务里的「温柔女声」ID |

> 安全提醒：Key 只用于本机批量生成脚本，不写进仓库、不写进文档；生成完可立刻吊销。
