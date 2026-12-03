/**
 * 凭据存储模块。
 *
 * 密钥经 Electron safeStorage 加密后以二进制文件保存在用户数据目录。
 * safeStorage 使用操作系统级加密（Windows DPAPI）。
 * 注意：Windows 上的 safeStorage 不能视为抵御同一 Windows 账号内其他程序的隔离。
 *
 * 密钥不进入前端构建、环境示例、日志和诊断包。
 * 保存后仅回传已配置状态，测试接口只返回分类结果。
 */
import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { CredentialProvider } from '../shared/credentials.ts';

/** 各服务的凭据文件名。已有的 gemini-key.dat 不参与调用，保持原样。 */
const CREDENTIAL_FILES: Record<CredentialProvider, string> = {
  elevenlabs: 'elevenlabs-key.dat',
  huabase: 'huabase-key.dat',
};

/** 允许的最大密钥长度。 */
const MAX_KEY_LENGTH = 512;

function credentialFilePath(provider: CredentialProvider): string {
  return path.join(app.getPath('userData'), CREDENTIAL_FILES[provider]);
}

/**
 * 校验用户输入的密钥。
 *
 * 去除首尾空白，拒绝空值、控制字符和超长输入。
 * 不凭前缀判断是否有效。
 */
export function normalizeKey(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_KEY_LENGTH) return null;
  // 控制字符
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  return trimmed;
}

export class CredentialStore {
  /** safeStorage 是否可用（操作系统加密服务是否就绪） */
  isEncryptionAvailable(): boolean {
    return safeStorage.isEncryptionAvailable();
  }

  /** 某家服务的密钥是否已配置且可解密 */
  isConfigured(provider: CredentialProvider): boolean {
    if (!safeStorage.isEncryptionAvailable()) return false;
    const filePath = credentialFilePath(provider);
    if (!fs.existsSync(filePath)) return false;
    try {
      const buf = fs.readFileSync(filePath);
      // 验证文件内容确实可被解密（防止损坏或篡改）
      safeStorage.decryptString(buf);
      return true;
    } catch {
      return false;
    }
  }

  /** 全部服务的配置状态。 */
  status(): Record<CredentialProvider, boolean> {
    return {
      elevenlabs: this.isConfigured('elevenlabs'),
      huabase: this.isConfigured('huabase'),
    };
  }

  /** 读取已保存的明文密钥（仅主进程内部使用，绝不通过 IPC 回传渲染进程） */
  load(provider: CredentialProvider): string | null {
    if (!safeStorage.isEncryptionAvailable()) return null;
    const filePath = credentialFilePath(provider);
    if (!fs.existsSync(filePath)) return null;
    try {
      const buf = fs.readFileSync(filePath);
      return safeStorage.decryptString(buf);
    } catch {
      return null;
    }
  }

  /** 加密并保存密钥 */
  save(provider: CredentialProvider, apiKey: string): boolean {
    const key = normalizeKey(apiKey);
    if (!key) return false;
    if (!safeStorage.isEncryptionAvailable()) return false;
    try {
      const encrypted = safeStorage.encryptString(key);
      // 原子写入：先写临时文件再替换，避免写失败导致损坏
      const filePath = credentialFilePath(provider);
      const tmpPath = `${filePath}.tmp`;
      fs.writeFileSync(tmpPath, encrypted);
      fs.renameSync(tmpPath, filePath);
      return true;
    } catch {
      return false;
    }
  }

  /** 清除已保存的密钥 */
  clear(provider: CredentialProvider): boolean {
    try {
      const filePath = credentialFilePath(provider);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return true;
    } catch {
      return false;
    }
  }
}
