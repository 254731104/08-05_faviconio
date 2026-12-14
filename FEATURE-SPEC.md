# Favicon.io 网站图标生成器 · 网站功能需求文档 v1.0

> 目标网站：favicon.io（favicon / placeholder 赛道，百万级月访问）
> 项目目录：`05-faviconio-网站图标生成器`，产物目录：`site/`
> 技术基线：纯静态 HTML + 原生 CSS + 原生 JS，零构建，零后端，localStorage 存储，Cloudflare Pages 直接部署；CSS 采用 `tokens.css` / `site.css` / `tools.css`，暗色主题、JSON-LD SEO、纯文本正文、`sitemap.xml` / `robots.txt` / `llms.txt` / `ads.txt`
> 制定日期：2026-12-10

---

## 1. 项目定位与复刻边界

### 1.1 一句话定位
一个在浏览器本地运行的网站图标（Favicon）生成器：输入文字或 Emoji，自定义背景色 / 文字色 / 字体 / 圆角，Canvas 实时绘制 7 种尺寸预览，一键导出 PNG / ICO / SVG / Apple Touch Icon，并生成可复制的 HTML `<link rel='icon'>` 代码片段；配套 Emoji、文字图标与教程长尾页。

### 1.2 复刻目标（与参考站一致的功能点）
| 参考站功能 | 是否复刻 | 实现方式 |
|---|---|---|
| 文本 / Emoji 输入 | ✅ | 单行输入 + grapheme 分段，最多 64 个字形 |
| 多尺寸预览 16 / 32 / 48 / 64 / 180 / 192 / 512 | ✅ | 7 个离屏 Canvas 按同一配置重绘 |
| 背景色 / 文字色自定义 | ✅ | `<input type='color'>` + HEX 输入框双向同步 |
| 字体 / 圆角自定义 | ✅ | Sans / Serif / Monospace / Rounded 四档 + 圆角比例 0 / 0.12 / 0.22 / 0.3 |
| 导出 PNG（多尺寸） | ✅ | 每尺寸 `canvas.toBlob('image/png')`，store-only ZIP 打包 |
| 导出 ICO（多尺寸封装） | ✅ | 手写 ICO 头 + 目录项，内嵌 16 / 32 / 48 / 64 的 PNG 数据 |
| 导出 SVG | ✅ | 生成 `<svg>` 字符串并做 XML 转义，Blob 下载 |
| Apple Touch Icon | ✅ | 180×180 PNG，文件名 `apple-touch-icon.png` |
| HTML `<link>` 代码片段一键复制 | ✅ | 按当前配置生成片段，Clipboard API + `execCommand` 回退 |
| 最近配置 / 收藏 | ✅ | localStorage 保存 `last-config` 与 `favorites` |
| 长尾页 `emoji-favicon` / `text-favicon` / `how-to` | ✅ | 独立页复用同一渲染内核，预置示例 |
| 账号云同步 / AI 图标生成 | ❌ | 后端依赖，改为本地配置持久化 + 示例引导 |
| 广告位 | ✅ | 预览区下方容器占位，`adsense.enabled=false` 时不注入脚本 |

### 1.3 合理补充的需求（参考站未明确但本站增强）
- **真实多尺寸渲染**：每个尺寸独立绘制字体，而不是把 512 图缩放，保证 16px 下仍清晰。
- **XML 安全转义**：SVG 导出对 `& < > ' "` 做转义，避免输入 `A&B` 时生成非法 SVG。
- **离线可用**：Canvas 绘制与导出全部本地运行，无网络请求。
- **深浅双主题**：对齐 qrcode-ai 主题系统，跟随系统 + 手动切换并持久化。
- **可访问性**：颜色输入有文本标签，预览卡片可 Tab 聚焦，复制按钮有 aria-live 反馈。
- **SEO 静态化**：每个长尾页有独立 title / description / JSON-LD，正文为纯文本，AdSense 爬虫可读。

---

## 2. 页面结构（Sitemap）

