/**
 * 进程间共用的凭据 DTO 与错误分类。
 * 这些类型在主进程（生产/消费）和渲染进程（通过 preload API 消费）之间共享。
 */
import type { Provider } from './jobs';

/** 凭据标识。固定为两家服务，域名与模型由主进程固定。 */
export type CredentialProvider = Provider;

/** 凭据状态，按服务分别返回。已保存的密钥不回传。 */
export type CredentialStatus = Record<CredentialProvider, boolean>;

/** 凭据测试结果分类。 */
export type TestKeyCategory =
  | 'ok' /** 模型列表可读且包含预期模型 */
  | 'invalid_format' /** 密钥格式不正确 */
  | 'unauthorized' /** 密钥无效或权限不足 */
  | 'region_restricted' /** 服务区域受限 */
  | 'network' /** 网络不可达 */
  | 'quota_exhausted' /** 额度耗尽 */
  | 'unknown'; /** 未分类错误 */

/** 凭据测试结果。 */
export interface TestKeyResult {
  ok: boolean;
  category: TestKeyCategory;
  message: string;
}

/** 通用操作结果。 */
export interface OperationResult {
  success: boolean;
  error?: string;
}
