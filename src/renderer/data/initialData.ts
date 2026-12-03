import {
  AppSettings,
  ImportTask,
  MeetingRecord,
  MinutesTemplate,
} from '../types/meeting';

export const INITIAL_MEETINGS: MeetingRecord[] = [
  {
    id: 'mtg-q4-pay',
    title: 'Q4 支付改版方案评审',
    status: 'completed',
    dateTime: '2026-12-02 14:30',
    duration: '42:18',
    attendees: ['林致远', '周明', '陈雪', '王磊'],
    headlineConclusion:
      '核心结论：收银台首屏保留聚合支付与企业对公转账，分期通道延后至一期灰度后上线；接口超时阈值统一调整为 3,000ms。',
    executiveSummary:
      '本次评审明确了 Q4 收银台一期改版的上线边界：优先保障聚合支付与对公转账稳定性，分期通道延后至灰度验证后接入，并统一了异常超时兜底策略。',
    conclusions: [
      {
        id: 'c-1',
        title: '收银台首屏仅保留聚合支付与企业对公转账',
        detail:
          '第三方分期通道因风控回调链路较长，移出本次一期发布范围，待灰度稳定后作为独立插件上线。',
      },
      {
        id: 'c-2',
        title: '支付网关接口超时阈值统一收口为 3,000ms',
        detail:
          '超时后直接触发前端轮询查单（间隔 2s，最多 3 次），避免重复拉起支付弹窗导致重复扣款。',
      },
      {
        id: 'c-3',
        title: '灰度发布节奏定为周四 20:00 按 10% 流量切入',
        detail:
          '首轮观察 24 小时支付成功率与掉单率指标，若无 P1 级告警，下周一全量放开。',
      },
    ],
    risks: [
      {
        id: 'r-1',
        title: '老版本 iOS 客户端兼容提示',
        detail:
          'v3.2 以下版本不支持新版二维码轮询协议，需确认是否强制弹窗提示升级。',
      },
      {
        id: 'r-2',
        title: '对公转账凭证自动核销延迟',
        detail:
          '银行回单接口在每日 17:30 后存在约 15 分钟批量延迟，页面文案需补充说明。',
      },
    ],
    todos: [
      {
        id: 'todo-1',
        text: '输出支付超时轮询状态机时序图',
        assignee: '周明',
        dueText: '周三 18:00 前',
        done: false,
      },
      {
        id: 'todo-2',
        text: '补充对公转账到账说明与错误提示文案',
        assignee: '林致远',
        dueText: '周四 12:00 前',
        done: false,
      },
      {
        id: 'todo-3',
        text: '配置灰度 10% 流量开关与告警阈值',
        assignee: '陈雪',
        dueText: '已完成',
        done: true,
      },
    ],
    transcript: [
      {
        id: 't-1',
        speaker: '林致远',
        timestamp: '00:02:14',
        text: '今天主要是把 Q4 收银台改版的一期范围定下来。大家先看下聚合支付和分期通道的联调进度。',
      },
      {
        id: 't-2',
        speaker: '周明',
        timestamp: '00:04:40',
        text: '聚合支付和对公转账已经过完集成测试了，但分期通道的风控回调还有两个异常分支没对齐，硬塞进一期风险比较大。',
      },
      {
        id: 't-3',
        speaker: '陈雪',
        timestamp: '00:11:05',
        text: '另外网关这边我们建议把超时阈值统一收口为 3,000ms，超时之后前端不要重新拉起支付弹窗，直接轮询查单 3 次即可。',
      },
      {
        id: 't-4',
        speaker: '王磊',
        timestamp: '00:24:50',
        text: 'iOS v3.2 以下的老版本不支持新版二维码轮询协议，如果灰度放量时遇到老版本请求，需要提前给一个升级引导。',
      },
      {
        id: 't-5',
        speaker: '林致远',
        timestamp: '00:38:12',
        text: '那就拍板：首屏只留聚合支付和对公转账，周四晚上八点先切 10% 灰度流量，观察 24 小时无异常后全量。',
      },
    ],
  },
  {
    id: 'mtg-gateway-limit',
    title: '网关限流改造技术评审',
    status: 'pending',
    dateTime: '2026-12-01 16:00',
    duration: '36:45',
    attendees: ['周明', '赵宇', '陈雪'],
    headlineConclusion:
      '核心结论：采用分布式令牌桶 + 本地缓存降级方案，单节点阈值 2,400 QPS；Redis 集群故障切换演练时间尚待运维确认。',
    executiveSummary:
      '针对大促期间核心网关突发流量冲击，确定采用分布式令牌桶结合本地令牌缓存的双层限流架构，确保 Redis 抖动时业务无感降级。',
    conclusions: [
      {
        id: 'c-gl-1',
        title: '采用 Redis Lua 令牌桶 + 本地 Guava 缓存二级兜底',
        detail:
          '当 Redis 响应超过 15ms 时自动切换至本地令牌桶限流，避免网关线程阻塞。',
      },
      {
        id: 'c-gl-2',
        title: '单节点默认限流阈值设定为 2,400 QPS',
        detail:
          '支持按租户和接口维度通过配置中心热更新，无需重启网关实例即可生效。',
      },
    ],
    risks: [
      {
        id: 'r-gl-1',
        title: 'Redis 集群故障切换演练时间待确认',
        detail:
          '需运维团队排期主从切换演练，验证降级开关在 500ms 内触发的有效性。',
      },
    ],
    todos: [
      {
        id: 'todo-gl-1',
        text: '与运维对齐 Redis 主从故障切换压测窗口',
        assignee: '赵宇',
        dueText: '本周五前',
        done: false,
      },
      {
        id: 'todo-gl-2',
        text: '补充限流触发后的 429 统一错误码返回格式',
        assignee: '周明',
        dueText: '周三 17:00 前',
        done: true,
      },
    ],
    transcript: [
      {
        id: 't-gl-1',
        speaker: '周明',
        timestamp: '00:03:20',
        text: '上次压测时发现如果全走集中式 Redis 计数，节点抖动会拖慢整个网关链路。',
      },
      {
        id: 't-gl-2',
        speaker: '陈雪',
        timestamp: '00:12:48',
        text: '所以这次改成 Redis Lua 令牌桶加本地缓存降级，单节点先按 2,400 QPS 做基线控制。',
      },
      {
        id: 't-gl-3',
        speaker: '赵宇',
        timestamp: '00:28:15',
        text: '我这边找运维约下主从故障切换演练的时间，确认完再把上线单最终状态标为通过。',
      },
    ],
  },
  {
    id: 'mtg-onboarding',
    title: '大客户 Onboarding 复盘',
    status: 'completed',
    dateTime: '2026-11-29 10:15',
    duration: '28:10',
    attendees: ['林致远', '孙琳', '王磊'],
    headlineConclusion:
      '核心结论：首周导入模板精简为 3 个核心字段，客户自助配置完成率由 54% 提升至 82%，不再默认开启全量历史迁移。',
    executiveSummary:
      '复盘过去两个月 18 家大客户上线周期，识别出初始字段过繁与历史数据同步耗时是首周流失主因，确定简化首周引导流程。',
    conclusions: [
      {
        id: 'c-ob-1',
        title: '首周初始化模板精简为 3 个必填核心字段',
        detail: '组织架构与自定义审批流移至第二周进阶配置，首日启用耗时缩短至 15 分钟内。',
      },
      {
        id: 'c-ob-2',
        title: '取消默认开启全量历史数据迁移',
        detail: '默认仅同步近 90 天活跃数据，全量归档迁移改为后台按需触发。',
      },
      {
        id: 'c-ob-3',
        title: '客户自助配置完成率目标提升并稳定至 82%',
        detail: '配合步骤内嵌校验提示，实施团队人工介入工单下降 38%。',
      },
      {
        id: 'c-ob-4',
        title: '增加首周健康度回访检查点',
        detail: '上线第 3 天自动推送数据核对清单给客户项目经理。',
      },
    ],
    risks: [
      {
        id: 'r-ob-1',
        title: '金融客户合规审计仍需历史全量包',
        detail: '针对银行与保险类客户保留一键开启历史全量迁移的专属开关。',
      },
    ],
    todos: [
      {
        id: 'todo-ob-1',
        text: '更新新版 3 字段快速导入向导交互稿',
        assignee: '孙琳',
        dueText: '已完成',
        done: true,
      },
      {
        id: 'todo-ob-2',
        text: '配置上线第 3 天客户经理自动提醒模板',
        assignee: '王磊',
        dueText: '已完成',
        done: true,
      },
    ],
    transcript: [
      {
        id: 't-ob-1',
        speaker: '孙琳',
        timestamp: '00:01:45',
        text: '看数据的话，之前引导页有 14 个字段要填，导致近一半客户卡在第一天。',
      },
      {
        id: 't-ob-2',
        speaker: '林致远',
        timestamp: '00:14:22',
        text: '把首周模板精简成 3 个核心字段以后，内测组自助完成率已经从 54% 涨到 82% 了。',
      },
    ],
  },
  {
    id: 'mtg-rbac-board',
    title: '数据看板权限体系对齐',
    status: 'completed',
    dateTime: '2026-11-26 15:00',
    duration: '51:04',
    attendees: ['陈雪', '赵宇', '孙琳'],
    headlineConclusion:
      '核心结论：取消部门级独立配置，统一收敛为「管理员 / 业务编辑 / 只读访客」三档角色，导出权限独立受控。',
    executiveSummary:
      '统一企业数据看板的 RBAC 权限模型，消除跨部门协作时的权限重叠与数据越权导出隐患。',
    conclusions: [
      {
        id: 'c-rb-1',
        title: '权限角色收敛为三档：管理员 / 业务编辑 / 只读访客',
        detail: '下线繁琐的按部门独立配置矩阵，存量客户权限按就低原则平滑映射。',
      },
      {
        id: 'c-rb-2',
        title: '明细数据导出权限从编辑角色中剥离',
        detail: '需要管理员显式勾选「允许导出 CSV/Excel」方可下载原始明细行。',
      },
    ],
    risks: [
      {
        id: 'r-rb-1',
        title: '存量自定义角色迁移公告窗口',
        detail: '需提前 7 天向租户管理员发送权限变更预览对照表。',
      },
    ],
    todos: [
      {
        id: 'todo-rb-1',
        text: '完成存量 120 家租户权限映射脚本回归',
        assignee: '陈雪',
        dueText: '已完成',
        done: true,
      },
      {
        id: 'todo-rb-2',
        text: '前端角色管理页增加「允许导出」独立开关',
        assignee: '赵宇',
        dueText: '已完成',
        done: true,
      },
      {
        id: 'todo-rb-3',
        text: '撰写租户管理员权限升级迁移说明',
        assignee: '孙琳',
        dueText: '已完成',
        done: true,
      },
      {
        id: 'todo-rb-4',
        text: '补充只读访客越权请求接口审计日志',
        assignee: '陈雪',
        dueText: '已完成',
        done: true,
      },
    ],
    transcript: [
      {
        id: 't-rb-1',
        speaker: '陈雪',
        timestamp: '00:05:10',
        text: '目前部门级权限树太深了，很多客户根本配不明白为什么某张表看得到却导不出。',
      },
      {
        id: 't-rb-2',
        speaker: '孙琳',
        timestamp: '00:22:30',
        text: '直接收敛成管理员、业务编辑、只读访客三档最清晰，把数据导出单独做成开关项。',
      },
    ],
  },
];

