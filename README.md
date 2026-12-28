# 中小学电子教材速查（1–9 年级）

一个为微信手机端优化的静态检索页：按学段、年级、学科、版本、关键词和目标页码查找小学至初中电子教材。

- 收录 **239** 本 PDF 教材（小学 150 本、初中 89 本）
- 其中 **189** 本为 2022 课标修订版，**46** 本为现行版，**4** 本为地理图册
- **143** 本可在 [kebiao.org](https://www.kebiao.org/textbooks) 在线翻书
- 单文件 `index.html`，无外部 CDN、字体或脚本，适合在国内微信内置浏览器打开

## 功能

- 学段：全部 / 小学 / 初中
- 年级快捷条随学段联动；初中包含六年级，以覆盖沪教版五四学制的两本数学
- 学科、版本下拉随当前学段和年级更新
- 关键词搜索书名、学科、版本
- 输入目标页码后，只保留页数不少于该页码的教材，PDF 按钮变为「PDF 第 N 页」，链接带 `#page=N`（按 PDF 页序，可能与印刷页码略有差异）
- 快捷筛选：仅看 2022 修订版、仅看支持在线翻书、重置
- 有在线翻书链接的教材，主按钮为「在线翻书」，旁边为「下载 PDF」；其余教材主按钮为「下载 PDF」，旁边为 GitHub 入口
- 每次显示 40 本，可点「加载更多」

微信里如果「下载 PDF」较慢或打不开，点右上角「⋯ → 在浏览器打开」。

## 部署到 Cloudflare Pages

1. Cloudflare 控制台 → Workers & Pages → Create → Pages → Connect to Git，选择本仓库。
2. 构建设置：
   - Framework preset: `None`
   - Build command: 留空
   - Build output directory: `/`
3. 保存并部署。之后推送到 `main` 会自动更新。

也可以在仓库 Settings → Pages 中，选择 Deploy from a branch：`main` / `/ (root)`，一键启用 GitHub Pages。

## 来源与说明

- 教材目录与 PDF：[NBrangerF/China-Textbook-New](https://github.com/NBrangerF/China-Textbook-New)（目录更新于 2026-12-21）。超过 95 MB 的 23 本位于该仓库的 [big-files Release](https://github.com/NBrangerF/China-Textbook-New/releases/tag/big-files)。
- 在线翻书：[kebiao.org 教材页](https://www.kebiao.org/textbooks)
- 本仓库只提供检索索引，不托管教材文件。教材版权归原出版单位所有。
