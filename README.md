# China Textbook Finder · 中小学电子教材速查

[打开教材速查](https://china-textbook-finder.pages.dev/) · [查看单本示例](https://china-textbook-finder.pages.dev/?book=bzg8mcx&page=35) · [报告问题](https://github.com/abideresearch/china-textbook-finder/issues) · [Abide Research](https://github.com/abideresearch)

A mobile catalog of Chinese school textbooks for grades 1–9. The single HTML file includes the search index and links to third-party readers and PDFs.

## 家长使用指南

- 搜“二下数学”“初一英语人教版”或“3年级英语 PEP”。也可以点年级，再选学科、册次和版本。五四学制六年级数学可在“更多筛选”里选初中。
- 请核对学校课本的封面、出版社、版次和英语起始年级。“现行版”沿用来源目录的标注，收录范围有限。
- 点星标收藏常用教材。书架只保存在当前浏览器中，清理浏览器数据会丢失，微信和系统浏览器之间不一定共享。
- 点“复制链接”后粘贴到微信，对方打开就能看到指定教材。不支持自动复制时可长按复制。
- 微信里优先试“在线翻书”。如果加载失败，可从右上角菜单选择在浏览器打开，或复制单本链接。GitHub 在部分网络下可能很慢或无法连接，大文件建议使用 Wi-Fi。
- “更多筛选”里的页码指 PDF 页序。第 35 页会生成 `#page=35`，并排除不足 35 页的记录。是否跳页取决于阅读器，在线翻书会尝试通过 `read?page=35` 打开对应 PDF 页序。下载后通常需要手动翻页，印刷页码可能与 PDF 页序不同。

## 目录与权利说明

2026-12-21 的目录快照含小学 150 本、初中 89 本。189 本标注为 2022 修订版，46 本标注为现行版，另有 4 本地理图册。

| 来源 | 范围 |
| --- | --- |
| [China-Textbook-New](https://github.com/NBrangerF/China-Textbook-New) | 239 个 PDF 入口，其中 23 个指向 [big-files](https://github.com/NBrangerF/China-Textbook-New/releases/tag/big-files) |
| [kebiao.org](https://www.kebiao.org/textbooks) | 143 个目录入口，按外站路径生成阅读链接。若直达失败可点版本旁的“目录”再选“看原书”，实际版本与页序请在打开后核对 |

本站只提供检索与外链，不托管教材文件。版权归各权利人所有。收录链接不代表获得再分发许可。外站自行管理其内容、可用性及隐私政策。

如链接失效、版本错配或涉及权利问题，请在 [Issues](https://github.com/abideresearch/china-textbook-finder/issues) 提供书名、版本、链接和问题说明。公开反馈请勿上传学生信息、身份证明或完整教材。

## Maintenance

Open `index.html` directly for a local check. Run `node test.cjs` from the repository root to verify counts, search cases, share IDs and URL structure. This offline test does not check live HTTP responses or reader content.

The production site uses [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). A push to `main` alone does not publish a release. Upload a ZIP with only `index.html` at its root, test a preview, then publish the same file to production. Keep the previous deployment for rollback.

When updating the catalog, retain existing book identifiers for unchanged editions and rerun the tests. Check redirected PDF responses, large files and reader titles separately. Test both mobile WeChat and a standalone browser before broad distribution.

