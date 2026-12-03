import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import type { CredentialProvider, TestKeyCategory } from '../../shared/credentials';

/** 两家服务的展示信息。域名与模型由主进程固定，这里只展示名称与用途。 */
const PROVIDERS: Array<{
  id: CredentialProvider;
  name: string;
  role: string;
  placeholder: string;
}> = [
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    role: '负责把录音转写为逐字稿',
    placeholder: '粘贴你的 ElevenLabs API 密钥',
  },
  {
    id: 'huabase',
    name: '华贝',
    role: '负责根据逐字稿生成结构化纪要',
    placeholder: '粘贴你的华贝 API 密钥',
  },
];

/** 单家服务的凭据表单。 */
const ProviderPanel: React.FC<{ provider: (typeof PROVIDERS)[number] }> = ({
  provider,
}) => {
  const [configured, setConfigured] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    category: TestKeyCategory;
    message: string;
  } | null>(null);

  useEffect(() => {
    void api.credentials
      .getStatus()
      .then((status) => setConfigured(status[provider.id]));
  }, [provider.id]);

  const handleSave = useCallback(async () => {
    if (!input.trim()) return;
    setBusy(true);
    setResult(null);
    const response = await api.credentials.save(provider.id, input);
    setBusy(false);
    if (response.success) {
      setConfigured(true);
      setInput('');
      setResult({ ok: true, category: 'ok', message: '密钥已加密保存' });
    } else {
      setResult({
        ok: false,
        category: 'unknown',
        message: '保存失败，请重试',
      });
    }
  }, [input, provider.id]);

  const handleClear = useCallback(async () => {
    setBusy(true);
    setResult(null);
    const response = await api.credentials.clear(provider.id);
    setBusy(false);
    if (response.success) {
      setConfigured(false);
      setInput('');
      setResult({ ok: true, category: 'ok', message: '已清除密钥' });
    }
  }, [provider.id]);

  const handleTest = useCallback(async () => {
    const key = input.trim();
    if (!key) return;
    setBusy(true);
    setResult(null);
    const response = await api.credentials.test(provider.id, key);
    setBusy(false);
    setResult(response);
  }, [input, provider.id]);

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex items-center gap-gutter-sm">
        <span
          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm ${
            configured
              ? 'bg-success-container text-on-success-container'
              : 'bg-accent-container text-on-accent-container'
          }`}
        >
          <span className="font-label text-label-sm">
            {configured ? '密钥已配置' : '未配置密钥'}
          </span>
        </span>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          {provider.role}
        </span>
      </div>

      <div className="flex items-center gap-gutter-sm">
        <input
          id={`${provider.id}-api-key`}
          type="password"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={configured ? '输入新密钥以更换...' : provider.placeholder}
          className="flex-1 font-mono text-mono-sm"
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!input.trim() || busy}
          className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="font-label text-label-lg">
            {busy ? '处理中...' : configured ? '更换密钥' : '保存密钥'}
          </span>
        </button>
        {configured && (
          <button
            type="button"
            onClick={handleClear}
            disabled={busy}
            className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-label text-label-lg">清除</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={handleTest}
          disabled={!input.trim() || busy}
          className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="font-label text-label-lg">测试密钥</span>
        </button>
        {result && (
          <span
            className={`font-label text-label-sm ${
              result.ok ? 'text-success' : 'text-light-error'
            }`}
          >
            {result.message}
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * 云服务凭据配置区。
 *
 * 转写与纪要由两家不同的服务完成，密钥分别保存、分别测试。
 */
export const CredentialsSection: React.FC = () => (
  <section
    aria-label="云服务凭据"
    className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
  >
    <header className="flex flex-col gap-gutter-xs">
      <h2 className="font-title text-title-md text-light-on-surface">
        云服务凭据
      </h2>
      <p className="font-body text-body-sm text-light-on-surface-variant">
        录音与逐字稿会发送到你配置的云服务处理，调用费用由你的账户承担。
        密钥经系统级加密保存于本机，不会进入安装包或日志。
      </p>
    </header>

    {PROVIDERS.map((provider) => (
      <div key={provider.id} className="flex flex-col gap-gutter-sm">
        <h3 className="font-label text-label-lg text-light-on-surface">
          {provider.name}
        </h3>
        <ProviderPanel provider={provider} />
      </div>
    ))}
  </section>
);
