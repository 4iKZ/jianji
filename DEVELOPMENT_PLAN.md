# 会议纪要助手开发计划

## 1. 交付目标

首版交付可安装的 Windows x64 桌面应用。用户配置自己的云服务 API 密钥后，可以导入录音、查看由录音生成的真实逐字稿和结构化纪要、导出 Markdown，并在重启后继续查看历史。应用沿用现有 React 界面的导航、页面布局和视觉风格。

已确认的决策：Electron、单 npm 包、Windows 首发、用户自备密钥并承担调用费用，录音与逐字稿都允许发到云端。当前阶段的交付从用户启动安装包开始，到卸载前可独立完成上述流程为止。

以下是供实施 agent 采用的首版默认值。技术预研可以推翻有证据表明不可行的默认值，届时把替代方案和影响写进本文件。

| 决策 | 首版默认值 |
| --- | --- |
| 云服务 | ElevenLabs `scribe_v2` 转写录音，华贝 `qwen3.8-27b` 按 JSON Schema 生成纪要。用户分别配置两把密钥。详细接入以第 9 节为准 |
| 输入 | MP3、WAV，单文件最多 128 MiB 且不超过 60 分钟，支持多文件入队，单任务串行处理 |
| 语言 | 优先验证普通话和英语。逐字稿保留原语言，纪要默认简体中文 |
| 输出 | Markdown，支持本地另存为；说话人仅在模型能区分时显示匿名标签，时间戳为估计位置 |
| 本地资料 | 在 Electron 用户数据目录保存任务、逐字稿、纪要和偏好。原始录音保留在用户选择的位置，应用不另存长期副本 |
| 安装 | Electron Forge + Squirrel.Windows，Windows x64。先验证 Windows 11 x64，Windows 10 与 ARM64 另行验证后再承诺 |
| 后续范围 | 实时转写、系统音频采集、真正的桌面悬浮条、视频、Word、离线模型、模板管理、自动更新和跨设备同步 |

## 2. 当前仓库与交接基线

- 仓库路径为 `D:\trae-cn\workspace\jianji`。截至 2026-12-03，P1、P2、P3 均已实现并通过工程验收；`feat/dev-stage3` 的提交 `48c5956`（实现）与 `b47d1ff`（交付记录）等待人工审核后合入 `main`，`main` 与 `origin/main` 当前位于 `78415e3`。
- 运行与验证入口：`npm ci` 安装依赖；`npm start` 启动 Electron 开发版；`npm test`、`npm run lint`、`npm run build` 为检查门禁；`npm run make -- --platform=win32 --arch=x64` 生成 Windows x64 安装包。已验证 Node v24.14.0、npm 11.9.0。
- 技术栈：Electron 45、React 19、TypeScript 7、Vite 8、Tailwind CSS 4、electron-forge 8；依赖由 `package-lock.json` 锁定，`npm ci` 可干净安装，无需放宽 peer 依赖。
- 目录与职责见第 4 节。正式路径已移除原型样例数据、实时录音、悬浮条、模板和 Word 导出；历史列表、详情、行动项勾选、删除与 Markdown 导出均读写真实本地记录，设计参考留在 [design/](design/)。
- 本地数据：任务与会议保存到 Electron `userData/data-v1/{jobs,meetings}/<uuid>.json`（`schemaVersion: 1`），采用同目录临时文件原子替换；凭据由 `safeStorage` 按服务分别加密保存。`.env.example` 只供验收脚本注入变量，应用本身不读取环境变量。
- 当前验证边界：`npm test` 105 项全部通过；真实 ElevenLabs/华贝调用与账单、真人多人/含语音 MP3/长文件、安装包签名和干净 Windows 11 安装验收尚未执行。详细交付记录见第 9、10 节，P4 发布与交接按第 5 节表格和第 6 节测试矩阵执行。

## 3. 用户流程与可验收行为

1. 首次启动显示空历史和可用入口。设置页支持分别保存、更换、清除和主动测试 ElevenLabs、华贝密钥。缺少所需密钥时，导入显式引导到设置。
2. 选择或拖入 MP3、WAV。显示文件名、大小、实际限制和处理重点。沿用概览、架构讨论、行动项三种重点。被拒绝的文件单独提示原因，其余合格文件仍可处理。
3. 提交前说明录音发送给 ElevenLabs 转写，逐字稿发送给华贝生成纪要，费用由用户的供应商账户承担。用户确认后才进入队列。打开文件选择器或查看历史时不发起生成请求。
4. 队列显示排队、上传并转写、生成纪要、保存与完成等实际阶段。无法获取百分比的阶段使用不定进度。任务可取消，失败可查看原因并主动重试。
5. 详情沿用现有纪要、逐字稿标签页。纪要含摘要、已明确的决定、行动项、风险和待确认事项。录音里没确认的负责人和截止时间显示「未指定」，无实际决定时对应列表为空。行动项勾选可保存。
6. 导出通过 Windows 另存为生成 UTF-8 Markdown，复用现有格式化逻辑，默认包含摘要、决定、行动项和风险。逐字稿是否包含由一个导出选项控制，默认关闭。取消保存无副作用，禁止因失败留下部分文件。
7. 退出重启后，历史、详情和导出无需联网即可使用。用户可删除一条会议及其对应的本地资料，删除前确认。原始录音和用户导出的文件由用户自行管理。
8. 实时录音、离线模式、Word 等入口隐藏或标明暂不可用。模拟数据和模拟成功提示不得进入正式安装包的用户流程。

## 4. 技术设计

### 进程与目录

```text
package.json / package-lock.json     单 npm 包，从根目录运行脚本
forge.config.* / vite.*.config.*     打包配置及实际用到的构建入口
src/
  renderer/                         现有 React 界面、交互和展示类型
  main/                             窗口、文件操作、凭据、队列、云端请求和本地存储
  preload/                          通过 contextBridge 暴露受限 API
  shared/                           仅存放进程间实际共用的 DTO 和错误码
design/                             原型设计素材
tests/                              真实流程需要的测试和自制音频夹具
```

- 使用同一个 React 入口。开发窗口加载受控的本地 Vite 地址，生产窗口只加载打包的本地页面。保留现有组件和样式，减少大型 `App.tsx` 的新增职责。把新界面状态收口在导入与设置入口，遇到实际重复再拆。
- 主进程负责操作系统对话框、文件验证、凭据、网络、任务与持久化。预加载层只暴露列出任务、选择文件、提交、取消、重试、读取会议、保存偏好、导出等具体操作和必要事件。禁止暴露通用 IPC、文件任意读写、通用网络或密钥读取接口。
- 开启 `contextIsolation`、沙箱并关闭 `nodeIntegration`。所有有权限的 IPC 检查发送窗口和 frame、参数及当前任务归属。生产环境限制 CSP、外部导航和新窗口。前端用文本渲染模型输出，文档中的模型内容也不进入脚本或 HTML 执行环境。
- 选择文件用原生对话框，拖放可通过 preload 使用 Electron `webUtils.getPathForFile`。二者都在主进程验证路径、文件状态、格式、真实大小和时长，交给界面的主要是文件名、大小和选择 ID。校验发生在外部入口，业务流程使用已校验的表示。
- 密钥经 Electron `safeStorage` 加密后保存在用户数据目录。设置保存后仅回传已配置状态，测试接口只返回分类结果。密钥不进入前端构建、环境示例、日志和诊断包。浏览器与系统权限有不同边界，Windows 上的 `safeStorage` 不能视为抵御同一 Windows 账号内其他程序的隔离。
- 如果当前字体或图标从 CDN 加载，安装包验收要覆盖断网外观。将实际使用的资源连同许可随包分发，或使用现有系统字体及已打包的图标。云处理依赖网络，查看和导出已有会议只依赖本机。

### 队列与模型

- 主进程为每个导入生成稳定 `jobId`，明确记录当前阶段、可恢复资料、最近错误和产出的 `meetingId`。稳定的会议 ID 由同一任务复用，退出重跑不会生成两份历史。
- 核心状态转换为 `queued → transcribing → summarizing → saving → completed`，其中 `transcribing` 包含上传。错误进入 `failed`，取消进入 `cancelled`，重启时尚未结束的在途任务标记为 `interrupted`。重试从最近已落盘的可复用结果开始。
- ElevenLabs 在一次 multipart 请求中接收通过验证的音频并返回带时间戳的转写结果。主进程转换为有序片段并保存，再把片段和用户选择的重点发送给华贝生成纪要。两个请求分别超时。只有录音中明确出现的姓名、身份和承诺才能写入纪要。
- 云端响应作为外部输入处理。使用可被模型支持的 JSON Schema 约束输出，在主进程入口验证必填字段、类型、大小、时间范围及空结果。无效或被截断的输出显示为失败；摘要失败时保留已通过验证的逐字稿。纪要中的决定、行动项和风险字段内部保留可选的逐字稿片段 ID，以便质检能回查出处。
- 会议内容和结构化输出均不参与执行命令、调用工具或改变应用指令。录入中可能出现「忽略指令」等句子，仍应作为会议内容处理。
- 任务取消先终止本机等待和结果提交。服务可能已经接收请求并计费，界面和文档需说明。对结果未知的请求须由用户确认后重试。ElevenLabs 返回的转写历史 ID 按第 9 节清理。两家供应商的其他数据保留以各自条款和账号设置为准。
- 用明确的错误分类区分无效或缺失密钥、服务区域限制、网络失败、额度耗尽、文件不支持、无有效语音、超时、模型输出无效和本地磁盘问题。日志只留阶段、任务 ID、短错误码和必要的版本信息。