| 路径 | 页面 | 职责 |
|---|---|---|
| `/index.html` | 首页（生成器） | 左表单右预览，核心工具：输入→自定义→导出→复制代码 |
| `/emoji-favicon.html` | Emoji Favicon | 长尾页：Emoji 字形选择与示例，预填 Emoji 模式 |
| `/text-favicon.html` | 文字 Favicon | 长尾页：字母 / 首字母缩写场景说明，预填文字模式 |
| `/how-to.html` | 使用教程 | HowTo 步骤：生成、下载、上传、验证 |
| `/about.html` | 关于 | 站点故事、尺寸规范说明 |
| `/faq.html` | FAQ | 常见问题 + FAQPage JSON-LD |
| `/contact.html` | 联系 | 站内表单，`mailto` 使用站内路由，不使用 `example.com` |
| `/privacy.html` | 隐私政策 | 说明配置仅存本机、不上传 |
| `/terms.html` | 服务条款 | 导出文件使用边界与免责声明 |
| `/404.html` | 404 | 自定义错误页，返回生成器入口 |

配套静态文件：`robots.txt`、`sitemap.xml`、`llms.txt`、`ads.txt`（未开通广告时为注释占位）、`site.config.json`、`assets/css/tokens.css`、`assets/css/site.css`、`assets/css/tools.css`、`assets/js/*.js`、`assets/img/*`。

---

## 3. 核心功能详细需求

### 3.1 输入与字形解析（F-01）
**输入**：模式切换 `Text` / `Emoji` + 单行文本，最多 64 个字形（Grapheme）。
**输出**：`label` 字符串与 `graphemes` 数组，供 7 个尺寸共用。

**解析算法**：
1. 优先使用 `new Intl.Segmenter('zh', { granularity: 'grapheme' })` 分段；不支持时回退 `Array.from(input)`。
2. 超过 64 个字形时截断至 64，并显示 `已达 64 字上限`。
3. `Text` 模式允许中文 / 英文 / 数字；`Emoji` 模式允许任意 Emoji，空输入时使用示例 `🚀`。
4. 输入变更后 120ms 防抖重绘全部预览，避免连续按键卡顿。

**交互流程**：输入 → 防抖 → 重绘 → 结果卡片更新 → 代码片段同步刷新。
**快捷键**：`Ctrl/⌘+Enter` 触发下载 ZIP；`Esc` 清空输入并恢复默认标签。

### 3.2 Canvas 绘制算法（F-02）
**输入**：`{ label, graphemes, bg, fg, font, radiusRatio }`。
**输出**：7 张 Canvas 对应的 Blob（按需生成）。

**绘制步骤（按序执行）**：
1. 对每个目标尺寸 `size ∈ {16,32,48,64,180,192,512}` 创建 `size × size` 离屏 Canvas。
2. 背景：`ctx.fillStyle = bg`；若 `radiusRatio > 0`，用 `ctx.roundRect(0, 0, size, size, radiusRatio * size)`（不支持时手动 `arcTo` 回退），否则 `fillRect`。
3. 字号：`fontSize = Math.max(8, Math.min(Math.floor(size * 0.8), Math.floor(size * 0.62 / Math.sqrt(graphemes.length))))`；单字形时约 `0.62 * size`。
4. 字体栈：`'Sans' → system-ui, sans-serif`；`'Serif' → Georgia, serif`；`'Monospace' → ui-monospace, monospace`；`'Rounded' → 'Arial Rounded MT Bold', system-ui, sans-serif`；Emoji 追加 `'Segoe UI Emoji', 'Apple Color Emoji'` 兜底。
5. `ctx.textAlign = 'center'`、`ctx.textBaseline = 'middle'`、`ctx.fillStyle = fg`，绘制于 `(size / 2, size / 2 + fontSize * 0.04)` 做视觉居中微调。
6. 16 / 32px 下若字形 > 2，自动把字号再乘 0.9，避免溢出边缘。
7. 预览区用 CSS 等比缩放显示原始 Canvas，`image-rendering: auto`；不引入第三方绘图库。

**交互流程**：任一配置变化 → 全部 7 张预览重绘 → 预览卡片显示尺寸标签；点击卡片放大到 Modal（最大 512px）。

### 3.3 导出 PNG / ZIP（F-03）
- 「下载 PNG」下拉：16 / 32 / 48 / 64 / 180 / 192 / 512 七项，点击单项下载 `favicon-<size>.png`；180 项文件名为 `apple-touch-icon.png`。
- 「下载全部」：生成 store-only ZIP（不二次压缩）。最小 ZIP 写入器需实现本地文件头 `0x04034b50`、CRC32 查表、中央目录 `0x02014b50`、结束记录 `0x06054b50`。
- ZIP 内容固定 9 个文件：`favicon-16.png`、`favicon-32.png`、`favicon-48.png`、`favicon-64.png`、`apple-touch-icon.png`、`favicon-192.png`、`favicon-512.png`、`favicon.ico`、`favicon.svg`。
- 安全文件名：用户输入不进入 ZIP 文件名，全部使用固定英文名，避免路径穿越。
- 下载后延迟 60s 再 `URL.revokeObjectURL`，防止部分浏览器拦截过早释放。

