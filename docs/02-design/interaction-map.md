# Interaction States and Flows

> Generated file. Do not edit by hand. Source of truth: `prototypes/ui-v01/js/machines.js`.
> Regenerate from the repo root: `node prototypes/ui-v01/tools/gen-interaction-map.js`.

## Purpose

Use this document as the design reference for screen flows and business state changes. Update the model when screens, permissions, or business flows change. It is used to:

- check that each module has its basic interactions (nothing missing, no dead ends);
- review who may trigger each change, which changes need the edit lock, and which need a reason;
- derive API and MCP actions, permission checks, and tests from business transitions;
- review the sequence and sample states in the optional System Flow Overview in the prototype admin sidebar.

Local view mode and its timeout are client-side interaction rules. They have no business lifecycle, audit, or coverage records. Finalized-record locks are separate and remain part of the business model.

## Counts

| Item | Count |
| --- | --- |
| Record lifecycles (state machines) | 16 |
| State transitions | 82 |
| Screens | 64 |
| Screen navigations | 92 |

## How to read it

- **Screen flows**: boxes are screens; rounded pills are tabs; rounded boxes are bottom sheets or drawers; hexagons are modals; double boxes are screens of the other role (dual-role switch). Dashed arrows are secondary entries.
- **Lifecycles**: boxes are states; `[*]` on the left is creation, `[*]` on the right marks a final state. `(lock)` means the device must be unlocked from view mode first.
- **Actor**: who may trigger the transition. *System* means it happens automatically as a side effect of another action.
- **Reason = required**: the action asks for a written reason, which goes into the audit log.
- **UI**: where the transition is triggered in the prototype (`role.screen`).

## Contents

