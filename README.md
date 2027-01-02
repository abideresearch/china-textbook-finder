# 随身课本 · 中小学电子教材速查

[查教材](https://china-textbook-finder.pages.dev/) · [试读二年级数学下册第 35 页（印刷页）](https://china-textbook-finder.pages.dev/?book=bzg8mcx&p=35&read=1) · [GitHub Pages 备用站](https://abideresearch.github.io/china-textbook-finder/) · [域名与微信部署规划](DOMAIN_PLAN.md) · [报告问题](https://github.com/abideresearch/china-textbook-finder/issues)

面向中国大陆中小学生家庭的轻量级电子课本工具（小学一年级至初中九年级）：**永久免注册、无广告、微信打开即用**。本地秒搜，阅读器与听写模块按需加载。

## 核心功能（V2.0 B1 升级版）

- **一句话直达印刷页码**：直接输入「二下数学35页」「二下数学 P35」「一下语文写字表」「三上英语单词表」或课文标题，无需再手动换算封面与目录页数。
- **真实印刷页码校准**：对目录中具备文本层的教材逐册核验印刷页码偏移量，卡片明确标注「纸质页码已校准」或「PDF 页码」，未核验绝不猜测；阅读器内置「校准页码」功能，如印次略有差异可一键微调。
- **生字表 / 单词表快捷书签 + 极简单元报听写**：小学及初中核心语文、英语课本提供「目录 / 识字表 / 写字表 / 词语表 / 单词表」一键跳转；并从课本原文词表提取真实词汇，内置免登录单元报听写器（支持美音/英音/普通话、定时自动播报、乱序与错词重听）。
- **微信家长群分享与黑白省墨打印图**：阅读器一键生成「黑白去底省墨图（推荐打印）」或「原色高清图（发群求助）」，微信内长按图片即可保存相册或转发给微信打印小程序；「分享」一键复制含书名与直达页码的微信友好文案。
- **多孩家庭书架 + 零登录备份同步**：支持按孩子建分组（如「哥哥」「妹妹」），自动记住上次阅读页码并在首页显示「继续阅读」；支持将整套书架与进度生成短链发给家人或“文件传输助手”，清理微信缓存也能一键恢复。
- **地区常见版本优先排序**：可选北京、天津、上海（五四）、江苏、浙江、广东/深圳，把本地常见版本置顶提示（仍保留全部版本供核对）。
- **自定义域名自动中转 + 弱网加速**：兼容任意绑定到 Cloudflare Pages 的自定义域名（`.com` / `.page` / `.app` 等），自动启用同域 `/book-data/*` 字节流中转，并加入 24 MB 内存块缓存、空闲下一页预取与固定提交 SHA 回退。详见 [DOMAIN_PLAN.md](DOMAIN_PLAN.md)。

## 版本核对与透明声明

对照 [上游目录](https://github.com/NBrangerF/China-Textbook-New/blob/a986e4f3193b384d25413b267c776c5e26de4b8d/catalog.json) 收录小学 150 本、初中 89 本（共 239 本），并逐册扫描核验印刷页码偏移、目录书签、版权页版次与 ISBN。课程标准年份不能代替实际出版印次，请始终对照孩子学校所发教材封面与目录核对。

| 目录标记 | 数量 | 说明 |
| --- | ---: | --- |
| 2022 课标修订 | 189 | 按 2022 年版课标修订（2024–2026 年分步覆盖 1–9 年级） |
| 较早版本 | 46 | 上游标“现行版”，卡片以醒目琥珀色提醒核对 |
| 地理图册 | 4 | 七、八年级配套图册 |

本站按需读取公开教材字节范围，不在服务端存储教材文件；版权归各权利人所有。如链接失效、版本不符或涉及权利反馈，请在 [Issues](https://github.com/abideresearch/china-textbook-finder/issues) 说明（请勿上传学生个人信息或整本教材）。

## Maintenance & Deployment

- Run `node test.cjs` for full offline verification (239 books, natural language search, printed page calibration, TOC/dictation integrity, custom-domain relay, chunk cache, and Cloudflare `_worker.js` validation).
- **Cloudflare Pages Deployment** (recommended with custom domain — see [DOMAIN_PLAN.md](DOMAIN_PLAN.md)):
  - Include at root: `index.html`, `compat.js`, `reader.mjs`, `dictation.mjs`, `pdf.min.mjs`, `pdf.worker.min.mjs`, `worker.mjs`, `toc-index.json`, `dictation-data.json`, `PDFJS-LICENSE.txt`, `_routes.json`, `_worker.js`.
  - Only `/book-data/*` invokes `_worker.js` (includes `/book-data/ping` health check).
  - Verify `GET /book-data/ping` returns `200 OK` and `HTTP 206` range delivery on your custom domain before sharing in WeChat.
- The reader uses [Mozilla PDF.js 4.10.38](https://github.com/mozilla/pdf.js/releases/tag/v4.10.38) under the [Apache 2.0 license](PDFJS-LICENSE.txt), served locally with zero remote third-party scripts.
