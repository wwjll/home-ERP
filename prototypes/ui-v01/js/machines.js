(function (root) {
  const L = (zh, en) => ({ zh, en });

  const ACTORS = {
    partner: L('合作伙伴', 'Partner'),
    admin: L('管理员', 'Admin'),
    system: L('系统', 'System'),
    any: L('任何登录用户', 'Any signed-in user'),
  };

  const lifecycles = {
    stockLine: {
      group: 'inventory',
      title: L('库存行 · 实物状态', 'Stock line · physical status'),
      req: 'INV-01..07',
      summary: L('每一行库存是“某仓某编码若干件”。部分操作会拆分库存行。列表里用“可用”“已装箱”两列显示实物状态。', 'A stock line is “N units of a product code in a warehouse”. Partial operations split the line. Lists show the physical status as two yes/no columns: available and boxed.'),
      states: {
        pending: { label: L('待处理', 'Pending'), tone: 'pending' },
        available: { label: L('可用', 'Available'), tone: 'available' },
        allocated: { label: L('已装箱', 'Boxed'), tone: 'allocated' },
        shipped: { label: L('已发出', 'Shipped'), tone: 'neutral' },
        disposed: { label: L('已报废', 'Disposed'), tone: 'neutral' },
      },
      transitions: [
        { from: '[*]', to: 'pending', event: 'receive', actor: 'partner', label: L('收货', 'Receive'), req: 'RCV-01, RCV-06', ui: 'partner.receiveForm' },
        { from: '[*]', to: 'pending', event: 'countGain', actor: 'admin', label: L('盘盈入账', 'Count gain'), req: 'INV-05', ui: 'admin.countReview', note: L('盘点多出来的货，先算待处理', 'Extra units found in a count start as pending') },
        { from: 'pending', to: 'available', event: 'process', actor: 'partner', label: L('标记处理完成', 'Mark processed'), req: 'PRC-01, PRC-02', ui: 'partner.processForm' },
        { from: 'available', to: 'allocated', event: 'allocate', actor: 'system', label: L('装箱（冻结）', 'Box (freeze)'), req: 'OUT-04, OUT-10', note: L('保存送仓计划的箱子时（旧工单在提交时），按入库先后取可用库存', 'When a plan box is saved (older orders: when submitted); oldest available lines first') },
        { from: 'allocated', to: 'available', event: 'release', actor: 'system', label: L('取消装箱', 'Unbox'), req: 'OUT-09, OUT-10', note: L('计划中的箱子解除时，或旧工单撤回、取消时', 'When a plan box is released, or an older order is recalled or cancelled') },
        { from: 'allocated', to: 'shipped', event: 'ship', actor: 'system', label: L('出库', 'Ship'), req: 'OUT-08, OUT-10', note: L('管理员确认某箱完成时（旧工单整单完成时）', 'When an admin completes a box (older orders: the whole order)') },
        { from: 'shipped', to: 'allocated', event: 'restore', actor: 'system', label: L('已完成箱转回计划', 'Return a completed box'), req: 'OUT-08', note: L('管理员确认货物仍在仓库后', 'After an admin confirms the goods are still in the warehouse') },
        { from: ['pending', 'available'], to: 'disposed', event: 'dispose', actor: ['partner', 'admin'], label: L('报废（整批或逐件）', 'Dispose (batch or unit by unit)'), req: 'INV-10', ui: 'partner.line' },
        { from: 'disposed', to: 'available', event: 'restoreDisposed', actor: ['partner', 'admin'], label: L('恢复为可用', 'Restore to available'), req: 'INV-10', ui: 'partner.line', note: L('在库存页「已报废」筛选下，整批或逐件', 'Under the Disposed filter of the inventory page, as a batch or unit by unit') },
        { from: ['pending', 'available'], to: 'disposed', event: 'writeOff', actor: 'admin', label: L('盘亏核减', 'Count loss write-off'), req: 'INV-05', ui: 'admin.countReview' },
      ],
    },
    stockSettlement: {
      group: 'inventory',
      field: 'settle',
      title: L('库存行 · 结算状态', 'Stock line · settlement status'),
      req: 'INV-04',
      summary: L('和实物状态独立。关联任务的结算行付款后，这些库存行自动变为已结算。', 'Independent of the physical status. Becomes settled when the linked task’s settlement line is paid.'),
      states: {
        unsettled: { label: L('未结算', 'Unsettled'), tone: 'pending' },
        settled: { label: L('已结算', 'Settled'), tone: 'available', final: true },
      },
      transitions: [
        { from: '[*]', to: 'unsettled', event: 'create', actor: 'system', label: L('随库存行创建', 'Created with the line'), req: 'INV-04' },
        { from: 'unsettled', to: 'settled', event: 'settle', actor: 'system', label: L('随任务结算', 'Settled with task'), req: 'INV-04', note: L('结算单标记已付款时', 'When the statement is marked paid') },
      ],
    },
    inboundNotice: {
      group: 'inventory',
      title: L('到货预告', 'Inbound notice'),
      req: 'RCV-05',
      states: {
        expected: { label: L('待到货', 'Expected'), tone: 'allocated' },
        received: { label: L('已收货', 'Received'), tone: 'available', final: true },
        discrepancy: { label: L('有差异', 'Discrepancy'), tone: 'hold' },
        closed: { label: L('已关闭', 'Closed'), tone: 'neutral', final: true },
        cancelled: { label: L('已取消', 'Cancelled'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'expected', event: 'create', actor: 'admin', label: L('发布到货预告', 'Create notice'), req: 'RCV-05', ui: 'admin.noticeForm' },
        { from: 'expected', to: 'received', event: 'confirm', actor: 'partner', label: L('确认收货（数量一致）', 'Confirm (matches)'), req: 'RCV-05', ui: 'partner.inboundConfirm' },
        { from: 'expected', to: 'discrepancy', event: 'confirmWithDiff', actor: 'partner', label: L('确认收货（有差异）', 'Confirm (differences)'), req: 'RCV-05', ui: 'partner.inboundConfirm' },
        { from: 'discrepancy', to: 'closed', event: 'acknowledge', actor: 'admin', label: L('管理员确认差异', 'Acknowledge'), req: 'RCV-05', ui: 'admin.receipts' },
        { from: 'expected', to: 'cancelled', event: 'cancel', actor: 'admin', label: L('取消预告', 'Cancel'), req: 'RCV-05', ui: 'admin.receipts' },
      ],
    },
    stockCount: {
      group: 'inventory',
      title: L('盘点', 'Stock count'),
      req: 'INV-05, INV-07',
      states: {
        matched: { label: L('无差异', 'Matched'), tone: 'available', final: true },
        flagged: { label: L('有差异待审', 'Flagged'), tone: 'hold' },
        adjusted: { label: L('已按盘点调整', 'Adjusted'), tone: 'neutral', final: true },
        dismissed: { label: L('驳回重盘', 'Dismissed'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'matched', event: 'submitMatched', actor: 'partner', label: L('提交（无差异）', 'Submit (no difference)'), req: 'INV-05', ui: 'partner.countForm' },
        { from: '[*]', to: 'flagged', event: 'submitFlagged', actor: 'partner', label: L('提交（有差异）', 'Submit (differences)'), req: 'INV-05, MSG-02', ui: 'partner.countForm' },
        { from: 'flagged', to: 'adjusted', event: 'accept', actor: 'admin', label: L('接受并调整库存', 'Accept and adjust'), req: 'INV-05', ui: 'admin.countReview' },
        { from: 'flagged', to: 'dismissed', event: 'dismiss', actor: 'admin', reason: true, label: L('驳回，请重新盘点', 'Dismiss, ask recount'), req: 'INV-05', ui: 'admin.countReview' },
      ],
    },
    outboundOrder: {
      group: 'operations',
      title: L('旧发货工单', 'Older outbound order'),
      req: 'OUT-10',
      states: {
        draft: { label: L('草稿', 'Draft'), tone: 'neutral' },
        submitted: { label: L('已提交', 'Submitted'), tone: 'allocated' },
        completed: { label: L('已完成', 'Completed'), tone: 'available', final: true },
        cancelled: { label: L('已取消', 'Cancelled'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'draft', event: 'create', actor: 'partner', label: L('新建工单（管理员需代合作伙伴操作）', 'Create (admins act as the partner)'), req: 'OUT-07, OUT-10', ui: 'partner.outboundForm' },
        { from: '[*]', to: 'draft', event: 'createFromTask', actor: 'partner', label: L('从任务生成', 'Generate from task'), req: 'OUT-02, OUT-07', ui: 'partner.task' },
        { from: 'draft', to: '=', event: 'edit', actor: 'partner', label: L('编辑草稿', 'Edit draft'), req: 'OUT-07, OUT-10', ui: 'partner.outboundForm' },
        { from: 'draft', to: 'submitted', event: 'submit', actor: 'partner', label: L('提交（占用库存）', 'Submit (allocate)'), req: 'OUT-10, MSG-02', ui: 'partner.outboundForm' },
        { from: 'draft', to: 'cancelled', event: 'discard', actor: 'partner', label: L('丢弃草稿', 'Discard draft'), req: 'OUT-10', ui: 'partner.outboundOrder' },
        { from: 'submitted', to: 'draft', event: 'recall', actor: ['partner', 'admin'], label: L('撤回修改', 'Recall to edit'), req: 'OUT-10', ui: 'partner.outboundOrder' },
        { from: 'submitted', to: 'cancelled', event: 'cancel', actor: ['partner', 'admin'], reason: true, label: L('取消（释放库存）', 'Cancel (release)'), req: 'OUT-10', ui: 'admin.outboundDetail' },
        { from: 'submitted', to: 'completed', event: 'complete', actor: 'admin', label: L('确认完成（扣减库存）', 'Complete (deduct)'), req: 'OUT-10', ui: 'admin.outboundDetail' },
        { from: 'completed', to: '=', event: 'edit', actor: 'admin', label: L('编辑已完成工单', 'Edit completed order'), req: 'LCK-03, AUD-01', ui: 'admin.outboundDetail' },
      ],
    },
    shippingBox: {
      group: 'operations',
      title: L('送仓计划中的箱子', 'Box in a shipping plan'),
      req: 'OUT-04, OUT-07..09',
      states: {
        planned: { label: L('计划中（已装箱）', 'In plan (boxed)'), tone: 'allocated' },
        processing: { label: L('批次处理中', 'In batch, processing'), tone: 'pending' },
        completed: { label: L('已完成', 'Completed'), tone: 'available' },
        released: { label: L('已解除', 'Released'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'planned', event: 'save', actor: 'partner', label: L('保存计划或添加一箱（占用库存，管理员需代操作）', 'Save the plan or add a box (reserves stock; admins act as the partner)'), req: 'OUT-04, OUT-07', ui: 'partner.outboundForm' },
        { from: 'planned', to: '=', event: 'edit', actor: 'partner', label: L('修改箱子（只调整差额）', 'Edit the box (difference only)'), req: 'OUT-04', ui: 'partner.outboundForm' },
        { from: 'planned', to: 'processing', event: 'assign', actor: 'partner', label: L('选入实际送仓批次', 'Add to a shipment batch'), req: 'OUT-08', ui: 'partner.outboundOrder' },
        { from: 'processing', to: 'completed', event: 'complete', actor: 'admin', label: L('勾选完成（可全选，扣减库存）', 'Complete selected processing boxes (select all available, deduct stock)'), req: 'OUT-07, OUT-08', ui: 'admin.outboundDetail' },
        { from: 'processing', to: 'planned', event: 'return', actor: 'partner', label: L('转回计划（仍为已装箱）', 'Return to plan (stays boxed)'), req: 'OUT-08', ui: 'partner.outboundOrder' },
        { from: 'completed', to: 'planned', event: 'returnCompleted', actor: 'admin', label: L('已完成箱转回计划（二次确认）', 'Return a completed box (confirm)'), req: 'OUT-08', ui: 'admin.outboundDetail', note: L('确认货物仍在仓库，恢复为已装箱', 'Confirm the goods are still in the warehouse; stock becomes boxed again') },
        { from: 'planned', to: 'processing', event: 'restoreBatch', actor: ['partner', 'admin'], label: L('勾选恢复送仓', 'Restore selected boxes to the original batch'), req: 'OUT-08', ui: 'partner.outboundOrder', note: L('仅限未再分配且内容未变的原箱，库存不变', 'Only unchanged, unassigned returned boxes, no stock change') },
        { from: 'planned', to: 'released', event: 'release', actor: 'partner', label: L('解除装箱（二次确认，释放为可用）', 'Release (confirm; stock becomes available)'), req: 'OUT-09', ui: 'partner.outboundOrder' },
      ],
    },
    task: {
      group: 'money',
      title: L('任务', 'Task'),
      req: 'TSK-01..06',
      states: {
        assigned: { label: L('已指派', 'Assigned'), tone: 'violet' },
        inProgress: { label: L('进行中', 'In progress'), tone: 'allocated' },
        submitted: { label: L('待审核', 'Submitted'), tone: 'pending' },
        approved: { label: L('已通过', 'Approved'), tone: 'available', final: true },
        cancelled: { label: L('已取消', 'Cancelled'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'assigned', event: 'create', actor: 'admin', label: L('发布并指派', 'Create and assign'), req: 'TSK-01, MSG-02', ui: 'admin.taskForm' },
        { from: 'assigned', to: 'inProgress', event: 'start', actor: 'partner', label: L('开始任务', 'Start'), req: 'TSK-04', ui: 'partner.task' },
        { from: 'inProgress', to: 'submitted', event: 'submit', actor: 'partner', label: L('提交结果', 'Submit result'), req: 'TSK-05, MSG-02', ui: 'partner.taskSubmit' },
        { from: 'submitted', to: 'approved', event: 'approve', actor: 'admin', label: L('通过（生成结算行）', 'Approve (creates settlement line)'), req: 'TSK-06, PTN-04', ui: 'admin.taskReview' },
        { from: 'submitted', to: 'inProgress', event: 'reject', actor: 'admin', reason: true, label: L('驳回重做', 'Reject'), req: 'TSK-04', ui: 'admin.taskReview' },
        { from: ['assigned', 'inProgress', 'submitted'], to: 'cancelled', event: 'cancel', actor: 'admin', reason: true, label: L('取消任务', 'Cancel'), req: 'TSK-04', ui: 'admin.taskReview' },
      ],
    },
    request: {
      group: 'money',
      title: L('报销 / 核销申请', 'Request (reimbursement / work claim)'),
      req: 'REQ-01..04',
      states: {
        submitted: { label: L('待审核', 'Submitted'), tone: 'pending' },
        approved: { label: L('已通过', 'Approved'), tone: 'available', final: true },
        rejected: { label: L('已驳回', 'Rejected'), tone: 'hold', final: true },
        withdrawn: { label: L('已撤回', 'Withdrawn'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'submitted', event: 'submit', actor: 'partner', label: L('提交申请', 'Submit'), req: 'REQ-01, REQ-02, MSG-02', ui: 'partner.requestForm' },
        { from: 'submitted', to: 'approved', event: 'approve', actor: 'admin', label: L('通过（可调整金额）', 'Approve (amount adjustable)'), req: 'REQ-03, REQ-04, LCK-03', ui: 'admin.requestReview' },
        { from: 'submitted', to: 'rejected', event: 'reject', actor: 'admin', reason: true, label: L('驳回', 'Reject'), req: 'REQ-03', ui: 'admin.requestReview' },
        { from: 'submitted', to: 'withdrawn', event: 'withdraw', actor: 'partner', label: L('撤回', 'Withdraw'), req: 'REQ-03', ui: 'partner.request' },
      ],
    },
    settlementLine: {
      group: 'money',
      title: L('结算行', 'Settlement line'),
      req: 'STL-01, STL-03',
      states: {
        unsettled: { label: L('未结算', 'Unsettled'), tone: 'pending' },
        onStatement: { label: L('已入结算单', 'On statement'), tone: 'allocated' },
        settled: { label: L('已结算', 'Settled'), tone: 'available', final: true },
      },
      transitions: [
        { from: '[*]', to: 'unsettled', event: 'create', actor: 'system', label: L('任务/申请通过时生成', 'From approved task or request'), req: 'TSK-06, REQ-04' },
        { from: '[*]', to: 'unsettled', event: 'adjust', actor: 'admin', label: L('手动调整项', 'Manual adjustment'), req: 'STL-01', ui: 'admin.settlement' },
        { from: 'unsettled', to: 'onStatement', event: 'include', actor: 'system', label: L('开结算单', 'Included in statement'), req: 'STL-03' },
        { from: 'onStatement', to: 'unsettled', event: 'exclude', actor: 'system', label: L('结算单作废', 'Statement voided'), req: 'STL-03' },
        { from: 'onStatement', to: 'settled', event: 'settle', actor: 'system', label: L('结算单已付款', 'Statement paid'), req: 'STL-03, INV-04' },
      ],
    },
    statement: {
      group: 'money',
      title: L('结算单', 'Statement'),
      req: 'STL-02..04',
      states: {
        issued: { label: L('已开具', 'Issued'), tone: 'allocated' },
        paid: { label: L('已付款', 'Paid'), tone: 'available', final: true },
        voided: { label: L('已作废', 'Voided'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'issued', event: 'issue', actor: 'admin', label: L('选择结算行并开具', 'Issue from selected lines'), req: 'STL-03, MSG-02', ui: 'admin.statementForm' },
        { from: 'issued', to: 'paid', event: 'markPaid', actor: 'admin', label: L('标记已付款', 'Mark paid'), req: 'STL-03, LCK-03', ui: 'admin.statement' },
        { from: 'issued', to: 'voided', event: 'void', actor: 'admin', reason: true, label: L('作废', 'Void'), req: 'STL-03', ui: 'admin.statement' },
      ],
    },
    customField: {
      group: 'platform',
      title: L('自定义字段', 'Custom field'),
      req: 'CF-01..08',
      states: {
        local: { label: L('本仓字段', 'Warehouse field'), tone: 'violet' },
        global: { label: L('全局字段', 'Global field'), tone: 'allocated' },
        deleted: { label: L('已删除', 'Deleted'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'local', event: 'createLocal', actor: 'partner', label: L('合作伙伴新建（仅本仓）', 'Partner creates (own warehouse)'), req: 'CF-03, CF-06', ui: 'partner.fieldForm' },
        { from: '[*]', to: 'global', event: 'createGlobal', actor: 'admin', label: L('管理员新建全局字段', 'Admin creates global field'), req: 'CF-02', ui: 'admin.fieldForm' },
        { from: 'local', to: 'global', event: 'globalize', actor: 'admin', label: L('应用到全部仓', 'Apply to all warehouses'), req: 'CF-04, CF-06', ui: 'admin.settingsFields' },
        { from: ['local', 'global'], to: '=', event: 'lock', actor: 'admin', label: L('锁定字段', 'Lock field'), req: 'CF-05, CF-06', ui: 'admin.settingsFields' },
        { from: ['local', 'global'], to: '=', event: 'unlock', actor: 'admin', label: L('解除锁定', 'Unlock field'), req: 'CF-05', ui: 'admin.settingsFields' },
        { from: 'local', to: '=', event: 'rename', actor: 'partner', guard: L('字段未被锁定', 'Field is not locked'), label: L('改名', 'Rename'), req: 'CF-03, CF-06', ui: 'partner.fields' },
        { from: 'local', to: 'deleted', event: 'delete', actor: 'partner', guard: L('字段未被锁定', 'Field is not locked'), label: L('删除', 'Delete'), req: 'CF-05, CF-06', ui: 'partner.fields' },
        { from: 'global', to: 'deleted', event: 'deleteGlobal', actor: 'admin', label: L('删除全局字段', 'Delete global field'), req: 'CF-02', ui: 'admin.settingsFields' },
      ],
    },
    message: {
      group: 'platform',
      title: L('站内信', 'Message'),
      req: 'MSG-01..08',
      states: {
        unread: { label: L('未读', 'Unread'), tone: 'accent' },
        read: { label: L('已读', 'Read'), tone: 'neutral' },
        done: { label: L('已处理', 'Done'), tone: 'available', final: true },
      },
      transitions: [
        { from: '[*]', to: 'unread', event: 'deliver', actor: 'system', label: L('按通知规则投递', 'Delivered by rule'), req: 'MSG-02' },
        { from: 'unread', to: 'read', event: 'open', actor: 'any', label: L('打开 / 全部已读', 'Open / mark all read'), req: 'MSG-06', ui: 'partner.messages' },
        { from: ['unread', 'read'], to: 'done', event: 'resolve', actor: 'system', label: L('相关操作完成', 'Related action done'), req: 'MSG-03', note: L('仅“需处理”消息', 'Action-required messages only') },
      ],
    },
    recordLock: {
      group: 'platform',
      field: 'rlock',
      title: L('记录锁（终态记录）', 'Record lock (final records)'),
      req: 'LCK-03',
      states: {
        locked: { label: L('已锁定', 'Locked'), tone: 'neutral' },
        unlocked: { label: L('临时解锁', 'Unlocked'), tone: 'pending' },
      },
      transitions: [
        { from: '[*]', to: 'locked', event: 'finalize', actor: 'system', label: L('进入终态时锁定', 'Locked on final state'), req: 'LCK-03' },
        { from: 'locked', to: 'unlocked', event: 'unlock', actor: 'admin', reason: true, label: L('管理员解锁（必填原因）', 'Admin unlock (reason)'), req: 'LCK-03, AUD-01', ui: 'admin.statement' },
        { from: 'unlocked', to: 'locked', event: 'relock', actor: ['admin', 'system'], label: L('重新锁定', 'Relock'), req: 'LCK-03', ui: 'admin.statement' },
      ],
    },
    outbox: {
      group: 'platform',
      title: L('离线待同步项', 'Outbox item'),
      req: 'OFF-01..07',
      states: {
        saved: { label: L('已保存到服务器', 'Saved'), tone: 'available', final: true },
        queued: { label: L('本机待同步', 'Queued'), tone: 'pending' },
        needsAttention: { label: L('需要处理', 'Needs attention'), tone: 'hold' },
        discarded: { label: L('已丢弃', 'Discarded'), tone: 'neutral', final: true },
      },
      transitions: [
        { from: '[*]', to: 'saved', event: 'save', actor: 'system', label: L('在线直接保存', 'Saved online'), req: 'OFF-01' },
        { from: '[*]', to: 'queued', event: 'saveOffline', actor: 'system', label: L('没网，存到本机', 'No connection, kept on device'), req: 'OFF-02, OFF-03' },
        { from: 'queued', to: 'saved', event: 'sync', actor: ['system', 'any'], label: L('同步成功', 'Synced'), req: 'OFF-04, OFF-06', ui: 'partner.outbox' },
        { from: 'queued', to: 'needsAttention', event: 'reject', actor: 'system', label: L('服务器复核不通过', 'Rejected on re-validation'), req: 'OFF-05' },
        { from: 'needsAttention', to: 'queued', event: 'retry', actor: 'any', label: L('重试', 'Retry'), req: 'OFF-05', ui: 'partner.outbox' },
        { from: 'needsAttention', to: 'discarded', event: 'discard', actor: 'any', label: L('丢弃', 'Discard'), req: 'OFF-05', ui: 'partner.outbox' },
      ],
    },
    file: {
      group: 'platform',
      title: L('附件', 'File'),
      req: 'FILE-01..08',
      states: {
        stored: { label: L('已上传', 'Stored'), tone: 'available' },
        cleared: { label: L('文件已清理', 'File cleared'), tone: 'neutral', final: true },
        deleted: { label: L('已删除', 'Deleted'), tone: 'hold', final: true },
      },
      transitions: [
        { from: '[*]', to: 'stored', event: 'upload', actor: ['partner', 'admin', 'superAdmin'], label: L('上传附件', 'Upload attachment'), req: 'FILE-01, FILE-03, FILE-05, FILE-06' },
        { from: 'stored', to: 'cleared', event: 'clear', actor: 'system', label: L('超出空间上限，清理最早的附件', 'Clear the oldest file over the storage cap'), req: 'FILE-02, FILE-07' },
        { from: 'stored', to: 'deleted', event: 'delete', actor: ['admin', 'superAdmin', 'partner'], label: L('删除附件（伙伴仅可删除自己上传且未结案的附件）', 'Delete attachment (partners: own uploads on open records)'), req: 'FILE-04, FILE-08' },
      ],
    },
    session: {
      group: 'platform',
      title: L('登录会话（每台设备）', 'Session (per device)'),
      req: 'AUTH-01, AUTH-04, AUTH-07',
      states: {
        active: { label: L('已登录', 'Active'), tone: 'available' },
        ended: { label: L('已退出', 'Logged out'), tone: 'neutral', final: true },
        revoked: { label: L('已移除', 'Revoked'), tone: 'hold', final: true },
      },
      transitions: [
        { from: '[*]', to: 'active', event: 'login', actor: 'any', label: L('用户名和密码登录', 'Sign in with username and password'), req: 'AUTH-01, AUTH-08', ui: 'partner.login' },
        { from: '[*]', to: 'active', event: 'codeLogin', actor: 'any', label: L('邮箱验证码登录（需已绑定邮箱）', 'Sign in with an email code (email required)'), req: 'AUTH-13, AUTH-08', ui: 'partner.login' },
        { from: '[*]', to: 'active', event: 'resetByEmail', actor: 'any', label: L('验证码重置密码并登录，其他设备退出', 'Reset password by email code and sign in; other devices signed out'), req: 'AUTH-14', ui: 'partner.resetPassword' },
        { from: 'active', to: 'ended', event: 'logout', actor: 'any', label: L('退出登录', 'Log out'), req: 'AUTH-04', ui: 'partner.me' },
        { from: 'active', to: 'revoked', event: 'revoke', actor: ['any', 'admin'], label: L('移除设备', 'Revoke device'), req: 'AUTH-04, AUTH-05', ui: 'partner.devices' },
        { from: 'active', to: 'revoked', event: 'passwordChanged', actor: 'system', label: L('密码已更改，其他设备自动退出', 'Password changed: other devices signed out'), req: 'AUTH-07' },
      ],
    },
    user: {
      group: 'platform',
      title: L('用户账号', 'User account'),
      req: 'AUTH-02, AUTH-05, AUTH-07, PTN-01..03',
      states: {
        invited: { label: L('已邀请', 'Invited'), tone: 'violet' },
        active: { label: L('正常', 'Active'), tone: 'available' },
        deactivated: { label: L('已停用', 'Deactivated'), tone: 'neutral' },
      },
      transitions: [
        { from: '[*]', to: 'invited', event: 'invite', actor: 'admin', label: L('新建账号（首个仓库和初始密码）', 'Create account with first warehouse and initial password'), req: 'AUTH-02, AUTH-09, PTN-02', ui: 'admin.inviteForm' },
        { from: 'invited', to: 'active', event: 'firstLogin', actor: 'system', label: L('首次登录', 'First login'), req: 'AUTH-02' },
        { from: 'active', to: '=', event: 'changePassword', actor: 'any', label: L('修改自己的密码', 'Change own password'), req: 'AUTH-07', ui: 'partner.password' },
        { from: 'active', to: '=', event: 'bindEmail', actor: 'any', label: L('绑定或更换登录邮箱（当前密码 + 验证链接）', 'Add or change the sign-in email (current password and link)'), req: 'AUTH-11, AUTH-12', ui: 'partner.email' },
        { from: ['invited', 'active', 'deactivated'], to: '=', event: 'removeEmail', actor: 'admin', label: L('管理员解绑邮箱', 'Admin removes the email'), req: 'AUTH-15', ui: 'admin.warehouse' },
        { from: ['invited', 'active'], to: '=', event: 'resetPassword', actor: 'admin', label: L('管理员设置新密码', 'Admin sets a new password'), req: 'AUTH-07', ui: 'admin.warehouse' },
        { from: 'active', to: 'deactivated', event: 'deactivate', actor: 'admin', label: L('停用（立刻移除所有登录和 AI 授权）', 'Deactivate (revokes sessions and AI)'), req: 'AUTH-05', ui: 'admin.warehouse' },
        { from: 'deactivated', to: 'active', event: 'reactivate', actor: 'admin', label: L('重新启用', 'Reactivate'), req: 'AUTH-05', ui: 'admin.warehouse' },
      ],
    },
  };

  const groups = {
    inventory: L('库存', 'Inventory'),
    operations: L('作业', 'Operations'),
    money: L('任务与结算', 'Tasks and money'),
    platform: L('平台', 'Platform'),
  };

  const screens = {
    partner: {
      title: L('合作伙伴 · 手机 PWA', 'Partner · phone PWA'),
      initial: 'login',
      nodes: {
        login: { kind: 'page', label: L('登录', 'Log in'), req: 'AUTH-01' },
        home: { kind: 'tab', label: L('首页', 'Home'), req: 'UI-01' },
        inventory: { kind: 'tab', label: L('库存', 'Inventory'), req: 'INV-06, INV-09' },
        tasks: { kind: 'tab', label: L('任务', 'Tasks'), req: 'TSK-01..05' },
        me: { kind: 'tab', label: L('我的', 'Me'), req: 'UI-04, UI-06' },
        plus: { kind: 'sheet', label: L('＋ 新建菜单', '＋ New menu'), req: 'UI-01' },
        receiveForm: { kind: 'page', label: L('收货', 'Receive'), req: 'RCV-01..04' },
        inboundConfirm: { kind: 'page', label: L('确认到货', 'Confirm inbound'), req: 'RCV-05' },
        processForm: { kind: 'page', label: L('处理', 'Process'), req: 'PRC-01..04' },
        outboundForm: { kind: 'page', label: L('发货工单编辑', 'Outbound order editor'), req: 'OUT-01..06' },
        countForm: { kind: 'page', label: L('盘点', 'Stock count'), req: 'INV-05' },
        product: { kind: 'page', label: L('产品库存', 'Product stock'), req: 'INV-01, INV-06' },
        line: { kind: 'sheet', label: L('库存行详情', 'Stock line'), req: 'INV-02, INV-03, CF-01' },
        task: { kind: 'page', label: L('任务详情', 'Task detail'), req: 'TSK-02, TSK-03, FILE-01, FILE-08' },
        taskSubmit: { kind: 'sheet', label: L('提交任务结果', 'Submit task result'), req: 'TSK-05, PRC-04, FILE-01, FILE-08' },
        outboundList: { kind: 'page', label: L('我的发货工单', 'My outbound orders'), req: 'OUT-01, OUT-10' },
        outboundOrder: { kind: 'page', label: L('工单详情（未分批的计划箱或单个送仓批次）', 'Order detail (unassigned boxes or one shipment batch)'), req: 'OUT-03, OUT-04, OUT-06, OUT-08, OUT-09, FILE-01, FILE-08' },
        boxEdit: { kind: 'sheet', label: L('编辑计划箱（卡片原地展开，列表为弹窗）', 'Edit plan box (card opens in place; list uses a dialog)'), req: 'OUT-04, OUT-06' },
        labelPreview: { kind: 'modal', label: L('箱唛预览', 'Label preview'), req: 'OUT-06, FILE-03' },
        receipts: { kind: 'page', label: L('收货记录', 'Receipts'), req: 'RCV-02' },
        requests: { kind: 'page', label: L('报销 / 核销', 'Requests'), req: 'REQ-01..03' },
        requestForm: { kind: 'page', label: L('新申请', 'New request'), req: 'REQ-01, REQ-02' },
        request: { kind: 'sheet', label: L('申请详情', 'Request detail'), req: 'REQ-03, FILE-01, FILE-08' },
        statements: { kind: 'page', label: L('结算', 'Settlement'), req: 'STL-02..04' },
        statement: { kind: 'page', label: L('结算单', 'Statement'), req: 'STL-03' },
        messages: { kind: 'page', label: L('站内信', 'Messages'), req: 'MSG-01..06' },
        compose: { kind: 'sheet', label: L('写消息给管理员', 'Message admins'), req: 'MSG-05' },
        fields: { kind: 'page', label: L('我的自定义字段', 'My custom fields'), req: 'CF-03, CF-05' },
        fieldForm: { kind: 'sheet', label: L('新建字段', 'New field'), req: 'CF-01, CF-03' },
        devices: { kind: 'page', label: L('登录设备与 AI', 'Devices and AI'), req: 'AUTH-04, LCK-04' },
        password: { kind: 'page', label: L('修改密码', 'Change password'), req: 'AUTH-06, AUTH-07' },
        email: { kind: 'page', label: L('登录邮箱', 'Sign-in email'), req: 'AUTH-11, AUTH-12' },
        confirmEmail: { kind: 'page', label: L('确认登录邮箱（邮件链接）', 'Confirm sign-in email (email link)'), req: 'AUTH-11' },
        resetPassword: { kind: 'page', label: L('重置密码', 'Reset password'), req: 'AUTH-14' },
        outbox: { kind: 'sheet', label: L('待同步 / 需处理', 'Outbox'), req: 'OFF-03..05' },
      },
      edges: [
        { from: 'login', to: 'home', label: L('登录成功', 'Signed in') },
        { from: 'login', to: 'resetPassword', label: L('忘记密码', 'Forgot password') },
        { from: 'resetPassword', to: 'home', label: L('验证码 + 新密码', 'Code and new password') },
        { from: 'home', to: 'plus', label: '＋' },
        { from: 'inventory', to: 'plus', label: '＋', hidden: true },
        { from: 'tasks', to: 'plus', label: '＋', hidden: true },
        { from: 'me', to: 'plus', label: '＋', hidden: true },
        { from: 'plus', to: 'receiveForm', label: L('收货', 'Receive') },
        { from: 'plus', to: 'processForm', label: L('处理', 'Process') },
        { from: 'plus', to: 'outboundForm', label: L('发货工单', 'Outbound') },
        { from: 'plus', to: 'countForm', label: L('盘点', 'Count') },
        { from: 'plus', to: 'requestForm', label: L('报销/核销', 'Request') },
        { from: 'home', to: 'inboundConfirm', label: L('到货预告', 'Inbound notice') },
        { from: 'home', to: 'task', label: L('待办任务', 'To-do task') },
        { from: 'home', to: 'messages', label: L('铃铛', 'Bell') },
        { from: 'home', to: 'outbox', label: L('同步横幅', 'Sync banner') },
        { from: 'home', to: 'processForm', label: L('去处理', 'Process now') },
        { from: 'home', to: 'request', label: L('需处理的申请', 'Request to fix'), hidden: true },
        { from: 'home', to: 'outboundOrder', label: L('工单动态', 'Order update'), hidden: true },
        { from: 'inventory', to: 'product', label: L('产品', 'Product') },
        { from: 'inventory', to: 'countForm', label: L('盘点', 'Count'), hidden: true },
        { from: 'product', to: 'line', label: L('库存行', 'Line') },
        { from: 'product', to: 'processForm', label: L('处理待处理', 'Process pending'), hidden: true },
        { from: 'tasks', to: 'task', label: L('任务', 'Task') },
        { from: 'task', to: 'taskSubmit', label: L('提交结果', 'Submit') },
        { from: 'task', to: 'outboundForm', label: L('生成发货工单', 'Generate order') },
        { from: 'task', to: 'processForm', label: L('去处理', 'Process for task') },
        { from: 'me', to: 'outboundList', label: L('发货工单', 'Outbound orders') },
        { from: 'outboundList', to: 'outboundOrder', label: L('打开计划或选中的送仓批次', 'Open plan or selected shipment batch'), req: 'OUT-10' },
        { from: 'outboundList', to: 'outboundForm', label: L('新建', 'New'), hidden: true },
        { from: 'outboundOrder', to: 'outboundForm', label: L('编辑草稿', 'Edit draft') },
        { from: 'outboundOrder', to: 'boxEdit', label: L('编辑箱子', 'Edit box') },
        { from: 'outboundOrder', to: 'labelPreview', label: L('预览箱唛', 'Preview label') },
        { from: 'labelPreview', to: 'outboundOrder', label: L('关闭', 'Close') },
        { from: 'outboundOrder', to: 'outboundOrder', label: L('确认删除自己的箱唛（未结案）', 'Confirm deletion of own label on an open order'), req: 'FILE-04' },
        { from: 'boxEdit', to: 'outboundOrder', label: L('保存后', 'After save') },
        { from: 'outboundForm', to: 'outboundOrder', label: L('保存后', 'After save') },
        { from: 'me', to: 'receipts', label: L('收货记录', 'Receipts') },
        { from: 'me', to: 'requests', label: L('报销/核销', 'Requests') },
        { from: 'requests', to: 'requestForm', label: L('新申请', 'New') },
        { from: 'requests', to: 'request', label: L('申请', 'Request') },
        { from: 'me', to: 'statements', label: L('结算', 'Settlement') },
        { from: 'statements', to: 'statement', label: L('结算单', 'Statement') },
        { from: 'me', to: 'messages', label: L('站内信', 'Messages') },
        { from: 'messages', to: 'compose', label: L('写消息', 'Compose') },
        { from: 'messages', to: 'task', label: L('打开关联任务', 'Open linked task'), hidden: true },
        { from: 'messages', to: 'inboundConfirm', label: L('打开到货预告', 'Open notice'), hidden: true },
        { from: 'messages', to: 'statement', label: L('打开结算单', 'Open statement'), hidden: true },
        { from: 'messages', to: 'request', label: L('打开申请', 'Open request'), hidden: true },
        { from: 'messages', to: 'outboundOrder', label: L('打开工单', 'Open order'), hidden: true },
        { from: 'messages', to: 'fields', label: L('打开字段', 'Open fields'), hidden: true },
        { from: 'messages', to: 'countForm', label: L('打开盘点', 'Open count'), hidden: true },
        { from: 'me', to: 'fields', label: L('自定义字段', 'Custom fields') },
        { from: 'fields', to: 'fieldForm', label: L('新建字段', 'New field') },
        { from: 'me', to: 'devices', label: L('设备与 AI', 'Devices and AI') },
        { from: 'me', to: 'password', label: L('修改密码', 'Change password') },
        { from: 'me', to: 'email', label: L('登录邮箱', 'Sign-in email') },
        { from: 'email', to: 'confirmEmail', label: L('打开邮件里的链接', 'Open the emailed link') },
        { from: 'me', to: 'login', label: L('退出登录', 'Log out') },
        { from: 'outboundOrder', to: 'admin:outboundDetail', label: L('悬浮组件：返回我的账户（管理员代操作时，留在当前页）', 'Floating control: return to my account (admin acting; stays on the page)'), cross: true },
        { from: 'outboundOrder', to: 'outboundOrder', label: L('铅笔开启选箱，关闭清空勾选', 'Pencil opens box selection, close clears it'), req: 'OUT-06' },
      ],
    },
    admin: {
      title: L('管理员 · 电脑', 'Admin · desktop'),
      initial: 'overview',
      nodes: {
        overview: { kind: 'page', label: L('总览', 'Overview'), req: 'UI-07' },
        warehouses: { kind: 'page', label: L('仓库与伙伴', 'Warehouses'), req: 'PTN-01, PTN-02' },
        warehouse: { kind: 'drawer', label: L('仓库详情', 'Warehouse detail'), req: 'PTN-02, AUTH-04, AUTH-05, AUTH-07' },
        inviteForm: { kind: 'drawer', label: L('新建合作伙伴账号', 'New partner account'), req: 'AUTH-02, AUTH-09' },
        acting: { kind: 'page', label: L('账户 · 代为操作', 'Accounts · Act as a partner'), req: 'PTN-03' },
        inventory: { kind: 'page', label: L('库存（按仓库的产品合计）', 'Inventory (product totals by warehouse)'), req: 'INV-01, INV-06, INV-09, CF-07' },
        lineDrawer: { kind: 'drawer', label: L('产品的库存明细', 'Stock lines of a product'), req: 'INV-03, INV-08, INV-09' },
        counts: { kind: 'page', label: L('盘点记录', 'Stock counts'), req: 'INV-05' },
        countReview: { kind: 'drawer', label: L('盘点差异审核', 'Count review'), req: 'INV-05' },
        receipts: { kind: 'page', label: L('收货与到货预告', 'Receipts and notices'), req: 'RCV-01, RCV-05' },
        noticeForm: { kind: 'drawer', label: L('新建到货预告', 'New inbound notice'), req: 'RCV-05' },
        outbound: { kind: 'page', label: L('发货工单', 'Outbound orders'), req: 'OUT-01' },
        outboundDetail: { kind: 'drawer', label: L('工单详情', 'Order detail'), req: 'OUT-03, OUT-04, OUT-06, OUT-08, FILE-01, FILE-08' },
        labelPreview: { kind: 'modal', label: L('箱唛预览', 'Label preview'), req: 'OUT-06, FILE-03' },
        tasks: { kind: 'page', label: L('任务', 'Tasks'), req: 'TSK-01' },
        taskForm: { kind: 'drawer', label: L('发布任务', 'New task'), req: 'TSK-01..03' },
        taskReview: { kind: 'drawer', label: L('任务详情 / 审核', 'Task review'), req: 'TSK-04, TSK-06, PTN-04, FILE-01, FILE-08' },
        requests: { kind: 'page', label: L('申请', 'Requests'), req: 'REQ-03' },
        requestReview: { kind: 'drawer', label: L('申请审核', 'Request review'), req: 'REQ-03, FILE-01, FILE-08' },
        settlement: { kind: 'page', label: L('结算', 'Settlement'), req: 'STL-01..04' },
        statementForm: { kind: 'drawer', label: L('开具结算单', 'Issue statement'), req: 'STL-03' },
        statement: { kind: 'drawer', label: L('结算单', 'Statement'), req: 'STL-03, LCK-03' },
        messages: { kind: 'page', label: L('站内信', 'Messages'), req: 'MSG-01..07' },
        compose: { kind: 'drawer', label: L('写消息 / 广播', 'Compose / broadcast'), req: 'MSG-05' },
        audit: { kind: 'page', label: L('审计日志', 'Audit log'), req: 'AUD-01..05' },
        database: { kind: 'page', label: L('数据库表', 'Database tables'), req: 'SUP-07, SUP-08' },
        systemFlows: { kind: 'page', label: L('系统流程总览', 'System Flow Overview'), req: 'UI-08' },
        settingsFields: { kind: 'page', label: L('设置 · 自定义字段', 'Settings · Custom fields'), req: 'CF-01..06' },
        fieldForm: { kind: 'drawer', label: L('新建全局字段', 'New global field'), req: 'CF-02' },
        settingsProducts: { kind: 'page', label: L('设置 · 产品目录', 'Settings · Products'), req: 'CAT-01, CAT-02' },
        settingsRates: { kind: 'page', label: L('设置 · 汇率', 'Settings · Exchange rates'), req: 'STL-04' },
        settingsFiles: { kind: 'page', label: L('文件（默认保留期 90、180 或 360 天）', 'Files (90, 180 or 360 day defaults)'), req: 'FILE-02, FILE-08, FILE-09' },
        settingsAI: { kind: 'page', label: L('设置 · AI 连接', 'Settings · AI connections'), req: 'AI-01..05, LCK-04' },
        reason: { kind: 'modal', label: L('填写原因', 'Enter reason'), req: 'AUD-01, LCK-03' },
      },
      edges: [
        { from: 'overview', to: 'inventory', label: L('指标：在库 / 可用 / 待处理 / 已装箱', 'KPI: on hand, available, pending, boxed') },
        { from: 'overview', to: 'outbound', label: L('指标：进行中的工单', 'KPI: open orders') },
        { from: 'overview', to: 'tasks', label: L('指标：进行中的任务', 'KPI: open tasks') },
        { from: 'overview', to: 'requests', label: L('指标：待审核申请', 'KPI: pending requests') },
        { from: 'overview', to: 'systemFlows', label: L('侧栏：系统流程总览', 'Sidebar: System Flow Overview') },
        { from: 'overview', to: 'database', label: L('管理：数据库表', 'Administration: Database tables'), note: L('仅超级管理员本人', 'Super admin using their own account') },
        { from: 'warehouses', to: 'warehouse', label: L('仓库', 'Warehouse') },
        { from: 'warehouses', to: 'inviteForm', label: L('新建账号', 'New account') },
        { from: 'warehouses', to: 'acting', label: L('代为操作标签', 'Act as a partner tab') },
        { from: 'warehouse', to: 'compose', label: L('发消息', 'Message'), hidden: true },
        { from: 'inventory', to: 'lineDrawer', label: L('产品行：库存明细', 'Product row: Stock lines') },
        { from: 'counts', to: 'countReview', label: L('盘点', 'Count') },
        { from: 'receipts', to: 'noticeForm', label: L('新建到货预告', 'New notice') },
        { from: 'outbound', to: 'outboundDetail', label: L('打开计划或选中的送仓批次', 'Open plan or selected shipment batch'), req: 'OUT-10' },
        { from: 'tasks', to: 'taskForm', label: L('发布任务', 'New task') },
        { from: 'tasks', to: 'taskReview', label: L('任务', 'Task') },
        { from: 'requests', to: 'requestReview', label: L('申请', 'Request') },
        { from: 'settlement', to: 'statementForm', label: L('开结算单', 'Issue statement') },
        { from: 'settlement', to: 'statement', label: L('结算单', 'Statement') },
        { from: 'statementForm', to: 'statement', label: L('开具后', 'After issue') },
        { from: 'messages', to: 'compose', label: L('写消息', 'Compose') },
        { from: 'messages', to: 'taskReview', label: L('打开关联记录', 'Open linked record'), hidden: true },
        { from: 'messages', to: 'requestReview', label: L('打开关联记录', 'Open linked record'), hidden: true },
        { from: 'messages', to: 'outboundDetail', label: L('打开关联记录', 'Open linked record'), hidden: true },
        { from: 'messages', to: 'countReview', label: L('打开关联记录', 'Open linked record'), hidden: true },
        { from: 'messages', to: 'settingsFields', label: L('打开关联记录', 'Open linked record'), hidden: true },
        { from: 'messages', to: 'receipts', label: L('打开关联记录', 'Open linked record'), hidden: true },
        { from: 'settingsFields', to: 'fieldForm', label: L('新建字段', 'New field') },
        { from: 'taskReview', to: 'reason', label: L('驳回 / 取消', 'Reject / cancel') },
        { from: 'requestReview', to: 'reason', label: L('驳回', 'Reject') },
        { from: 'outboundDetail', to: 'reason', label: L('取消', 'Cancel') },
        { from: 'outboundDetail', to: 'labelPreview', label: L('预览箱唛', 'Preview label') },
        { from: 'labelPreview', to: 'outboundDetail', label: L('关闭', 'Close') },
        { from: 'outboundDetail', to: 'outboundDetail', label: L('确认删除箱唛', 'Confirm label deletion'), req: 'FILE-04' },
        { from: 'countReview', to: 'reason', label: L('驳回', 'Dismiss') },
        { from: 'statement', to: 'reason', label: L('作废 / 解锁', 'Void / unlock') },
        { from: 'lineDrawer', to: 'reason', label: L('报废', 'Dispose'), hidden: true },
        { from: 'inventory', to: 'partner:inventory', label: L('悬浮组件：选择合作伙伴代为操作（留在当前页）', 'Floating control: pick a partner to act as (stays on the page)'), cross: true },
        { from: 'outboundDetail', to: 'partner:outboundOrder', label: L('悬浮组件：代该仓库的合作伙伴操作（留在当前页）', 'Floating control: act as the warehouse partner (stays on the page)'), cross: true },
        { from: 'acting', to: 'partner:home', label: L('以该合作伙伴身份操作', 'Act as this partner'), cross: true },
        { from: 'outboundDetail', to: 'outboundDetail', label: L('铅笔开启选箱，关闭清空勾选', 'Pencil opens box selection, close clears it'), req: 'OUT-06' },
      ],
    },
  };

  const sidebar = [
    { section: L('工作台', 'Workspace'), items: ['overview', 'warehouses', 'inventory', 'counts', 'receipts', 'outbound'] },
    { section: L('任务与结算', 'Tasks and money'), items: ['tasks', 'requests', 'settlement'] },
    { section: L('沟通与记录', 'Messages and records'), items: ['messages', 'audit', 'systemFlows'] },
    { section: L('设置', 'Settings'), items: ['settingsFields', 'settingsProducts', 'settingsRates', 'settingsFiles', 'settingsAI'] },
  ];

  function fromList(tr) {
    return Array.isArray(tr.from) ? tr.from : [tr.from];
  }

  function findTransition(machine, from, event) {
    const m = lifecycles[machine];
    if (!m) return null;
    const index = m.transitions.findIndex((tr) => tr.event === event && fromList(tr).includes(from));
    return index < 0 ? null : { index, tr: m.transitions[index] };
  }

  function transitionsFrom(machine, from) {
    return lifecycles[machine].transitions.filter((tr) => fromList(tr).includes(from));
  }

  function findEdge(role, from, to) {
    const graph = screens[role];
    if (!graph) return null;
    return graph.edges.find((edge) => edge.from === from && edge.to === to) || null;
  }

  function counts() {
    let transitions = 0;
    Object.values(lifecycles).forEach((m) => {
      transitions += m.transitions.length;
    });
    let nodes = 0;
    let edges = 0;
    Object.values(screens).forEach((g) => {
      nodes += Object.keys(g.nodes).length;
      edges += g.edges.length;
    });
    return { machines: Object.keys(lifecycles).length, transitions, nodes, edges };
  }

  const MACHINES = { L, ACTORS, lifecycles, groups, screens, sidebar, fromList, findTransition, transitionsFrom, findEdge, counts };

  if (typeof module !== 'undefined' && module.exports) module.exports = MACHINES;
  else root.MACHINES = MACHINES;
})(this);
