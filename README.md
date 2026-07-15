# 金融高精度计算器（浏览器扩展）

> 基于 **Vue 3 + Vite + TypeScript + Manifest V3** 构建的浏览器插件，
> 面向金融 / 银行 / 大数据场景，提供高精度（40 位有效数字）的基础计算、金融计算与统计计算。

- 弹窗（Popup）：随时唤起的计算器。
- 设置页（Options）：精度、主题、角度制、默认标签页等偏好。
- 内容脚本（Content Script）：在任意页面注入悬浮按钮，通过 iframe 加载面板。
- 后台服务进程（Service Worker）：安装时注册右键菜单，支持「选中数字计算」。

---

## 目录

- [为什么这些技术栈能构建浏览器插件](#为什么这些技术栈能构建浏览器插件)
- [构建原理](#构建原理)
- [Manifest V3 与 Service Worker 详解](#manifest-v3-与-service-worker-详解)
- [技术栈](#技术栈)
- [环境要求](#环境要求)
- [快速开始（启动 / 开发）](#快速开始启动--开发)
- [打包构建](#打包构建)
- [测试](#测试)
- [目录与文件说明](#目录与文件说明)
- [权限与 Manifest 说明](#权限与-manifest-说明)
- [功能与使用](#功能与使用)
- [常见问题排查](#常见问题排查)
- [附录：可扩展方向](#附录可扩展方向)

---

## 为什么这些技术栈能构建浏览器插件

浏览器插件（扩展）本质就是 **一组静态资源**：HTML、CSS、JavaScript（或经编译后的 JS），由浏览器按 `manifest.json` 的描述加载运行。它并不要求使用某个特定框架——只要最终产物是浏览器能识别的标准 Web 技术即可。

这一点使得「前端工程化技术栈」天然适用于插件开发：

| 技术 | 在插件中的角色 | 为什么可行 |
| --- | --- | --- |
| **Vue 3** | 负责弹窗 / 设置页 / 面板的 UI 渲染 | 插件页面就是普通的 Web 页面，`createApp().mount('#app')` 与普通网站完全一致 |
| **TypeScript** | 全部逻辑的类型安全 | 编译后就是标准 JS；`@types/chrome` 提供 Chrome API 类型提示 |
| **Vite** | 开发服务器 + 生产打包 | Vite 的 `build` 本质是 Rollup 打包，输出的是静态 HTML/JS/CSS，浏览器直接加载 |
| **Manifest V3** | 插件的「配置文件」 | 声明 popup、options、background(service worker)、content_scripts 等入口 |

关键在于：**插件运行的是 Vite 打包后的产物**（位于 `dist/`），而不是源码。
Vue 组件、TS 文件在构建阶段被编译/打包成浏览器可执行的 JS，最终与 `manifest.json` 一起组成一个「解压即用的扩展目录」。

> ⚠️ 注意：Vue 的单文件组件（`.vue`）依赖构建工具编译，浏览器**无法**直接运行 `.vue` 源码；
> 因此本项目的运行形式永远是 `npm run build` 后的 `dist/`，而非在浏览器里直接加载源码。

---

## 构建原理

本项目的打包目标是「多入口（multi-entry）+ 确定性文件名」的扩展目录：

1. **多入口（Multiple Inputs）**
   `vite.config.ts` 中通过 `rollupOptions.input` 声明了 5 个入口：

   | 入口 | 源文件 | 产物路径 | 对应扩展角色 |
   | --- | --- | --- | --- |
   | `popup` | `index.html` + `src/main.ts` | `dist/index.html` | 弹窗 |
   | `options` | `options.html` + `src/options.ts` | `dist/options.html` | 设置页 |
   | `panel` | `panel.html` + `src/panel.ts` | `dist/panel.html` | 内容脚本注入的面板 |
   | `background` | `src/background.ts` | `dist/assets/background.js` | Service Worker |
   | `content` | `src/content.ts` | `dist/assets/content.js` | 内容脚本 |

2. **确定性（非哈希）文件名**
   扩展的 `manifest.json` 必须**静态引用**固定的 JS 路径（如 `assets/background.js`）。
   因此配置 `entryFileNames: 'assets/[name].js'`（不带 `[hash]`），保证每次构建产物路径稳定、可被 manifest 引用。

3. **静态资源拷贝**
   `public/` 目录下的文件（含 `manifest.json`、`icons/`）会被 Vite 原样拷贝到 `dist/` 根目录，从而与打包出的 JS 形成完整可加载的扩展结构。

4. **CSS 合并**
   `cssCodeSplit: false` 关闭样式拆分，避免弹窗/面板样式被切成多个文件。

构建后 `dist/` 结构（节选）：

```
dist/
├── manifest.json          # 来自 public/，声明插件入口
├── index.html             # 弹窗
├── options.html           # 设置页
├── panel.html             # 注入面板
├── icons/                 # 图标（来自 public/icons）
└── assets/
    ├── background.js       # Service Worker
    ├── content.js          # 内容脚本
    └── *.js                # 各页面打包产物
```

---

## Manifest V3 与 Service Worker 详解

### 1. 什么是 Manifest V3

**Manifest V3（简称 MV3）** 是当前 Chrome / Edge 等主流浏览器采用的**扩展规范**，它由项目根目录的 `manifest.json` 定义，规定了插件的入口、权限、资源声明方式。可以把 `manifest.json` 理解为插件的「身份证 + 说明书」，浏览器据此决定加载哪些页面、赋予哪些能力。

与旧版 MV2 相比，MV3 的关键变化是：

- **后台从「常驻页面」改为「Service Worker」**：不再有长期存活的后台页面，后台逻辑以事件驱动方式运行，浏览器会在空闲时终止它以节省资源。
- **禁止远程托管代码**：所有可执行 JS 必须随扩展一起打包，不能从远程服务器加载执行（提升安全性）。
- **权限更细化**：`permissions` 与 `host_permissions` 分离，并支持按需申请可选权限，缩小攻击面。
- **网络拦截改用 `declarativeNetRequest`**：取代 MV2 阻塞式的 `webRequest`。

本项目严格遵循 MV3：`manifest.json` 中 `manifest_version: 3`，后台声明为 `service_worker`，且全部代码经 Vite **本地打包**（无任何远程代码）。

### 2. 什么是 Service Worker

**Service Worker** 是一个**事件驱动的、短暂存在的后台脚本**，运行在浏览器独立线程中——它没有 DOM、不挂载任何页面，也不是一直运行。

其核心特点：

- **事件驱动（唤醒式）**：只在特定事件触发时才被「唤醒」执行，例如 `chrome.runtime.onInstalled`、`chrome.contextMenus.onClicked`、`chrome.runtime.onMessage`。事件处理完成后，它随时可能被浏览器回收（终止）。
- **无持久内存状态**：不能依赖全局变量在两次唤醒之间保存数据。需要跨事件、跨页面保存状态时，必须使用 `chrome.storage` 等持久化机制。
- **支持 ES Module**：MV3 的 Service Worker 可声明 `"type": "module"`，因此可以直接 `import` 其它模块、使用 `async/await`（本项目正是如此）。

> 这对开发的影响：**所有监听必须在顶层（脚本加载时）注册**，而不是写在某次回调里——否则 Service Worker 被回收后再唤醒时，回调里的监听就不存在了。本项目的 `background.ts` 正是在模块顶层直接注册 `onInstalled` / `onClicked` 监听。

### 3. 在本项目中的具体应用

**(1) 声明入口 —— `public/manifest.json`**

```json
"manifest_version": 3,
"background": {
  "service_worker": "assets/background.js",
  "type": "module"
}
```

Vite 在构建时把 `src/background.ts` 打包为 `dist/assets/background.js`，其路径与 manifest 中的 `service_worker` 字段静态引用保持一致（这正是构建原理中「确定性文件名」的意义所在）。

**(2) 后台逻辑 —— `src/background.ts`**

- `chrome.runtime.onInstalled`：插件安装 / 更新时注册两个**右键菜单**——「打开金融高精度计算器」（任意上下文）与「用选中数字计算」（仅选中文本时）。
- `chrome.contextMenus.onClicked`：
  - 当点击「用选中数字计算」时，把选中的文本写入 `chrome.storage.local`（`finSelected` 键），作为跨实例传递的「中转数据」；
  - 调用 `chrome.action.openPopup()` 打开弹窗（在支持的浏览器中可用）。

关键设计：**状态全部通过 `chrome.storage` 中转**。因为 Service Worker 随时可能被终止，无法依赖内存变量在「菜单点击」和「弹窗打开」之间保存选中文本，所以必须落盘到 `storage`。

**(3) 打包要点 —— `vite.config.ts`**

- `background` 被作为独立入口打包，输出到 `assets/background.js`；
- 由于 manifest 声明了 `"type": "module"`，产物必须是 ES Module；Vite 默认按 `format: 'es'` 输出，天然兼容，因此 `background.ts` 里可以直接 `import`、使用现代语法。

**(4) 与其它模块的协作关系**

```
右键页面 ──点击菜单──▶ Service Worker（background.ts）
                          │ ① 写 chrome.storage.local（finSelected）
                          │ ② chrome.action.openPopup() 打开弹窗
                          ▼
                  弹窗 / 设置页 / 面板（Vue 页面，经 main.ts / panel.ts 挂载）
                          │ 通过 chrome.storage 共享「设置 / 历史」
                          ▼
                  注入页面（content.ts）──悬浮按钮──▶ iframe 加载 panel.html
```

- **Service Worker**：负责「事件监听 + 轻量转发」，不持有 UI、不持有长生命周期状态。
- **内容脚本**（`content.ts`）：在任意页面注入悬浮按钮，通过 `chrome.runtime.getURL('panel.html')` 以 iframe 形式加载计算面板。
- **弹窗 / 设置页 / 面板**：均为普通 Vue 页面，通过 `chrome.storage` 与后台 / 彼此共享设置与历史记录。

MV3 这套「**事件驱动 + 存储中转**」的模式，正是本项目后台逻辑（注册菜单、转发选中文本、打开弹窗）能够可靠工作的基础。

---

## 技术栈

| 分类 | 选型 | 版本 | 说明 |
| --- | --- | --- | --- |
| 构建工具 | Vite | ^5.4.3 | 开发服务器 + Rollup 打包 |
| 前端框架 | Vue 3 | ^3.4.38 | 组合式 API + `<script setup>` |
| 语言 | TypeScript | ^5.5.4 | `vue-tsc` 做类型检查 |
| 扩展规范 | Manifest V3 | — | Chrome / Edge 现代扩展标准 |
| 高精度计算 | decimal.js | ^10.4.3 | 40 位有效数字，替代浮点运算 |
| 类型定义 | @types/chrome | ^0.0.270 | Chrome 扩展 API 类型 |
| 插件 | @vitejs/plugin-vue | ^5.1.3 | 编译 `.vue` 单文件组件 |
| 图标生成 | Python (stdlib) | — | `scripts/gen_icons.py` 纯标准库生成 PNG |

---

## 环境要求

- **Node.js**：18.x 或更高（Vite 5 要求）
- **npm**：随 Node 安装即可
- **Python 3**：仅在使用 `npm run gen:icons` 生成图标时需要（脚本仅依赖标准库）
- **浏览器**：Chrome / Edge / 其它基于 Chromium 且支持 MV3 的浏览器（用于加载测试）

---

## 快速开始（启动 / 开发）

```bash
# 1. 安装依赖
npm install

# 2. （可选）生成图标——仓库已自带 public/icons，可跳过
npm run gen:icons

# 3. 本地预览（Vite 开发服务器）
npm run dev
```

- `npm run dev` 会启动 Vite 开发服务器，可在浏览器打开 `http://localhost:5173/` 预览弹窗页面（作为普通网页调试 UI）。
- 注意：**开发服务器不能直接作为插件加载**。插件的真实运行依赖构建产物（见下文打包）。

其它常用命令：

```bash
npm run type-check   # 仅做 TypeScript 类型检查（vue-tsc --noEmit），不产出文件
npm run preview      # 预览生产构建（需先 build）
```

---

## 打包构建

```bash
# 生产构建，产物输出到 dist/
npm run build
```

构建完成后，将 `dist/` 目录作为「解压的扩展」加载到浏览器即可（见测试章节）。

排查要点：

- 构建后请确认 `dist/manifest.json`、`dist/assets/background.js`、`dist/assets/content.js` 均存在。
- 若修改了 `vite.config.ts` 的入口或输出路径，需同步更新 `public/manifest.json` 中的引用路径，否则浏览器会报「找不到脚本」。

---

## 测试

### 1. 浏览器加载（手动测试）

以 **Chrome / Edge** 为例：

1. 打开扩展管理页：
   - Chrome：`chrome://extensions`
   - Edge：`edge://extensions`
2. 右上角开启「**开发者模式**（Developer mode）」。
3. 点击「**加载已解压的扩展程序**（Load unpacked）」，选择本项目构建出的 **`dist/`** 目录。
4. 浏览器工具栏出现 🧮 图标：
   - 点击图标 → 打开弹窗计算器；
   - 右键页面 → 出现「打开金融高精度计算器」/「用选中数字计算」菜单；
   - 安装后任意页面右下角出现悬浮按钮，点击加载计算面板。
5. 每次改代码并 `npm run build` 后，回到扩展页点击「**刷新 / Reload**」即可更新。

### 2. 计算引擎冒烟测试（命令行）

`scripts/smoke.ts` 直接调用核心计算库（无需浏览器），用于验证高精度计算、金融与统计函数是否正确：

```bash
# 需要 tsx 运行 TS（若未安装可先 npx 临时获取）
npx tsx scripts/smoke.ts
```

脚本会打印 `0.1+0.2`、`复利终值`、`贷款月供`、`NPV`、`IRR`、统计量等结果，
可用于 CI 或本地快速校验算法正确性。

### 3. 类型检查

```bash
npm run type-check
```

---

## 目录与文件说明

```
vue3-Manifest/
├── index.html              # 弹窗页面入口（index.html 挂载 #app，引入 src/main.ts）
├── options.html            # 设置页入口
├── panel.html              # 内容脚本注入的面板页入口
├── package.json            # 依赖与 npm scripts
├── tsconfig.json           # TypeScript 编译配置（strict 模式）
├── vite.config.ts          # Vite 多入口打包配置（核心构建原理所在）
├── README.md               # 本文件
├── public/                 # 不被打包、原样拷贝到 dist/ 的静态资源
│   ├── manifest.json       # 插件清单（声明 popup/options/background/content）
│   └── icons/              # 图标 16/48/128（生成脚本见 scripts）
├── scripts/                # 工程辅助脚本
│   ├── gen_icons.py        # 纯 Python 生成计算器风格 PNG 图标
│   └── smoke.ts            # 计算引擎命令行冒烟测试
├── src/                    # 源码（TypeScript + Vue SFC）
│   ├── main.ts             # 弹窗渲染入口：createApp(AppShell).mount('#app')
│   ├── options.ts          # 设置页渲染入口：挂载 Options.vue
│   ├── panel.ts            # 面板渲染入口（与 main 相同，但用于 iframe 内）
│   ├── background.ts       # Service Worker：右键菜单注册与点击处理
│   ├── content.ts          # 内容脚本：注入悬浮按钮 + iframe 面板（零依赖）
│   ├── components/         # Vue 单文件组件（UI）
│   │   ├── AppShell.vue        # 总壳：顶栏 + 分页标签 + 历史抽屉
│   │   ├── BasicCalc.vue       # 基础计算器（键盘 + 表达式求值）
│   │   ├── FinancialCalc.vue   # 金融计算（终值/现值/年金/贷款/IRR/摊销等）
│   │   ├── StatsCalc.vue       # 统计计算（均值/方差/标准差/几何平均等）
│   │   └── HistoryPanel.vue    # 历史记录抽屉（点击回填表达式）
│   ├── lib/                # 纯逻辑库（无 Vue 依赖，可独立测试）
│   │   ├── highPrecision.ts    # decimal.js 封装：D()、格式化、阶乘、解析列表
│   │   ├── calcEngine.ts       # 表达式引擎：词法→RPN→求值（含 40+ 函数）
│   │   ├── financial.ts        # 金融函数：FV/PV/年金/贷款/NPV/IRR/CAGR/摊销
│   │   └── stats.ts            # 统计函数：描述性统计量
│   ├── store/              # 状态管理（基于 Vue reactive，零额外依赖）
│   │   ├── settings.ts         # 设置：精度/主题/角度制等，持久化到 storage.sync
│   │   ├── history.ts          # 历史记录：持久化到 storage.local
│   │   └── ui.ts               # UI 临时状态（如从历史回填的表达式）
│   └── styles/
│       └── global.css          # 全局样式 + 亮/暗主题 CSS 变量
└── tmp/                    # 临时文件（被 .gitignore 忽略，勿提交）
```

### 各文件职责要点

- **`vite.config.ts`**：定义 5 个打包入口 + 确定性输出路径，是「前端项目 → 扩展目录」的枢纽。
- **`public/manifest.json`**：插件的「身份证」，声明所有运行入口与权限，构建时原样进入 `dist/`。
- **`src/lib/*`**：与 UI 解耦的纯算法层，便于复用与独立测试（冒烟测试直接引用）。
- **`src/store/settings.ts`**：通过 `chrome.storage.sync`（有 Chrome 时）或 `localStorage`（开发回退）持久化设置，并响应式驱动主题。
- **`src/content.ts`**：刻意保持「零 import、零依赖」，以兼容 MV3 内容脚本的加载方式，并通过 `chrome.runtime.getURL('panel.html')` 加载面板。
- **`src/background.ts`**：MV3 的 Service Worker，事件驱动、可被浏览器随时休眠，仅做轻量注册与转发。

---

## 权限与 Manifest 说明

`public/manifest.json` 关键配置：

| 字段 | 值 | 说明 |
| --- | --- | --- |
| `manifest_version` | `3` | 现代扩展规范 |
| `action.default_popup` | `index.html` | 点击工具栏图标弹出的页面 |
| `options_page` | `options.html` | 设置页 |
| `background.service_worker` | `assets/background.js` | 后台 Service Worker（ES module） |
| `content_scripts` | 匹配 `<all_urls>` | 在页面注入悬浮按钮 |
| `permissions` | `storage`、`contextMenus`、`activeTab` | 存储 / 右键菜单 / 当前标签 |

> 说明：`storage` 用于保存设置与历史；`contextMenus` 用于右键菜单；`activeTab` 在用户主动交互（点击右键菜单 / 悬浮按钮）时授予对当前页的临时访问。

---

## 功能与使用

- **基础计算**：支持括号、加减乘除、幂（`^`）、取模、阶乘（`!`）、一元负号，以及 `sqrt/sin/cos/exp/ln/log` 等约 40 个函数；自动高精度计算，避免 `0.1+0.2≠0.3` 这类浮点误差。
- **金融计算**：复利终值/现值、年金、等额本息月供、名义/有效利率（EAR）、净现值（NPV）、内部收益率（IRR，二分法）、复合年增长率（CAGR）、72 法则、贷款摊销计划。
- **统计计算**：均值、中位数、极差、总体/样本方差与标准差、几何平均、调和平均、变异系数。
- **设置**：结果显示小数位、千位分隔符、主题（跟随系统/浅色/深色）、默认标签页、三角函数角度制（弧度/角度）、是否保存历史。
- **历史记录**：自动记录计算表达式与结果，可点击回填到基础计算器。
- **右键菜单**：安装后右键页面可「打开计算器」或「用选中数字计算」（自动带入选中文本）。
- **悬浮入口**：任意页面右下角 🧮 按钮，点击以 iframe 形式加载计算面板。

---

## 常见问题排查

- **加载后图标/页面空白**：确认是用 `dist/` 加载，而非仓库根目录或 `src/`；并确认已执行 `npm run build`。
- **提示找不到 `background.js` / `content.js`**：检查 `public/manifest.json` 的引用路径是否与 `vite.config.ts` 输出一致（`assets/...`）。
- **`npm run dev` 打开的是空白页**：开发服务器仅用于 UI 预览，`#app` 需要构建或 dev server 注入后才能渲染；插件功能仍需走 `build` + 加载 `dist/`。
- **存储不生效**：在浏览器环境中数据存于 `chrome.storage`；在纯 dev 网页下会回退到 `localStorage`，属预期行为。
- **图标缺失**：运行 `npm run gen:icons`（需 Python 3）重新生成 `public/icons` 下的 PNG。

---

## 附录：可扩展方向

- 接入 **`@crxjs/vite-plugin`** 实现 HMR 热更新开发，免去每次手动 `build` + 刷新扩展。
- 增加 **单元测试**（Vitest）直接测试 `src/lib` 计算库。
- 扩展 `calcEngine.ts` 的函数表（如矩阵、日期函数），或新增更多金融模型。
- 将 `assets/background.js` 等产物进一步压缩，或做代码分割以减小扩展体积。
- 增加多语言（i18n）支持，适配不同地区的浏览器市场。

---

## 许可证

本项目为学习 / 演示用途，可自由修改与分发。如需用于生产，请自行评估并补充相应许可证声明。
