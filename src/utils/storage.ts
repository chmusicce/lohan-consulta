import type {
  AttendantMessage,
  ChildProfile,
  CrisisLogEntry,
  DailyTrailResult,
  MediaAnalysisResult,
  TVAdaptationPack,
} from '../types';

const KEYS = {
  PROFILES: 'apoio_tea_profiles_v1',
  ACTIVE_PROFILE_ID: 'apoio_tea_active_profile_v1',
  DAILY_TRAILS: 'apoio_tea_daily_trails_v1',
  MEDIA_ANALYSES: 'apoio_tea_media_analyses_v1',
  CRISIS_LOGS: 'apoio_tea_crisis_logs_v1',
  TV_SCHEDULE: 'apoio_tea_tv_schedule_v1',
  TV_ADAPTATIONS: 'apoio_tea_tv_adaptations_v1',
  ATTENDANT_HISTORY: 'apoio_tea_attendant_history_v1',
  CAREGIVER_NAME: 'apoio_tea_caregiver_name_v1',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadProfiles(): ChildProfile[] {
  return safeRead<ChildProfile[]>(KEYS.PROFILES, []);
}

export function saveProfiles(profiles: ChildProfile[]): void {
  safeWrite(KEYS.PROFILES, profiles);
}

export function loadActiveProfileId(): string | null {
  try {
    return localStorage.getItem(KEYS.ACTIVE_PROFILE_ID);
  } catch {
    return null;
  }
}

export function saveActiveProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(KEYS.ACTIVE_PROFILE_ID, id);
    } else {
      localStorage.removeItem(KEYS.ACTIVE_PROFILE_ID);
    }
  } catch {
    // Ignore
  }
}

export function loadDailyTrails(): Record<string, DailyTrailResult[]> {
  return safeRead<Record<string, DailyTrailResult[]>>(KEYS.DAILY_TRAILS, {});
}

export function saveDailyTrails(data: Record<string, DailyTrailResult[]>): void {
  safeWrite(KEYS.DAILY_TRAILS, data);
}

export function loadMediaAnalyses(): Record<string, MediaAnalysisResult[]> {
  return safeRead<Record<string, MediaAnalysisResult[]>>(KEYS.MEDIA_ANALYSES, {});
}

export function saveMediaAnalyses(data: Record<string, MediaAnalysisResult[]>): void {
  safeWrite(KEYS.MEDIA_ANALYSES, data);
}

export function loadCrisisLogs(): CrisisLogEntry[] {
  return safeRead<CrisisLogEntry[]>(KEYS.CRISIS_LOGS, []);
}

export function saveCrisisLogs(logs: CrisisLogEntry[]): void {
  safeWrite(KEYS.CRISIS_LOGS, logs);
}

export interface VisualRoutineState {
  nowTitle: string;
  nowIcon: string;
  nextTitle: string;
  nextIcon: string;
}

export function loadTVSchedule(): Record<string, VisualRoutineState> {
  return safeRead<Record<string, VisualRoutineState>>(KEYS.TV_SCHEDULE, {});
}

export function saveTVSchedule(data: Record<string, VisualRoutineState>): void {
  safeWrite(KEYS.TV_SCHEDULE, data);
}

export function loadTVAdaptations(): Record<string, TVAdaptationPack> {
  return safeRead<Record<string, TVAdaptationPack>>(KEYS.TV_ADAPTATIONS, {});
}

export function saveTVAdaptations(data: Record<string, TVAdaptationPack>): void {
  safeWrite(KEYS.TV_ADAPTATIONS, data);
}

export function loadAttendantHistory(): Record<string, AttendantMessage[]> {
  return safeRead<Record<string, AttendantMessage[]>>(KEYS.ATTENDANT_HISTORY, {});
}

export function saveAttendantHistory(data: Record<string, AttendantMessage[]>): void {
  safeWrite(KEYS.ATTENDANT_HISTORY, data);
}

export function loadCaregiverName(): string {
  try {
    return (localStorage.getItem(KEYS.CAREGIVER_NAME) || '').trim();
  } catch {
    return '';
  }
}

export function saveCaregiverName(name: string): void {
  try {
    const clean = name.trim();
    if (clean) {
      localStorage.setItem(KEYS.CAREGIVER_NAME, clean);
    } else {
      localStorage.removeItem(KEYS.CAREGIVER_NAME);
    }
  } catch {
    // Ignore storage quota errors
  }
}
