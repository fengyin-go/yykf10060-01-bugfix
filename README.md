# 标本采集记

野外考察员离线记录标本采集、生境拍照和样品标记，回到营地后核对本机留存的采集日志。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 采集点位 | `site` | 采集点位 | 点位编号、地名、经纬度 |
| 考察路线 | `route` | 考察路线 | 路线名称、起始点位、终点点位 |
| 标本登记 | `specimen` | 标本 | 标本编号、物种名、采集日期 |
| 生境拍照 | `photo` | 生境拍照 | 拍摄时间、拍摄地点、拍摄内容 |
| 生境记录 | `habitat` | 生境记录 | 记录时间、植被类型、土壤描述 |
| 海拔记录 | `altitude` | 海拔记录 | 测量时间、海拔数值、气压值 |
| 样品标记 | `sample` | 样品标记 | 样品编号、样品类型、采集深度 |
| 野外笔记 | `note` | 野外笔记 | 记录时间、记录地点、主题描述 |
| 定位记录 | `tag` | 定位记录 | 定位时间、经纬度值、定位精度 |
| 手绘草图 | `sketch` | 手绘草图 | 草图名称、绘制区域、绘制时间 |
| 队员日志 | `team` | 队员日志 | 队员姓名、日期、任务内容 |
| 装备清单 | `gear` | 装备清单 | 装备名称、编号、状态检查 |
| 补给记录 | `supply` | 补给记录 | 补给日期、物资名称、领取数量 |
| 离线草稿 | `draft` | 离线草稿 | 草稿标题、创建时间、关联点位 |
| 日志复核 | `review` | 日志复核 | 记录编号、复核人员、修订说明 |
| 考察汇总 | `bundle` | 考察汇总 | 汇总日期、覆盖路线、标本数量 |
| 导出记录 | `exportlog` | 导出记录 | 导出范围、接收单位、导出时间 |
| 班次交接 | `shift` | 班次交接 | 交出人员、接替人员、未完成项 |
| 路况异常 | `hazard` | 路况异常 | 道路名称、通行状况、发现时间 |
| 物种名录 | `species` | 物种名录 | 物种名称、科属分类、保护等级 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `specimen-log:entries` 这一项，或调用 `resetModule(模块)`。

## 工作台使用

移动入口 /desk/index.html。使用 HTTPS 或 localhost 首次在线打开。草稿存于 localStorage，确认的日志存于 IndexedDB。支持定位、离线重开及 JSON 导出，数据按设备及站点保留。