### 3.4 导出 ICO（F-04）
- ICO 固定包含 16 / 32 / 48 / 64 四个尺寸，使用 Vista+ 的 PNG 压缩条目（浏览器兼容良好）。
- 文件头 6 字节：`00 00 01 00 04 00`（保留 / 类型=图标 / 数量=4）。
- 每个目录项 16 字节：宽（16/32/48/64）、高、颜色数 `0`、保留 `0`、色平面 `1`、位深 `32`、数据长度、数据偏移。
- 数据偏移从 `6 + 16 * 4 = 70` 字节开始，依次拼接四张 PNG Blob 的字节；末尾无填充。
- 不把 180 / 192 / 512 塞进 ICO：超过 256 的条目需要特殊编码，本站改为独立 PNG 输出，并在 FAQ 说明。
- 导出文件名固定 `favicon.ico`，MIME `image/x-icon`。

### 3.5 导出 SVG 与 Apple Touch Icon（F-05）
- SVG 字符串模板：`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'>` + `<rect width='512' height='512' rx='<radius*512>' fill='<bg>'/>` + `<text x='256' y='256' text-anchor='middle' dominant-baseline='central' font-family='<font>' font-size='<fontSize512>' fill='<fg>'><escapedLabel></text>` + `</svg>`。
- XML 转义映射：`& → &amp;`、` < → &lt;`、` > → &gt;`、` ' → &apos;`、` " → &quot;`，先转义再插入模板。
- Emoji 在 SVG 中的显示依赖用户系统字体；FAQ 明确提示“如需跨平台一致请使用 PNG / ICO”。
- Apple Touch Icon：使用当前 `bg / fg / font` 生成 180×180 PNG，但强制圆角 `radiusRatio = 0`（iOS 会自动遮罩圆角），文件名 `apple-touch-icon.png`。
- 两类文件均以 Blob 下载，MIME 分别为 `image/svg+xml` 与 `image/png`。

### 3.6 HTML 代码片段复制（F-06）
- 按当前导出文件生成片段：

```html
<link rel='icon' type='image/png' sizes='16x16' href='/favicon-16.png'>
<link rel='icon' type='image/png' sizes='32x32' href='/favicon-32.png'>
<link rel='apple-touch-icon' sizes='180x180' href='/apple-touch-icon.png'>
<link rel='icon' type='image/svg+xml' href='/favicon.svg'>
```

- 路径前缀取 `site.config.json` 的 `basePath`（默认 `/`），不使用 `example.com`。
- 点击「Copy code」写入剪贴板，失败时回退 `document.execCommand('copy')`；成功 toast 1.5 秒消失。
- 提供「Copy HTML / Copy Markdown」切换，Markdown 版本输出 `![favicon](/favicon-32.png)` 便于文档引用。

### 3.7 最近配置与收藏（F-07）
- 每次配置变化防抖 500ms 写入 `faviconio-last-config`；刷新后自动恢复。
- 「收藏」把完整配置 + 缩略 Data URL（≤32KB）写入 `faviconio-favorites`，最多 12 条，超出提示删除旧项。
- 「最近使用」保留 8 条配置摘要（不含图片），可一键载入。
- 收藏卡片支持重命名（内联输入）与删除；不提供云端同步。

---

## 4. 数据存储设计

| 存储项 | Key | 结构 | 上限 |
|---|---|---|---|
| 主题 | `faviconio-theme` | `'auto' | 'light' | 'dark'` | — |
| 最近配置 | `faviconio-last-config` | `{mode,label,bg,fg,font,radiusRatio}` | — |
| 收藏 | `faviconio-favorites` | `[{id,name,config,thumb,createdAt}]` | 12 |
| 最近使用 | `faviconio-recent` | `[{config,createdAt}]` | 8 |
| 代码格式偏好 | `faviconio-code-format` | `'html' | 'markdown'` | — |

- 所有 `localStorage` 读写包在 `try/catch` 中；隐私模式或配额不足时降级为内存对象，界面不报错。
- 收藏的 `thumb` 用 64×64 Canvas 的 `toDataURL('image/png')`，单条超过 32KB 时不存缩略图只存配置。
- `site.config.json` 中的 `brand`、`baseUrl`、`basePath`、`adsense.enabled` 由各页静态读取，不作为用户数据存储。