export const INITIAL_ARCH_WEEKLY_MEETING: MeetingRecord = {
  id: 'mtg-arch-weekly',
  title: '20261201_架构周会录屏',
  status: 'completed',
  dateTime: '2026-12-01 10:30',
  duration: '48:12',
  attendees: ['林致远', '周明', '陈雪', '王磊'],
  headlineConclusion:
    '核心结论：核心链路异步消息全面切换至新分区消费组，冷备库延迟监控告警阈值下调至 500ms。',
  executiveSummary:
    '本次架构周会同步了消息队列分区扩容进度与数据库读写分离延迟治理情况，并明确下周压测窗口。',
  conclusions: [
    {
      id: 'c-aw-1',
      title: '订单通知消费组完成 16 分区平滑扩容',
      detail: '高峰期消息堆积峰值下降 74%，消费延迟稳定在 120ms 以内。',
    },
    {
      id: 'c-aw-2',
      title: '只读从库主从延迟告警线收紧至 500ms',
      detail: '超过阈值自动将强一致性查询回切主库，保障对账界面数据实时性。',
    },
  ],
  risks: [
    {
      id: 'r-aw-1',
      title: '历史未消费死信队列清理脚本校验',
      detail: '上线前需先在预发环境演练死信重放幂等性。',
    },
  ],
  todos: [
    {
      id: 'todo-aw-1',
      text: '在预发环境验证死信重放幂等逻辑',
      assignee: '周明',
      dueText: '周四前',
      done: false,
    },
  ],
  transcript: [
    {
      id: 't-aw-1',
      speaker: '周明',
      timestamp: '00:08:14',
      text: '本周订单通知消费组已经从 8 分区扩到 16 分区，晚高峰没有再出现积压告警。',
    },
    {
      id: 't-aw-2',
      speaker: '陈雪',
      timestamp: '00:21:40',
      text: '只读从库的延迟监控我们也把阈值从 2s 下调到了 500ms，触发后自动回切主库查询。',
    },
  ],
};