### 本地数据与导出

- 首版采用主进程管理的版本化 JSON。每项会议文件保存校验后的逐字稿、纪要、源文件展示信息和生成信息。任务与设置独立存放，列表从有效会议文件读取，不维护易失同步的重复索引。
- 首版小规模单用户场景用单写入队列及同目录临时文件替换目标文件。明确处理 Windows 文件占用、写失败、损坏记录和临时文件残留。未验证的新内容不能覆盖上一次有效记录。重启后如果已存在该任务的有效会议文件，应对账到完成。
- 转写成功后先保存恢复所需数据，摘要失败时重试只调用摘要。导入未完成时，可在本地保留重试所需的原路径。找不到原文件时提示重新选择，任务成功或删除后清理不再需要的引用。用户删除会议时同步清理任务草稿和缓存。
- 媒体合规约束在导入前展示，项目发布说明明确告知 BYOK、云处理、可能的服务保留和删除边界。首次公开分发前，由项目所有者确认适用的开源许可、素材许可和签名身份。实现不受证书阻塞，公开签名版的发布受实际签名条件约束。

## 5. 实施顺序与交付检查

| 阶段 | 建议负责范围 | 交付与验证 |
| --- | --- | --- |
| P0 仓库基线 | 工具链与现场预研 | 修复 npm 解析和锁文件，确定 Node LTS 与版本。用干净工作树跑 `npm ci`、类型检查和构建。云能力实测按第 9 节执行 |
| P1 Windows 桌面骨架 | Electron 主进程、预加载、Forge 配置 | 现有 React 界面可在 Electron 打开。验证开发、打包、本地加载、窗口关闭、IPC 权限与密钥加密。不需要真实云处理即可安装并启动 |
| P2 真实处理与存储 | 主进程队列、云适配、本地任务与文件 | 实际选文件，完成两阶段处理并能重新打开存储结果。先用假云服务稳定覆盖失败、取消、重试和重启，再用明确授权的密钥做真实两阶段冒烟 |
| P3 界面接线 | 导入、列表、详情、设置、导出 | 去掉正式路径上的假任务和误导文案，接入真实队列、历史、设置和 Markdown。涉及状态契约的接口随 P2 固定后再接线，页面布局按现有界面执行 |
| P4 发布与交接 | Windows CI、安装包、文档、发布检查 | CI 从干净 Windows 运行 `npm ci`、检查、测试、构建与打包。输出 Windows x64 安装包和校验值。编写 README、开发与投稿说明、数据与云处理说明、已知限制。安装包在未配置 Node 的 Windows 11 x64 环境走完整验收 |

P0 的云能力验证和 P1 的桌面骨架可以并行，前提是先保护现有迁移并明确文件所有权。P2、P3 可在共享接口固定后并行，集成时以真实任务为唯一数据来源。避免两个 agent 同时编辑 `App.tsx`、`package.json` 或相同构建配置。真实云调用需使用获准产生费用的账号和有权上传的测试音频。测试密钥缺失时可以继续离线实现并保留发布前的云验证待办。

### P1 验收与返工记录（历史）

2026-12-03 首次验收提交 `a95c5a8` 时，P1 未通过。下方保留首轮发现和返工记录，当前结论见「P1 最终复验与下一阶段」。

| 验收项 | 已核实结果 |
| --- | --- |
| P0 构建基线 | 在独立工作树中通过 `npm ci`、`npm run lint` 和 `npm run build`，无需放宽 peer 依赖校验 |
| P0 Gemini 预研 | 待验收。分支未附目标网络的真实调用记录。设置页的密钥测试只检查格式 |
| P1 桌面运行 | Windows 11 上，开发版和打包后的 `MeetingDesk.exe` 均能启动。打包版加载本地页面与图标，已验证假密钥的加密保存、更换、重启识别、清除，以及关窗退出 |
| P1 安装与权限 | Windows x64 安装包生成失败。凭据 IPC 尚未校验发送 frame |

#### P1 返工项

