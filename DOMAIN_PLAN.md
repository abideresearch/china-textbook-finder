# 「随身课本」域名、网络加速与微信可用性全面规划

> 面向 **B1 公开长期产品形态**，结合谷歌域名体系（Google Registry / Google Cloud Domains / Google 托管域）、Cloudflare Pages 架构与中国大陆微信真实网络环境制定。

---

## 一、现状痛点诊断

1. **默认托管后缀在微信内先天受限**
   - 当前主站使用 `china-textbook-finder.pages.dev`。在国内网络环境下，`*.pages.dev` 存在普遍的 DNS 污染与慢速丢包；微信内置浏览器也对公共托管二级域名风控极严，容易出现“已停止访问该网页”或风险提示。
2. **旧代码硬编码域名导致绑定自定义域名后中转失效**
   - 旧版 `reader.mjs` 写死了仅当 `location.hostname` 匹配 `china-textbook-finder.pages.dev` 时才走同域 `/book-data/*` 中转。一旦绑定自定义域名，阅读器会跳过中转直接连 GitHub，导致国内打不开。
   - **已在 V2.0 代码中彻底修复**：任何自定义域名（非 `github.io` / `file:`）都会自动启用同域 `/book-data/*` 中转，并自动探测失败回退。

---

## 二、关于“谷歌域名”与谷歌生态的选型核查

在规划前，先澄清与“谷歌域名”相关的三类实际选项及其在中国大陆的真实表现：

| 选项类型 | 代表域名 / 平台 | 中国大陆直连 | 微信内置浏览器 | 工信部 ICP 备案 | 定位建议 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Google 免费托管域** | `*.web.app` / `*.firebaseapp.com` / `*.ai.studio` | 不可直连（受限） | 无法打开 | 不支持 | **不适合作为国内家长入口**；仅适合海外演示或 `abide-lab` 类国际项目 |
| **Google Registry 新后缀** | `.app` / `.dev` / `.page` / `.how` | 绑定独立域名后可访问（视 CDN 线路） | 正常合规内容可打开，但无法接 JSSDK 卡片 | **不支持**（工信部尚未批复） | 适合做**极简品牌短域 / 海外华人家长入口**（例如 `keben.page` / `suishen.app`），全站强制 HSTS HTTPS |
| **通用顶级域（`.com` / `.cn`）** | 通过 Google Cloud Domains / Cloudflare / 国内注册商注册的 `.com` | 绑定 Cloudflare Pages 可用；备案后可接国内 CDN 秒开 | 最佳；备案后可配置公众号 JSSDK 自定义卡片、避免拦截 | **完全支持** | **最推荐作为国内家长主入口域名**（留足后期备案与国内加速的升级通道） |

> 注：原面向个人的 Google Domains 零售业务已迁至 Squarespace Domains；企业/开发者可通过 **Google Cloud Domains** 或 **Cloudflare Registrar** 注册 `.com` 或 Google Registry 旗下 `.page` / `.app` 域名。

---

## 三、推荐的双轨域名与部署架构

```text
国内微信家长主入口 ──▶ 主域（推荐 .com，如 suishenkeben.com / kebenjia.com）
                         ├─ 阶段 1（零成本快速上线）：DNS 托管在 Cloudflare → 绑定 Cloudflare Pages Custom Domain
                         │    自动获得 HTTPS 完整证书链 + 同域 /book-data/* 字节流中转
                         └─ 阶段 2（流量增长后无缝升级）：办理个人/主体 ICP 备案 → 接入国内边缘节点（如腾讯云 EdgeOne / 阿里云 ESA）
                              + 绑定微信公众号 JS 接口安全域名，解锁美观的微信分享图文卡片

品牌短域 / 海外入口 ──▶ Google Registry 域名（可选，如 keben.page / suishen.app）
                         └─ 同样绑定到同一 Cloudflare Pages 项目，零重复部署，作为海外华人家庭与快捷访问域

备用容灾入口 ────────▶ china-textbook-finder.pages.dev（测试预览）
                       abideresearch.github.io/china-textbook-finder/（纯静态直连兜底）
```

### 为什么推荐「.com 主域 + 可选 .page/.app 谷歌后缀」？
1. **进可攻、退可守**：第一天只需把域名 NS 指向 Cloudflare 并绑定到 Cloudflare Pages，**0 元服务器成本**即可摆脱 `pages.dev` 拦截；等用户量上来需要国内极速打开或微信自定义分享卡片时，`.com` 可以直接走工信部 ICP 备案，不用换域名、不丢失家长收藏和历史分享链接。
2. **谷歌后缀的独特价值**：如果你已有或偏好 Google Registry 域名（尤其是 `.page`——天然呼应“翻书、每一页课本”，或 `.app`），它们天生强制 HSTS HTTPS、信誉干净、视觉辨识度极高，可直接绑定同一套代码作为品牌域名或第二入口。
3. **书签与链接永久稳定**：新版代码中的分享链接与家庭书架恢复链接全部基于当前访问的 `location.origin` 动态生成，且教材 ID（`b...`）保持永久稳定，换域名或增补书目时旧链接逻辑平滑兼容。

---

## 四、选名与域名命名建议（面向国内家长）

| 方向 | 推荐候选（示例，注册前核查可用性） | 特点 |
| :--- | :--- | :--- |
| **直白好记（`.com` 主域）** | `suishenkeben.com` / `fankeben.com` / `kebenjia.com` / `chakeben.com` | 拼音直读，家长口口相传不易拼错，支持后续 ICP 备案 |
| **谷歌后缀极简短域（`.page` / `.app`）** | `keben.page` / `shujia.page` / `keben.app` | 简短美观、强制 HTTPS，适合印在海报/二维码或发给海外华人家庭 |
| **统一到 Abide 品牌体系** | `keben.你的主域名` | 若已有备案主域名，直接开二级域名最快零成本落地 |

---

## 五、上线绑定操作清单（5 步完成）

1. **注册域名**：注册主域（优先 `.com`；如需同步占位品牌短域，可配 `.page` 或 `.app`）。
2. **接入 Cloudflare DNS**：在 Cloudflare 添加站点，按提示修改域名的 Nameserver（若在 Cloudflare Registrar 注册则自动完成）。
3. **绑定 Cloudflare Pages**：
   - 进入 Cloudflare Dashboard → **Workers & Pages** → `china-textbook-finder` → **Custom domains** → **Set up a custom domain**。
   - 输入主域名（如 `keben.xxx`），等待 SSL 证书签发完成（通常 1–5 分钟）。
   - 开启 **Always Use HTTPS** 与 **TLS 1.3**（确保微信 X5/WKWebView 证书链完整）。
4. **验证中转与微信实测**：
   - 访问 `https://你的域名/book-data/ping`，确认返回 `200 OK`（代表同域中转已激活）。
   - 在微信内点开 `?book=bzg8mcx&page=35&read=1`，验证是否直接打开**数学二年级下册第 35 页（印刷页）**且无拦截提示。
   - 分别用中国移动 / 联通 / 电信 4G/5G 网络在微信内测试普通教材与 100MB+ 分段教材。
5. **后续国内加速与微信卡片升级（可选，当自然访问量显著增长时）**：
   - 办理 `.com` 域名 ICP 备案；
   - 接入国内支持边缘函数的 CDN（或在域名下配置分线路 DNS 解析：国内走备案节点，海外走 Cloudflare Pages）；
   - 配置公众号 JS 接口安全域名，为每一页链接生成带封面缩略图与书名页码的微信原生分享卡片。
