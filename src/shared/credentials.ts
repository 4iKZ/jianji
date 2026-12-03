/**
 * 进程间共用的数据传输对象（DTO）与错误分类。
 * 这些类型在主进程（生产/消费）和渲染进程（通过 preload API 消费）之间共享。
 */

/** 密钥配置状态 —— 仅回传是否已配置，不回传密钥内容 */
export interface CredentialStatus {
  configured: boolean;
}

/** 密钥测试结果分类 */
export type TestKeyCategory =
  | 'ok' /** 格式/连通性校验通过 */
  | 'invalid_format' /** 密钥格式不正确 */
  | 'unauthorized' /** 密钥无效或权限不足 */
  | 'region_restricted' /** 服务区域受限 */
  | 'network' /** 网络不可达 */
  | 'quota_exhausted' /** 额度耗尽 */
  | 'unknown'; /** 未分类错误 */

/** 密钥测试结果 */
export interface TestKeyResult {
  ok: boolean;
  category: TestKeyCategory;
  message: string;
}

/** 通用操作结果 */
export interface OperationResult {
  success: boolean;
  error?: string;
}
