<div align="center">

<img src="./frontend/public/logo.svg" width="84" height="84" alt="DroneLite Logo" />

<h1>DroneLite</h1>

<p><strong>面向无人机教学与实训的 Web 端三维虚拟仿真平台</strong></p>

<p>
  <a href="./README.md">English</a> ·
  <strong>简体中文</strong> ·
  <a href="./README.ja.md">日本語</a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Three.js-r160-000000?style=flat-square&logo=three.js&logoColor=white" alt="Three.js r160" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 5" />
  <img src="https://img.shields.io/badge/Express-4-303030?style=flat-square&logo=express&logoColor=white" alt="Express 4" />
  <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 18+" />
  <a href="https://dronelite.pages.dev/zh/"><img src="https://img.shields.io/badge/Website-dronelite.pages.dev-22d3ee?style=flat-square" alt="官方网站" /></a>
  <a href="https://github.com/ilioner/DroneLite/releases/latest"><img src="https://img.shields.io/github/v/release/ilioner/DroneLite?style=flat-square&color=22c55e" alt="Latest Release" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Non--Commercial-f59e0b?style=flat-square" alt="License: Non-Commercial" /></a>
</p>

<p>
  <a href="#桌面端下载">桌面端下载</a> ·
  <a href="#功能模块">功能模块</a> ·
  <a href="#场景预览">场景预览</a> ·
  <a href="#架构与技术栈">架构与技术栈</a> ·
  <a href="#快速启动">快速启动</a> ·
  <a href="#后端接口与配置">后端接口</a> ·
  <a href="#3d-资产脚本">3D 资产管线</a> ·
  <a href="#后续规划roadmap">Roadmap</a> ·
  <a href="#许可声明">许可声明</a>
</p>

<br />

<img src="./frontend/public/images/bays/home.jpg" width="90%" alt="DroneLite 三维机库与 Quad X 教学机" />

</div>

<br />

> **打开即用**：首页提供三维机库展示与九宫格实验舱入口，覆盖从结构拆解到飞行控制的 **5 个核心实训模块**、植保/测绘/无人机足球 **3 个行业应用场景**，以及内置 **2,655 题的 CAAC 考证题库与 CBT 全真模考模块（`/exam`）**。

---

## 功能模块

### 核心实训舱

| 模块 | 路由 | 主要内容 |
| :--- | :--- | :--- |
| **结构认知** | `/structure` | 四轴 `Quad X` 三维爆炸拆解与系统层级认知（结构 / 动力 / 控制 / 供电） |
| **电路连接** | `/circuit` | 基于 `React Flow` 的端口级接线交互、供电分配与信号链路校验 |
| **装配实训** | `/assembly` | 基于 `dnd-kit` 的 8 步标准工艺装调、工位匹配与质检反馈 |
| **故障诊断** | `/fault` | 覆盖多故障域的案例库、测点数据采集与根因推理验证 |
| **飞行仿真** | `/flight` | 起飞前安全检查、电机解锁、起飞、悬停、姿态控制与降落训练 |

### 行业应用场景（场景大厅 `/scenarios`）

| 场景 | 路由 | 主要内容 |
| :--- | :--- | :--- |
| **植保模拟** | `/scenarios/crop-protection` | 农田喷洒作业规划与精准喷幅模拟 |
| **无人机测绘** | `/scenarios/surveying` | 正射（DOM）、五向倾斜摄影与 LiDAR 点云采集及像控精度复盘 |
| **无人机足球** | `/scenarios/drone-football` | FIDA Class 40 (D-40) / FAI F9A-A 三维网笼对抗、越位与点球规则模拟 |

### 考证题库与全真模考（`/exam`）

对照现行《无人驾驶航空器飞行管理暂行条例》（2024-01-01）、`CCAR-92` 及 CAAC 多旋翼操控员考纲构建，采用浅色机考 CBT 界面，进度保存在浏览器本地：

| 功能 | 说明 |
| :--- | :--- |
| **分级题库（2,655 题）** | 理论与教员 **2,199 题** + 独立综合问答机考池 **456 题**；支持标记并一键排除 `77` 道旧规参考题 |
| **4 套模考蓝图** | 视距内（100 题 / 120 分钟 / 70 分）、超视距（100 题 / 120 分钟 / 80 分）、教员（40 题 / 每题 2.5 分 / 60 分钟 / 80 分）、实践综合问答（10 题 / 20 分钟 / 7 分） |
| **备考地图与实训联动** | 5 阶段学习路径与 12 章进度/正确率跟踪，关联跳转对应 3D 实训舱 |
| **练习与复盘** | 按 12 章 / 7 科目顺序或随机刷题、全库检索、错题本、收藏夹、成绩单与逐题解析（含快捷键） |

