# China Textbook Finder · 中小学电子教材速查

[查教材](https://china-textbook-finder.pages.dev/) · [试读二年级数学下册第 35 页](https://china-textbook-finder.pages.dev/?book=bzg8mcx&page=35&read=1) · [GitHub Pages 备用站](https://abideresearch.github.io/china-textbook-finder/) · [报告问题](https://github.com/abideresearch/china-textbook-finder/issues)

A mobile catalog of Chinese textbooks for grades 1–9 with a touch-friendly PDF reader. Search runs locally. The reader loads only on demand.

## 家长使用指南

- 搜“二下数学”“初一英语人教版”或“三上英语 PEP”。也可以点年级，再选学科、册次和版本。五四学制六年级数学可在“更多筛选”里选初中。
- 点“在线翻书”后默认显示整页。双指缩放、双击放大或还原，放大后单指拖动。整页时左右滑动可翻页，也可以用下方按钮或输入页码跳转。横屏看小字可点“适合页宽”。
- PDF 从封面起计数，可能和印刷页码不同。“复制链接”可分享教材卡片，阅读时转发当前网址可定位到这一页。收藏只保存在当前浏览器里。
- 网络慢时可切换“备用网站”，也可在微信右上角选择用浏览器打开。PDF 来自 GitHub，在部分网络下可能无法连接，大文件建议使用 Wi-Fi。外站的版本、页序和缩放方式可能不同。
- 直接打开 PDF 时，能否按链接中的 `#page=35` 跳页取决于浏览器，下载后通常需要手动翻页。

## 版本核对

2026-12-28 对照 [上游目录](https://github.com/NBrangerF/China-Textbook-New/blob/a986e4f3193b384d25413b267c776c5e26de4b8d/catalog.json) 的 2026-12-21 快照，收录小学 150 本、初中 89 本。课程标准年份不能用来判断出版或印刷年份。请对照学校发的教材封面、出版社、版权页和目录。英语请留意起始年级。

| 目录标记 | 数量 | 说明 |
| --- | ---: | --- |
| 2022 课标修订 | 189 | 上游标为按 2022 年版课标修订，最新印次未经逐册核验 |
| 较早版本 | 46 | 上游称“现行版”。含 44 本下册及四、五年级人音版音乐上册 |
| 地理图册 | 4 | 七、八年级配套图册 |

216 本提供国家平台原页入口。143 本另有 [kebiao.org](https://www.kebiao.org/textbooks) 备用阅读入口。本站按需从 [China-Textbook-New](https://github.com/NBrangerF/China-Textbook-New) 读取公开 PDF 数据，23 本大文件使用上游分段文件。主站优先通过同域的 Cloudflare Pages Function 按需转发指定教材的字节范围，不保存教材。若该线路不可用，阅读器会尝试直接连接 GitHub。GitHub Pages 备用站只用直连。本站不保存、打包或托管教材文件。版权归各权利人所有，收录链接不代表获得再分发许可。外部服务自行管理其可用性和隐私政策。

如链接失效、版本不符或涉及权利问题，请在 [Issues](https://github.com/abideresearch/china-textbook-finder/issues) 提供书名、版本、链接和问题说明。公开反馈请勿上传学生信息或整本教材。

## Maintenance

Serve this folder over HTTP(S) with JavaScript MIME types for .mjs. Run `node test.cjs` for offline catalog checks. Keep book IDs stable across catalog updates. Recheck byte lengths, page counts, split boundaries, reader links and platform references whenever files change. Verify a normal book and a multipart book on mobile before release.

The reader uses [Mozilla PDF.js 4.10.38](https://github.com/mozilla/pdf.js/releases/tag/v4.10.38) under the [Apache 2.0 license](PDFJS-LICENSE.txt). The two minified modules come from cdnjs and are served locally. No remote scripts are loaded. For [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/), zip index.html, compat.js, all four .mjs files, PDFJS-LICENSE.txt, _routes.json and _worker.js at the root. Only /book-data/* uses the function. Synchronize the allowlist in _worker.js with the HTML catalog when updating titles. Verify HTTP 206 and the Content-Range header on a preview deployment. Preview before publishing. GitHub Pages tracks main separately.
