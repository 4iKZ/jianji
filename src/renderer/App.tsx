import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { JobSnapshot, JobStatus, MeetingDetail, MeetingSummary } from '../shared/jobs';
import { api } from './api';
import { ImportMediaView } from './components/ImportMediaView';
import { MeetingDetailView } from './components/MeetingDetailView';
import { MeetingListView } from './components/MeetingListView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { WelcomeView } from './components/WelcomeView';
import { ViewRoute } from './types/meeting';
import { errorMessage } from './utils/errorMessages';

const ACTIVE_JOB_STATUSES: JobStatus[] = ['queued', 'transcribing', 'summarizing', 'saving'];

/** 仅在没有桌面桥时展示。 */
function DesktopRequired() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-light-surface p-page-margin">
      <div className="max-w-[520px] text-center flex flex-col items-center gap-gutter-lg">
        <div className="w-14 h-14 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center text-light-primary">
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            desktop_windows
          </span>
        </div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">请在桌面应用中使用</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          简记 MeetingDesk 需要 Electron 桌面环境来访问本地录音、加密凭据与原生导出。
          浏览器开发页不提供样例数据或模拟处理结果。
        </p>
      </div>
    </div>
  );
}

function CenteredPanel({ children }: { children: ReactNode }) {
  return (
    <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-section flex flex-col items-center justify-center text-center gap-gutter-md">
      {children}
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<ViewRoute>('list');
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [corruptCount, setCorruptCount] = useState(0);
  const [meetingsLoading, setMeetingsLoading] = useState(true);
  const [meetingsError, setMeetingsError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<JobSnapshot[]>([]);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [meetingDetail, setMeetingDetail] = useState<MeetingDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const jobsInFlightRef = useRef(false);
  const jobsRefreshPendingRef = useRef(false);
  const meetingsRequestRef = useRef(0);
  const detailRequestRef = useRef(0);
  const previousJobStatusesRef = useRef<Map<string, JobStatus>>(new Map());

  const notify = useCallback((message: string) => setToastMessage(message), []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // 防止把文件拖到窗口其他区域时触发页面导航
  useEffect(() => {
    const prevent = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', prevent);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', prevent);
    };
  }, []);

  const loadMeetings = useCallback(async () => {
    const requestId = ++meetingsRequestRef.current;
    const result = await api.meetings.list().catch(() => ({ ok: false, code: 'STORAGE_ERROR' }) as const);
    if (!mountedRef.current || requestId !== meetingsRequestRef.current) return;
    if (result.ok) {
      setMeetings(result.data.items);
      setCorruptCount(result.data.corruptCount);
      setMeetingsError(null);
    } else {
      setMeetingsError(errorMessage(result.code));
    }
    setMeetingsLoading(false);
  }, []);

  const loadJobs = useCallback(async () => {
    if (jobsInFlightRef.current) {
      jobsRefreshPendingRef.current = true;
      return;
    }
    jobsInFlightRef.current = true;
    try {
      do {
        jobsRefreshPendingRef.current = false;
        const result = await api.jobs.list().catch(() => ({ ok: false, code: 'STORAGE_ERROR' }) as const);
        if (!mountedRef.current) return;
        if (result.ok) {
          setJobs(result.data);
          setJobsError(null);
        } else {
          setJobsError(errorMessage(result.code));
        }
      } while (jobsRefreshPendingRef.current);
    } finally {
      jobsInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!api.isElectron) return;
    void Promise.all([loadMeetings(), loadJobs()]);
  }, [loadJobs, loadMeetings]);

  // 有运行中的任务时每秒轮询；任一时刻只允许一个请求
  const hasActiveJobs = jobs.some((job) => ACTIVE_JOB_STATUSES.includes(job.status));
  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => void loadJobs(), 1000);
    return () => clearInterval(timer);
  }, [hasActiveJobs, loadJobs]);

  useEffect(() => {
    if (view === 'import') void loadJobs();
  }, [view, loadJobs]);

  // 任务变为 completed 时刷新会议列表
  useEffect(() => {
    let newlyCompleted = false;
    for (const job of jobs) {
      const previous = previousJobStatusesRef.current.get(job.jobId);
      if (job.status === 'completed' && previous !== 'completed') newlyCompleted = true;
      previousJobStatusesRef.current.set(job.jobId, job.status);
    }
    if (newlyCompleted) void loadMeetings();
  }, [jobs, loadMeetings]);

  const openMeeting = useCallback(async (meetingId: string) => {
    const requestId = ++detailRequestRef.current;
    setView('detail');
    setMeetingDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    const result = await api.meetings.get({ meetingId }).catch(() => ({ ok: false, code: 'STORAGE_ERROR' }) as const);
    // 快速切换时忽略旧响应
    if (requestId !== detailRequestRef.current || !mountedRef.current) return;
    setDetailLoading(false);
    if (result.ok) setMeetingDetail(result.data);
    else setDetailError(errorMessage(result.code));
  }, []);

  const backToList = useCallback(() => {
    detailRequestRef.current += 1;
    setMeetingDetail(null);
    setDetailError(null);
    setView('list');
    void loadMeetings();
    void loadJobs();
  }, [loadJobs, loadMeetings]);

  const handleToggleAction = useCallback(
    async (index: number, done: boolean): Promise<boolean> => {
      if (!meetingDetail) return false;
      const result = await api.meetings.setActionItemDone({
        meetingId: meetingDetail.meetingId,
        actionIndex: index,
        done,
      }).catch(() => ({ ok: false }) as const);
      if (!result.ok) return false;
      setMeetingDetail((prev) => {
        if (!prev || prev.meetingId !== meetingDetail.meetingId) return prev;
        const next = done
          ? [...new Set([...prev.completedActionIndices, index])].sort((a, b) => a - b)
          : prev.completedActionIndices.filter((value) => value !== index);
        return { ...prev, completedActionIndices: next };
      });
      return true;
    },
    [meetingDetail]
  );

  const handleDeleteMeeting = useCallback(async (): Promise<boolean> => {
    if (!meetingDetail) return false;
    const result = await api.meetings.remove({ meetingId: meetingDetail.meetingId }).catch(() => ({ ok: false }) as const);
    if (!result.ok) return false;
    detailRequestRef.current += 1;
    setMeetingDetail(null);
    setView('list');
    notify('已删除本地纪要');
    await Promise.all([loadMeetings(), loadJobs()]);
    return true;
  }, [loadJobs, loadMeetings, meetingDetail, notify]);

  const handleExport = useCallback(
    async (includeTranscript: boolean): Promise<'saved' | 'cancelled' | 'error'> => {
      if (!meetingDetail) return 'error';
      const result = await api.meetings.exportMarkdown({
        meetingId: meetingDetail.meetingId,
        includeTranscript,
      }).catch(() => ({ ok: false }) as const);
      if (!result.ok) return 'error';
      return result.data.status;
    },
    [meetingDetail]
  );

  if (!api.isElectron) return <DesktopRequired />;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-light-surface text-light-on-surface">
      <Sidebar currentView={view} onNavigate={setView} />

      <main className="flex-1 min-w-0 p-4 md:p-page-margin">
        {view === 'list' &&
          (meetingsLoading && meetings.length === 0 ? (
            <CenteredPanel>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                正在读取本地纪要...
              </p>
            </CenteredPanel>
          ) : meetings.length === 0 && meetingsError ? (
            <CenteredPanel>
              <p role="alert" className="font-body text-body-sm text-light-error">
                {meetingsError}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMeetingsLoading(true);
                  void loadMeetings();
                }}
                className="font-label text-label-lg text-light-primary underline underline-offset-2 cursor-pointer"
              >
                重新加载
              </button>
            </CenteredPanel>
          ) : meetings.length === 0 && corruptCount === 0 ? (
            <WelcomeView
              onGoImport={() => setView('import')}
              onGoSettings={() => setView('settings')}
            />
          ) : (
            <MeetingListView
              meetings={meetings}
              corruptCount={corruptCount}
              loading={meetingsLoading}
              loadError={meetingsError}
              onSelectMeeting={(meetingId) => void openMeeting(meetingId)}
              onGoImport={() => setView('import')}
            />
          ))}

        {view === 'detail' && (
          <>
            {detailLoading && (
              <CenteredPanel>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  正在读取会议详情...
                </p>
                <button
                  type="button"
                  onClick={backToList}
                  className="font-label text-label-lg text-light-primary underline underline-offset-2 cursor-pointer"
                >
                  返回历史纪要
                </button>
              </CenteredPanel>
            )}
            {!detailLoading && detailError && (
              <CenteredPanel>
                <p role="alert" className="font-body text-body-sm text-light-error">
                  {detailError}
                </p>
                <button
                  type="button"
                  onClick={backToList}
                  className="font-label text-label-lg text-light-primary underline underline-offset-2 cursor-pointer"
                >
                  返回历史纪要
                </button>
              </CenteredPanel>
            )}
            {!detailLoading && !detailError && meetingDetail && (
              <MeetingDetailView
                key={meetingDetail.meetingId}
                meeting={meetingDetail}
                onBack={backToList}
                onToggleAction={handleToggleAction}
                onDelete={handleDeleteMeeting}
                onExport={handleExport}
                onNotify={notify}
              />
            )}
          </>
        )}

        <div hidden={view !== 'import'}>
          <ImportMediaView
            jobs={jobs}
            jobsError={jobsError}
            onOpenMeeting={(meetingId) => void openMeeting(meetingId)}
            onRefreshJobs={loadJobs}
            onNotify={notify}
            onGoSettings={() => setView('settings')}
          />
        </div>

        {view === 'settings' && <SettingsView onBack={backToList} />}
      </main>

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
          <span className="font-label text-label-lg whitespace-nowrap">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
