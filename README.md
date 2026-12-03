# 简记 MeetingDesk

简记是 Windows x64 桌面会议纪要助手。导入 MP3 或 WAV 后，应用用 ElevenLabs `scribe_v2` 转写录音，再用华贝 `qwen3.8-27b` 生成简体中文纪要。历史、逐字稿和行动项保存在本机，可断网查看并导出为 Markdown。

## 安装与使用

当前版本面向 Windows 11 x64 内测。内测安装包为 `MeetingDesk-0.1.0 Setup.exe`，尚未签名，Windows 可能显示发布者未知。安装和运行无需预装 Node.js。

1. 安装前用 PowerShell 检查 `Get-FileHash -Algorithm SHA256 -LiteralPath '.\MeetingDesk-0.1.0 Setup.exe'`，与同批交付的 `SHA256SUMS.txt` 比对。
2. 安装后打开「应用设置」，分别保存自己的 ElevenLabs 和华贝 API 密钥。连接测试只查询模型列表，能否转写或生成纪要以实际调用结果为准。ElevenLabs 的受限密钥可能无法读取模型列表。
3. 打开「导入录音」，选择或拖入 MP3/WAV，选择提炼侧重点，再确认云处理及费用后提交。每批最多 10 个文件，单文件最大 128 MiB，时长限制为 100 毫秒至 60 分钟。接近上限的录音仍待实测。
4. 完成后从「历史纪要」查看摘要、决定、行动项、风险、待确认事项和逐字稿。点击「导出 Markdown」使用 Windows 另存为，默认省略逐字稿，需要时勾选「包含逐字稿」。

## 数据与费用

- 录音发往 ElevenLabs，逐字稿发往华贝。用户自备密钥并承担调用费用。取消后云端仍可能已经受理或计费。失败任务手动重试，应用会复用已保存的检查点。
- 应用用 Electron `safeStorage` 加密保存密钥，使用 Electron 用户数据目录保存本地记录。会议与任务文件是本机 JSON，Windows 用户账号内有权限的程序可读取。
- 删除历史只清理应用管理的本地记录。原始录音和已导出文件由用户管理。应用会尝试删除可识别的 ElevenLabs 转写记录，供应商的原音频及日志留存以各自的账号设置和条款为准。
- 实时录音、离线转写、视频导入与 Word 导出暂未提供。多人识别、近上限录音、Windows 10 和 ARM64 仍待验证。

## 本地开发

在 Windows x64 使用 Node.js `24.14.0` 和 npm `11.9.0` 从仓库根目录运行。

```powershell
npm ci
npm start
```

提交变更前运行以下检查。测试使用本地夹具和模拟服务，无需 API 密钥。`npm run dev` 可调试浏览器入口，完整流程请用 `npm start`。

```powershell
npm test
npm run lint
npm run build
npm run make -- --platform=win32 --arch=x64
```

安装包生成在 `out/make/squirrel.windows/x64/`。变更和发布验证记录见 [开发计划](DEVELOPMENT_PLAN.md)。

## 内测交付检查

1. 让 Windows x64 工作流通过，并从本次运行下载安装包和 `SHA256SUMS.txt`。本地构建也可用 `Get-FileHash -Algorithm SHA256` 生成对应校验值。
2. 在未装 Node.js 的干净 Windows 11 x64 环境验证安装、启动、设置、导入、Markdown 导出、重启断网回看、删除及卸载。真实云验收只使用获准的录音和账号。
3. 回填安装包哈希、签名状态、实测场景、真实云调用及计费情况。公开分发前由项目所有者确认签名和项目及素材的许可。
