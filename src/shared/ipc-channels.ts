/**
 * IPC 通道名称常量。主进程与预加载脚本共用，避免字符串拼写不一致。
 * 渲染进程不直接使用这些通道名，只通过 preload 暴露的类型安全 API。
 */
export const IPC = {
  /** 查询密钥是否已配置（不返回密钥本身） */
  GET_CREDENTIAL_STATUS: 'credentials:get-status',
  /** 保存 Gemini API 密钥（加密后落盘） */
  SAVE_API_KEY: 'credentials:save',
  /** 清除已保存的密钥 */
  CLEAR_API_KEY: 'credentials:clear',
  /** 测试密钥可用性（返回分类结果，不回传密钥） */
  TEST_API_KEY: 'credentials:test',
} as const;
