# NEXUS 企业运营中台

一个零第三方依赖的全栈企业运营中台：**原生前端 + Python 标准库 HTTP 服务 + SQLite 持久化 + REST API**。

## 快速启动

```bash
cd nexus
python server.py          # 默认 8787 端口
# 或
PORT=9000 python server.py
# 或
./start.sh
```

打开 <http://127.0.0.1:8787/>。

首次启动会自动建库并写入种子数据（28 条审批、137 条订单、52 条审计日志、10 名成员）。
`nexus.db` 为运行时生成文件，已被 `.gitignore` 忽略；删除它再启动即可重建。

## Docker 运行

```bash
cd nexus
docker compose build
docker compose up -d
```

同样打开 <http://127.0.0.1:8787/>。镜像只基于 `python:3.12-slim` + 四个源码文件，无 pip 依赖；带 `/api/health` 健康检查。

数据库由容器内的 `NEXUS_DATA_DIR=/data` 指向 named volume `nexus_nexus-data`，**重启或重建容器数据不丢**；不设该环境变量时数据库仍写在脚本同目录，兼容本地直跑。

若 Docker Hub 直连不通，无需改 Docker 全局配置，按镜像站前缀拉取并打标即可：

```bash
docker pull docker.m.daocloud.io/library/python:3.12-slim
docker tag docker.m.daocloud.io/library/python:3.12-slim python:3.12-slim
docker pull docker.m.daocloud.io/library/nginx:alpine
docker tag docker.m.daocloud.io/library/nginx:alpine nginx:alpine
```

## 多服务编排（前后端拆分）

```bash
docker compose -f docker-compose.full.yml up -d --build
```

打开 <http://127.0.0.1:8080/>。五个服务：

| 服务 | 作用 |
| --- | --- |
| `gateway` | nginx 反代，`/api/*` 转给 api，其余转给 web |
| `web` | nginx 静态托管 `index.html` / `styles.css` / `app.js` |
| `api` | Python 后端 + SQLite 数据卷 `nexus-full_nexus-api-data` |
| `postgres` | PostgreSQL 16，配套业务库位 |
| `redis` | 缓存位 |

项目名 `nexus-full` 与单容器版隔离，两套可同时运行（8080 / 8787）。前端 `app.js` 用相对路径 `/api/...` 发请求，经网关反代天然契合，无需改一行前端代码。

**取舍说明**：主数据仍用 SQLite，PostgreSQL / Redis 是配套服务位，没有硬换主库。因为后端坚持零第三方依赖，且本地 `python server.py` 直跑必须继续可用；真要换成 PostgreSQL 主库需要引入 psycopg 并重写全部 SQL 占位符与方言，属于另一次重构。

## 架构

| 层 | 实现 |
| --- | --- |
| 前端 | `index.html` + `styles.css` + `app.js`，原生 JS，fetch 调 API |
| 服务 | `server.py`，`ThreadingHTTPServer` + `BaseHTTPRequestHandler` |
| 数据 | `nexus.db`，SQLite；表 `approvals` / `orders` / `logs` / `members` / `meta` |
| 构建 | `build.py` 把三件套合并为单文件原型 `NEXUS_企业运营中台.html` |

前端不做本地数据兜底：启动时请求 `/api/bootstrap` 拉取真实数据，所有写操作经 `mutate()` 落库后重新 `reload()` 再渲染。后端连不上时页面显式报错提示启动服务。

## 界面

六个视图：驾驶舱、审批中心、业务台账、团队权限、审计日志、偏好设置。
含角色权限矩阵、审批状态机（pending → approved / rejected，重复审批返回 409）、批量订单状态更新、CSV 导出、命令面板、抽屉/弹窗/Toast、深浅主题与紧凑模式。

## REST API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查，返回订单总数 |
| GET | `/api/bootstrap` | 全量数据（审批/订单/日志/成员/元信息） |
| POST | `/api/approvals` | 新增审批申请 |
| POST | `/api/approvals/<id>/decision` | 审批决议，`decision` 为 `approved` / `rejected` |
| POST | `/api/orders` | 新增合同/订单 |
| POST | `/api/orders/bulk` | 批量更新订单状态（≤200 条） |
| PATCH | `/api/orders/<id>` | 更新单条订单状态 |
| POST | `/api/logs` | 写审计日志 |
| POST | `/api/reset` | 清空并重置为种子数据 |

响应统一为 JSON，`Cache-Control: no-store`，允许跨域（GET/POST/PATCH/OPTIONS）。

## 企业网络 / 代理

服务绑定 `0.0.0.0`，VPN 环境下可直接被内网访问。若 git 推送需要经过本地代理，**不要把代理端口写进 git config**：本机代理端口是动态分配的（会话级 `HTTPS_PROXY`，或加速器常驻的 `127.0.0.1:9876`），写死后端口一变就会报 `Failed to connect ... over proxy`。`push.sh` 会自动优先读 `HTTPS_PROXY`、回退到 `9876`，并以 `-c` 单次传参，不落盘：

```bash
git -c http.proxy="$HTTPS_PROXY" -c https.proxy="$HTTPS_PROXY" push origin main
```

推送到远端：

```bash
./push.sh https://github.com/<owner>/<repo>.git
```
