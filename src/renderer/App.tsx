import { useCallback, useEffect, useRef, useState } from 'react';
import { FloatingWidget } from './components/FloatingWidget';
import { ImportMediaView } from './components/ImportMediaView';
import { formatHMS, LiveRecordingView } from './components/LiveRecordingView';
import { MeetingDetailView } from './components/MeetingDetailView';
import { MeetingListView } from './components/MeetingListView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { TemplatesView } from './components/TemplatesView';
import { WelcomeView } from './components/WelcomeView';
import {
  INITIAL_ARCH_WEEKLY_MEETING,
  INITIAL_IMPORT_TASKS,
  INITIAL_MEETINGS,
  INITIAL_SETTINGS,
  INITIAL_TEMPLATES,
  LIVE_STREAM_SCRIPT,
} from './data/initialData';
import {
  AppSettings,
  ImportFocusMode,
  ImportTask,
  MeetingRecord,
  MinutesTemplate,
  TranscriptLine,
  ViewRoute,
} from './types/meeting';

const STORAGE_KEYS = {
  meetings: 'meetingdesk_meetings_v1',
  templates: 'meetingdesk_templates_v1',
  settings: 'meetingdesk_settings_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_RECORDING_TRANSCRIPT: TranscriptLine[] = [
  {
    id: 'live-1',
    speaker: '周明',
    timestamp: '00:12:08',
    text: '如果按租户 ID 做分片键，大客户单表行数还是会偏高，但结合 180 天冷热归档后，单分片可以稳定控制在两千万行以内。',
  },
  {
    id: 'live-2',
    speaker: '陈雪',
    timestamp: '00:13:15',
    text: '同意这个边界。对账脚本这边我们配合跑双写校验，建议连续 7 天零差异后再切读流量，避免回滚成本。',
  },
  {
    id: 'live-3',
    speaker: '林致远',
    timestamp: '00:14:26',
    text: '那就先按这个方案拍板，明天上午把灰度开关和监控告警项补进发布清单里，下周一启动双写...',
  },
];

const DEFAULT_TAKEAWAYS = [
  '订单主表按租户 ID 分库，历史归档表保留 180 天在线查询。',
  '双写验证阶段需保持 7 天零差异，方可切走旧库读流量。',
];

const INITIAL_LEVELS = [
  0.33, 0.66, 0.83, 0.5, 1.0, 0.66, 0.33, 0.83, 0.5, 0.66, 1.0, 0.33, 0.66,
  0.83, 0.5, 0.25, 0.22, 0.2, 0.18, 0.2,
];

