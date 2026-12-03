# AGENTS.md

## 项目定位

简记 MeetingDesk：Windows x64 桌面应用。用户配置自己的 ElevenLabs 与华贝 API 密钥，导入 MP3/WAV 录音，生成真实逐字稿和结构化中文会议纪要，本机保存并支持 Markdown 导出。

## 如何运行

- 安装依赖：`npm ci`
- 启动桌面开发版：`npm start`
- 检查门禁：`npm test`、`npm run lint`、`npm run build`
- 生成 Windows x64 安装包：`npm run make -- --platform=win32 --arch=x64`
- 仅调试渲染层：`npm run dev`（浏览器无桌面桥，会显示「请在桌面应用中使用」）
- 已验证环境：Windows x64、Node v24.14.0、npm 11.9.0

## 技术栈

Electron 45、React 19、TypeScript 7、Vite 8、Tailwind CSS 4、electron-forge 8；测试使用 Node 内置 test runner（`--experimental-strip-types`），不引入测试框架或 UI 组件库。

## 目录与约定

- `src/main/`：窗口、IPC、凭据、音频校验、任务队列、云适配与本地存储。
- `src/preload/`：只通过 `contextBridge` 暴露 `window.meetingdesk` 的具体操作；禁止通用 IPC、任意文件读写、通用网络或密钥读取。
- `src/renderer/`：React 界面；任务与会议分别以 `jobs.list()`、`meetings.list()` 为唯一数据源，不保留样例数据或模拟进度。
- `src/shared/`：IPC DTO、错误码、格式化与 Markdown 纯函数。
- `tests/`：音频校验、云请求、存储、参数、队列、发送方校验与导出回归测试。
- 数据写入 `userData/data-v1/{jobs,meetings}/<uuid>.json`（`schemaVersion: 1`），同目录临时文件原子替换；凭据经 `safeStorage` 按服务加密保存。
- 云请求只在主进程发起：录音发往 ElevenLabs，逐字稿发往华贝。收费调用必须由用户显式确认，失败时保留「可能已计费」提示。
- 模型输出按纯文本渲染并转义 Markdown/HTML，不进入脚本、HTML 或命令执行环境。

## 当前状态与下一步

- 截至 2026-12-03，P1—P3 已实现并通过工程验收；P3 在 `feat/dev-stage3` 等待人工审核后合入。
- 已通过：`npm test`（105 项）、`npm run lint`、`npm run build`、Windows x64 打包。
- 未验证：真实 ElevenLabs/华贝调用与账单、真人多人/含语音 MP3/长文件、安装包签名、干净 Windows 11 安装。
- 下一步：人工审核 P3，随后按 `DEVELOPMENT_PLAN.md` 第 5 节进入 P4（Windows CI、README、签名与干净安装验收）。

完整计划、接口契约、阶段交付记录与验证边界见 `DEVELOPMENT_PLAN.md`；本文件只保留长期有效的入口信息，不重复阶段日志。