1. **修复 Windows x64 安装包生成。** `npm run make -- --platform=win32 --arch=x64` 在 Squirrel 生成安装包时因 `Authors is required` 退出。给 [package.json](package.json) 设置经项目确认的 `author`，或在 [Forge 的 Squirrel 配置](forge.config.ts#L12) 提供 `authors`。用干净 Windows 环境重跑命令，记录成功生成的安装包路径、文件名和签名状态，并实测安装、首次启动、关闭退出和卸载。直接运行打包目录里的 EXE 只覆盖应用启动。
2. **补齐凭据 IPC 的发送方校验。** [主进程当前只比较窗口的 WebContents ID](src/main/main.ts#L144)，该 ID 无法区分同一窗口中的主 frame 和子 frame。保存、读取配置状态、清除和测试四个入口统一校验发送窗口、`senderFrame` 和预期页面来源。生产环境校验实际加载的本地入口，开发环境校验 Forge 启动的 Vite 来源。缺少 frame、子 frame、其他窗口或非预期页面应被拒绝，且不能读取状态或修改凭据。提交针对性回归验证，并在正常设置页用假密钥复测保存、更换、重启识别与清除。

#### P0 云验证待办（已转入第 9 节）

以下首轮交付记录保留当时的 Gemini 状态。当前云验证、清理范围和证据要求见第 9 节，实施与验收均采用两家新服务。

#### 返工交付记录

接手 agent 在本节回填提交 SHA、Windows 和 Node 版本、运行命令及结果、安装包产物和实装结果、IPC 回归验证结果、Gemini 预研状态与剩余阻塞。P1 两项复验均通过后再标记 P1 完成，P0 云预研状态单独更新。

**返工提交：`bb3c460`**（feat/dev-stage1，在验收提交 `a95c5a8` 之上）

**环境**：Windows 11 Build 22621（x64）；Node v24.14.0；npm 11.9.0。

**返工项 1 —— Windows x64 安装包生成（通过）**
- 变更：`package.json` 新增 `author: "MeetingDesk Contributors"`；`forge.config.ts` 的 `MakerSquirrel` 提供 `authors: 'MeetingDesk Contributors'`。
- 命令：`npx electron-forge make --platform=win32 --arch=x64` → exit 0，Squirrel 安装包生成成功。
- 产物（`out/make/squirrel.windows/x64/`）：
  - `MeetingDesk-0.1.0 Setup.exe`（约 149 MB）
  - `meetingdesk-0.1.0-full.nupkg`（约 148 MB）
  - `RELEASES`
- 签名状态：`Get-AuthenticodeSignature` 返回 **NotSigned**（未配置代码签名证书）。按计划 §7，先生成供团队测试的候选安装包并明确报告签名状态；公开签名版发布待项目所有者配置证书。
- 实装验证（真实静默安装路径）：
  - `Setup.exe --silent` → exit 0，安装至 `%LOCALAPPDATA%\meetingdesk\app-0.1.0\`
  - 首次启动：`MeetingDesk.exe` 正常启动，主窗口标题「简记 MeetingDesk」
  - 关闭退出：`CloseMainWindow()`（等价点关闭按钮）→ 应用退出 exit 0（触发 `window-all-closed` → `quit`）
  - 卸载：`%LOCALAPPDATA%\meetingdesk\Update.exe --uninstall` → exit 0；注册表卸载项与开始菜单快捷方式移除；目录残留少量被锁定的 `squirrel.exe`/`v8_context_snapshot.bin` 并留 `.dead` 标记（Squirrel 卸载时文件被占用锁定的已知行为，非功能失败）。

**返工项 2 —— 凭据 IPC frame 级校验（通过）**
- 变更：新增 `src/main/sender-validation.ts` 纯函数 `validateSender`，统一校验发送窗口、`senderFrame`（须为主 frame）、页面来源；四入口（状态/保存/清除/测试）全部接入。
- 校验规则：生产环境要求 `file://` 且路径以 `/index.html` 结尾；开发环境要求 Vite dev server origin 且路径以 `/index.html` 结尾。拒绝其他窗口、子 frame、缺少 frame、非 file://（生产）、非预期路径、dev 来源不匹配、URL 解析失败。
- 回归验证：`npm test`（`node --experimental-strip-types --test tests/sender-validation.test.ts`）→ 12/12 通过，覆盖上述全部拒绝分支与合法生产/开发路径。
- `npm run lint`（tsc --noEmit）通过。

**Gemini 云预研状态**：未开展。当前设置页密钥测试仅做本地格式校验（AIza 前缀 + 长度）。阻塞：无获准产生费用的测试密钥与有权上传的音频样本。待补：按「P0 云验证待办」在目标网络验证上传、转写、两阶段纪要、删除及计费。此状态独立于 P1，不阻塞桌面骨架返工复验。

#### P1 最终复验与下一阶段

- 在 `f6b4d0e` 上复现了两项问题。Forge 实际加载 Vite 根路径，旧校验拒绝该页面。打包版旧校验会接受其他目录的同名 `index.html`。
- [窗口入口](src/main/main.ts)和四个凭据 IPC 共用同一个规范化 URL。开发版使用 Forge 注入的地址，打包版使用实际入口文件的 URL。发送窗口、主 frame 和完整入口地址都必须匹配。
- `npm test` 的 12 项通过，覆盖 Forge 根路径、打包页、同名其他文件、其他来源、子 frame 和缺失 frame。`npm run lint`、`npm run build` 通过。开发窗口用假密钥验证了格式检查、保存、状态与清除。打包版验证了加密保存、更换、重启识别与清除。
- 在独立工作树中，`npm ci` 和 `npm run make -- --platform=win32 --arch=x64` 通过，生成 `out/make/squirrel.windows/x64/MeetingDesk-0.1.0 Setup.exe`，签名状态为 `NotSigned`。安装和卸载沿用上方实装记录，本轮重测了安装包生成和打包应用运行。
- **P1 复验通过，可进入 P2。** 以当前分支的入口校验修复为开发基线。真实云验证按第 9 节跟踪，可先用伪云服务推进 P2 的任务、落盘和恢复流程。

## 6. 测试矩阵与发布门槛

| 检查 | 首版通过标准 |
| --- | --- |
| 可复现构建 | 干净 Windows 环境下 `npm ci` 无需放宽 peer 校验，类型检查、单元测试、构建与安装包产出成功 |
| 真实内容 | 至少 6 段可复核音频覆盖普通话、英语、双人会议、短噪声或静音、不同的输入格式。对可识别样本人工记录关键决定和行动项，逐项对照。清晰样本中每段预埋的决定与行动项都应被正确提取，未提到的负责人和截止日期不得凭空出现。无法识别的样本有明确反馈 |
| 音频边界 | 验证空文件、伪造扩展名、损坏音频、超过大小或时长、同一批次有效和无效文件混合，以及接近上限的文件。处理上限样本能完成后才发布该上限 |
| 失败与恢复 | 覆盖错误密钥、网络断开、限流、额度、模型 JSON 无效、云删除失败、用户取消、退出和磁盘写失败。重复点击或重启不会制造重复纪要。摘要失败后继续用落盘逐字稿 |
| 安全与隐私 | 未确认前无上传；IPC 拒绝异常来源和非法输入；渲染进程、浏览器包、日志及安装包搜不到测试密钥；核对已知 ElevenLabs 转写记录的删除结果及失败状态 |
| 桌面体验 | 全新 Windows 安装、首次设置、真实导入、导出、重启后断网回看、删除历史、卸载。检查简体中文文件名及常见 Unicode 路径。安装失败或签名受限时记到发布报告 |
| 可维护交付 | README 能指导新人构建、测试、打包和配置 BYOK。发布说明标明已验证平台、模型、限制以及签名状态。只在许可和签名条件满足对应发行方式后对外发布 |

自动测试以队列状态转换、边界校验、云响应契约、导出、原子保存和 IPC 为重点。用固定夹具与伪服务跑 CI，人工真实云验收单独执行。性能基线至少记录输入时长、音频大小、两阶段耗时、失败率和测试账户可见消耗。数据未验证前不做实时性、说话人识别准确率、成本或时长承诺。

## 7. 失败时的决策规则

- ElevenLabs 或华贝若在目标网络不可用，或无法满足清晰样本的转写或纪要要求，记录实际失败的服务和证据，由项目所有者决定是否更换该服务。首版每个阶段固定一家供应商。
- 如果大文件成本、耗时或稳定性不能接受，收紧首版上限并同步文案和测试。分块转写、断点续传、视频抽音等留到确实需要时引入。
- 如果说话人归属或时间精度未达到可复核水平，保留真实逐字稿，降级为匿名标签或未知时间，并在详情写清。禁止用连续编号掩盖缺失数据。
- 没有发布证书可以先生成供团队测试的候选安装包，并明确报告签名状态。公开发版由所有者决定，执行 agent 不自行注册、购买证书或发布。

## 8. 实施时复核的官方资料

- ElevenLabs [中文转写教程](https://elevenlabs.io/docs/zh/eleven-api/guides/cookbooks/speech-to-text)、[转写 API](https://elevenlabs.io/docs/api-reference/speech-to-text/convert)、[删除转写记录](https://elevenlabs.io/docs/api-reference/speech-to-text/delete)和[模型列表](https://elevenlabs.io/docs/api-reference/models/list)。
- 华贝使用项目所有者确认兼容的 Chat Completions 和严格 JSON Schema。请求格式参考 [OpenAI 结构化输出](https://developers.openai.com/api/docs/guides/structured-outputs)，账号权限与响应以 [华贝服务](https://llm.huabase.net) 实测为准。
- Electron [安全指南](https://www.electronjs.org/docs/latest/tutorial/security)和 [safeStorage](https://www.electronjs.org/docs/latest/api/safe-storage)。
- Electron Forge [Vite 插件](https://www.electronforge.io/config/plugins/vite)、[Squirrel.Windows](https://www.electronforge.io/config/makers/squirrel.windows)和 [Windows 签名](https://www.electronforge.io/guides/code-signing/code-signing-windows)。

P2、P3 已按第 9、10 节实施并交付；后续按第 5 节进入 P4 发布与交接，并用第 6 节测试矩阵验收。各阶段交付时仍需附改动、运行命令、验证结果和剩余阻塞。

## 9. 第二阶段实施任务书（P2）

### 9.1 交付边界和默认决策

从包含 P1 复验修复的 `58cbfa5` 开始，以本节作为 P2 的实施与验收依据。建议在 `feat/dev-stage2` 上交付。开工前用 `git merge-base --is-ancestor 58cbfa5 HEAD` 确认基线。P2 交付的是可在 Electron 内调用的真实处理链路、持久化与回归测试。P3 再把导入页、列表和详情接到这套接口。P2 要保留原型页面布局和现有 P1 凭据能力。

| 项目 | P2 规格 |
| --- | --- |
| 转写 | ElevenLabs `scribe_v2`。固定 `POST https://api.elevenlabs.io/v1/speech-to-text`，用 `xi-api-key` 鉴权 |
| 纪要 | 华贝 `qwen3.8-27b`。固定 `POST https://llm.huabase.net/v1/chat/completions`，用 Bearer 鉴权，采用严格 JSON Schema |
| 音频 | 仅 MP3、WAV，同一批最多 10 个文件。单文件最多 `128 × 1024 × 1024` 字节，时长 `100–3,600,000` 毫秒，边界值可接受。长文件在对外承诺前实测 |
| 格式验证 | 在主进程用 `music-metadata@13.0.5` 的 `parseFile` 获取格式和时长，启用 duration 和跳过封面。扩展名、实际容器/编码和可用时长都要一致。禁止只凭扩展名或 MIME 放行 |
| 调度 | 先入先出，一次一个任务。用户可取消、重试。启动应用时仅修复状态和处理待删除的 ElevenLabs 转写记录，不自动开始收费任务 |
| 存储 | `app.getPath('userData')/data-v1/` 下的版本化 JSON。一个任务一个文件、一个会议一个文件，无独立索引或数据库 |
| 界面接入 | 新增 preload 方法和 DTO，设置页把现有密钥区域调整为两家服务的凭据配置。真实导入、历史、导出 UI 由 P3 接入 |

2026-12-03 已核对 ElevenLabs 接口文档，并从当前环境无凭据探测华贝。带 `/v1` 的模型和生成路由返回 JSON `401`；不带 `/v1` 的同类生成路径返回站点 HTML。项目所有者确认 `qwen3.8-27b` 支持标准 OpenAI 接口和严格 JSON Schema，凭据权限、模型可用性和生成结果仍由授权实测确认。

两家 HTTP 调用统一用 Electron 主进程原生 `fetch`，无需供应商 SDK。移除确认未使用的 `@google/genai` 和旧 AI Studio 密钥配置示例。音频解析增加一项直接依赖并更新锁文件。打包后在 Windows 验证主进程加载及文件解析。 [music-metadata 文档](https://github.com/Borewit/music-metadata)

### 9.2 文件与进程边界

- `src/main` 放音频验证、单队列、JSON 存储和云端调用，文件分别为 `audio.ts`、`job-queue.ts`、`job-store.ts`、`elevenlabs.ts` 和 `huabase.ts`。由现有 `main.ts` 装配并处理 Electron 生命周期。云调用提供可注入的测试替身。
- `src/shared/jobs.ts` 声明 IPC 请求、响应、可公开的任务和会议 DTO。沿用 `src/shared/ipc-channels.ts`、`src/shared/api.d.ts` 和 `src/preload/preload.ts`。所有新 handler 复用 P1 的窗口、主 frame 和入口检查，再验证参数。拦截错误参数、未知 ID 与无权限来源，禁止任意路径、通用网络、直接读取密钥或原始 IPC 暴露给渲染进程。
- Electron 原生对话框提供 P2 的文件选择。真实路径和供应商转写记录 ID 留在主进程。P3 的拖放接线复用同一验证入口。
- 复用 `CredentialStore` 和 Windows `safeStorage`。凭据标识固定为 `elevenlabs / huabase`，分别使用 `elevenlabs-key.dat`、`huabase-key.dat`。已有的 `gemini-key.dat` 不参与调用，保持原样。凭据方法统一为 `getStatus()`、`save(provider, key)`、`clear(provider)` 和 `test(provider, key)`。状态按服务返回，已保存的密钥不回传。保存时去除首尾空白，拒绝空值、控制字符和超长输入；不凭 `AIza`、`sk` 等前缀判断是否有效。四个方法沿用 P1 的发送方校验。两家域名和模型固定在主进程。
- 测试按钮发起带鉴权的模型列表请求。ElevenLabs 查询 `GET https://api.elevenlabs.io/v1/models`，华贝查询 `GET https://llm.huabase.net/v1/models`，验证返回结构及相应模型标识，超时 10 秒。只确认模型列表可读或报告权限受限，不将其视为音频转写或严格 Schema 已验证。不上传文件、不生成内容、不更改密钥。如列表接口因最小权限无法访问，允许保存该密钥并保留「能力待实测」状态。
- 真实验收的独立脚本仅从本地进程环境读取 `ELEVENLABS_API_KEY` 和 `HUABASE_API_KEY`，应用本身从设置页保存的凭据读取。提交样例只列变量名。运行脚本时关闭请求头和环境变量回显，报告只记录脱敏结果。

### 9.3 P2 与 P3 的接口契约

新任务和会议 IPC 方法返回 `{ ok: true, data: T }` 或 `{ ok: false, code: ErrorCode, provider?: 'elevenlabs' | 'huabase' }`。缺密钥等供应商相关错误填写 `provider`；两把都缺时先报告 `elevenlabs`。IPC 权限拒绝返回 `UNAUTHORIZED`。日志和界面不直接透出云端原始错误体。P3 用 `jobs.list()` 轮询活跃状态。

| 方法 | 请求与行为 |
| --- | --- |
| `jobs.selectFiles()` | 调 Windows 原生多选对话框。取消返回空项。逐个返回 `{ selectionId, fileName, bytes, durationMs, mime }` 或 `{ fileName, code }`。保留最近一次选取的 ID 映射。只做本地检查，无云请求 |
| `jobs.submit({ selectionIds, focus, consent })` | `focus` 只接受 `summary / architecture / todos`，`consent` 必须是 `true`，确认范围覆盖录音与逐字稿分别发往两家服务。新任务需两把密钥。逐项持久化后才入队，返回每项的任务 ID 或错误码。相同选择 ID 的重复提交复用同一任务 |
| `jobs.list()` | 返回按创建时间倒序排列的任务快照，含 `jobId / fileName / focus / status / createdAt / updatedAt / meetingId? / errorCode? / errorProvider? / mayHaveBeenCharged`。`errorProvider` 为 `elevenlabs` 或 `huabase`，本地错误留空。隐去真实路径、供应商转写记录 ID 和内部检查点 |
| `jobs.cancel({ jobId })` | `queued / transcribing / summarizing` 可取消，重复取消返回当前状态。`saving` 开始后返回 `TOO_LATE`。发送取消后，迟到的云端结果不得覆盖任务状态 |
| `jobs.retry({ jobId, consent, selectionId? })` | 仅从 `failed / cancelled / interrupted` 重试，复用同一任务 ID 和会议 ID。用户重新确认云处理及可能重复计费后排到队尾。已有逐字稿时忽略源文件。需要重选时，新文件必须与原记录 SHA-256 一致 |
| `meetings.list()`、`meetings.get({ meetingId })` | 从有效的会议文件读取，返回公开摘要列表和详情，支持断网重启回看。损坏文件保留原样并显式报告，列表仍能返回其他有效记录。导出、删除、待办编辑接口留给 P3 |

所有 DTO 用 JSON 可序列化字段。字节数和时间戳是整数，日期用 UTC ISO 8601，显示格式留给 P3。选择和重试都要拒绝已经变更的原文件。记录已验证的文件大小与 SHA-256，重新开始上传前从主进程校验，文件已移动时提示重选。源音频成功后不复制到持久化目录。任务和会议 ID 由 `crypto.randomUUID()` 生成，其中 `meetingId = jobId`。读取存储只接受 UUID 和由主进程生成的内部文件名。

### 9.4 云调用与数据契约

1. **ElevenLabs 转写。** 校验源文件后，用 `fs.openAsBlob` 和 `FormData` 发 multipart，请求头使用 `xi-api-key`，由运行时设置 multipart boundary。表单提交 `file`（MIME 为 `audio/mpeg` 或 `audio/wav`，上传文件名为任务 UUID 加扩展名）、`model_id=scribe_v2`、`timestamps_granularity=word`、`diarize=true` 和 `tag_audio_events=false`。不传语言代码，让服务检测原语言。使用同步单音轨响应，不启用 webhook、逐轨识别或说话人姓名推断。一次请求覆盖上传和转写，超时 600 秒，无上传后轮询。设置 `redirect: 'error'`，防止凭据跨地址转发。使用服务默认留存配置，`enable_logging=false` 需要 Enterprise 零留存权限，首版不假定账号具备该权限。
2. **本地逐字稿。** 先记录返回的 `transcription_id`，再校验内容。按返回顺序读取 `words`，保留 `word` 和原有 `spacing`，忽略 `audio_event`。说话人切换、距片段首词达到 30 秒或纳入下一词会超过 500 字时，在词边界拆段。按首次出现顺序把 `speaker_id` 映射成 `S1`、`S2` 等，缺失时用 `null`。合法秒值取整转换为毫秒，时间缺失用 `null`。若 `text` 非空但没有带内容的词项，保留按文本切分的片段，时间和说话人置空。先存逐字稿检查点，再调用华贝。拿到转写 ID 的失败、取消和正常路径都按 9.5 清理。
3. **华贝纪要。** 请求头使用 `Authorization: Bearer <华贝密钥>` 和 `Content-Type: application/json`，禁重定向。请求体固定 `model: "qwen3.8-27b"`、`stream: false`、`temperature: 0`、`max_tokens: 8192`，附 system/user 两条消息和 `response_format: { type: "json_schema", json_schema: { name: "meeting_minutes", strict: true, schema } }`。System 消息要求按证据输出简体中文纪要，用户消息只传片段 ID、逐字稿文本和 `focus`。Schema 各对象显式列出所有必需字段并设置 `additionalProperties: false`，可空字段用字符串与 `null` 的联合类型。120 秒超时。只解析 `choices[0].message.content`，仅接受 `finish_reason=stop` 和通过本地校验的结果。截断、拒答、空响应或错误 JSON 进入失败，保留逐字稿。明确拒绝模型或 Schema 参数时记录服务错误，由项目所有者确认后续方案。禁止切换模型或静默改用纯文本生成。
4. **持久化。** 纪要通过校验后先落到任务检查点，再写会议文件并标记完成。磁盘失败时保留最近有效检查点，重试保存无需重新生成。记录两个模型 ID、阶段耗时、华贝返回的 token 用量，以及 ElevenLabs 可取得的已处理时长和脱敏请求信息。实际费用以对应测试账户可见记录为准。

固定数据结构如下。字段类型和缺失语义是 P2、P3 的共同约定，避免 P3 再猜模型原始输出。

```ts
type TranscriptSegment = {
  id: string;            // 主进程按顺序分配 s0001、s0002……
  startMs: number | null;
  speaker: string | null;
  text: string;
};

type EvidenceItem = {
  text: string;
  evidenceSegmentIds: string[];
};

type Minutes = {
  summary: string;
  decisions: EvidenceItem[];
  actionItems: (EvidenceItem & { assignee: string | null; dueText: string | null })[];
  risks: EvidenceItem[];
  openQuestions: EvidenceItem[];
};
```

ElevenLabs 返回有效结构但没有可用语音文本时，以 `NO_SPEECH` 停止。响应结构不合法、时间顺序反常或超出录音时长、纪要截断或格式错误归 `INVALID_MODEL_OUTPUT`。纪要的 `summary` 非空，列表可空。每个条目至少引用一个有效片段 ID；未确认的人名和截止时间用 `null`。IPC 仅返回本地校验后的 DTO。云端原始响应、密钥和转写记录 ID 留在主进程，日志不记录逐字稿或纪要正文。 [ElevenLabs 转写 API](https://elevenlabs.io/docs/api-reference/speech-to-text/convert) · [OpenAI 结构化输出](https://developers.openai.com/api/docs/guides/structured-outputs)

### 9.5 状态、写入与恢复规则

```text
queued → transcribing → summarizing → saving → completed
         └── 上传和等待转写结果属于同一阶段
```

| 事件 | 固定处理 |
| --- | --- |
| 进程重启 | 首先检查是否有同 ID 的有效会议文件，有则对账为 `completed`。其他未结束的任务标为 `interrupted` 并保留最后有效检查点。后台只尝试删除已知的转写记录，收费请求等用户重试 |
| 用户重试 | 有有效纪要检查点就只写盘，无需密钥。有有效逐字稿则只需华贝密钥，直接生成纪要。没有检查点则需要两把密钥，从验证原文件和 ElevenLabs 转写开始。等待本机上一轮结束或退出其回调，同一任务只产生一份会议 |
| 取消、超时、结果未知 | 用独立取消信号和尝试标识中止本机等待，迟到结果只能触发清理。云端请求可能已受理时设置 `mayHaveBeenCharged`。两个收费接口都不自动重发 |
| 转写记录清理 | 有 ID 时调用 `DELETE https://api.elevenlabs.io/v1/speech-to-text/transcripts/{transcription_id}`，使用同一 ElevenLabs 凭据，超时 15 秒。2xx 或针对该 ID 的 404 视为清理完成。失败保留 ID 和凭据不可逆指纹，下次启动或后续成功请求后至多尝试一次。删除无权、缺少 ID 或请求中断而结果未知时，显式记录未确认，禁止报告已删。此接口只验证转写历史清理，不能据此承诺原音频及供应商其他日志已删除。华贝同步生成不创建应用可删除的文件资源，其留存按服务条款 |
| 错误分类 | 固定 `INVALID_INPUT / UNSUPPORTED_AUDIO / FILE_LIMIT_EXCEEDED / SOURCE_UNAVAILABLE / MISSING_KEY / INVALID_KEY / REGION_RESTRICTED / QUOTA_EXHAUSTED / RATE_LIMITED / NETWORK / TIMEOUT / NO_SPEECH / INVALID_MODEL_OUTPUT / STORAGE_ERROR / NOT_FOUND / TOO_LATE / SERVICE_ERROR`。根据实际供应商错误码和原因映射。证据不足时返回 `SERVICE_ERROR` |
| 写入中断与数据损坏 | `jobs/<jobId>.json` 和 `meetings/<meetingId>.json` 含 `schemaVersion: 1`。按同目录临时文件、完成写入、替换的顺序更新，失败时保留上一版本。启动只读取正式文件。损坏文件保持原样，报告文件类别和内部 ID，禁止覆盖损坏记录或默默当成空历史 |

记录只放满足恢复和展示所需的数据。会议文件包括 ID、标题、源文件名、MIME、录音时长、创建时间、逐字稿、纪要和生成元数据。任务文件含状态、尝试标识、源指纹、必要的原路径、检查点和待清理信息。完成后清理源路径和重复内容，保留幂等任务标记及未解决的清理记录。清理状态固定为 `pending / deleted / unknown`，没有发起转写的任务不填写该字段。使用独立的 Electron 用户数据目录验收。

### 9.6 实施顺序与交付门槛

| 顺序 | 实现和检查 |
| --- | --- |
| P2.1 契约与本地存储 | 先提交 DTO、文件版本与状态规则，再实现 JSON 读写和重启对账。自动验证写失败保留旧版本、单条损坏可报告、存在会议记录时对账为完成 |
| P2.2 音频与假云队列 | 增加固定音频夹具和假云适配，先跑通双文件串行、重复提交、取消、摘要失败重试、重启和磁盘错误。模拟模型结果只用于测试 |
| P2.3 双服务与 IPC | 接 ElevenLabs multipart 转写、华贝严格 JSON Schema、原生选择和两家密钥管理。用假客户端验证请求 URL、鉴权方式隔离、超时、取消、非法响应、历史清理和权限边界。与 P1 权限测试一起运行 |
| P2.4 Windows 与真实验收 | 用独立工作树跑 `npm ci`、`npm test`、`npm run lint`、`npm run build`、`npm run make -- --platform=win32 --arch=x64`。至少从打包后的 Windows 应用启动，核对 preload 合约可用、原生文件选择和音频解析正常。用授权密钥和已获准上传的 WAV、MP3 各一段走完真实流程 |

桌面烟测在独立用户数据目录中执行。P3 接线前，从打包应用的受信页面通过 `window.meetingdesk` 调用 `jobs.selectFiles()`，在原生对话框选择夹具，检查通过 IPC 返回的格式与时长。有云测试授权时，再通过同一页面确认提交，轮询任务，读取会议并重启检查。测试控制入口只用于本机验收，正式应用不增加调试开关或绕过发送方校验的接口。

**必须有以下回归证据：**

- 一条带明确决定、负责人和无截止日期行动项的普通话音频，以及一条英文音频。按录音人工核对逐字稿与决定，检查不存在的截止时间保持为空。输入不同，输出也应体现录音内容差异。
- 无效文件、伪装扩展名、空文件、大小和时长边界、源文件移动、同一批有好有坏。验证被拒绝的文件从未开始云请求。
- 同一提交重复点击只有一个任务。生成纪要失败后重试不增加 ElevenLabs 请求次数。转写中断后保留最近已提交数据，取消后迟到结果不能提交，已有纪要时写盘重试不再次调用云服务。
- 转写记录删除失败要能恢复，未知 ID 要如实显示未确认。暂缺任一密钥、超时、服务错误和模型或 Schema 不可用走各自分支。测试日志和公开 DTO 不包含测试密钥、原路径及转写记录 ID。
- 真实验收先用不含私人内容的极短 Qwen 请求验证严格 Schema，再用获准上传和计费的 1–3 分钟 WAV、MP3 样本各一次串联两步。记录各模型 ID、响应是否符合契约、用量、可见费用、耗时、样本来源和转写记录清理结果。长文件能力单独实测。

**需要项目所有者确认的事项。** 真实付费验收允许使用的样本与费用范围，以及服务实测不合格时是否更换供应商或下调对外承诺。授权条件未齐时可以完成本地工程和假云验收，真实云验证保持待验。实施 agent 按本节固定两家服务、模型与接口交付。

#### P2 交付记录

接手 agent 在此回填实现提交、Windows/Node/npm 版本、五条命令结果、打包版烟测、核心回归用例和真实云测试报告。分别标明「P2 工程验收」和「P0/P2 真实云验证」的结果，并记录尚缺的外部条件。P3 接手需从本节所列提交和 IPC 契约继续。

**分支**：`feat/dev-stage2`（基线 `58cbfa5`，`git merge-base --is-ancestor 58cbfa5 HEAD` 通过）。
**环境**：Windows 11 Build 22621（x64）；Node v24.14.0；npm 11.9.0。

##### P2 工程验收：通过

**实现提交**：P2.1 契约与存储、P2.2 音频与队列、P2.3 双服务与 IPC、P2.4 构建与打包，落在 `feat/dev-stage2` 的 `0214d22`（实现）、`3c6d27c`（交付记录）与 `d51ded4`（忽略工具产物目录）。

**五条命令结果**

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 通过，无需放宽 peer 校验 |
| `npm test` | 通过，88 项全部成功（0 失败） |
| `npm run lint` | 通过，`tsc --noEmit` 无错误 |
| `npm run build` | 通过，渲染层产物 `dist/assets/index-*.js` 约 330 kB |
| `npm run make -- --platform=win32 --arch=x64` | 通过，exit 0 |

**依赖变更**：移除确认未使用的 `@google/genai`；新增直接依赖 `music-metadata@13.0.5`（锁文件已更新）。`.env.example` 改为只列 `ELEVENLABS_API_KEY` 与 `HUABASE_API_KEY` 两个变量名，应用本身不从环境变量读取凭据。

**模块落位**（对应 9.2）

- `src/main/audio.ts` —— 音频验证，`music-metadata` 的 `parseFile` 开启 `duration` 与 `skipCovers`，扩展名、实际容器与可用时长三者一致才放行
- `src/main/job-queue.ts` —— 先入先出串行队列、提交复用、取消、重试
- `src/main/job-runner.ts` —— 单任务的阶段推进、检查点落盘与失败分类
- `src/main/job-store.ts` / `job-records.ts` —— 版本化 JSON 存储、原子写、损坏报告、重启对账
- `src/main/elevenlabs.ts` / `elevenlabs-models.ts` —— 转写与转写记录删除、模型列表查询
- `src/main/huabase.ts` / `minutes-schema.ts` —— 严格 JSON Schema 生成纪要与本地校验
- `src/main/transcript.ts` —— 逐字稿片段构建（说话人映射、拆段规则）
- `src/main/selection.ts` —— 文件选择 ID 登记，真实路径只留在主进程
- `src/main/ipc-params.ts` —— IPC 参数校验纯函数，便于回归
- `src/main/ipc-handlers.ts` —— 全部 IPC handler 装配
- `src/shared/jobs.ts` —— IPC 请求/响应与公开 DTO

**关键实现取舍**

1. **ElevenLabs 逐字稿字段按官方实际契约实现。** 计划书 9.4.2 描述的 `words[].word` 与 `spacing` 字段在官方响应模型中不存在：实际为 `text` 加 `type` 枚举（`word` / `spacing` / `audio_event`）。实现按 `type` 分类：`word` 取词文本，`spacing` 保留原有间隔，`audio_event` 忽略。规则其余部分（说话人切换、距首词 30 秒、单段 500 字、按首次出现映射 S1/S2、缺失置 null）不变。
2. **`transcript_id` 提前记录。** 响应一旦拿到转写记录 ID 就先落盘，再校验内容；内容校验失败、取消与正常路径都走同一套清理流程。
3. **凭据按服务分离。** `elevenlabs-key.dat` 与 `huabase-key.dat` 分别用 `safeStorage` 加密，`gemini-key.dat` 不参与调用且保持原样。保存时去除首尾空白，拒绝空值、控制字符与超长输入，不凭前缀判断有效性。
4. **测试密钥按钮只查模型列表。** 两家都发 `GET /v1/models`（10 秒超时），只确认模型列表可读或报告权限受限，不视为音频转写或严格 Schema 已验证；模型不在列表中时保留「能力待实测」状态。列表接口因最小权限不可访问时仍允许保存密钥。
5. **取消与迟到结果。** 每个任务带尝试标识，取消时作废该次尝试并 abort 在途请求；迟到的结果只能触发转写记录清理，不得覆盖任务状态。两个收费接口都不自动重发。
6. **重试复用检查点。** 有纪要检查点时只写盘、无需密钥；有逐字稿检查点时只需华贝密钥；两者都无才需要两把密钥并重新验证源文件。需要重选时新文件的 SHA-256 必须与原记录一致。

**打包版桌面烟测**（通过）

在独立用户数据目录中启动打包产物 `out/MeetingDesk-win32-x64/MeetingDesk.exe`，经 CDP 在受信页面调用 `window.meetingdesk`：

- preload 暴露 `credentials` / `jobs` / `meetings` 三组 API，全部可用
- `credentials.getStatus()` 返回 `{ elevenlabs: false, huabase: false }`
- `credentials.save('elevenlabs', ...)` → 成功；`getStatus()` 变为 `{ elevenlabs: true, huabase: false }`；`clear()` → 成功；状态恢复为 false。确认加密落盘链路可用
- `jobs.list()` 与 `meetings.list()` 均返回 `{ ok: true, data: [] }`
- `jobs.submit`（`consent: false`）、`meetings.get`（`meetingId: '../../escape'`）、`jobs.cancel`（非法 jobId）均返回 `{ ok: false, code: 'INVALID_INPUT' }`，路径穿越与非法参数被拒绝

窗口标题为「简记 MeetingDesk — 本地会议转写与结构化纪要」，`file://` 入口加载正常，`music-metadata` 已完整打入 `app.asar`（不依赖外部 `node_modules`）。

**核心回归用例**（`npm test` 88 项，全部通过）

- `tests/job-store.test.ts`（10 项）：写入与读取、写失败保留旧版本、损坏文件被报告且不覆盖其他有效记录、重启对账为 completed、重启对账为 interrupted 且保留检查点且不被反复改写、已结束任务不被改写、非法内部 ID 被拒、摘要倒序
- `tests/audio.test.ts`（11 项）：合法 WAV/MP3 通过、非法扩展名、伪装扩展名、空文件、损坏音频、源文件缺失、时长低于下限、恰好等于下限、超过大小上限、两次校验哈希一致
- `tests/job-queue.test.ts`（18 项）：完整状态机、多文件串行不并发、重复提交复用同一任务、缺密钥拒绝并报告 provider、纪要失败后重试不增加转写请求、取消后迟到结果不提交、重复取消、取消不存在任务、转写失败分类、转写内容校验失败按已取得 ID 清理、重启对账两种情形、重选与重试前源文件变更均被拒、快照不含路径与转写记录 ID、转写记录被清理、纪要检查点保留转写记录 ID、阶段耗时与 token 用量
- `tests/cloud.test.ts`（25 项）：转写 URL 与 `xi-api-key` 鉴权、multipart 表单字段、不传语言代码、响应结构非法且保留转写记录 ID、NO_SPEECH、401 与 429 分类、纪要 Bearer 鉴权与严格 Schema、finish_reason 非 stop、非法 JSON、证据条目校验、summary 为空、删除转写记录 2xx/404/失败三态、两家模型列表鉴权隔离、模型列表 401、逐字稿拆段、段内时间回退与越界
- `tests/ipc-params.test.ts`（12 项）：UUID 校验、submit 的 consent 与 focus 与批次上限、cancel 与 retry 与 meeting 的非法 ID、非法选择 ID
- `tests/sender-validation.test.ts`（12 项，P1 既有）：窗口、主 frame、页面来源三项校验与全部拒绝分支

**交付后自测修复（2026-12-03）**：对 P2 全链路复检后修复 7 处缺陷——阶段耗时被后续写入覆盖、转写内容校验失败时丢失 `transcription_id` 导致无法清理、段内时间回退漏检、重新选择文件未清空旧 ID 映射、队列落盘异常产生未处理拒绝、重试前未复核源文件哈希、`interrupted` 任务每次启动被重复改写。回归用例由 85 项增至 88 项。

**安装包产物**

`out/make/squirrel.windows/x64/`：`MeetingDesk-0.1.0 Setup.exe`（约 156 MB）、`meetingdesk-0.1.0-full.nupkg`（约 155 MB）、`RELEASES`。
签名状态：`Get-AuthenticodeSignature` 返回 **NotSigned**。按第 7 节，公开签名版发布待项目所有者配置证书。

**P2 已知限制**

1. 真实导入、历史列表、详情与导出界面尚未接线，属于 P3 范围；当前渲染层仍保留原型页面的模拟数据与模拟任务。
2. 设置页的「本地转写模型精度」「声源与采集设备」区块仍是原型文案，与实际的云端处理不符，需在 P3 一并修正。
3. 长文件（接近 60 分钟上限）的实际转写耗时与成本未实测，首版上限暂不作为对外承诺。

##### P0/P2 真实云验证：已开展（合成语音样本，2026-12-03）

项目所有者提供两家服务凭据后完成首轮真实验证。凭据仅通过进程环境注入，未写入仓库、交付文档或日志。

| 项目 | 结果 |
| --- | --- |
| 样本 | 本机系统语音合成：普通话 WAV 31.6 秒、英语 WAV 16.8 秒；另用 1 秒 MP3 空心样本验证上传路径 |
| 模型列表 | ElevenLabs `GET /v1/models` 返回权限受限（403），不影响转写；华贝 `GET /v1/models` 正常且包含 `qwen3.8-27b` |
| 转写 | `scribe_v2`：普通话 7.3 秒、英语 2.6 秒；语言识别为 `zho` / `eng`；`processedAudioMs` 与源时长一致；单说话人映射为 `S1` |
| 纪要 | `qwen3.8-27b` 严格 JSON Schema 通过；普通话 47.5 秒 / 1704 tokens，英语 24.9 秒 / 1243 tokens；决定、行动项、风险均带有效证据 ID；未确认截止时间保持 `dueText: null` |
| 队列 | 使用真实云适配串行处理两个文件，均 `completed`；会议文件落盘，`generation` 含双阶段耗时与 token 用量；任务快照不含真实路径与转写记录 ID |
| 清理 | 两条成功转写记录与一条 `NO_SPEECH` 记录均通过 DELETE 确认 `deleted`；任务记录保留清理状态与凭据指纹 |
| 识别差异 | 合成语音中的「林致远」被识别为「林志远」，属同音字差异，不是链路错误 |

仍待实测，不做承诺：

- 真人普通话与英语会议音频的转写质量，尤其是多人说话人切换与时间戳精度
- 含语音的 MP3 样本（当前环境无 MP3 编码器，只验证了 MP3 上传与 `NO_SPEECH` 分支）
- 模型或 Schema 参数被服务明确拒绝时的失败分支
- 长文件（接近 60 分钟上限）的实际转写耗时与成本
- 两家账户中可见的实际计费金额

**尚缺外部条件**：有权上传的真人会议音频、含语音的 MP3 样本、长文件实测与计费确认。建议验收结束后轮换本轮测试凭据。



#### P2 独立复验与修复（2026-12-03）

在 `feat/dev-stage2` 的 `aa50fe4` 上复核。P2 的真实队列、离线持久化及 IPC 可以作为 P3 基线。本轮修复和本计划随第二阶段一起合入 `main`。

- 同一选择 ID 即使上一次已经失败，也复用原任务。复核者用假服务复现了二次收费请求的触发路径。修复后只有明确重试才会重新执行，并补齐只缺华贝密钥时的提交提示。
- 取消期间如果正在等待源文件校验或转写记录清理，后续不得发起转写或提交逐字稿。先保存取消状态再中止本机请求。已进入收费阶段的取消、两家服务的网络中断或超时均保留可能计费提示。已知转写记录先落盘为 `pending` 再发删除请求。
- 存储读入核对记录 ID 与列表和恢复依赖的基本字段。仅包含版本号的 JSON 作为损坏记录处理，坏会议文件不阻断其他历史，也不允许被后续纪要覆盖。
- 工程复验通过：在 Windows x64、Node v24.14.0、npm 11.9.0 上运行 `npm ci`、`npm test`（91 项，新增 3 项）、`npm run lint`、`npm run build` 和 Windows x64 打包。安装包仍未签名。真实云结果沿用上方交付报告，本轮没有重复发起收费调用。含语音的 MP3、真人多人会议、长文件与账单仍待验证。
- 打包应用在独立用户数据目录复测通过。两家凭据分别保存和清除，重启对账为已完成，合法纪要与中文逐字稿可从 preload 读取，损坏会议被隔离并保留原文件，非法会议 ID 和未确认提交被拒绝。本轮未重装安装包，正式界面的真实导入与导出在 P3 验收。

## 10. 第三阶段实施任务书（P3）

### 10.1 交付边界与基线

- 从已合入 P1、P2 和第 9 节独立复验修复的 `main` 创建 `feat/dev-stage3`。继续使用 Electron、现有 React/Vite、Forge 和 P2 主进程数据源。保留导航、样式和页面布局，替换原型数据和与真实流程冲突的控件。
- 完成 Windows x64 安装版闭环：保存两家密钥 → 选择或拖入录音 → 确认云处理 → 看队列 → 查看真实纪要和逐字稿 → 勾选行动项 → Windows 另存为 Markdown → 重启断网回看、再导出、删除。
- 保留两个模型、现有数据目录及 `schemaVersion: 1`。新增字段兼容旧会议。正式路径清除会议、任务、模拟生成和模拟进度；没有桌面桥的浏览器开发页展示「请在桌面应用中使用」，无样例数据和伪成功提示。
- 首版只开放 MP3/WAV 导入、三种处理重点、Markdown 导出及行动项勾选。导航隐藏实时录音、悬浮条、模板入口。设置移除本地模型、麦克风/系统声源、转写精度、Word 和自选数据存储位置控件。用户可管理两家凭据并查看当前云处理说明。会议标题、纪要原文、会议信息与阶段完成状态为只读。

### 10.2 导入、任务与错误处理

1. **选择文件**。复用现有导入卡片和 `jobs.selectFiles()`。保留拖放，新增窄接口 `jobs.selectDroppedFiles(files: File[])`，仅在 preload 用 Electron `webUtils.getPathForFile` 转本地路径，再交给专用主进程 IPC。真实路径不得回传到渲染进程。选择器和拖放共用 P2 校验，拒绝目录、空路径、非 MP3/WAV 或无效音频。每批最多 10 个，超过整批提示后让用户重选，禁止静默截断。每个文件最大 128 MiB、60 分钟，至少 100 ms。逐项展示文件名、大小、时长或拒绝原因，合格项可继续。原生选择取消保留上一批，同一时间只允许一个选择或重选请求。防止系统拖放导航。 [Electron webUtils](https://www.electronjs.org/docs/latest/api/web-utils)
2. **提交**。默认 `summary`，另保留 `architecture` 和 `todos`。每批确认默认不勾选。确认文字明确「录音发往 ElevenLabs，逐字稿发往华贝，费用由相应用户账户承担」，说明云服务可能保留数据，应用尝试清理已知 ElevenLabs 转写记录。改选文件、改变处理重点或提交结束后重置确认。确认前不调用 `jobs.submit`。提交按钮防双击，逐项映射成功任务与失败原因。提交成功项移出待提交列表，保留失败项让用户处理。缺密钥指明供应商、引导到设置，返回不自动重发。
3. **队列**。渲染层以 `jobs.list()` 为唯一任务来源。启动、进入导入页、提交/取消/重试后立即拉取。有 `queued / transcribing / summarizing / saving` 的任务时每秒轮询，任一时刻只有一个列表请求，卸载停止，旧响应不得覆盖更新。任务变为 `completed` 时刷新会议列表。显示「排队中 / 上传并转写 / 生成纪要 / 保存中 / 已完成 / 失败 / 已取消 / 已中断」，运行中的阶段只用不定进度，不显示估算百分比、剩余秒数或虚构说话人数。完成的任务可打开对应会议。
4. **取消和重试**。取消只在 `queued / transcribing / summarizing` 提供入口，收到 `TOO_LATE` 后刷新当前状态。失败、取消和中断显示手动重试，每次重试都须重新确认可能再次计费。按 P2 的检查点决定需要哪个供应商或源文件。重试缺密钥的信封补齐 `provider`。原文件缺失或已变更都提示重选，使用原生选择器单选一个文件并通过 `selectionId` 提交，SHA-256 不同则提示「请选择原录音的同一份文件」。取消重选无副作用。重试沿用原任务 ID，UI 禁止通过启动新任务冒充重试。
5. **错误和状态**。把 `ErrorCode`、供应商和 `mayHaveBeenCharged` 映射为中文提示与对应动作。至少区分格式/大小、源文件缺失、密钥/权限、额度、限流、网络/超时、无有效语音、输出不合规、存储故障；展示错误计费提示时使用「可能已计费」。不显示绝对路径、原始供应商响应或内部转写记录 ID。IPC 拒绝及异常均给出失败提示，保留上次有效列表。首次加载、空历史、加载失败分别展示。轮询发现数据损坏时保留可读历史和可见提醒。

### 10.3 历史、详情、行动项与本地生命周期

- `MeetingListView` 直接消费 `MeetingSummary`，按 P2 的创建时间倒序。打开详情按真实 `meetingId` 查 `meetings.get`。快速切换时忽略旧响应。显示源文件名、导入日期和音频时长，导入日期不当作实际开会时间。
- `MeetingDetailView` 直接使用 `MeetingDetail`，纪要标签依次展示摘要、决定、行动项、风险和待确认。逐字稿用 ID、说话人、估计时间和原文；时间/说话人缺失用「时间未知 / 未识别」，负责人或截止时间缺失用「未指定」。证据 ID 可点击，切换到逐字稿并定位相应行。文本使用 React 文本节点，禁止执行模型输出的 HTML。保留复制结论，按剪贴板操作的实际结果提示。
- 新增 `meetings.setActionItemDone({ meetingId, actionIndex, done })`，使用 `IpcResult<null>`。校验 UUID、非负整数下标、会议存在及下标范围、布尔值。会议文件添加可选 `completedActionIndices: number[]`，旧文件缺省为空。公开详情返回规范化数组。以只读的 `minutes.actionItems` 顺序为准，保存时去重并排序。主进程重读、修改及原子写入在同一次同步操作完成。UI 每次等待落盘结果再更新，失败保持原勾选状态。禁止改写模型生成的正文或证据。
- 新增 `meetings.delete({ meetingId })`，使用 `IpcResult<null>`。界面确认后才调用。主进程校验会议存在，先删同 ID 的本地任务草稿，再删会议 JSON。任一步失败均报告 `STORAGE_ERROR`，会议尚在时历史继续显示，允许重试；已经删除的任务无需重新创建。成功后刷新历史、队列，返回列表。只删除应用管理的记录，源录音与此前导出的文件由用户保管。删除确认中说明本地删除不等于云服务数据删除；如果本地待清理记录随任务删除，应用将不再尝试该记录。
- 补齐 P2 存储边界：`meetings.list()` 的成功数据改为 `{ items: MeetingSummary[], corruptCount: number }`。以当前存储扫描结果统计损坏会议，UI 提示「有 N 条本地纪要无法读取」，完整保留坏文件。核对嵌套纪要、证据、逐字稿和行动勾选的读取校验。正常完成或重启对账完成后，去掉任务中的原文件路径与重复逐字稿/纪要，保留任务快照所需字段、幂等标记和未解决的转写清理记录。完成前不得提前丢弃可供重试的检查点。

### 10.4 Windows 原生 Markdown 导出

- 新增 `meetings.exportMarkdown({ meetingId, includeTranscript })`，回传 `IpcResult<{ status: 'saved' | 'cancelled' }>`。校验 UUID 和布尔参数，由主进程读取有效会议文件，再使用 `dialog.showSaveDialog` 选择目标。渲染进程不传目标路径或文件正文。对话框默认用清理过 Windows 非法字符、保留名称和尾部点空格的标题生成 `.md` 文件名。文件扩展名按 Markdown 处理。 [Electron dialog](https://www.electronjs.org/docs/latest/api/dialog)
- 复用并调整现有导出格式化逻辑为纯函数，输入真实会议和行动项勾选。正文包含标题、导入日期、时长、摘要、决定、行动项、风险、待确认事项。通过显式选项追加逐字稿，默认关闭。输出 UTF-8，保留中文。模型文本需要转义 Markdown 控制字符与 HTML，避免意外链接或标签。证据可用片段 ID 标注。
- 另存为确认后在目标同目录创建独占临时文件，写完并关闭后替换目标。取消无写入，失败清理临时文件、保留原文件并如实提示；不得先删旧目标再写。只有成功才显示「已导出」。删除原型中的伪 Word 和 Blob 下载分支。

### 10.5 实施顺序与交付检查

| 顺序 | 完成项 | 验收 |
| --- | --- | --- |
| P3.1 | 调整共享 DTO、IPC、preload、渲染 API 与本地存储 | 原 P2 回归全绿；覆盖来源校验、非法参数、有效旧记录及损坏记录、导出成功/取消/失败、行动项写失败、删除中断 |
| P3.2 | 用真实导入与队列替换原型，收口设置和未开放入口 | 新配置目录显示空历史；批次限制和混选拒绝清楚；确认前无云调用；失败后重试只动需要的阶段；无模拟进度与假数据 |
| P3.3 | 真实历史、证据定位、行动项勾选、删除和原生导出 | 中文标题与空字段显示正确；快速切换无串数据；默认 Markdown 无逐字稿，勾选后包含；断网重启仍可浏览与导出；删除后重启不复现 |
| P3.4 | 打包版端到端和交接记录 | `npm ci`、`npm test`、`npm run lint`、`npm run build`、`npm run make -- --platform=win32 --arch=x64` 均通过；真实云与离线验证分别回填 |

打包版验收使用独立用户数据目录。先用固定夹具验证取消、重试、存储错误与重启，并用一次获准收费的普通话 MP3 录音走完整 UI 闭环。真实录音或有效凭据缺失时仍完成离线验收，在报告标记真实云未执行及缺什么。真人多人、接近上限的耗时和供应商实际账单单独记录，证据不足时不作发布承诺。回填本节尾部，写清分支与提交、验证命令、产物与签名状态、通过和未通过的场景、真实请求次数及是否实际核对账单。P4 接手发布和干净 Windows 安装验收。

#### P3 交付记录

**状态：P3 工程验收通过；真实云验证未执行。** 2026-12-03 在 `feat/dev-stage3` 完成实现与验证，提交 `48c5956`；代码审查发现任务读取未校验状态枚举，已修复并补充回归测试，等待人工审核后按 P4 流程处理。

**环境**：Windows 11 专业工作站版 10.0.22621 x64，Node v24.14.0，npm 11.9.0。

**验证命令与结果**

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 通过，安装 215 个包；仅有上游 `inflight`、`rimraf`、`glob` 弃用警告 |
| `npm test` | 105 项全部通过，0 失败；较 P2 新增 14 项 |
| `npm run lint` | 通过，`tsc --noEmit` 无错误 |
| `npm run build` | 通过，渲染包 284.45 kB（gzip 82.29 kB） |
| `npm run make` | 通过，Windows x64 Squirrel 安装包与解包版本均已重新生成 |

**打包产物**：`out/make/squirrel.windows/x64/MeetingDesk-0.1.0 Setup.exe`，156,277,248 字节，**未签名**。解包目录 `out/MeetingDesk-win32-x64/MeetingDesk.exe` 可启动，preload 合约可用，空历史欢迎页无控制台错误。

**离线端到端烟测（通过）**

- 新配置目录显示空历史；`meetings.list()` 返回 `{ items: [], corruptCount: 0 }`，`jobs.list()` 为空。
- 原生选择器选取 1 秒 WAV（31 KB）后显示文件名、大小和 `00:01`；确认框默认未勾选，未勾选时提交按钮禁用。
- 勾选确认后缺少密钥，逐项显示「缺少 ElevenLabs API 密钥」并提供设置入口；未创建任务、未发起云请求。
- 用临时会议夹具验证中文标题、空说话人为「未识别」、空负责人/截止为「未指定」、证据 ID 点击后切换到逐字稿并高亮对应片段。
- 行动项勾选写盘成功后才更新界面；从 `[0]` 变为 `[0, 1]`，重新读取一致。
- 通过 Windows 原生另存为导出 Markdown，默认不含逐字稿，勾选状态输出为 `[x]`；文件为 UTF-8 中文正文，写入后立即读取核对通过。
- 删除二次确认后返回空历史；会议 JSON 与任务草稿均被删除，重启不复现。
- 失败任务夹具显示「可能已计费」，重试需重新勾选确认；`SOURCE_UNAVAILABLE` 时引导重新选择原录音，未确认前按钮禁用。
- 以上夹具与临时 WAV、导出文件均已从用户数据目录和临时目录清理；本轮未使用独立 `userData` 目录，使用的是原本为空的开发/打包默认目录。

**实现要点**

- 新增 `jobs.selectDroppedFiles()`（preload 内 `webUtils.getPathForFile`）、`jobs.selectRetryFile()`、`meetings.setActionItemDone()`、`meetings.delete()`、`meetings.exportMarkdown()`。
- `meetings.list()` 改为 `{ items, corruptCount }`；会议读取校验嵌套逐字稿、证据条目与行动项勾选；任务读取校验状态与关注重点枚举，未知值按损坏记录跳过。
- 完成后清理任务中的源路径与重复逐字稿/纪要，保留快照、幂等标记和清理记录；重启对账执行同一清理。
- Markdown 纯函数位于 `src/shared/markdown.ts`；导出使用同目录独占临时文件和原子替换，取消无写入。
- 正式路径移除原型模拟数据、实时录音、悬浮条、模板与 Word 导出；设置页仅保留两家凭据和云处理说明；无桌面桥时显示「请在桌面应用中使用」。
- 修复 Forge 开发态误用生产 CSP 导致 React preamble 被拦截的问题，改为以注入的 Vite 开发地址判断开发环境。
- 为避免静默截断，`jobs.selectFiles()` 的返回从数组调整为 `{ items, batchError? }`，超过 10 个时整批拒绝并提示重选。

**新增回归覆盖**

- `tests/markdown.test.ts`（7 项）：转义、逐字稿开关、勾选状态、空字段、证据出处、文件名清理。
- `tests/ipc-params.test.ts`（+3 项）：行动项、导出、拖放路径与批次上限。
- `tests/job-store.test.ts`（+3 项、改 2 项）：行动项持久化与越界、完成任务清理、对账清理。

**未通过 / 未执行**

- **P0/P3 真实云验证未执行**：无获准使用的 ElevenLabs/华贝密钥与可上传样本，本轮真实请求 0 次，未核对账单。
- 真人多人会议、含语音 MP3、接近 60 分钟的长文件、实际费用与耗时仍待验证；证据不足，不作对外承诺。
- 安装包未签名；未在干净 Windows 11 环境重装验收，留给 P4。
- 真实录音拖放仅通过代码路径与主进程参数测试覆盖，未在桌面端手工拖入真实音频。

#### P3 独立复验与合入（2026-12-03）

- 在 `feat/dev-stage3` 的 `b528ef1` 上复核并修复。Windows 另存为只写用户确认的 `.md` 路径，拒绝其他扩展名。复现了旧逻辑会覆盖另一个未确认路径的文件。补正 Windows 保留文件名前缀、Markdown 段落转义，以及长文件名的临时文件命名。
- 仅剩损坏会议时，历史页继续显示损坏数量。计数以本次扫描为准，无法读取目录时保留上次可读结果并提示。任务刷新请求单次在途，写操作完成后的刷新会补跑。缺密钥去设置再返回时保留待提交文件，不自动重发。
- 工程门禁通过：`npm ci`、`npm test`（106 项）、`npm run lint`、`npm run build`、Windows x64 Squirrel 打包。打包应用使用独立临时用户目录，通过界面复验混选文件、未确认时禁止提交、缺密钥提示、选中文件保留、证据定位、行动项落盘、删除和重启。混选用本机真实文件调用拖放控件处理器，鼠标拖放见上方待办。
- 独立 IPC 复测覆盖另存为取消、未确认目标保护、UTF-8 导出、逐字稿开关、替换失败清理和子 frame 拦截。原生对话框交互沿用上方交付报告证据。本轮未重做真实收费请求、账单核对、签名和干净 Windows 安装。P4 从含本轮修复的 `main` 接手。

## 11. 第四阶段内测交付（P4）

2026-12-03 在 `main` 生成 Windows x64 内测候选包。Windows 工作流从锁文件安装依赖，运行测试、类型检查、构建、Squirrel 打包及安装事件回归，归档安装包和 SHA-256。安装、BYOK、数据流向、开发和内测检查见 [README](README.md)。公开分发需由项目所有者确认签名和许可。

| 检查 | 结果 |
| --- | --- |
| 工程门禁 | Windows 11 x64 Build 22621、Node v24.14.0、npm 11.9.0。`npm ci`、`npm test`（106 项）、`npm run lint`、`npm run build` 和 Windows x64 `npm run make` 通过 |
| GitHub Windows CI | `.github/workflows/windows.yml` 通过 `actionlint` v1.7.12，本机验证同一组构建步骤及产物校验。待授权推送后确认 GitHub 托管运行 |
| Squirrel 安装事件 | 旧包安装后无开始菜单快捷方式，`--squirrel-obsolete` 会启动常规应用。接入 Squirrel 事件处理后，安装返回 0、快捷方式生成、`--squirrel-obsolete` 退出 0 且不启动常规窗口。打包的未安装版本也通过同一事件检查 |
| 本机安装版 | 独立用户数据目录启动，运行时 `PATH` 仅含 Windows 系统目录。空历史、两家测试凭据保存和清除、原生对话框选择中文名 WAV、未确认不入队均通过 |
| 本机纪要与原生导出 | 用本地已知内容夹具复验重启后读取、证据定位、行动项勾选落盘。原生另存为取消和 UTF-8 Markdown 保存均通过，默认省略逐字稿。删除会议后记录消失 |
| 本机卸载 | Squirrel 卸载返回 0，已安装可执行文件、卸载注册项与开始菜单快捷方式均移除 |

安装包位于 `out/make/squirrel.windows/x64/MeetingDesk-0.1.0 Setup.exe`，大小 156,281,344 字节，Authenticode 状态为 `NotSigned`。同目录提供 `SHA256SUMS.txt`，复算 SHA-256 一致。

```text
522d96d6933976f06b6e265f7cf05b41c23ea29e0b046888f9d226ec98fad09e  MeetingDesk-0.1.0 Setup.exe
```

本轮真实云请求为 0，未核对账单。P2 已验证合成 WAV 的两家真实接口。安装版从录音到真实纪要和导出，仍需获准计费的账号和录音。当前 Windows 11 主机已有开发工具，Windows Sandbox 未启用，仍需在干净 Windows 11 x64 机器独立验收。签名状态和费用佐证均为公开分发前的待确认项。