- [Screen flows](#screen-flows)
  - Partner · phone PWA
  - Admin · desktop
- [Record lifecycles](#record-lifecycles)
  - Inventory: Stock line · physical status; Stock line · settlement status; Inbound notice; Stock count
  - Operations: Outbound order
  - Tasks and money: Task; Request (reimbursement / work claim); Settlement line; Statement
  - Platform: Custom field; Message; Record lock (final records); Outbox item; File; Session (per device); User account

## Screen flows

### Partner · phone PWA

31 screens, 54 navigations. Entry screen: `login`.

```mermaid
flowchart LR
  n_login["Log in"]
  n_home(["Home"])
  n_inventory(["Inventory"])
  n_tasks(["Tasks"])
  n_me(["Me"])
  n_plus("＋ New menu")
  n_receiveForm["Receive"]
  n_inboundConfirm["Confirm inbound"]
  n_processForm["Process"]
  n_outboundForm["Outbound order editor"]
  n_countForm["Stock count"]
  n_product["Product stock"]
  n_line("Stock line")
  n_history("Change history")
  n_task["Task detail"]
  n_taskSubmit("Submit task result")
  n_outboundList["My outbound orders"]
  n_outboundOrder["Order detail"]
  n_receipts["Receipts"]
  n_requests["Requests"]
  n_requestForm["New request"]
  n_request("Request detail")
  n_statements["Settlement"]
  n_statement["Statement"]
  n_messages["Messages"]
  n_compose("Message admins")
  n_fields["My custom fields"]
  n_fieldForm("New field")
  n_devices["Devices and AI"]
  n_password["Change password"]
  n_outbox("Outbox")
  n_admin_acting[["admin:acting"]]
  n_login -->|"Signed in"| n_home
  n_home -->|"＋"| n_plus
  n_inventory -.->|"＋"| n_plus
  n_tasks -.->|"＋"| n_plus
  n_me -.->|"＋"| n_plus
  n_plus -->|"Receive"| n_receiveForm
  n_plus -->|"Process"| n_processForm
  n_plus -->|"Outbound"| n_outboundForm
  n_plus -->|"Count"| n_countForm
  n_plus -->|"Request"| n_requestForm
  n_home -->|"Inbound notice"| n_inboundConfirm
  n_home -->|"To-do task"| n_task
  n_home -->|"Bell"| n_messages
  n_home -->|"Sync banner"| n_outbox
  n_home -->|"Process now"| n_processForm
  n_home -.->|"Request to fix"| n_request
  n_home -.->|"Order update"| n_outboundOrder
  n_inventory -->|"Product"| n_product
  n_inventory -.->|"Count"| n_countForm
  n_product -->|"Line"| n_line
  n_product -.->|"Process pending"| n_processForm
  n_line -->|"History"| n_history
  n_tasks -->|"Task"| n_task
  n_task -->|"Submit"| n_taskSubmit
  n_task -->|"Generate order"| n_outboundForm
  n_task -->|"Process for task"| n_processForm
  n_task -.->|"History"| n_history
  n_me -->|"Outbound orders"| n_outboundList
  n_outboundList -->|"Order"| n_outboundOrder
  n_outboundList -.->|"New"| n_outboundForm
  n_outboundOrder -->|"Edit draft"| n_outboundForm
  n_outboundOrder -.->|"History"| n_history
  n_outboundForm -->|"After save"| n_outboundOrder
  n_me -->|"Receipts"| n_receipts
  n_me -->|"Requests"| n_requests
  n_requests -->|"New"| n_requestForm
  n_requests -->|"Request"| n_request
  n_me -->|"Settlement"| n_statements
  n_statements -->|"Statement"| n_statement
  n_me -->|"Messages"| n_messages
  n_messages -->|"Compose"| n_compose
  n_messages -.->|"Open linked task"| n_task
  n_messages -.->|"Open notice"| n_inboundConfirm
  n_messages -.->|"Open statement"| n_statement
  n_messages -.->|"Open request"| n_request
  n_messages -.->|"Open order"| n_outboundOrder
  n_messages -.->|"Open fields"| n_fields
  n_messages -.->|"Open count"| n_countForm
  n_me -->|"Custom fields"| n_fields
  n_fields -->|"New field"| n_fieldForm
  n_me -->|"Devices and AI"| n_devices
  n_me -->|"Change password"| n_password
  n_me -->|"Log out"| n_login
  n_me -->|"Return to my account (admin acting as partner)"| n_admin_acting
  class n_login entry
  classDef entry stroke-width:3px
```

<details><summary>Screens</summary>

| Id | Kind | Label (en / zh) | Req |
| --- | --- | --- | --- |
| `login` | page | Log in / 登录 | AUTH-01 |
| `home` | tab | Home / 首页 | UI-01 |
| `inventory` | tab | Inventory / 库存 | INV-06 |
| `tasks` | tab | Tasks / 任务 | TSK-01..05 |
| `me` | tab | Me / 我的 | UI-04, UI-06 |
| `plus` | bottom sheet | ＋ New menu / ＋ 新建菜单 | UI-01 |
| `receiveForm` | page | Receive / 收货 | RCV-01..04 |
| `inboundConfirm` | page | Confirm inbound / 确认到货 | RCV-05 |
| `processForm` | page | Process / 处理 | PRC-01..04 |
| `outboundForm` | page | Outbound order editor / 发货工单编辑 | OUT-01..06 |
| `countForm` | page | Stock count / 盘点 | INV-05 |
| `product` | page | Product stock / 产品库存 | INV-01, INV-06 |
| `line` | bottom sheet | Stock line / 库存行详情 | INV-02, INV-03, CF-01 |
| `history` | bottom sheet | Change history / 变更历史 | AUD-03 |
| `task` | page | Task detail / 任务详情 | TSK-02, TSK-03, FILE-01, FILE-08 |
| `taskSubmit` | bottom sheet | Submit task result / 提交任务结果 | TSK-05, PRC-04, FILE-01, FILE-08 |
| `outboundList` | page | My outbound orders / 我的发货工单 | OUT-01 |
| `outboundOrder` | page | Order detail / 工单详情 | OUT-03, OUT-04, OUT-06, FILE-01, FILE-08 |
| `receipts` | page | Receipts / 收货记录 | RCV-02 |
| `requests` | page | Requests / 报销 / 核销 | REQ-01..03 |
| `requestForm` | page | New request / 新申请 | REQ-01, REQ-02 |
| `request` | bottom sheet | Request detail / 申请详情 | REQ-03, FILE-01, FILE-08 |
| `statements` | page | Settlement / 结算 | STL-02..04 |
| `statement` | page | Statement / 结算单 | STL-03 |
| `messages` | page | Messages / 站内信 | MSG-01..06 |
| `compose` | bottom sheet | Message admins / 写消息给管理员 | MSG-05 |
| `fields` | page | My custom fields / 我的自定义字段 | CF-03, CF-05 |
| `fieldForm` | bottom sheet | New field / 新建字段 | CF-01, CF-03 |
| `devices` | page | Devices and AI / 登录设备与 AI | AUTH-04, LCK-04 |
| `password` | page | Change password / 修改密码 | AUTH-06, AUTH-07 |
| `outbox` | bottom sheet | Outbox / 待同步 / 需处理 | OFF-03..05 |

</details>

<details><summary>Navigations</summary>

| # | From | To | Trigger (en / zh) | Notes |
| --- | --- | --- | --- | --- |
| 1 | `login` | `home` | Signed in / 登录成功 |  |
| 2 | `home` | `plus` | ＋ |  |
| 3 | `inventory` | `plus` | ＋ | secondary entry (dashed) |
| 4 | `tasks` | `plus` | ＋ | secondary entry (dashed) |
| 5 | `me` | `plus` | ＋ | secondary entry (dashed) |
| 6 | `plus` | `receiveForm` | Receive / 收货 |  |
| 7 | `plus` | `processForm` | Process / 处理 |  |
| 8 | `plus` | `outboundForm` | Outbound / 发货工单 |  |
| 9 | `plus` | `countForm` | Count / 盘点 |  |
| 10 | `plus` | `requestForm` | Request / 报销/核销 |  |
| 11 | `home` | `inboundConfirm` | Inbound notice / 到货预告 |  |
| 12 | `home` | `task` | To-do task / 待办任务 |  |
| 13 | `home` | `messages` | Bell / 铃铛 |  |
| 14 | `home` | `outbox` | Sync banner / 同步横幅 |  |
| 15 | `home` | `processForm` | Process now / 去处理 |  |
| 16 | `home` | `request` | Request to fix / 需处理的申请 | secondary entry (dashed) |
| 17 | `home` | `outboundOrder` | Order update / 工单动态 | secondary entry (dashed) |
| 18 | `inventory` | `product` | Product / 产品 |  |
| 19 | `inventory` | `countForm` | Count / 盘点 | secondary entry (dashed) |
| 20 | `product` | `line` | Line / 库存行 |  |
| 21 | `product` | `processForm` | Process pending / 处理待处理 | secondary entry (dashed) |
| 22 | `line` | `history` | History / 历史 |  |
| 23 | `tasks` | `task` | Task / 任务 |  |
| 24 | `task` | `taskSubmit` | Submit / 提交结果 |  |
| 25 | `task` | `outboundForm` | Generate order / 生成发货工单 |  |
| 26 | `task` | `processForm` | Process for task / 去处理 |  |
| 27 | `task` | `history` | History / 历史 | secondary entry (dashed) |
| 28 | `me` | `outboundList` | Outbound orders / 发货工单 |  |
| 29 | `outboundList` | `outboundOrder` | Order / 工单 |  |
| 30 | `outboundList` | `outboundForm` | New / 新建 | secondary entry (dashed) |
| 31 | `outboundOrder` | `outboundForm` | Edit draft / 编辑草稿 |  |
| 32 | `outboundOrder` | `history` | History / 历史 | secondary entry (dashed) |
| 33 | `outboundForm` | `outboundOrder` | After save / 保存后 |  |
| 34 | `me` | `receipts` | Receipts / 收货记录 |  |
| 35 | `me` | `requests` | Requests / 报销/核销 |  |
| 36 | `requests` | `requestForm` | New / 新申请 |  |
| 37 | `requests` | `request` | Request / 申请 |  |
| 38 | `me` | `statements` | Settlement / 结算 |  |
| 39 | `statements` | `statement` | Statement / 结算单 |  |
| 40 | `me` | `messages` | Messages / 站内信 |  |
| 41 | `messages` | `compose` | Compose / 写消息 |  |
| 42 | `messages` | `task` | Open linked task / 打开关联任务 | secondary entry (dashed) |
| 43 | `messages` | `inboundConfirm` | Open notice / 打开到货预告 | secondary entry (dashed) |
| 44 | `messages` | `statement` | Open statement / 打开结算单 | secondary entry (dashed) |
| 45 | `messages` | `request` | Open request / 打开申请 | secondary entry (dashed) |
| 46 | `messages` | `outboundOrder` | Open order / 打开工单 | secondary entry (dashed) |
| 47 | `messages` | `fields` | Open fields / 打开字段 | secondary entry (dashed) |
| 48 | `messages` | `countForm` | Open count / 打开盘点 | secondary entry (dashed) |
| 49 | `me` | `fields` | Custom fields / 自定义字段 |  |
| 50 | `fields` | `fieldForm` | New field / 新建字段 |  |
| 51 | `me` | `devices` | Devices and AI / 设备与 AI |  |
| 52 | `me` | `password` | Change password / 修改密码 |  |
| 53 | `me` | `login` | Log out / 退出登录 |  |
| 54 | `me` | `admin:acting` | Return to my account (admin acting as partner) / 返回我的账户（管理员代操作时） | switches role view |

</details>

### Admin · desktop

33 screens, 38 navigations. Entry screen: `overview`.

```mermaid
flowchart LR
  n_overview["Overview"]
  n_warehouses["Warehouses"]
  n_warehouse("Warehouse detail")
  n_inviteForm("New partner account")
  n_acting["Accounts · Act as a partner"]
  n_inventory["Inventory"]
  n_lineDrawer("Stock line")
  n_counts["Stock counts"]
  n_countReview("Count review")
  n_receipts["Receipts and notices"]
  n_noticeForm("New inbound notice")
  n_outbound["Outbound orders"]
  n_outboundDetail("Order detail")
  n_tasks["Tasks"]
  n_taskForm("New task")
  n_taskReview("Task review")
  n_requests["Requests"]
  n_requestReview("Request review")
  n_settlement["Settlement"]
  n_statementForm("Issue statement")
  n_statement("Statement")
  n_messages["Messages"]
  n_compose("Compose / broadcast")
  n_audit["Audit log"]
  n_database["Database tables"]
  n_systemFlows["System Flow Overview"]
  n_settingsFields["Settings · Custom fields"]
  n_fieldForm("New global field")
  n_settingsProducts["Settings · Products"]
  n_settingsRates["Settings · Exchange rates"]
  n_settingsFiles["Settings · Files"]
  n_settingsAI["Settings · AI connections"]
  n_reason{{"Enter reason"}}
  n_partner_home[["partner:home"]]
  n_overview -->|"Partner card"| n_warehouse
  n_overview -->|"Queue: task"| n_taskReview
  n_overview -->|"Queue: request"| n_requestReview
  n_overview -->|"Queue: order"| n_outboundDetail
  n_overview -->|"Queue: count"| n_countReview
  n_overview -.->|"Queue: notice difference"| n_receipts
  n_overview -->|"Sidebar: System Flow Overview"| n_systemFlows
  n_overview -->|"Administration: Database tables"| n_database
  n_warehouses -->|"Warehouse"| n_warehouse
  n_warehouses -->|"New account"| n_inviteForm
  n_warehouses -->|"Act as a partner tab"| n_acting
  n_warehouse -.->|"Message"| n_compose
  n_inventory -->|"Line"| n_lineDrawer
  n_counts -->|"Count"| n_countReview
  n_receipts -->|"New notice"| n_noticeForm
  n_outbound -->|"Order"| n_outboundDetail
  n_tasks -->|"New task"| n_taskForm
  n_tasks -->|"Task"| n_taskReview
  n_requests -->|"Request"| n_requestReview
  n_settlement -->|"Issue statement"| n_statementForm
  n_settlement -->|"Statement"| n_statement
  n_statementForm -->|"After issue"| n_statement
  n_messages -->|"Compose"| n_compose
  n_messages -.->|"Open linked record"| n_taskReview
  n_messages -.->|"Open linked record"| n_requestReview
  n_messages -.->|"Open linked record"| n_outboundDetail
  n_messages -.->|"Open linked record"| n_countReview
  n_messages -.->|"Open linked record"| n_settingsFields
  n_messages -.->|"Open linked record"| n_receipts
  n_settingsFields -->|"New field"| n_fieldForm
  n_taskReview -->|"Reject / cancel"| n_reason
  n_requestReview -->|"Reject"| n_reason
  n_outboundDetail -->|"Cancel"| n_reason
  n_countReview -->|"Dismiss"| n_reason
  n_statement -->|"Void / unlock"| n_reason
  n_lineDrawer -.->|"Dispose"| n_reason
  n_inventory -->|"Choose a partner to act as"| n_acting
  n_acting -->|"Act as this partner"| n_partner_home
  class n_overview entry
  classDef entry stroke-width:3px
```

<details><summary>Screens</summary>

| Id | Kind | Label (en / zh) | Req |
| --- | --- | --- | --- |
| `overview` | page | Overview / 总览 | UI-07 |
| `warehouses` | page | Warehouses / 仓库与伙伴 | PTN-01, PTN-02 |
| `warehouse` | drawer | Warehouse detail / 仓库详情 | PTN-02, AUTH-04, AUTH-05, AUTH-07 |
| `inviteForm` | drawer | New partner account / 新建合作伙伴账号 | AUTH-02, AUTH-09 |
| `acting` | page | Accounts · Act as a partner / 账户 · 代为操作 | PTN-03 |
| `inventory` | page | Inventory / 库存 | INV-01, CF-07 |
| `lineDrawer` | drawer | Stock line / 库存行详情 | INV-03, AUD-03 |
| `counts` | page | Stock counts / 盘点记录 | INV-05 |
| `countReview` | drawer | Count review / 盘点差异审核 | INV-05 |
| `receipts` | page | Receipts and notices / 收货与到货预告 | RCV-01, RCV-05 |
| `noticeForm` | drawer | New inbound notice / 新建到货预告 | RCV-05 |
| `outbound` | page | Outbound orders / 发货工单 | OUT-01 |
| `outboundDetail` | drawer | Order detail / 工单详情 | OUT-03, OUT-04, OUT-06, FILE-01, FILE-08 |
| `tasks` | page | Tasks / 任务 | TSK-01 |
| `taskForm` | drawer | New task / 发布任务 | TSK-01..03 |
| `taskReview` | drawer | Task review / 任务详情 / 审核 | TSK-04, TSK-06, PTN-04, FILE-01, FILE-08 |
| `requests` | page | Requests / 申请 | REQ-03 |
| `requestReview` | drawer | Request review / 申请审核 | REQ-03, FILE-01, FILE-08 |
| `settlement` | page | Settlement / 结算 | STL-01..04 |
| `statementForm` | drawer | Issue statement / 开具结算单 | STL-03 |
| `statement` | drawer | Statement / 结算单 | STL-03, LCK-03 |
| `messages` | page | Messages / 站内信 | MSG-01..07 |
| `compose` | drawer | Compose / broadcast / 写消息 / 广播 | MSG-05 |
| `audit` | page | Audit log / 审计日志 | AUD-01..05 |
| `database` | page | Database tables / 数据库表 | SUP-07, SUP-08 |
| `systemFlows` | page | System Flow Overview / 系统流程总览 | UI-08 |
| `settingsFields` | page | Settings · Custom fields / 设置 · 自定义字段 | CF-01..06 |
| `fieldForm` | drawer | New global field / 新建全局字段 | CF-02 |
| `settingsProducts` | page | Settings · Products / 设置 · 产品目录 | CAT-01, CAT-02 |
| `settingsRates` | page | Settings · Exchange rates / 设置 · 汇率 | STL-04 |
| `settingsFiles` | page | Settings · Files / 设置 · 文件 | FILE-02, FILE-08 |
| `settingsAI` | page | Settings · AI connections / 设置 · AI 连接 | AI-01..05, LCK-04 |
| `reason` | modal | Enter reason / 填写原因 | AUD-01, LCK-03 |

</details>

<details><summary>Navigations</summary>

| # | From | To | Trigger (en / zh) | Notes |
| --- | --- | --- | --- | --- |
| 1 | `overview` | `warehouse` | Partner card / 伙伴卡片 |  |
| 2 | `overview` | `taskReview` | Queue: task / 队列：任务 |  |
| 3 | `overview` | `requestReview` | Queue: request / 队列：申请 |  |
| 4 | `overview` | `outboundDetail` | Queue: order / 队列：工单 |  |
| 5 | `overview` | `countReview` | Queue: count / 队列：盘点 |  |
| 6 | `overview` | `receipts` | Queue: notice difference / 队列：到货差异 | secondary entry (dashed) |
| 7 | `overview` | `systemFlows` | Sidebar: System Flow Overview / 侧栏：系统流程总览 |  |
| 8 | `overview` | `database` | Administration: Database tables / 管理：数据库表 | Super admin using their own account |
| 9 | `warehouses` | `warehouse` | Warehouse / 仓库 |  |
| 10 | `warehouses` | `inviteForm` | New account / 新建账号 |  |
| 11 | `warehouses` | `acting` | Act as a partner tab / 代为操作标签 |  |
| 12 | `warehouse` | `compose` | Message / 发消息 | secondary entry (dashed) |
| 13 | `inventory` | `lineDrawer` | Line / 库存行 |  |
| 14 | `counts` | `countReview` | Count / 盘点 |  |
| 15 | `receipts` | `noticeForm` | New notice / 新建到货预告 |  |
| 16 | `outbound` | `outboundDetail` | Order / 工单 |  |
| 17 | `tasks` | `taskForm` | New task / 发布任务 |  |
| 18 | `tasks` | `taskReview` | Task / 任务 |  |
| 19 | `requests` | `requestReview` | Request / 申请 |  |
| 20 | `settlement` | `statementForm` | Issue statement / 开结算单 |  |
| 21 | `settlement` | `statement` | Statement / 结算单 |  |
| 22 | `statementForm` | `statement` | After issue / 开具后 |  |
| 23 | `messages` | `compose` | Compose / 写消息 |  |
| 24 | `messages` | `taskReview` | Open linked record / 打开关联记录 | secondary entry (dashed) |
| 25 | `messages` | `requestReview` | Open linked record / 打开关联记录 | secondary entry (dashed) |
| 26 | `messages` | `outboundDetail` | Open linked record / 打开关联记录 | secondary entry (dashed) |
| 27 | `messages` | `countReview` | Open linked record / 打开关联记录 | secondary entry (dashed) |
| 28 | `messages` | `settingsFields` | Open linked record / 打开关联记录 | secondary entry (dashed) |
| 29 | `messages` | `receipts` | Open linked record / 打开关联记录 | secondary entry (dashed) |
| 30 | `settingsFields` | `fieldForm` | New field / 新建字段 |  |
| 31 | `taskReview` | `reason` | Reject / cancel / 驳回 / 取消 |  |
| 32 | `requestReview` | `reason` | Reject / 驳回 |  |
| 33 | `outboundDetail` | `reason` | Cancel / 取消 |  |
| 34 | `countReview` | `reason` | Dismiss / 驳回 |  |
| 35 | `statement` | `reason` | Void / unlock / 作废 / 解锁 |  |
| 36 | `lineDrawer` | `reason` | Dispose / 报废 | secondary entry (dashed) |
| 37 | `inventory` | `acting` | Choose a partner to act as / 选择要代操作的合作伙伴 |  |
| 38 | `acting` | `partner:home` | Act as this partner / 以该合作伙伴身份操作 | switches role view |

</details>

## Record lifecycles

## Inventory

### Stock line · physical status

Machine `stockLine` · Requirements: INV-01..07

A stock line is “N units of a product code in a warehouse”. Partial operations split the line. Lists show the physical status as two yes/no columns: available and boxed.

```mermaid
stateDiagram-v2
  direction LR
  state "Pending" as n_pending
  state "Available" as n_available
  state "Boxed" as n_allocated
  state "On hold" as n_onHold
  state "Shipped" as n_shipped
  state "Disposed" as n_disposed
  [*] --> n_pending : receive
  [*] --> n_pending : countGain
  n_pending --> n_available : process
  n_available --> n_allocated : allocate
  n_allocated --> n_available : release
  n_allocated --> n_shipped : ship
  n_available --> n_onHold : hold
  n_onHold --> n_available : releaseHold
  n_pending --> n_disposed : dispose
  n_available --> n_disposed : dispose
  n_onHold --> n_disposed : dispose
  n_pending --> n_disposed : writeOff
  n_available --> n_disposed : writeOff
  n_onHold --> n_disposed : writeOff
  n_shipped --> [*]
  n_disposed --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `receive` | `pending` | Partner |  |  | Receive / 收货 | RCV-01, RCV-06 | `partner.receiveForm` |
| 2 | (new) | `countGain` | `pending` | Admin |  |  | Count gain / 盘盈入账 — Extra units found in a count start as pending | INV-05 | `admin.countReview` |
| 3 | `pending` | `process` | `available` | Partner |  |  | Mark processed / 标记处理完成 | PRC-01, PRC-02 | `partner.processForm` |
| 4 | `available` | `allocate` | `allocated` | System |  |  | Box (freeze) / 装箱（冻结） — When an outbound order is submitted; oldest available lines first | OUT-04 |  |
| 5 | `allocated` | `release` | `available` | System |  |  | Unbox / 取消装箱 — When an outbound order is recalled or cancelled | OUT-04 |  |
| 6 | `allocated` | `ship` | `shipped` | System |  |  | Ship / 出库 — When an admin completes the outbound order | OUT-04 |  |
| 7 | `available` | `hold` | `onHold` | Partner, Admin |  |  | Put on hold / 暂扣 | INV-03 | `partner.line` |
| 8 | `onHold` | `releaseHold` | `available` | Partner, Admin |  |  | Release hold / 解除暂扣 | INV-03 | `partner.line` |
| 9 | `pending`, `available`, `onHold` | `dispose` | `disposed` | Partner, Admin |  | required | Dispose / 报废 | INV-03 | `partner.line` |
| 10 | `pending`, `available`, `onHold` | `writeOff` | `disposed` | Admin |  |  | Count loss write-off / 盘亏核减 | INV-05 | `admin.countReview` |

### Stock line · settlement status

Machine `stockSettlement` (field `settle`) · Requirements: INV-04

Independent of the physical status. Becomes settled when the linked task’s settlement line is paid.

```mermaid
stateDiagram-v2
  direction LR
  state "Unsettled" as n_unsettled
  state "Settled" as n_settled
  [*] --> n_unsettled : create
  n_unsettled --> n_settled : settle
  n_settled --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `create` | `unsettled` | System |  |  | Created with the line / 随库存行创建 | INV-04 |  |
| 2 | `unsettled` | `settle` | `settled` | System |  |  | Settled with task / 随任务结算 — When the statement is marked paid | INV-04 |  |

### Inbound notice

Machine `inboundNotice` · Requirements: RCV-05

```mermaid
stateDiagram-v2
  direction LR
  state "Expected" as n_expected
  state "Received" as n_received
  state "Discrepancy" as n_discrepancy
  state "Closed" as n_closed
  state "Cancelled" as n_cancelled
  [*] --> n_expected : create
  n_expected --> n_received : confirm
  n_expected --> n_discrepancy : confirmWithDiff
  n_discrepancy --> n_closed : acknowledge
  n_expected --> n_cancelled : cancel
  n_received --> [*]
  n_closed --> [*]
  n_cancelled --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `create` | `expected` | Admin |  |  | Create notice / 发布到货预告 | RCV-05 | `admin.noticeForm` |
| 2 | `expected` | `confirm` | `received` | Partner |  |  | Confirm (matches) / 确认收货（数量一致） | RCV-05 | `partner.inboundConfirm` |
| 3 | `expected` | `confirmWithDiff` | `discrepancy` | Partner |  |  | Confirm (differences) / 确认收货（有差异） | RCV-05 | `partner.inboundConfirm` |
| 4 | `discrepancy` | `acknowledge` | `closed` | Admin |  |  | Acknowledge / 管理员确认差异 | RCV-05 | `admin.receipts` |
| 5 | `expected` | `cancel` | `cancelled` | Admin |  |  | Cancel / 取消预告 | RCV-05 | `admin.receipts` |

### Stock count

Machine `stockCount` · Requirements: INV-05, INV-07

```mermaid
stateDiagram-v2
  direction LR
  state "Matched" as n_matched
  state "Flagged" as n_flagged
  state "Adjusted" as n_adjusted
  state "Dismissed" as n_dismissed
  [*] --> n_matched : submitMatched
  [*] --> n_flagged : submitFlagged
  n_flagged --> n_adjusted : accept
  n_flagged --> n_dismissed : dismiss
  n_matched --> [*]
  n_adjusted --> [*]
  n_dismissed --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `submitMatched` | `matched` | Partner |  |  | Submit (no difference) / 提交（无差异） | INV-05 | `partner.countForm` |
| 2 | (new) | `submitFlagged` | `flagged` | Partner |  |  | Submit (differences) / 提交（有差异） | INV-05, MSG-02 | `partner.countForm` |
| 3 | `flagged` | `accept` | `adjusted` | Admin |  |  | Accept and adjust / 接受并调整库存 | INV-05 | `admin.countReview` |
| 4 | `flagged` | `dismiss` | `dismissed` | Admin |  | required | Dismiss, ask recount / 驳回，请重新盘点 | INV-05 | `admin.countReview` |

## Operations

### Outbound order

Machine `outboundOrder` · Requirements: OUT-01..06

```mermaid
stateDiagram-v2
  direction LR
  state "Draft" as n_draft
  state "Submitted" as n_submitted
  state "Completed" as n_completed
  state "Cancelled" as n_cancelled
  [*] --> n_draft : create
  [*] --> n_draft : createFromTask
  n_draft --> n__ : edit
  n_draft --> n_submitted : submit
  n_draft --> n_cancelled : discard
  n_submitted --> n_draft : recall
  n_submitted --> n_cancelled : cancel
  n_submitted --> n_completed : complete
  n_completed --> n__ : edit
  n_completed --> [*]
  n_cancelled --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `create` | `draft` | Partner |  |  | Create (admins act as the partner) / 新建工单（管理员需代合作伙伴操作） | OUT-01, OUT-07 | `partner.outboundForm` |
| 2 | (new) | `createFromTask` | `draft` | Partner |  |  | Generate from task / 从任务生成 | OUT-02, OUT-07 | `partner.task` |
| 3 | `draft` | `edit` | `=` | Partner |  |  | Edit draft / 编辑草稿 | OUT-03, OUT-07 | `partner.outboundForm` |
| 4 | `draft` | `submit` | `submitted` | Partner |  |  | Submit (allocate) / 提交（占用库存） | OUT-04, OUT-07, MSG-02 | `partner.outboundForm` |
| 5 | `draft` | `discard` | `cancelled` | Partner |  |  | Discard draft / 丢弃草稿 | OUT-04, OUT-07 | `partner.outboundOrder` |
| 6 | `submitted` | `recall` | `draft` | Partner |  |  | Recall to edit / 撤回修改 | OUT-04 | `partner.outboundOrder` |
| 7 | `submitted` | `cancel` | `cancelled` | Partner, Admin |  | required | Cancel (release) / 取消（释放库存） | OUT-04 | `admin.outboundDetail` |
| 8 | `submitted` | `complete` | `completed` | Admin |  |  | Complete (deduct) / 确认完成（扣减库存） | OUT-04 | `admin.outboundDetail` |
| 9 | `completed` | `edit` | `=` | Admin |  |  | Edit completed order / 编辑已完成工单 | LCK-03, AUD-01 | `admin.outboundDetail` |

## Tasks and money

### Task

Machine `task` · Requirements: TSK-01..06

```mermaid
stateDiagram-v2
  direction LR
  state "Assigned" as n_assigned
  state "In progress" as n_inProgress
  state "Submitted" as n_submitted
  state "Approved" as n_approved
  state "Cancelled" as n_cancelled
  [*] --> n_assigned : create
  n_assigned --> n_inProgress : start
  n_inProgress --> n_submitted : submit
  n_submitted --> n_approved : approve
  n_submitted --> n_inProgress : reject
  n_assigned --> n_cancelled : cancel
  n_inProgress --> n_cancelled : cancel
  n_submitted --> n_cancelled : cancel
  n_approved --> [*]
  n_cancelled --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `create` | `assigned` | Admin |  |  | Create and assign / 发布并指派 | TSK-01, MSG-02 | `admin.taskForm` |
| 2 | `assigned` | `start` | `inProgress` | Partner |  |  | Start / 开始任务 | TSK-04 | `partner.task` |
| 3 | `inProgress` | `submit` | `submitted` | Partner |  |  | Submit result / 提交结果 | TSK-05, MSG-02 | `partner.taskSubmit` |
| 4 | `submitted` | `approve` | `approved` | Admin |  |  | Approve (creates settlement line) / 通过（生成结算行） | TSK-06, PTN-04 | `admin.taskReview` |
| 5 | `submitted` | `reject` | `inProgress` | Admin |  | required | Reject / 驳回重做 | TSK-04 | `admin.taskReview` |
| 6 | `assigned`, `inProgress`, `submitted` | `cancel` | `cancelled` | Admin |  | required | Cancel / 取消任务 | TSK-04 | `admin.taskReview` |

### Request (reimbursement / work claim)

Machine `request` · Requirements: REQ-01..04

```mermaid
stateDiagram-v2
  direction LR
  state "Submitted" as n_submitted
  state "Approved" as n_approved
  state "Rejected" as n_rejected
  state "Withdrawn" as n_withdrawn
  [*] --> n_submitted : submit
  n_submitted --> n_approved : approve
  n_submitted --> n_rejected : reject
  n_submitted --> n_withdrawn : withdraw
  n_approved --> [*]
  n_rejected --> [*]
  n_withdrawn --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `submit` | `submitted` | Partner |  |  | Submit / 提交申请 | REQ-01, REQ-02, MSG-02 | `partner.requestForm` |
| 2 | `submitted` | `approve` | `approved` | Admin |  |  | Approve (amount adjustable) / 通过（可调整金额） | REQ-03, REQ-04, LCK-03 | `admin.requestReview` |
| 3 | `submitted` | `reject` | `rejected` | Admin |  | required | Reject / 驳回 | REQ-03 | `admin.requestReview` |
| 4 | `submitted` | `withdraw` | `withdrawn` | Partner |  |  | Withdraw / 撤回 | REQ-03 | `partner.request` |

### Settlement line

Machine `settlementLine` · Requirements: STL-01, STL-03

```mermaid
stateDiagram-v2
  direction LR
  state "Unsettled" as n_unsettled
  state "On statement" as n_onStatement
  state "Settled" as n_settled
  [*] --> n_unsettled : create
  [*] --> n_unsettled : adjust
  n_unsettled --> n_onStatement : include
  n_onStatement --> n_unsettled : exclude
  n_onStatement --> n_settled : settle
  n_settled --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `create` | `unsettled` | System |  |  | From approved task or request / 任务/申请通过时生成 | TSK-06, REQ-04 |  |
| 2 | (new) | `adjust` | `unsettled` | Admin |  |  | Manual adjustment / 手动调整项 | STL-01 | `admin.settlement` |
| 3 | `unsettled` | `include` | `onStatement` | System |  |  | Included in statement / 开结算单 | STL-03 |  |
| 4 | `onStatement` | `exclude` | `unsettled` | System |  |  | Statement voided / 结算单作废 | STL-03 |  |
| 5 | `onStatement` | `settle` | `settled` | System |  |  | Statement paid / 结算单已付款 | STL-03, INV-04 |  |

### Statement

Machine `statement` · Requirements: STL-02..04

```mermaid
stateDiagram-v2
  direction LR
  state "Issued" as n_issued
  state "Paid" as n_paid
  state "Voided" as n_voided
  [*] --> n_issued : issue
  n_issued --> n_paid : markPaid
  n_issued --> n_voided : void
  n_paid --> [*]
  n_voided --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `issue` | `issued` | Admin |  |  | Issue from selected lines / 选择结算行并开具 | STL-03, MSG-02 | `admin.statementForm` |
| 2 | `issued` | `markPaid` | `paid` | Admin |  |  | Mark paid / 标记已付款 | STL-03, LCK-03 | `admin.statement` |
| 3 | `issued` | `void` | `voided` | Admin |  | required | Void / 作废 | STL-03 | `admin.statement` |

## Platform

### Custom field

Machine `customField` · Requirements: CF-01..08

```mermaid
stateDiagram-v2
  direction LR
  state "Warehouse field" as n_local
  state "Global field" as n_global
  state "Deleted" as n_deleted
  [*] --> n_local : createLocal
  [*] --> n_global : createGlobal
  n_local --> n_global : globalize
  n_local --> n__ : lock
  n_global --> n__ : lock
  n_local --> n__ : unlock
  n_global --> n__ : unlock
  n_local --> n__ : rename
  n_local --> n_deleted : delete
  n_global --> n_deleted : deleteGlobal
  n_deleted --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `createLocal` | `local` | Partner |  |  | Partner creates (own warehouse) / 合作伙伴新建（仅本仓） | CF-03, CF-06 | `partner.fieldForm` |
| 2 | (new) | `createGlobal` | `global` | Admin |  |  | Admin creates global field / 管理员新建全局字段 | CF-02 | `admin.fieldForm` |
| 3 | `local` | `globalize` | `global` | Admin |  |  | Apply to all warehouses / 应用到全部仓 | CF-04, CF-06 | `admin.settingsFields` |
| 4 | `local`, `global` | `lock` | `=` | Admin |  |  | Lock field / 锁定字段 | CF-05, CF-06 | `admin.settingsFields` |
| 5 | `local`, `global` | `unlock` | `=` | Admin |  |  | Unlock field / 解除锁定 | CF-05 | `admin.settingsFields` |
| 6 | `local` | `rename` | `=` | Partner |  |  | Rename / 改名 | CF-03, CF-06 | `partner.fields` |
| 7 | `local` | `delete` | `deleted` | Partner |  |  | Delete / 删除 | CF-05, CF-06 | `partner.fields` |
| 8 | `global` | `deleteGlobal` | `deleted` | Admin |  |  | Delete global field / 删除全局字段 | CF-02 | `admin.settingsFields` |

### Message

Machine `message` · Requirements: MSG-01..08

```mermaid
stateDiagram-v2
  direction LR
  state "Unread" as n_unread
  state "Read" as n_read
  state "Done" as n_done
  [*] --> n_unread : deliver
  n_unread --> n_read : open
  n_unread --> n_done : resolve
  n_read --> n_done : resolve
  n_done --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `deliver` | `unread` | System |  |  | Delivered by rule / 按通知规则投递 | MSG-02 |  |
| 2 | `unread` | `open` | `read` | Any signed-in user |  |  | Open / mark all read / 打开 / 全部已读 | MSG-06 | `partner.messages` |
| 3 | `unread`, `read` | `resolve` | `done` | System |  |  | Related action done / 相关操作完成 — Action-required messages only | MSG-03 |  |

### Record lock (final records)

Machine `recordLock` (field `rlock`) · Requirements: LCK-03

```mermaid
stateDiagram-v2
  direction LR
  state "Locked" as n_locked
  state "Unlocked" as n_unlocked
  [*] --> n_locked : finalize
  n_locked --> n_unlocked : unlock
  n_unlocked --> n_locked : relock
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `finalize` | `locked` | System |  |  | Locked on final state / 进入终态时锁定 | LCK-03 |  |
| 2 | `locked` | `unlock` | `unlocked` | Admin |  | required | Admin unlock (reason) / 管理员解锁（必填原因） | LCK-03, AUD-01 | `admin.statement` |
| 3 | `unlocked` | `relock` | `locked` | Admin, System |  |  | Relock / 重新锁定 | LCK-03 | `admin.statement` |

### Outbox item

Machine `outbox` · Requirements: OFF-01..07

```mermaid
stateDiagram-v2
  direction LR
  state "Saved" as n_saved
  state "Queued" as n_queued
  state "Needs attention" as n_needsAttention
  state "Discarded" as n_discarded
  [*] --> n_saved : save
  [*] --> n_queued : saveOffline
  n_queued --> n_saved : sync
  n_queued --> n_needsAttention : reject
  n_needsAttention --> n_queued : retry
  n_needsAttention --> n_discarded : discard
  n_saved --> [*]
  n_discarded --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `save` | `saved` | System |  |  | Saved online / 在线直接保存 | OFF-01 |  |
| 2 | (new) | `saveOffline` | `queued` | System |  |  | No connection, kept on device / 没网，存到本机 | OFF-02, OFF-03 |  |
| 3 | `queued` | `sync` | `saved` | System, Any signed-in user |  |  | Synced / 同步成功 | OFF-04, OFF-06 | `partner.outbox` |
| 4 | `queued` | `reject` | `needsAttention` | System |  |  | Rejected on re-validation / 服务器复核不通过 | OFF-05 |  |
| 5 | `needsAttention` | `retry` | `queued` | Any signed-in user |  |  | Retry / 重试 | OFF-05 | `partner.outbox` |
| 6 | `needsAttention` | `discard` | `discarded` | Any signed-in user |  |  | Discard / 丢弃 | OFF-05 | `partner.outbox` |

### File

Machine `file` · Requirements: FILE-01..08

```mermaid
stateDiagram-v2
  direction LR
  state "Stored" as n_stored
  state "File expired" as n_expired
  state "Deleted" as n_deleted
  [*] --> n_stored : upload
  n_stored --> n__ : changeExpiry
  n_stored --> n_expired : expire
  n_stored --> n_deleted : delete
  n_expired --> [*]
  n_deleted --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `upload` | `stored` | Partner, Admin, superAdmin |  |  | Upload attachment / 上传附件 | FILE-01, FILE-03, FILE-05, FILE-06 |  |
| 2 | `stored` | `changeExpiry` | `=` | Admin, superAdmin |  |  | Change expiry / 修改有效期 | FILE-04, FILE-08 | `admin.settingsFiles` |
| 3 | `stored` | `expire` | `expired` | System |  |  | Clean up expired file / 清理过期附件 | FILE-07 |  |
| 4 | `stored` | `delete` | `deleted` | Admin, superAdmin, Partner |  |  | Delete attachment (partners: own uploads on open records) / 删除附件（伙伴仅可删除自己上传且未结案的附件） | FILE-04, FILE-08 |  |

### Session (per device)

Machine `session` · Requirements: AUTH-01, AUTH-04, AUTH-07

```mermaid
stateDiagram-v2
  direction LR
  state "Active" as n_active
  state "Logged out" as n_ended
  state "Revoked" as n_revoked
  [*] --> n_active : login
  n_active --> n_ended : logout
  n_active --> n_revoked : revoke
  n_active --> n_revoked : passwordChanged
  n_ended --> [*]
  n_revoked --> [*]
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `login` | `active` | Any signed-in user |  |  | Sign in with username and password / 用户名和密码登录 | AUTH-01, AUTH-08 | `partner.login` |
| 2 | `active` | `logout` | `ended` | Any signed-in user |  |  | Log out / 退出登录 | AUTH-04 | `partner.me` |
| 3 | `active` | `revoke` | `revoked` | Any signed-in user, Admin |  |  | Revoke device / 移除设备 | AUTH-04, AUTH-05 | `partner.devices` |
| 4 | `active` | `passwordChanged` | `revoked` | System |  |  | Password changed: other devices signed out / 密码已更改，其他设备自动退出 | AUTH-07 |  |

### User account

Machine `user` · Requirements: AUTH-02, AUTH-05, AUTH-07, PTN-01..03

```mermaid
stateDiagram-v2
  direction LR
  state "Invited" as n_invited
  state "Active" as n_active
  state "Deactivated" as n_deactivated
  [*] --> n_invited : invite
  n_invited --> n_active : firstLogin
  n_active --> n__ : changePassword
  n_invited --> n__ : resetPassword
  n_active --> n__ : resetPassword
  n_active --> n_deactivated : deactivate
  n_deactivated --> n_active : reactivate
```

| # | From | Event | To | Actor | Lock | Reason | Label (en / zh) | Req | UI |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | (new) | `invite` | `invited` | Admin |  |  | Create account with first warehouse and initial password / 新建账号（首个仓库和初始密码） | AUTH-02, AUTH-09, PTN-02 | `admin.inviteForm` |
| 2 | `invited` | `firstLogin` | `active` | System |  |  | First login / 首次登录 | AUTH-02 |  |
| 3 | `active` | `changePassword` | `=` | Any signed-in user |  |  | Change own password / 修改自己的密码 | AUTH-07 | `partner.password` |
| 4 | `invited`, `active` | `resetPassword` | `=` | Admin |  |  | Admin sets a new password / 管理员设置新密码 | AUTH-07 | `admin.warehouse` |
| 5 | `active` | `deactivate` | `deactivated` | Admin |  |  | Deactivate (revokes sessions and AI) / 停用（立刻移除所有登录和 AI 授权） | AUTH-05 | `admin.warehouse` |
| 6 | `deactivated` | `reactivate` | `active` | Admin |  |  | Reactivate / 重新启用 | AUTH-05 | `admin.warehouse` |
