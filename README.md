# MemFlow 忆流 —— AI 赋能的知识记忆卡片系统

MemFlow 是一个前后端分离、微服务架构的智能知识记忆卡片系统（类似 Anki），由 **React + Tailwind CSS** 前端、**Go (Gin + GORM)** 后端、**MySQL 8.0** 数据库以及自研 **ZPure Agent**（Python FastAPI）AI 服务组成，支持一键 Docker Compose 容器化部署。

---

## 系统架构

```mermaid
flowchart LR
    User["浏览器 (React + Tailwind SPA)"] -->|HTTP :80| Nginx["Nginx 容器 (frontend)"]
    Nginx -->|静态资源 /| Static["dist/ 静态文件"]
    Nginx -->|反向代理 /api/*| Backend["Go Gin 容器 (backend:8080)"]
    Backend -->|GORM / TCP :3306| MySQL[("MySQL 8.0 容器")]
    Backend -->|HTTP REST :5000| Agent["ZPure Agent 容器 (agent:5000)"]
    Agent -->|OpenAI 兼容接口| LLM["大语言模型 API"]
```

---

## 目录结构

```text
memflow/
├── frontend/                  # 前端工程 (React 18 + TypeScript + Tailwind CSS + Nginx)
│   ├── src/
│   │   ├── api/client.ts      # 统一 HTTP 请求与 JWT 鉴权封装
│   │   ├── context/           # AuthContext 登录态持久化
│   │   ├── components/
│   │   │   ├── AuthPage.tsx           # 登录 / 注册页
│   │   │   ├── StatsBanner.tsx        # 顶部数据概览与 14 天记忆热力图
│   │   │   ├── DeckTree.tsx           # 无限层级的树形卡组组件
│   │   │   ├── DeckSettingsModal.tsx  # 每日上限、5种排序、自定义固定间隔编辑器
│   │   │   ├── CardModal.tsx          # 卡头/卡面创建与 Markdown 实时预览
│   │   │   ├── StudySessionModal.tsx  # 翻面记忆界面（快捷键 Space / 1-9）
│   │   │   └── AIFloatingWidget.tsx   # AI 浮窗：多轮对话 + ReAct 轨迹 + 勾选导入
│   │   └── App.tsx
│   ├── nginx.conf             # Nginx 静态托管与 /api/ 反向代理配置
│   └── Dockerfile             # 多阶段构建 (Node -> Nginx Alpine)
│
├── backend/                   # 后端工程 (Go + Gin + GORM + MySQL + JWT)
│   ├── cmd/server/main.go     # 服务入口、MySQL 重试连接、自动建表、依赖注入
│   ├── internal/
│   │   ├── config/            # 环境变量配置加载
│   │   ├── model/             # User, Deck, Card, StudyLog, AISession 模型
│   │   ├── repository/        # 数据访问层 (DAO)
│   │   ├── service/           # 核心业务逻辑（树形卡组、学习/复习队列、Agent 代理）
│   │   ├── handler/           # Gin HTTP 控制器
│   │   ├── middleware/        # JWT 鉴权中间件、CORS
│   │   └── router/            # 路由集中注册
│   ├── pkg/                   # jwt 工具、统一响应体 response
│   └── Dockerfile             # 多阶段构建 (Go -> Alpine)
│
├── zpure-agent/               # AI Agent 微服务 (Python FastAPI + ReAct)
│   ├── core/                  # Agent ReAct 循环、Session 持久化、ToolLoader
│   ├── tools/
│   │   └── generate_cards/    # MemFlow 专属制卡工具 (define.json + tool.py + __init__.py)
│   ├── config.yaml            # 模型与 MemFlow 制卡助手提示词配置
│   └── Dockerfile
│
└── docker-compose.yml         # 一键编排 mysql + agent + backend + frontend
```

---

## 核心功能与技术亮点（可用于简历梳理）

1. **无限层级的树形卡组与独立学习/复习队列**
   - 自引用 `parent_id` 构建任意深度的嵌套卡组，支持递归收集子卡组（BFS）进行合并学习与统计。
   - **学习与复习严格分离**：`study_count == 0` 仅进入「学习队列」，首次学习后自动转入「复习队列」。
   - 支持 **5 种出现顺序**：导入时间从新到旧 / 从旧到新、随机（`RAND()`）、学习次数从少到多 / 从多到少。
2. **完全自定义固定间隔选项**
   - 摒弃复杂黑盒算法，每个卡组可自由增删改复习间隔按钮数量与具体时间（分钟级精度），点击即按固定时间安排 `next_review_at`。
3. **AI 赋能的交互式制卡工作台（ZPure Agent）**
   - 基于 ZPure Agent 的 **Markdown + JSON ReAct 工具调用机制**（不依赖模型 Function Calling），扩展了 `generate_cards` 插件工具。
   - Go 后端代理会话并解析 `generate_cards-result` 工具输出，前端支持**多轮自然语言微调**、**Agent 调用轨迹查看**以及**勾选卡片批量导入指定卡组**。
4. **工程化与运维部署**
   - Go 后端采用清晰的 `Handler -> Service -> Repository` 分层架构，附带核心逻辑单元测试。
   - 前端与后端均采用 Docker 多阶段构建减小镜像体积，Nginx 统一入口实现静态托管与 `/api/` 反向代理，MySQL 与 Agent 均配置容器健康检查与依赖编排。

---

## 快速启动

### 方式一：Docker Compose 一键部署（推荐）

```bash
# 1. 复制环境变量与编排配置模板（按需修改）
cp .env.example .env
cp docker-compose.yml.example docker-compose.yml

# 2. 构建并启动全部 4 个容器（mysql, agent, backend, frontend）
docker compose up -d --build

# 3. 查看服务状态
docker compose ps
```

启动后访问 `http://localhost` 即可使用（若修改了 `APP_PORT` 则访问对应端口）。

### 方式二：本地开发调试

1. **启动 MySQL 8.0**（创建数据库 `memflow`）
2. **启动 ZPure Agent**：
   ```bash
   cd zpure-agent
   pip install -r requirements.txt
   python main.py
   ```
3. **启动 Go 后端**：
   ```bash
   cd backend
   go run ./cmd/server
   ```
4. **启动 React 前端**：
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   浏览器访问 `http://localhost:5173`（Vite 已配置 `/api` 代理至 `localhost:8080`）。
