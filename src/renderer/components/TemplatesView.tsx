import React, { useEffect, useState } from 'react';
import { MinutesTemplate } from '../types/meeting';
import { generateTemplateFromPrompt } from '../utils/exportMinutes';

interface TemplatesViewProps {
  templates: MinutesTemplate[];
  onBack: () => void;
  onSaveTemplate: (template: MinutesTemplate) => void;
  onCreateTemplate: (template: MinutesTemplate) => void;
  onSetDefault: (templateId: string) => void;
}

const PRESET_PROMPTS = [
  {
    label: '销售拜访复盘',
    prompt:
      '生成一个销售拜访复盘模板，重点提取客户预算、核心顾虑、决策人态度与下周跟进动作',
  },
  {
    label: '每日研发站会',
    prompt: '生成一个每日站会模板，按昨日完成、今日计划与当前阻塞三部分精简输出',
  },
];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  onBack,
  onSaveTemplate,
  onCreateTemplate,
  onSetDefault,
}) => {
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? '');
  const [aiPrompt, setAiPrompt] = useState('');

  const selectedTemplate =
    templates.find((t) => t.id === selectedId) ?? templates[0];

  const [draftName, setDraftName] = useState(selectedTemplate?.name ?? '');
  const [draftScene, setDraftScene] = useState(selectedTemplate?.scene ?? '');
  const [draftSections, setDraftSections] = useState(
    selectedTemplate?.sections ?? []
  );
  const [draftInstruction, setDraftInstruction] = useState(
    selectedTemplate?.promptInstruction ?? ''
  );

  useEffect(() => {
    if (!selectedTemplate) return;
    setDraftName(selectedTemplate.name);
    setDraftScene(selectedTemplate.scene);
    setDraftSections(selectedTemplate.sections);
    setDraftInstruction(selectedTemplate.promptInstruction);
  }, [selectedTemplate]);

  const handleCreateBlank = () => {
    const newTpl: MinutesTemplate = {
      id: `tpl-${Date.now()}`,
      name: `新建模板 ${templates.length + 1}`,
      scene: '通用会议 / 专项沟通',
      summary: '自定义结构化提炼区块与输出指令。',
      isDefault: false,
      sections: [
        { id: `sec-${Date.now()}-1`, label: '01 核心结论与拍板事项', enabled: true },
        { id: `sec-${Date.now()}-2`, label: '02 风险点与待确认问题', enabled: true },
        { id: `sec-${Date.now()}-3`, label: '03 行动项与截止时间', enabled: true },
        { id: `sec-${Date.now()}-4`, label: '04 分发言人原文逐字稿', enabled: false },
      ],
      promptInstruction: '提炼关键决策结论与明确责任人的待办事项。',
    };
    onCreateTemplate(newTpl);
    setSelectedId(newTpl.id);
  };

  const handleGenerateAiTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = aiPrompt.trim();
    if (!trimmed) return;
    const generated = generateTemplateFromPrompt(trimmed);
    onCreateTemplate(generated);
    setSelectedId(generated.id);
    setAiPrompt('');
  };

  const handleToggleSection = (secId: string) => {
    setDraftSections((prev) =>
      prev.map((s) => (s.id === secId ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleSave = () => {
    if (!selectedTemplate) return;
    onSaveTemplate({
      ...selectedTemplate,
      name: draftName.trim() || selectedTemplate.name,
      scene: draftScene.trim() || selectedTemplate.scene,
      sections: draftSections,
      promptInstruction: draftInstruction,
    });
  };

  const enabledCount = draftSections.filter((s) => s.enabled).length;

  return (
    <div className="max-w-[960px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-col gap-gutter-md pb-gutter-lg border-b border-light-outline-variant">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-primary font-label text-label-lg transition-colors duration-state-change ease-state-change w-fit cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>返回历史纪要</span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              纪要模板管理
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              自定义不同会议类型的结构化输出区块与提炼侧重点。
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreateBlank}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">新建模板</span>
          </button>
        </div>
      </header>

      {/* AI One-Sentence Template Generator */}
      <section
        aria-label="AI 一句话生成模板"
        className="bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs">
            <span
              className="material-symbols-outlined text-[18px] text-light-primary"
              aria-hidden="true"
            >
              auto_awesome
            </span>
            <h2 className="font-title text-title-md text-light-on-surface">
              AI 一句话生成模板
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              试试：
            </span>
            {PRESET_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setAiPrompt(preset.prompt)}
                className="px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-label text-label-sm text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change ease-state-change cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleGenerateAiTemplate}
          className="flex flex-wrap sm:flex-nowrap items-center gap-gutter-sm"
        >
          <input
            id="ai-template-input"
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            aria-label="一句话描述想要的纪要模板"
            placeholder="描述想要的纪要结构，例如：帮我生成一个项目复盘模板，重点提取踩坑原因与改进措施..."
            className="flex-1 min-w-[240px]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              auto_awesome
            </span>
            <span className="font-label text-label-lg">生成模板</span>
          </button>
        </form>
      </section>

      {/* Master-Detail Template Editor */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Template List */}
        <section aria-label="模板列表" className="md:col-span-4 flex flex-col gap-gutter-sm">
          {templates.map((tpl) => {
            const active = tpl.id === selectedTemplate?.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedId(tpl.id)}
                className={`w-full text-left rounded p-gutter-lg flex flex-col gap-gutter-xs transition-colors duration-state-change ease-state-change cursor-pointer ${
                  active
                    ? 'bg-light-surface-container-lowest border-2 border-light-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-gutter-sm">
                  <span
                    className={`font-title text-title-md ${
                      active ? 'text-light-primary' : 'text-light-on-surface'
                    }`}
                  >
                    {tpl.name}
                  </span>
                  {tpl.isDefault && (
                    <span className="px-gutter-sm py-gutter-xs rounded-sm bg-success-container text-on-success-container font-label text-label-sm shrink-0">
                      默认
                    </span>
                  )}
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-balance">
                  {tpl.summary}
                </p>
              </button>
            );
          })}
        </section>

        {/* Right: Template Configuration Form */}
        {selectedTemplate && (
          <section
            aria-label="编辑模板内容"
            className="md:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg"
          >
            <div className="flex items-center justify-between pb-gutter-md border-b border-light-outline-variant">
              <h2 className="font-title text-title-md text-light-on-surface">
                模板配置 · {draftName || selectedTemplate.name}
              </h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                已启用 {enabledCount} 个区块
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="tpl-name"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  模板名称
                </label>
                <input
                  id="tpl-name"
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="tpl-scene"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  适用会议类型
                </label>
                <input
                  id="tpl-scene"
                  type="text"
                  value={draftScene}
                  onChange={(e) => setDraftScene(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <span className="font-label text-label-lg text-light-on-surface">
                包含的结构化输出区块
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {draftSections.map((sec) => (
                  <label
                    key={sec.id}
                    className="flex items-center justify-between px-gutter-md py-gutter-sm rounded-sm bg-light-surface-container-low border border-light-outline-variant cursor-pointer"
                  >
                    <span className="font-body text-body-sm text-light-on-surface">
                      {sec.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={() => handleToggleSection(sec.id)}
                      className="w-4 h-4 rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="tpl-prompt"
                className="font-label text-label-lg text-light-on-surface"
              >
                AI 提炼侧重指令
              </label>
              <textarea
                id="tpl-prompt"
                rows={3}
                value={draftInstruction}
                onChange={(e) => setDraftInstruction(e.target.value)}
              />
            </div>

            <footer className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => onSetDefault(selectedTemplate.id)}
                disabled={selectedTemplate.isDefault}
                className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low disabled:opacity-50 transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg">
                  {selectedTemplate.isDefault ? '当前为默认模板' : '设为默认模板'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="font-label text-label-lg">保存修改</span>
              </button>
            </footer>
          </section>
        )}
      </div>
    </div>
  );
};
