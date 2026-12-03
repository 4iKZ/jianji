/**
 * IPC 通道名称常量。主进程与预加载脚本共用，避免字符串拼写不一致。
 * 渲染进程不直接使用这些通道名，只通过 preload 暴露的类型安全 API。
 */
export const IPC = {
  /** 查询各服务密钥是否已配置（不返回密钥本身） */
  GET_CREDENTIAL_STATUS: 'credentials:get-status',
  /** 保存某家服务的 API 密钥（加密后落盘） */
  SAVE_API_KEY: 'credentials:save',
  /** 清除某家服务已保存的密钥 */
  CLEAR_API_KEY: 'credentials:clear',
  /** 测试某家服务的密钥可用性（返回分类结果，不回传密钥） */
  TEST_API_KEY: 'credentials:test',

  /** 打开原生文件选择器并返回已校验的文件 */
  JOBS_SELECT_FILES: 'jobs:select-files',
  /** 提交选中的文件进入处理队列 */
  JOBS_SUBMIT: 'jobs:submit',
  /** 查询任务快照列表 */
  JOBS_LIST: 'jobs:list',
  /** 取消排队或处理中的任务 */
  JOBS_CANCEL: 'jobs:cancel',
  /** 重试失败、取消或中断的任务 */
  JOBS_RETRY: 'jobs:retry',

  /** 查询会议摘要列表 */
  MEETINGS_LIST: 'meetings:list',
  /** 查询单个会议详情 */
  MEETINGS_GET: 'meetings:get',
} as const;