> 题库由整理清洗的 CAAC 备考资料（2,497 题）与原创 2024 法规核心题（158 题）组成，非官方闭卷原题库，仅供教学与备考自测；原始资料文档未纳入仓库。

---

## 场景预览

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/structure.jpg" width="100%" alt="结构认知" /><br />
      <sub><b>结构认知</b> · <code>/structure</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/circuit.jpg" width="100%" alt="电路连接" /><br />
      <sub><b>电路连接</b> · <code>/circuit</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/assembly.jpg" width="100%" alt="装配实训" /><br />
      <sub><b>装配实训</b> · <code>/assembly</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/fault.jpg" width="100%" alt="故障诊断" /><br />
      <sub><b>故障诊断</b> · <code>/fault</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/flight_exam_field_preview.jpg" width="100%" alt="飞行仿真" /><br />
      <sub><b>飞行仿真</b> · <code>/flight</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/crop-protection.jpg" width="100%" alt="植保模拟" /><br />
      <sub><b>植保模拟</b> · <code>/scenarios/crop-protection</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/surveying.jpg" width="100%" alt="无人机测绘" /><br />
      <sub><b>无人机测绘</b> · <code>/scenarios/surveying</code></sub>
    </td>
    <td align="center" width="25%">
      <img src="./frontend/public/images/bays/drone-football.jpg" width="100%" alt="无人机足球" /><br />
      <sub><b>无人机足球</b> · <code>/scenarios/drone-football</code></sub>
    </td>
  </tr>
</table>

---

## 架构与技术栈

```mermaid
flowchart LR
  subgraph Assets["3D 资产管线"]
    B["Blender Python\n(script/blender/)"] -->|".glb & 预览图"| P["frontend/public/\nmodels/ & images/"]
  end
  subgraph FE["前端应用 (React 18 + Vite 5)"]
    UI["实训舱 / 场景大厅 / 考证题库\nThree.js · React Flow · dnd-kit"]
    SIM["仿真与规则引擎\n(纯前端独立运行 3 大行业场景)"]
  end
  subgraph BE["轻量只读后端 (Express 4)"]
    API["/api/dashboard · /api/experiments\n/api/modules/:key · /api/exam*"]
    DATA["静态课程与题库数据\n(backend/src/content/)"]
  end
  P --> UI
  UI <-->|"HTTP JSON (5 核心模块 + 题库)"| API
  DATA --> API
  UI --- SIM
```

| 层级 | 核心技术 |
| :--- | :--- |
| **前端** | React 18、TypeScript、Vite 5、Three.js / `@react-three/fiber` / `@react-three/drei`、`React Flow`、`dnd-kit`、Emotion、`@tanstack/react-query`、Vitest |
| **后端** | Express 4、TypeScript、Zod、Helmet、CORS、`express-rate-limit`、Vitest / Supertest |
| **3D 资产管线** | Blender Python（headless 脚本生成 / 精修 `.glb` 模型与预览图） |

---

## 目录结构

```text
DroneLite/
├── backend/                  # Express 课程目录与题库只读 API
├── frontend/                 # React + Vite + Three.js 前端应用与静态 3D 模型资源
│   ├── public/images/        # 九宫格舱位与场景预览图
│   ├── public/models/        # GLB 三维模型资产
│   └── src/                  # 页面、组件、仿真引擎与测试
├── script/                   # 开发启停、静态 API 导出与 Blender 资产脚本
│   ├── dev.mjs               # 统一开发进程管理核心（start/restart/stop/status）
│   ├── build-desktop-frontend.mjs # 构建后端数据、导出静态 API 并打包前端
│   ├── export-static-api.mjs # 导出课程目录与题库只读 JSON 供桌面端离线使用
│   ├── start-dev.*           # 启动前后端（.sh / .ps1 / .bat）
│   ├── restart-dev.*         # 重启前后端（.sh / .ps1 / .bat）
│   ├── stop-dev.*            # 停止由脚本管理的前后端进程（.sh / .ps1 / .bat）
│   ├── status-dev.*          # 查看运行状态与健康检查（.sh / .ps1 / .bat）
│   └── blender/              # Blender 三维模型生成与精修脚本
├── src-tauri/                # Rust + Tauri v2 桌面端外壳、配置与多平台图标
├── .github/workflows/
│   └── release.yml           # 跨平台桌面安装包自动构建与 GitHub Release 发布工作流
├── docs/
│   └── design-standards.md   # 各核心模块工程设计标准参考
├── LICENSE                   # 个人学习与非商业使用许可声明
├── README.md                 # English Documentation (default)
├── README.zh-CN.md           # 简体中文说明（当前）
└── README.ja.md              # 日本語ドキュメント
```