function formatCurrentDateTime(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export default function App() {
  const [meetings, setMeetings] = useState<MeetingRecord[]>(() =>
    loadStored(STORAGE_KEYS.meetings, INITIAL_MEETINGS)
  );
  const [archiveMeetings, setArchiveMeetings] = useState<Record<string, MeetingRecord>>({
    [INITIAL_ARCH_WEEKLY_MEETING.id]: INITIAL_ARCH_WEEKLY_MEETING,
  });
  const [templates, setTemplates] = useState<MinutesTemplate[]>(() =>
    loadStored(STORAGE_KEYS.templates, INITIAL_TEMPLATES)
  );
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadStored(STORAGE_KEYS.settings, INITIAL_SETTINGS)
  );
  const [importTasks, setImportTasks] = useState<ImportTask[]>(INITIAL_IMPORT_TASKS);

  const [currentView, setCurrentView] = useState<ViewRoute>('list');
  const [selectedMeetingId, setSelectedMeetingId] = useState<string>(
    INITIAL_MEETINGS[0].id
  );

  // Live Recording State
  const [recordingTitle, setRecordingTitle] = useState('订单中心拆分方案同步');
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(872); // 00:14:32
  const [isFloatingMode, setIsFloatingMode] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>(INITIAL_LEVELS);
  const [decibels, setDecibels] = useState(-14);
  const [micActive, setMicActive] = useState(false);
  const [liveTakeaways, setLiveTakeaways] = useState<string[]>(DEFAULT_TAKEAWAYS);
  const [liveTranscript, setLiveTranscript] = useState<TranscriptLine[]>(
    DEFAULT_RECORDING_TRANSCRIPT
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const scriptIdxRef = useRef(3);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.meetings, JSON.stringify(meetings));
    } catch {
      // Ignore storage quota errors
    }
  }, [meetings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.templates, JSON.stringify(templates));
    } catch {
      // Ignore storage quota errors
    }
  }, [templates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Stop microphone stream helper
  const stopMicCapture = useCallback(() => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setMicActive(false);
  }, []);

  const handleToggleMicCapture = useCallback(async () => {
    if (micActive) {
      stopMicCapture();
      notify('已切换回模拟会议声源采集');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      micStreamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setMicActive(true);
      notify('已连接实时麦克风音频流');
    } catch {
      notify('未获得麦克风权限，当前保持模拟声源波形');
    }
  }, [micActive, notify, stopMicCapture]);

  useEffect(() => {
    return () => {
      stopMicCapture();
    };
  }, [stopMicCapture]);

  // Live recording timer + waveform + incremental transcript simulation
  useEffect(() => {
    if (!isRecording || isRecordingPaused) return;

    const tickTimer = setInterval(() => {
      setRecordingSeconds((prev) => {
        const next = prev + 1;
        // Every 9 seconds, append a realistic transcript line from script
        if (next % 9 === 0) {
          const item =
            LIVE_STREAM_SCRIPT[scriptIdxRef.current % LIVE_STREAM_SCRIPT.length];
          scriptIdxRef.current += 1;
          setLiveTranscript((lines) => [
            ...lines,
            {
              id: `live-${Date.now()}`,
              speaker: settings.speakerDiarization ? item.speaker : '参会发言人',
              timestamp: formatHMS(next),
              text: item.text,
            },
          ]);
          if (item.takeaway) {
            setLiveTakeaways((pts) =>
              pts.includes(item.takeaway!) ? pts : [...pts, item.takeaway!]
            );
          }
        }
        return next;
      });
    }, 1000);

    const waveTimer = setInterval(() => {
      if (analyserRef.current && micActive) {
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(data);
        const bars = Array.from({ length: 20 }, (_, i) => {
          const val = data[i % data.length] ?? 0;
          return Math.max(0.18, Math.min(1, val / 180));
        });
        const avg = bars.reduce((a, b) => a + b, 0) / bars.length;
        setAudioLevels(bars);
        setDecibels(Math.round(-40 + avg * 34));
      } else {
        setAudioLevels((prev) =>
          prev.map((_, idx) => {
            if (idx > 14) return Number((0.18 + Math.random() * 0.14).toFixed(2));
            return Number((0.25 + Math.random() * 0.72).toFixed(2));
          })
        );
        setDecibels(-Math.round(11 + Math.random() * 7));
      }
    }, 180);

    return () => {
      clearInterval(tickTimer);
      clearInterval(waveTimer);
    };
  }, [isRecording, isRecordingPaused, micActive, settings.speakerDiarization]);

  // Background progress for import tasks
  useEffect(() => {
    const hasProcessing = importTasks.some((t) => t.status === 'processing');
    if (!hasProcessing) return;

    const timer = setInterval(() => {
      setImportTasks((prev) =>
        prev.map((task) => {
          if (task.status !== 'processing') return task;
          const nextProgress = Math.min(100, task.progress + 7);
          const remaining = Math.max(0, Math.ceil(((100 - nextProgress) / 7) * 1.1));

          if (nextProgress >= 100) {
            const cleanTitle = task.fileName.replace(/\.[^.]+$/, '');
            const newMeetingId = `mtg-imp-${task.id}`;
            const generatedMeeting: MeetingRecord = {
              id: newMeetingId,
              title: cleanTitle,
              status: 'completed',
              dateTime: formatCurrentDateTime(),
              duration: task.durationText,
              attendees: ['林致远', '周明', '陈雪'],
              headlineConclusion: `核心结论：已完成「${cleanTitle}」离线音视频转写与${
                task.focusMode === 'architecture'
                  ? '技术接口边界'
                  : task.focusMode === 'todos'
                  ? '待办清单'
                  : '结构化结论'
              }提炼，共识别 ${task.speakerCount} 位发言人。`,
              executiveSummary: `由本地转写引擎离线解析 ${task.fileName}（${task.sizeText}）生成，自动完成声纹分离与核心拍板事项汇总。`,
              conclusions: [
                {
                  id: `c-${task.id}-1`,
                  title: '明确版本上线节奏与各端联调检查点',
                  detail:
                    '核心接口联调与异常兜底逻辑已对齐，本周五完成预发环境回归验收。',
                },
                {
                  id: `c-${task.id}-2`,
                  title: '关键指标监控与灰度放量策略确认',
                  detail:
                    '首轮按 10% 流量观察 24 小时核心延迟与错误率指标后全量推进。',
                },
              ],
              risks: [
                {
                  id: `r-${task.id}-1`,
                  title: '历史兼容边界需测试复核',
                  detail: '旧客户端缓存字段解析逻辑需在灰度前完成回归覆盖。',
                },
              ],
              todos: [
                {
                  id: `todo-${task.id}-1`,
                  text: `核对「${cleanTitle}」导出的接口变更清单`,
                  assignee: '周明',
                  dueText: '明日 18:00 前',
                  done: false,
                },
                {
                  id: `todo-${task.id}-2`,
                  text: '同步会议结论至项目排期看板',
                  assignee: '林致远',
                  dueText: '本周五前',
                  done: false,
                },
              ],
              transcript: [
                {
                  id: `tr-${task.id}-1`,
                  speaker: '林致远',
                  timestamp: '00:01:12',
                  text: `我们开始同步「${cleanTitle}」的重点事项，先把核心边界对齐。`,
                },
                {
                  id: `tr-${task.id}-2`,
                  speaker: '周明',
                  timestamp: '00:06:34',
                  text: '服务端链路已经完成自测，建议按先灰度后全量的节奏稳步推进。',
                },
                {
                  id: `tr-${task.id}-3`,
                  speaker: '陈雪',
                  timestamp: '00:12:48',
                  text: '同意，监控告警规则今天下班前补齐，明天可以一起跑一遍演练。',
                },
              ],
            };

            setMeetings((mPrev) => {
              if (mPrev.some((m) => m.id === newMeetingId)) return mPrev;
              return [generatedMeeting, ...mPrev];
            });

            return {
              ...task,
              progress: 100,
              remainingSeconds: 0,
              status: 'completed' as const,
              meetingId: newMeetingId,
            };
          }

          return {
            ...task,
            progress: nextProgress,
            remainingSeconds: remaining,
          };
        })
      );
    }, 1100);

    return () => clearInterval(timer);
  }, [importTasks]);

  const handleStartRecording = useCallback(() => {
    setIsRecording(true);
    setIsRecordingPaused(false);
    setIsFloatingMode(false);
    setCurrentView('recording');
  }, []);

  const handleBookmarkHighlight = useCallback(
    (customText?: string) => {
      const latestLine = liveTranscript[liveTranscript.length - 1];
      const highlightText =
        customText ||
        (latestLine
          ? `重点标记（${latestLine.timestamp} ${latestLine.speaker}）：${latestLine.text.slice(
              0,
              36
            )}${latestLine.text.length > 36 ? '…' : ''}`
          : `重点标记（${formatHMS(recordingSeconds)}）：记录关键决策发言`);

      setLiveTakeaways((prev) => [...prev, highlightText]);
      if (!customText && latestLine) {
        setLiveTranscript((prev) =>
          prev.map((l, idx) =>
            idx === prev.length - 1 ? { ...l, isHighlight: true } : l
          )
        );
      }
      notify('已将该发言标记为实时重点结论');
    },
    [liveTranscript, notify, recordingSeconds]
  );

  const handleStopAndGenerate = useCallback(() => {
    stopMicCapture();
    const durationStr = formatHMS(recordingSeconds).slice(3); // MM:SS if under 1h, or full HMS
    const displayDuration =
      recordingSeconds >= 3600 ? formatHMS(recordingSeconds) : durationStr;

    const attendees = Array.from(
      new Set(liveTranscript.map((l) => l.speaker))
    );
    const titleClean = recordingTitle.trim() || '未命名会议录音';
    const newId = `mtg-live-${Date.now()}`;

    const newMeeting: MeetingRecord = {
      id: newId,
      title: titleClean,
      status: 'completed',
      dateTime: formatCurrentDateTime(),
      duration: displayDuration,
      attendees: attendees.length > 0 ? attendees : ['林致远', '周明'],
      headlineConclusion: `核心结论：${
        liveTakeaways[0] || '已完成本次实时会议录音转写与结构化结论提炼。'
      }`,
      executiveSummary: `本次实时录音「${titleClean}」共持续 ${displayDuration}，识别 ${attendees.length} 位发言人，已自动提炼核心拍板结论与待办行动项。`,
      conclusions: liveTakeaways.map((pt, i) => ({
        id: `live-c-${i}`,
        title: pt,
        detail: '由实时转写流自动捕捉或参会期间标重点固化生成。',
      })),
      risks: [
        {
          id: `live-r-1`,
          title: '发布前灰度开关与回滚清单复核',
          detail: '建议在上线前一天完成双写校验与监控告警阈值核对。',
        },
      ],
      todos: [
        {
          id: `live-todo-1`,
          text: '将本次拍板结论同步至发布单与团队看板',
          assignee: attendees[0] || '林致远',
          dueText: '明日 12:00 前',
          done: false,
        },
      ],
      transcript: liveTranscript,
    };

    setMeetings((prev) => [newMeeting, ...prev]);
    setSelectedMeetingId(newId);
    setIsRecording(false);
    setIsRecordingPaused(false);
    setIsFloatingMode(false);
    setRecordingSeconds(0);
    setLiveTakeaways(DEFAULT_TAKEAWAYS);
    setLiveTranscript(DEFAULT_RECORDING_TRANSCRIPT);
    setRecordingTitle('新会议实时录音');
    setCurrentView('detail');
    notify(`已结束录音并生成纪要「${titleClean}」`);
  }, [
    liveTakeaways,
    liveTranscript,
    notify,
    recordingSeconds,
    recordingTitle,
    stopMicCapture,
  ]);

  const handleOpenMeeting = useCallback(
    (meetingId: string) => {
      const existsInMain = meetings.some((m) => m.id === meetingId);
      if (!existsInMain && archiveMeetings[meetingId]) {
        setMeetings((prev) => [archiveMeetings[meetingId], ...prev]);
      }
      setSelectedMeetingId(meetingId);
      setCurrentView('detail');
    },
    [archiveMeetings, meetings]
  );

  const handleToggleTodo = useCallback((meetingId: string, todoId: string) => {
    setMeetings((prev) =>
      prev.map((m) => {
        if (m.id !== meetingId) return m;
        return {
          ...m,
          todos: m.todos.map((t) =>
            t.id === todoId ? { ...t, done: !t.done } : t
          ),
        };
      })
    );
  }, []);

  const handleToggleMeetingStatus = useCallback(
    (meetingId: string) => {
      setMeetings((prev) =>
        prev.map((m) => {
          if (m.id !== meetingId) return m;
          const nextStatus = m.status === 'completed' ? 'pending' : 'completed';
          notify(
            nextStatus === 'completed' ? '已标记为「已完成」' : '已标记为「待确认」'
          );
          return { ...m, status: nextStatus };
        })
      );
    },
    [notify]
  );

  const handleImportFiles = useCallback(
    (files: FileList, focusMode: ImportFocusMode) => {
      const newTasks: ImportTask[] = Array.from(files).map((file, idx) => {
        const isVideo =
          file.type.startsWith('video/') ||
          /\.(mp4|mkv|mov|avi)$/i.test(file.name);
        const mb = Math.max(1, Math.round(file.size / (1024 * 1024)));
        return {
          id: `imp-${Date.now()}-${idx}`,
          fileName: file.name,
          mediaType: isVideo ? 'video' : 'audio',
          sizeText: `${mb} MB`,
          durationText: '24:15',
          speakerCount: 3,
          status: 'processing',
          progress: 12,
          remainingSeconds: 14,
          focusMode,
        };
      });

      setImportTasks((prev) => [...newTasks, ...prev]);
      notify(`已加入 ${newTasks.length} 个本地文件至转写队列`);
    },
    [notify]
  );

  const handleNavigate = useCallback(
    (view: ViewRoute) => {
      if (view === 'recording') {
        if (!isRecording) {
          setIsRecording(true);
          setIsRecordingPaused(false);
        }
        setIsFloatingMode(false);
      }
      setCurrentView(view);
    },
    [isRecording]
  );

  const selectedMeeting =
    meetings.find((m) => m.id === selectedMeetingId) ||
    archiveMeetings[selectedMeetingId] ||
    meetings[0];

  const modelLabel =
    settings.modelAccuracy === 'lite'
      ? 'v1.4.2 · 轻量模型'
      : settings.modelAccuracy === 'high'
      ? 'v1.4.2 · 高精模型'
      : 'v1.4.2 · 桌面版';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-light-surface text-light-on-surface">
      <Sidebar
        currentView={currentView}
        isRecordingActive={isRecording}
        isRecordingPaused={isRecordingPaused}
        recordingSeconds={recordingSeconds}
        modelName={modelLabel}
        onNavigate={handleNavigate}
      />

      <main className="flex-1 min-w-0 p-4 md:p-page-margin">
        {currentView === 'list' &&
          (meetings.length === 0 ? (
            <WelcomeView
              hasMeetings={false}
              onStartRecording={handleStartRecording}
              onGoImport={() => setCurrentView('import')}
            />
          ) : (
            <MeetingListView
              meetings={meetings}
              onSelectMeeting={handleOpenMeeting}
              onStartRecording={handleStartRecording}
              onGoImport={() => setCurrentView('import')}
            />
          ))}

        {currentView === 'detail' && selectedMeeting && (
          <MeetingDetailView
            meeting={selectedMeeting}
            defaultExportFormat={settings.defaultExportFormat}
            onBack={() => setCurrentView('list')}
            onToggleTodo={handleToggleTodo}
            onToggleStatus={handleToggleMeetingStatus}
            onNotify={notify}
          />
        )}

        {currentView === 'recording' && (
          <LiveRecordingView
            title={recordingTitle}
            onTitleChange={setRecordingTitle}
            isRecording={isRecording}
            isPaused={isRecordingPaused}
            elapsedSeconds={recordingSeconds}
            levels={audioLevels}
            decibels={decibels}
            micActive={micActive}
            speakerDiarization={settings.speakerDiarization}
            takeaways={liveTakeaways}
            transcript={liveTranscript}
            onTogglePause={() => setIsRecordingPaused((p) => !p)}
            onStartOrResume={() => {
              setIsRecording(true);
              setIsRecordingPaused(false);
            }}
            onStopAndGenerate={handleStopAndGenerate}
            onOpenFloating={() => {
              setIsFloatingMode(true);
              setCurrentView('list');
              notify('已切换为桌面轻量悬浮窗，录音后台继续进行');
            }}
            onBookmarkHighlight={handleBookmarkHighlight}
            onToggleMicCapture={handleToggleMicCapture}
          />
        )}

        {currentView === 'import' && (
          <ImportMediaView
            tasks={importTasks}
            onImportFiles={handleImportFiles}
            onViewMeeting={handleOpenMeeting}
          />
        )}

        {currentView === 'templates' && (
          <TemplatesView
            templates={templates}
            onBack={() => setCurrentView('list')}
            onSaveTemplate={(updated) => {
              setTemplates((prev) =>
                prev.map((t) => (t.id === updated.id ? updated : t))
              );
              notify(`模板「${updated.name}」已保存`);
            }}
            onCreateTemplate={(created) => {
              setTemplates((prev) => [created, ...prev]);
              notify(`已创建模板「${created.name}」`);
            }}
            onSetDefault={(tplId) => {
              setTemplates((prev) =>
                prev.map((t) => ({ ...t, isDefault: t.id === tplId }))
              );
              notify('已更新默认纪要模板');
            }}
          />
        )}

        {currentView === 'settings' && (
          <SettingsView
            settings={settings}
            onBack={() => setCurrentView('list')}
            onSaveSettings={(next) => {
              setSettings(next);
              notify('应用设置已保存并生效');
            }}
          />
        )}

        {currentView === 'welcome' && (
          <WelcomeView
            hasMeetings={meetings.length > 0}
            onStartRecording={handleStartRecording}
            onGoImport={() => setCurrentView('import')}
            onGoList={() => setCurrentView('list')}
          />
        )}
      </main>

      {/* Floating Compact Recorder Widget */}
      {isRecording && isFloatingMode && currentView !== 'recording' && (
        <FloatingWidget
          elapsedSeconds={recordingSeconds}
          isPaused={isRecordingPaused}
          levels={audioLevels}
          onBookmark={() => handleBookmarkHighlight()}
          onTogglePause={() => setIsRecordingPaused((p) => !p)}
          onStopAndGenerate={handleStopAndGenerate}
          onExpand={() => {
            setIsFloatingMode(false);
            setCurrentView('recording');
          }}
        />
      )}

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-gutter-lg py-gutter-sm rounded-sm bg-light-inverse-surface text-light-inverse-on-surface border border-light-outline-variant shadow-md flex items-center gap-gutter-sm"
        >
          <span
            className="material-symbols-outlined text-[16px] text-light-inverse-primary"
            aria-hidden="true"
          >
            check_circle
          </span>
          <span className="font-label text-label-lg whitespace-nowrap">
            {toastMessage}
          </span>
        </div>
      )}
    </div>
  );
}
