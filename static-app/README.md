# 小黑猫存钱本（原生静态版）

零依赖、纯原生 **HTML + CSS + JavaScript** 重构版本，专为 **GitHub Pages（含 `/Cat/` 子路径）** 以及 **Android Chrome / iOS Safari / 桌面 Chrome** 优化。

> 原 React + Vite + Express 项目（根目录 `src/`、`server.ts`、`package.json`、`vite.config.ts`、`public/`、`index.html`、`.github/workflows/deploy.yml`）**完整保留、未被覆盖**，可随时恢复或回滚。

---

## 一、迁移前分析与方案

### 1. 原项目白屏原因排查
- **运行时体积大**：原项目打包了 React、Recharts、Motion、Lucide、date-fns、`@google/genai` SDK 等依赖，在部分移动端网络和老旧 WebView 中首屏解析慢或加载失败。
- **ES Module + 子路径兼容性**：GitHub Pages 部署在 `/Cat/` 子路径时，如果路径处理、Service Worker `navigateFallback` 或模块脚本加载出现偏差，会导致直接白屏。
- **缺少异常兜底 UI**：原入口没有启动超时与全局错误提示，一旦初始化异常或本地存储被限制，页面只会呈现空白。

### 2. 依赖移除与原生替代方案

| 原项目依赖 | 处理方式 | 原生替代文件 |
| --- | --- | --- |
| `react` / `react-dom` | 移除 | `js/app.js` + `js/views-*.js`（模板渲染 + 事件委托） |
| `vite` / `@vitejs/plugin-react` / `typescript` | 移除 | 无需构建，直接静态托管（经典 `<script>` 按序加载） |
| `express` / `better-sqlite3` / `tsx` | 移除 | 纯浏览器端运行，无需后端 |
| `tailwindcss` | 移除 | `css/style.css`（完整 Apple HIG 双主题 CSS 变量与组件） |
| `recharts` | 移除 | `js/charts.js`（零依赖响应式 SVG 折线图/柱状图/环形图） |
| `lucide-react` | 移除 | `js/icons.js`（内联 SVG 图标 + 极简小黑猫徽标） |
| `date-fns` | 移除 | `js/dates.js`（Safari 安全日期解析与格式化，避免 `YYYY-MM-DD HH:mm:ss` 解析失败） |
| `framer-motion` | 移除 | 原生 CSS 轻量过渡动画 |
| `@google/genai` | 移除 | `js/views-more.js` 中直接调用 Gemini REST `fetch`（可选功能，默认不触发） |

### 3. 功能模块映射

| 原模块 | 原生静态版 | 说明 |
| --- | --- | --- |
| `src/utils/finance.ts` | `js/finance.js` | 等额本金房贷、自动已还期数、公积金月冲现金流估算、提前还款模拟、失业续航计算 |
| `src/utils/storage.ts` | `js/storage.js` | IndexedDB 主存储 + 旧 `localStorage` 无损迁移 + 快照备份/恢复 + JSON/CSV 导入导出 |
| `src/utils/theme.ts` | `js/storage.js` + `index.html` | 首屏无闪烁主题初始化，支持浅色 / 深色 / 跟随系统 |
| `Home` / `Ledger` / `CalendarCheckIn` / `Budget` / `Goals` / `Accounts` | `js/views-core.js` | 首页、记账与日历打卡、月度预算、储蓄目标、净资产账户（不含房贷负债） |
| `NewHome` / `Mortgage` / `Unemployment` | `js/views-house.js` | 新房入住成本与月固定支出、房贷计算器与提前还款对比、失业生存模拟 |
| `Reports` / `Chat` / `Settings` | `js/views-more.js` | 收支统计图表、可选 AI 伙伴对话、数据与外观设置 |
| `App.tsx` + 各弹窗组件 | `js/app.js` | 全局状态、路由视图切换、移动端底部抽屉、弹窗表单、防失焦实时计算保存 |

---

## 二、数据结构与 IndexedDB 迁移

- **IndexedDB 数据库**：`KuroNekoLedgerDB`（版本 `1`）
  - `kv` 对象仓库：保存主数据键 `kuroneko_ledger_store_v1`
  - `backups` 对象仓库：保存最近最多 10 份自动/手动快照（供一键恢复）
- **降级兜底**：如果浏览器隐私模式禁用 IndexedDB，会自动降级到 `localStorage` / 内存模式，并确保页面正常启动不白屏。
- **历史数据无损迁移**：
  - 首次打开原生静态版时，自动检测旧版 `localStorage['kuroneko_ledger_store_v1']`。
  - 如存在历史记录且 IndexedDB 尚无数据，会自动执行 `normalizeStore` 迁移写入 IndexedDB 并创建一份迁移快照。
  - **原 `localStorage` 数据键保持不动作为安全备份**，不会删除或覆盖用户原有记录。
- **兼容旧版字段**：完整保留 `accounts`、`transactions`、`characters`、`messages`、`goals`、`budgets`、`customCategories`、`homePlan`、`mortgage`、`unemployment`、`settings`、`nextIds` 等全部数据结构；保留「其他借款」文案及净资产不显示房贷负债的规则。

---

## 三、部署到 GitHub Pages（`/Cat/` 子路径）

本目录内所有静态资源均使用 **相对路径 `./`**，且未采用 ES Modules 或构建步骤，可直接在任意子路径（如 `https://<用户名>.github.io/Cat/`）运行。

### 方式一：使用新增的手动部署工作流（推荐）
1. 推送代码到 GitHub 仓库。
2. 打开仓库的 **Actions** 页面。
3. 选择 **Deploy Static App to GitHub Pages** 工作流，点击 **Run workflow**。
   - 原 `.github/workflows/deploy.yml` 完整保留，不会被修改。

### 方式二：手动上传 / 修改 Pages 源目录
- 可直接将 `static-app/` 目录内的全部文件发布到 `gh-pages` 分支根目录，或在现有工作流中将上传产物路径指向 `./static-app`。

### 离线缓存说明
- `sw.js` 使用独立缓存名 `kuroneko-static-v1`，仅缓存 `./` 作用域内的静态文件，逐个安全缓存避免单文件失败拖垮安装。
- `index.html` 内置 `window.__knBooted` 启动检测与全局错误提示层；如极端环境下出现异常，会直接显示可复制的错误信息和「重新加载 / 重置缓存」按钮，杜绝静默白屏。

---

## 四、恢复原项目

如需切换回原 React + Vite + Express 项目，直接使用仓库根目录原本的 `npm run dev` / `npm run build` 或 `.github/workflows/deploy.yml` 即可，原代码与数据结构完全保持原状。