export const INITIAL_IMPORT_TASKS: ImportTask[] = [
  {
    id: 'imp-1',
    fileName: '20261201_架构周会录屏.mp4',
    mediaType: 'video',
    sizeText: '384 MB',
    durationText: '48:12',
    speakerCount: 4,
    status: 'completed',
    progress: 100,
    remainingSeconds: 0,
    focusMode: 'architecture',
    meetingId: 'mtg-arch-weekly',
  },
  {
    id: 'imp-2',
    fileName: '产品需求对齐_录音.m4a',
    mediaType: 'audio',
    sizeText: '42 MB',
    durationText: '18:05',
    speakerCount: 3,
    status: 'processing',
    progress: 72,
    remainingSeconds: 12,
    focusMode: 'summary',
  },
];

export const INITIAL_TEMPLATES: MinutesTemplate[] = [
  {
    id: 'tpl-tech-review',
    name: '技术方案评审',
    scene: '架构评审 / 需求定版 / 线上复盘',
    summary: '侧重架构拍板结论、接口边界、性能风险与责任人。',
    isDefault: true,
    sections: [
      { id: 'sec-1', label: '01 核心结论与拍板事项', enabled: true },
      { id: 'sec-2', label: '02 风险点与待确认问题', enabled: true },
      { id: 'sec-3', label: '03 行动项与截止时间', enabled: true },
      { id: 'sec-4', label: '04 分发言人原文逐字稿', enabled: true },
    ],
    promptInstruction:
      '优先提取已达成一致的技术指标、接口超时与降级策略；未达成一致的分歧点单独归入「风险与待确认」，每条行动项必须关联到具体责任人。',
  },
  {
    id: 'tpl-weekly-sync',
    name: '产品研发周会',
    scene: '部门周会 / 进度对齐 / 跨组协作',
    summary: '按本周进展、阻塞项与下周计划三段式汇总。',
    isDefault: false,
    sections: [
      { id: 'sec-1', label: '01 本周关键里程碑进展', enabled: true },
      { id: 'sec-2', label: '02 阻塞项与跨团队依赖', enabled: true },
      { id: 'sec-3', label: '03 下周排期与行动项', enabled: true },
      { id: 'sec-4', label: '04 分发言人原文逐字稿', enabled: false },
    ],
    promptInstruction:
      '按「本周已完成 / 当前阻塞 / 下周计划」结构归类，识别所有需要外部团队配合的时间节点，自动过滤寒暄与重复表述。',
  },
  {
    id: 'tpl-customer-1v1',
    name: '1v1 客户访谈',
    scene: '用户调研 / 客户成功回访 / 需求访谈',
    summary: '提取客户核心痛点、原话引用与后续跟进承诺。',
    isDefault: false,
    sections: [
      { id: 'sec-1', label: '01 客户背景与核心诉求', enabled: true },
      { id: 'sec-2', label: '02 高频痛点与原话摘录', enabled: true },
      { id: 'sec-3', label: '03 产品改进建议与优先级', enabled: true },
      { id: 'sec-4', label: '04 商务与交付跟进承诺', enabled: true },
    ],
    promptInstruction:
      '保留客户描述业务痛点时的关键原话（带时间戳），明确区分「客户明确要求的功能」与「潜在可优化体验」，列出向客户承诺的反馈日期。',
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  modelAccuracy: 'balanced',
  microphoneDevice: '系统默认麦克风 (Realtek Audio)',
  systemAudioDevice: '自动捕获当前播放设备（WASAPI Loopback）',
  speakerDiarization: true,
  storagePath: 'C:\\Users\\Administrator\\Documents\\MeetingDesk\\',
  defaultExportFormat: 'md',
};

export const LIVE_STREAM_SCRIPT: Array<{
  speaker: string;
  text: string;
  takeaway?: string;
}> = [
  {
    speaker: '周明',
    text: '如果按租户 ID 做分片键，大客户单表行数还是会偏高，但结合 180 天冷热归档后，单分片可以稳定控制在两千万行以内。',
    takeaway: '订单主表按租户 ID 分库，历史归档表保留 180 天在线查询。',
  },
  {
    speaker: '陈雪',
    text: '同意这个边界。对账脚本这边我们配合跑双写校验，建议连续 7 天零差异后再切读流量，避免回滚成本。',
    takeaway: '双写验证阶段需保持 7 天零差异，方可切走旧库读流量。',
  },
  {
    speaker: '林致远',
    text: '那就先按这个方案拍板，明天上午把灰度开关和监控告警项补进发布清单里，下周一启动双写。',
  },
  {
    speaker: '王磊',
    text: '我这边补充一下客户端侧的兼容性：订单详情查询接口返回字段保持向后兼容，老字段先保留两个版本再下线。',
    takeaway: '订单详情返回字段保持向后兼容，旧字段保留两个迭代周期。',
  },
  {
    speaker: '周明',
    text: '好的，那我把分库路由中间件的压测报告和回滚预案也附在上线单里，周四下午拉大家过一遍。',
  },
];