---

## 桌面端下载

基于 **Rust + Tauri v2** 构建的离线桌面安装包已发布至 [GitHub Releases](https://github.com/ilioner/DroneLite/releases/latest)，安装后双击即可使用，不需要本地配置 Node.js 或单独启动后端进程。

| 平台 | 架构 | 安装包（`v1.0.1`） | 体积 |
| :--- | :--- | :--- | ---: |
| **macOS** | Apple Silicon（M1–M4） | [DroneLite_1.0.1_aarch64.dmg](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_aarch64.dmg) | 26.0 MB |
| **macOS** | Intel | [DroneLite_1.0.1_x64.dmg](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64.dmg) | 25.9 MB |
| **Windows** | x64（NSIS，推荐） | [DroneLite_1.0.1_x64-setup.exe](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64-setup.exe) | 24.8 MB |
| **Windows** | x64（MSI） | [DroneLite_1.0.1_x64_en-US.msi](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_x64_en-US.msi) | 25.7 MB |
| **Linux** | x64（`.deb`） | [DroneLite_1.0.1_amd64.deb](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_amd64.deb) | 25.9 MB |
| **Linux** | x64（`.rpm`） | [DroneLite-1.0.1-1.x86_64.rpm](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite-1.0.1-1.x86_64.rpm) | 25.9 MB |
| **Linux** | x64（`.AppImage`） | [DroneLite_1.0.1_amd64.AppImage](https://github.com/ilioner/DroneLite/releases/download/v1.0.1/DroneLite_1.0.1_amd64.AppImage) | 100.5 MB |

> **首次启动说明（未签名构建）**
> - **macOS**：若提示无法验证开发者，可右键应用 → **打开**，或在终端执行 `xattr -cr /Applications/DroneLite.app`。
> - **Windows**：若弹出 SmartScreen 提示，点击 **更多信息** → **仍要运行**。
> - **Linux**：`.deb` 使用 `sudo dpkg -i DroneLite_1.0.1_amd64.deb` 安装，`.rpm` 使用 `sudo rpm -i DroneLite-1.0.1-1.x86_64.rpm` 安装，`.AppImage` 执行 `chmod +x DroneLite_1.0.1_amd64.AppImage` 后直接运行。
>
> 后续版本请前往 [Releases](https://github.com/ilioner/DroneLite/releases/latest) 获取；推送 `v*` Git 标签会自动触发 `.github/workflows/release.yml` 构建并发布三端安装包。

---

## 环境要求

- **Node.js 18+** 与 **npm**
- **Rust（`rustup`）**（可选，仅在本地执行 `npx @tauri-apps/cli@2 build` 打包桌面端时需要）
- **Blender**（可选，仅在重新生成或精修 `.glb` 三维资产时需要）

---

## 快速启动

### 一键脚本（推荐）

所有开发脚本统一收口在 `script/` 目录下，支持 macOS / Linux / Windows。

**macOS / Linux：**

```bash
./script/start-dev.sh     # 首次启动：自动准备 .env、按需安装依赖并启动前后端
./script/status-dev.sh    # 查看进程和健康检查状态
./script/restart-dev.sh   # 重启前后端服务
./script/stop-dev.sh      # 停止脚本管理的前后端进程
```

**Windows PowerShell（也可直接双击对应 `.bat`）：**

```powershell
.\script\start-dev.ps1
.\script\status-dev.ps1
.\script\restart-dev.ps1
.\script\stop-dev.ps1
```

**附加选项：**

```bash
./script/start-dev.sh --install   # 强制重新执行 npm install
node script/dev.mjs help          # 查看完整命令说明
```

启动后默认地址：

| 服务 | 默认地址 / 说明 |
| :--- | :--- |
| **前端** | `http://localhost:5173` |
| **后端** | `http://localhost:3001` |
| **运行日志与 PID 记录** | `.run/`（已在 `.gitignore` 中忽略） |

> Vite HMR 与 `tsx watch` 会自动热重载源码，普通代码修改无需手动重启。

<details>
<summary><b>手动启动步骤（展开查看）</b></summary>

```bash
# 1. 复制后端环境变量模板
cp backend/.env.example backend/.env

# 2. 安装并启动后端
cd backend && npm install && npm run dev

# 3. 新开终端安装并启动前端
cd frontend && npm install && npm run dev
```

</details>

---

## 后端接口与配置

`backend/.env.example`（仅包含公开模板变量；本地 `backend/.env` 已在 `.gitignore` 中忽略，请勿提交真实环境配置）：

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

只读接口一览：

| 方法 | 路径 | 说明 |
| :--- | :--- | :--- |
| `GET` | `/health` | 服务健康检查 |
| `GET` | `/ready` | 服务就绪检查 |
| `GET` | `/api/dashboard` | 核心训练模块目录 |
| `GET` | `/api/experiments` | 实验列表摘要 |
| `GET` | `/api/modules/:key` | 指定模块详情（`structure` / `circuit` / `assembly` / `fault` / `flight`） |
| `GET` | `/api/exam/summary` | 考证题库汇总信息（题量、章节、蓝图、清洗统计，不含题干） |
| `GET` | `/api/exam` | 完整题库与筛选查询（支持 `bank`、`category`、`chapter`、`excludeLegacy=1`、`q`） |

---

## 3D 资产脚本

`script/blender/` 下保留用于生成与精修三维资产的脚本：

| 脚本 | 用途 |
| :--- | :--- |
| `build_drone_soccer_arena.py` | 生成无人机足球 FIDA D-40 赛场与球机 `.glb` 及预览图 |
| `build_flight_exam_field.py` | 生成飞行考核场地 `.glb`、碰撞体数据及预览图 |
| `refine_surveying_environment.py` | 对测绘场地 `.glb` 进行植被与料堆细节精修 |

运行示例（添加 `-- --inspect` 时输出到已忽略的 `outputs/` 目录）：

```bash
blender --background --python script/blender/build_drone_soccer_arena.py -- --inspect
```

> macOS 下若命令行 `blender` 指向有问题，可直接调用 `/Applications/Blender.app/Contents/MacOS/Blender`。

---

## 开发检查与测试

```bash
# 前端
cd frontend
npm run type-check
npm run lint
npm run build
npm test -- --run

# 后端
cd backend
npm run type-check
npm run lint
npm run build
npm test -- --run
```

代码格式化可使用 `npm run lint:fix` 和 `npm run format`。

---

## 后续规划（Roadmap）

当前版本保留「前端 + 轻量只读后端」架构，后端为 5 个核心实训舱（`structure` / `circuit` / `assembly` / `fault` / `flight`）及考证题库（`/exam`）提供静态只读接口；场景大厅与 3 个行业场景已可纯前端独立运行。后续计划如下：

- **架构与部署**
  - 按需扩展后端为完整教学服务（持久化数据库、用户与角色体系、训练记录存档、任务发布与自动评分）；
  - 同时保留「静态前端部署」备选方案：若用于轻量演示，可将 `backend/src/content/` 静态课程数据在构建期接入前端，支持无后端静态托管。
- **仿真与场景体验**
  - 持续完善飞行考核场地物理碰撞、边界约束与评分反馈；
  - 验证并按需切换更精细的测绘场地三维资产（`refine_surveying_environment.py`）；
  - 深化无人机足球 AI 对抗策略、赛事规则细节与回放体验。
- **工程化与开源完善**
  - 清理 `backend/package.json` 中历史遗留的未引用依赖；
  - 补充 CI 自动化检查（`type-check` / `lint` / `build` / 单元测试）；
  - 完善关键三维交互流程的浏览器端 E2E 回归验证。

---

## 相关文档

- [docs/design-standards.md](./docs/design-standards.md)：四轴 `Quad X` 各实训模块的设计标准与技术选型依据。

## 许可声明

本项目采用 [个人学习与非商业使用许可](./LICENSE)（Copyright © 2026 ilioner, All Rights Reserved）：允许保留版权声明用于个人学习、研究与非盈利教学演示；未经书面授权禁止商用、转售、二次分发或重签协议。如需商业授权，请通过 GitHub Issues 联系作者。

## 友情链接

- [linux.do](https://linux.do/)
