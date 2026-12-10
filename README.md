# MemFlow 忆流

MemFlow（忆流）是一个**前后端分离、微服务架构的 AI 赋能知识记忆卡片系统**。系统以简洁高效的间隔记忆体验为核心，结合无限层级的树状卡组、完全自定义的固定复习间隔以及基于 **ZPure Agent** 的交互式 AI 制卡工作台，帮助用户将零散的阅读材料、课堂笔记、英文词汇与技术知识点快速转化为可长期记忆的结构化卡片。

---

## 设计理念

- **极简双面结构**：每张卡片由「卡头（封面/问题/单词）」与「卡面（详细内容/音标释义/完整解析，支持 Markdown）」组成，学习与复习时先展示卡头唤起主动回忆，翻面后再核对完整内容。
- **学习与复习严格分离**：新导入且从未学习过的卡片仅进入「学习队列」；只要学习过一次并选择了下次出现时间，之后便自动转入独立的「复习队列」，避免新旧卡片在同一循环中互相干扰。
- **完全自定义的固定间隔**：摒弃传统黑盒记忆算法，支持为每个卡组自由配置间隔按钮的数量与具体时间（支持分、小时、天、月），并可将习惯保存为账号默认配置，在新建卡组时自动继承。
- **交互式 AI 制卡工作台**：通过内嵌 AI 浮窗，粘贴任意学习材料即可用自然语言下达制卡指令；支持多轮对话微调、自定义卡片类型提示词、工具调用结果回溯以及勾选卡片一键导入指定卡组。

---

## 系统架构

```mermaid
flowchart LR
    User["浏览器 (React + Tailwind SPA)"] -->|HTTP / HTTPS| Proxy["外部 OpenResty / Nginx"]
    Proxy -->|127.0.0.1:8088| Nginx["Nginx 容器 (frontend)"]
    Nginx -->|静态资源 /| Static["dist/ 静态文件"]
    Nginx -->|反向代理 /api/*| Backend["Go Gin 容器 (backend:8080)"]
    Backend -->|GORM / TCP :3306| MySQL[("MySQL 8.0 容器")]
    Backend -->|HTTP REST :5000| Agent["ZPure Agent 容器 (agent:5000)"]
    Agent -->|OpenAI 兼容接口| LLM["大语言模型 API"]
```

---

## 核心特性

1. **无限层级卡组与独立学习计划**
   - 支持层层嵌套的树状卡组目录，父卡组自动汇总展示所有子孙卡组的卡片与待学/待复习统计。
   - 每个卡组可独立设置每日新学上限、每日复习上限，以及各自的学习顺序与复习顺序（支持导入时间、学习次数、最近学习时间、随机等 7 种策略）。
2. **流畅的记忆体验与数据看板**
   - 翻面记忆弹窗采用固定底部操作栏，支持 `Space` 键翻面与 `1-9` 快捷键快速评分。
   - 提供卡组网格/列表双视图切换、多维排序、卡片详情预览及近 14 天学习/复习热力统计。
3. **基于 ZPure Agent 的多轮交互制卡**
   - 基于不依赖模型 Function Calling 的 **ZPure Agent**（Markdown + JSON 驱动 ReAct 循环），扩展 `generate_cards` 结构化制卡工具。
   - 支持自由管理卡片类型与专属提示词（云端持久化），AI 返回的工具块可点击切换右侧候选卡片列表，满意后再勾选导入目标卡组。
4. **容器化微服务部署**
   - 使用 Docker Compose 统一编排 `MySQL 8.0`、`ZPure Agent`、`Go Backend` 与 `Nginx Frontend` 四个容器，前后端均采用多阶段构建与分层缓存优化。
   - 服务间通过自定义 bridge 网络内网互通，数据库与前端入口默认仅绑定 `127.0.0.1` 回环端口，方便安全对接宿主机 OpenResty / Nginx 反向代理与 HTTPS。

---

## 快速启动

### 方式一：Docker Compose 一键部署（推荐）

```bash
# 1. 复制环境变量与编排配置模板（按需修改端口、数据库密码、JWT_SECRET 等）
cp .env.example .env
cp docker-compose.yml.example docker-compose.yml

# 2. 配置 ZPure Agent 模型接口（也可在 .env 中通过环境变量覆盖）
cp zpure-agent/config.yaml.example zpure-agent/config.yaml

# 3. 构建并启动全部 4 个容器（mysql, agent, backend, frontend）
docker compose up -d --build

# 4. 查看服务运行状态
docker compose ps
```

默认配置下，前端 Nginx 容器会监听宿主机的 `127.0.0.1:8088`（可在 `.env` 中修改 `APP_PORT`），可通过宿主机 OpenResty / Nginx 反向代理至该地址对外提供服务。

### 方式二：本地开发调试

1. **准备 MySQL 8.0**：创建数据库 `memflow`。
2. **启动 ZPure Agent**：
   ```bash
   cd zpure-agent
   cp config.yaml.example config.yaml  # 填入你的模型 API Key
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
   浏览器访问 `http://localhost:5173`（Vite 已配置将 `/api` 代理至 `http://localhost:8080`）。

---

##  License

MIT License - 详见 [LICENSE](LICENSE)

---

## 作者
ZHIHAO(zzh347)
