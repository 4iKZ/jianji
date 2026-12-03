/**
 * 凭据存储模块。
 *
 * 密钥经 Electron safeStorage 加密后以二进制文件保存在用户数据目录。
 * safeStorage 使用操作系统级加密（Windows DPAPI）。
 * 注意：Windows 上的 safeStorage 不能视为抵御同一 Windows 账号内其他程序的隔离。
 *
 * 密钥不进入前端构建、环境示例、日志和诊断包。
 * 设置保存后仅回传已配置状态，测试接口只返回分类结果。
 */
import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

const CREDENTIAL_FILE = 'gemini-key.dat';

function credentialFilePath(): string {
  return path.join(app.getPath('userData'), CREDENTIAL_FILE);
}

export class CredentialStore {
  /** safeStorage 是否可用（操作系统加密服务是否就绪） */
  isEncryptionAvailable(): boolean {
    return safeStorage.isEncryptionAvailable();
  }

  /** 密钥是否已配置且可解密 */
  isConfigured(): boolean {
    if (!safeStorage.isEncryptionAvailable()) return false;
    const filePath = credentialFilePath();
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

  /** 读取已保存的明文密钥（仅主进程内部使用，绝不通过 IPC 回传渲染进程） */
  load(): string | null {
    if (!safeStorage.isEncryptionAvailable()) return null;
    const filePath = credentialFilePath();
    if (!fs.existsSync(filePath)) return null;
    try {
      const buf = fs.readFileSync(filePath);
      return safeStorage.decryptString(buf);
    } catch {
      return null;
    }
  }

  /** 加密并保存密钥 */
  save(apiKey: string): boolean {
    const key = apiKey?.trim();
    if (!key) return false;
    if (!safeStorage.isEncryptionAvailable()) return false;
    try {
      const encrypted = safeStorage.encryptString(key);
      // 原子写入：先写临时文件再替换，避免写失败导致损坏
      const filePath = credentialFilePath();
      const tmpPath = `${filePath}.tmp`;
      fs.writeFileSync(tmpPath, encrypted);
      fs.renameSync(tmpPath, filePath);
      return true;
    } catch {
      return false;
    }
  }

  /** 清除已保存的密钥 */
  clear(): boolean {
    try {
      const filePath = credentialFilePath();
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return true;
    } catch {
      return false;
    }
  }
}
