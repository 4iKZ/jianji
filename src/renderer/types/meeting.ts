export type ViewRoute =
  | 'list'
  | 'detail'
  | 'recording'
  | 'import'
  | 'templates'
  | 'settings'
  | 'welcome';

export type MeetingStatus = 'completed' | 'pending';

export interface MeetingConclusion {
  id: string;
  title: string;
  detail: string;
}

export interface MeetingRisk {
  id: string;
  title: string;
  detail: string;
}

export interface MeetingTodo {
  id: string;
  text: string;
  assignee: string;
  dueText: string;
  done: boolean;
}

export interface TranscriptLine {
  id: string;
  speaker: string;
  timestamp: string;
  text: string;
  isHighlight?: boolean;
}

export interface MeetingRecord {
  id: string;
  title: string;
  status: MeetingStatus;
  dateTime: string;
  duration: string;
  attendees: string[];
  headlineConclusion: string;
  executiveSummary: string;
  conclusions: MeetingConclusion[];
  risks: MeetingRisk[];
  todos: MeetingTodo[];
  transcript: TranscriptLine[];
  footerNote?: string;
}

export type ImportFocusMode = 'summary' | 'architecture' | 'todos';

export interface ImportTask {
  id: string;
  fileName: string;
  mediaType: 'video' | 'audio';
  sizeText: string;
  durationText: string;
  speakerCount: number;
  status: 'completed' | 'processing';
  progress: number;
  remainingSeconds: number;
  focusMode: ImportFocusMode;
  meetingId?: string;
}

export interface TemplateSectionOption {
  id: string;
  label: string;
  enabled: boolean;
}

export interface MinutesTemplate {
  id: string;
  name: string;
  scene: string;
  summary: string;
  isDefault: boolean;
  sections: TemplateSectionOption[];
  promptInstruction: string;
}

export type ModelAccuracy = 'lite' | 'balanced' | 'high';
export type ExportFormat = 'md' | 'docx';

export interface AppSettings {
  modelAccuracy: ModelAccuracy;
  microphoneDevice: string;
  systemAudioDevice: string;
  speakerDiarization: boolean;
  storagePath: string;
  defaultExportFormat: ExportFormat;
}
