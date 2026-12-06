# Astro-Slate

一个基于 **Astro 7 + React + Tailwind CSS 4** 构建的现代极简、非二次元个人技术博客与数字花园主题。

> **命名寓意**：**Slate** 既代表克制的「冷岩灰 + 钴蓝」视觉体系，也寓意一块干净专注的「书写石板（Clean Slate）」——剥离冗余装饰，把阅读与创作体验归还给文字、思考与作品本身。

- 仓库地址：https://github.com/Ryderwe/astro-slate
- 开源协议：**AGPL-3.0**（使用、修改与部署前请阅读 [LICENSE](./LICENSE)）

---

## 前生与致谢（Origin & Lineage）

**Astro-Slate** 并非凭空从零编写，而是站在优秀开源项目肩膀上的深度视觉重塑与功能演进版本：

```text
Hexo Theme Shoka  ──▶  cosZone/astro-koharu  ──▶  Astro-Slate
  (经典设计灵感)         (现代 Astro 工程底座)       (去二次元极简重塑 + 数字花园扩展)
```

1. **设计渊源**：整体信息架构与诸多 Markdown 增强语法最初灵感来源于 Hexo 经典主题 [Shoka](https://shoka.lostyu.me/computer-science/note/theme-shoka-doc/)。
2. **直接前生**：本项目直接 Fork / 演进自 [cosZone/astro-koharu](https://github.com/cosZone/astro-koharu)（由 [@cosZone](https://blog.cosine.ren/) 打造的优秀粉蓝二次元风 Astro 博客主题）。
3. **本分支的演进方向**：
   - **完整保留**了 `astro-koharu` 扎实的工程底座：Astro Content Collections、四语 i18n 镜像路由（中/英/日/韩）、Shoka Markdown 增强、浏览器写作室（Writing Room）、本地 CMS、Pagefind 全文搜索、LQIP 占位图、落款（Colophon）、语义相似度推荐、AI 摘要、AES-256-GCM 加密文章等。
   - **全面重构视觉**：移除二次元/粉蓝/樱花飘落等 ACG 装饰元素，重塑为**冷岩灰中性色 + 钴蓝/靛蓝主色**的极简科技博客风格，替换系统无衬线字体与几何视觉标识，并重新生成 21 张非二次元 WebP 封面/横幅/头像与 LQIP 数据。
   - **补全独立博客与数字花园能力**：新增朋友圈式「随手记」、微信读书对接与写实木质书架陈列柜、项目作品集、Now / Uses（含设备购入价与实时递减日均成本）、构建期自动 OG 封面图、全局 `Cmd/Ctrl + K` 命令面板、一键导出分享长图与 GitHub Actions 自动化流水线。

感谢上游 [astro-koharu](https://github.com/cosZone/astro-koharu) 与 [Hexo Shoka](https://shoka.lostyu.me/computer-science/note/theme-shoka-doc/) 社区的杰出工作。本项目遵循上游同样的 **AGPL-3.0** 协议开源。

---

## 核心特性

### 1. 现代极简非二次元视觉
- **配色体系**：冷岩灰中性背景 + 钴蓝/靛蓝主色调，支持浅色 / 深色模式 View Transitions 圆形扩散切换。
- **零外部字体负担**：采用跨平台系统无衬线字体栈与等宽代码字体，聚焦 Core Web Vitals 性能表现。
- **开箱即用资源**：内置 21 张非二次元极简摄影/几何 WebP 封面图与构建期 LQIP 模糊占位。

### 2. 随手记（`/notes`）—— 仿微信朋友圈短图文信息流
- **纯 Markdown 驱动**：每条动态存放在 `src/content/notes/`，支持置顶、心情、定位、标签、链接分享卡与 **1–9 图自适应网格**（点击唤起原生 Lightbox 缩放预览）。
- **完整浏览体验**：标签筛选（同步 `?tag=`）、即时关键词搜索（同步 `?q=`）、“加载更多”渐进分页、锚点直达、独立 RSS 订阅（`/notes/rss.xml`）、首页最新动态条与底部评论区。
- **双端发布工作流**：
  - 命令行快发：`pnpm note "今天重构了模块边界" --mood 思考 --tags 工程 --images a.png,b.png --link https://...`（自动 `sharp` 压缩转存 WebP）。
  - 本地 CMS 可视化发布器：`pnpm cms` 内置随手记管理页，支持拖拽多图上传、置顶与删除。

### 3. 微信读书对接 + 写实木质书架陈列柜（`/reading`）
- **写实实体陈列柜视图**：默认将书籍以 2:3 实体精装书比例立于带厚度、顶光与底部投影的木质层板上（浅色温润橡木 / 深色沉稳胡桃木），含书脊高光、右侧书页叠层与悬停微抬起效；无封面书籍自动生成极简排版精装封面。
- **点击书本查看详情**：点击任意书本弹出居中详情卡片，展示评分、阅读进度条、累计阅读时长、个人书评与微信读书划线/想法笔记；随时可一键切换为「清单」列表视图。
- **微信读书自动同步（`pnpm sync:weread`）**：
  - 通过本地 `.env` 或 GitHub Secrets 中的 `WEREAD_COOKIE` 拉取书架、进度、阅读时长与划线笔记。
  - 封面图自动下载并转为本地 WebP（`public/img/books/`），杜绝图床防盗链；与 `config/site.yaml` 中的手动书影记录自动合并去重。
  - 内置 GitHub Actions 每日定时同步工作流（`.github/workflows/sync-weread.yml`），Cookie 过期时自动保留旧快照不破坏站点。

### 4. 独立博客个人栏目页
- **项目作品集（`/projects`）**：YAML 驱动，支持方向筛选、活跃/维护/构建中/归档状态指示、技术栈标签与源码/访问链接。
- **近况（`/now`）**：记录近期构建、学习与生活节奏（灵感来自 [nownownow.com](https://nownownow.com/about)）。
- **装备与工具（`/uses`）**：硬件、编辑器与工作流清单（灵感来自 [uses.tech](https://uses.tech)），支持记录**购入价格、购入日期与可选退役日期**——页面在浏览器端按当天日期**实时递增已使用天数、自动递减每日均价**，并汇总设备总投入与合计日均成本。

### 5. 效率、SEO 与传播增强
- **构建期自动生成文章 OG 封面图（`/og/[...slug].png`）**：未手动设置 `cover` 的文章自动生成 1200×630 暗岩灰 + 钴蓝几何社交卡片（支持中英文混排自动断行）。
- **全局命令面板（`Cmd/Ctrl + K`）**：在保留 Pagefind 全文搜索的同时，集成全站快速跳转、深浅色切换、复制当前链接、切换语言与 `>` 命令模式 + 键盘上下/回车导航。
- **一键导出分享长图卡片**：随手记与文章顶部操作栏均支持零依赖 Canvas 2D 渲染，一键下载自适应深浅主题的 1080px 高清 PNG 分享长图。
- **内置 GitHub Actions 流水线**：
  - `ci.yml`：Push / PR 自动执行 Biome Lint、Astro 类型检查、全量单元测试与生产构建。
  - `deploy-pages.yml`：推送 `main` 自动构建并发布至 GitHub Pages。
  - `sync-weread.yml`：每日定时同步微信读书书架快照。

---

## 快速开始

环境要求：**Node.js >= 22.20.0** 与 **pnpm 10.28.2**。

```bash
git clone https://github.com/Ryderwe/astro-slate.git
cd astro-slate
pnpm install
pnpm dev
```

访问 `http://localhost:4321` 即可预览站点。修改 [config/site.yaml](./config/site.yaml) 替换站点信息、作者、导航、项目、书影、近况与装备后，重启开发服务器生效。

---

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器（`http://localhost:4321`） |
| `pnpm build` | 构建生产静态站点（含 Pagefind 索引与 `/og/*.png` 封面） |
| `pnpm preview` | 预览生产构建产物 |
| `pnpm cms` | 启动本地 CMS 与写作室（`http://localhost:4322`） |
| `pnpm note "内容" [选项]` | 命令行发布一条随手记（`pnpm note --help` 查看全部参数） |
| `pnpm sync:weread` | 同步微信读书书架、封面与划线笔记（`pnpm sync:weread --help`） |
| `pnpm koharu` | 交互式主题 CLI（新建文章、备份/还原、生成 LQIP/AI 摘要/语义推荐） |
| `pnpm lint:fix` | 运行 Biome 代码检查与自动格式化 |
| `pnpm check` | 运行 Astro + TypeScript 严格类型检查 |
| `pnpm test` | 运行全部原生 `node:test` 单元测试套件 |

---

## 特色配置说明

### 1. 同步微信读书书架

1. 浏览器登录 https://weread.qq.com/，按 `F12` 打开 **Network** 面板刷新页面；
2. 选中任意 `weread.qq.com` 请求，复制请求头中的完整 `Cookie` 值；
3. 本地同步写入 `.env`（已加入 `.gitignore`，不会提交到 Git）：

```bash
WEREAD_COOKIE="wr_vid=...; wr_skey=..."
```

然后运行：

```bash
pnpm sync:weread
```

如需每日自动更新，在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中添加名为 `WEREAD_COOKIE` 的 Repository Secret 即可。

### 2. 配置装备购入价与动态日均成本

在 [config/site.yaml](./config/site.yaml) 的 `uses:` 段中为设备添加 `price` 与 `purchasedAt`：

```yaml
uses:
  groups:
    - title: 硬件设备
      icon: ri:macbook-line
      items:
        - name: MacBook Pro (Apple Silicon)
          detail: 主力开发机，静音且续航稳定
          price: 15999
          currency: '¥'          # 可选，默认 ¥
          purchasedAt: '2024-03-15'
          # retiredAt: '2026-06-01'  # 可选：退役设备可锁定计算截止日
```

### 3. 部署到 GitHub Pages

本项目已内置 [.github/workflows/deploy-pages.yml](./.github/workflows/deploy-pages.yml)。只需在 GitHub 仓库进入 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，之后每次推送 `main` 即可自动构建并上线。

---

## 许可协议

本项目继承自 [cosZone/astro-koharu](https://github.com/cosZone/astro-koharu)，继续以 **GNU Affero General Public License v3.0 (AGPL-3.0)** 许可开源，详情请参阅 [LICENSE](./LICENSE)。