---

## 5. 响应式体验

| 断点 | 布局 |
|---|---|
| ≥1024px | 左右双栏：左表单约 34%，右预览约 66%；7 个预览按 4 + 3 网格排列 |
| 768–1023px | 左右双栏但列宽 40% / 60%，预览网格 3 列，工具栏换行 |
| <768px | 上下堆叠：表单在上、预览在下；预览网格 2 列，导出按钮固定在底部操作条 |

- 触屏：颜色选择器与单选按钮最小点击区域 44×44px；Modal 支持点击遮罩关闭。
- 键盘：所有控件 Tab 可达，`focus-visible` 2px 主题色描边；`Esc` 关闭 Modal。
- 预览卡片标注尺寸数字，避免小尺寸被 CSS 缩放后误认为实际像素。
- `prefers-reduced-motion: reduce` 时关闭 Modal 缩放动画与 toast 过渡。

---

## 6. SEO 与变现结构

- 每页 `<title>`、`<meta name='description'>`、`canonical`、OG / Twitter 卡片齐全，域名使用 Cloudflare 分配的 `*.pages.dev`。
- JSON-LD：首页 `WebSite` + `WebApplication`；`how-to.html` 用 `HowTo`；`emoji-favicon.html` 与 `text-favicon.html` 用 `HowTo` + `ImageObject`；`faq.html` 用 `FAQPage`。
- 每页正文含 ≥300 词纯文本说明（中文按字符计 ≥500 字），覆盖 “favicon generator / apple touch icon / ico / emoji favicon” 等语义，不依赖 JS 渲染。
- `sitemap.xml` 收录全部 10 个页面；`robots.txt` 用绝对 URL 指向 sitemap；`llms.txt` / `llms-full.txt` 提供 GEO 摘要。
- AdSense 位：预览区下方、FAQ 页侧栏各一个容器，`site.config.json` 中 `adsense.enabled=false` 时不注入脚本。
- Affiliate 位：how-to 页底部“推荐托管”区块（占位链接，待提供真实链接），不伪造外链。

---

## 7. 验收标准（Definition of Done）

| 编号 | 检查项 | 通过条件 |
|---|---|---|
| A1 | 多尺寸预览 | 输入 `A`、默认背景 `#4F46E5`、白色文字，7 个尺寸预览全部出现且非空白 |
| A2 | ICO 结构 | 导出 `favicon.ico` 前 6 字节为 `00 00 01 00 04 00`，目录项数 4 |
| A3 | ZIP 内容 | 下载全部得到的 ZIP 前 4 字节为 `PK`，内含 9 个约定文件名 |
| A4 | SVG 转义 | 输入 `A&B` 导出的 SVG 文本节点为 `A&amp;B`，浏览器打开无解析错误 |
| A5 | Apple Touch Icon | 生成 `apple-touch-icon.png` 为 180×180，且圆角为 0 |
| A6 | 代码片段 | 复制的 HTML 含 `sizes='32x32'` 与 `apple-touch-icon`，无 `example.com` |
| A7 | 配置持久化 | 改色并刷新后配置恢复；收藏 12 条后新增提示上限 |
| A8 | 响应式 | 375px 与 1440px 下无横向溢出，移动端可完成生成→导出→复制 |
| A9 | SEO | 10 页均有 JSON-LD，sitemap 收录 10 条，`ads.txt` 存在 |
| A10 | 占位符 | 全站 `__XXX__` 命中数 = 0，`example.com` 命中数 = 0 |
| A11 | 主题 | 切换深色后刷新仍为深色；系统偏好变化时 `auto` 模式跟随 |
| A12 | 线上验证 | Cloudflare Pages 部署后首页 200，核心功能浏览器实测通过 |

---

## 8. 交付物清单

- `site/index.html` 及 `emoji-favicon.html` / `text-favicon.html` / `how-to.html` / `about.html` / `faq.html` / `contact.html` / `privacy.html` / `terms.html` / `404.html`
- `site/assets/css/`：`tokens.css` / `site.css` / `tools.css`
- `site/assets/js/`：`render.js` / `export-png.js` / `export-ico.js` / `export-svg.js` / `snippet.js` / `favorites.js` / `theme.js` / `storage.js`
- `site/sitemap.xml`、`site/robots.txt`、`site/llms.txt`、`site/ads.txt`
- `site.config.json`（品牌 / URL / basePath / 广告配置）
- 部署后的 Cloudflare Pages 线上 URL
