import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Users,
  Compass,
  Camera,
  Tv,
  ShieldAlert,
  Link2,
  Headphones,
  Pause,
  Play,
  Square,
  RotateCcw,
  RefreshCw,
  PlayCircle,
  RotateCw,
  ShieldCheck,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AttendantMessage,
  ChildProfile,
  CrisisLogEntry,
  DailyTrailResult,
  MediaAnalysisResult,
  TVAdaptationPack,
} from './types';
import {
  loadActiveProfileId,
  loadAttendantHistory,
  loadCaregiverName,
  loadCrisisLogs,
  loadDailyTrails,
  loadMediaAnalyses,
  loadProfiles,
  loadTVAdaptations,
  loadTVSchedule,
  saveActiveProfileId,
  saveAttendantHistory,
  saveCaregiverName,
  saveCrisisLogs,
  saveDailyTrails,
  saveMediaAnalyses,
  saveProfiles,
  saveTVAdaptations,
  saveTVSchedule,
  type VisualRoutineState,
} from './utils/storage';
import { deleteChildMediaBlobs, deleteMediaBlob } from './utils/mediaStorage';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { usePWAInstall } from './hooks/usePWA';
import { ProfilesTab } from './components/ProfilesTab';
import { DailyTrailTab } from './components/DailyTrailTab';
import { MediaAnalysisTab } from './components/MediaAnalysisTab';
import { TVModeTab } from './components/TVModeTab';
import { TVReceiverView } from './components/TVReceiverView';
import { DEFAULT_TV_ROOM } from './hooks/useTVCast';
import {
  loadSavedTVRoomCode,
  normalizeTVRoomCode,
  savePhoneRoomCode,
} from './utils/tvDevice';
import { SosAndReportTab } from './components/SosAndReportTab';
import { AppLinkModal } from './components/AppLinkModal';
import {
  VoiceAttendantModal,
  type AttendantSelectionMode,
} from './components/VoiceAttendantModal';
import {
  VideoTutorialModal,
  TUTORIAL_VIDEOS,
  type TutorialChapterId,
} from './components/VideoTutorialModal';
import { SpecialistAvatar } from './components/SpecialistAvatar';
import { VoicePlayerProvider, useVoicePlayer } from './contexts/VoicePlayerContext';
import {
  AppOrientationProvider,
  useAppOrientation,
} from './contexts/AppOrientationContext';
import {
  FamilyAccountProvider,
  useFamilyAccount,
} from './contexts/FamilyAccountContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyAccountModal } from './components/FamilyAccountModal';
import { OperatorControlPanel } from './components/OperatorControlPanel';
import { useAppSessionGuard } from './hooks/useAppSessionGuard';
import {
  MAX_DEVICES_PER_CHILD,
  type CloudChildAccount,
  type CloudChildEntry,
} from './utils/familySync';
import {
  captureDonationFromCurrentUrl,
  DEFAULT_OPTIMISM_MESSAGE,
  DEFAULT_OPTIMISM_TITLE,
  DEFAULT_OWNER_NAME,
  fetchAppPublicConfig,
  formatDonorDisplay,
  isAppOwnerUser,
  markAntiScamAcknowledged,
  saveAppPublicConfig,
  type AppPublicConfig,
  type DonationAttribution,
} from './utils/donationAttribution';
import {
  AntiScamWelcomeModal,
  CommunityOptimismCard,
} from './components/DonationAndOptimismBanner';

const VALID_TABS: TabId[] = ['perfis', 'trilha', 'camera', 'tv', 'sos'];

type TabId = 'perfis' | 'trilha' | 'camera' | 'tv' | 'sos';

const TABS: {
  id: TabId;
  desktopLabel: string;
  mobileLabel: string;
  Icon: typeof Users;
}[] = [
  { id: 'perfis', desktopLabel: 'Perfis', mobileLabel: 'Perfis', Icon: Users },
  { id: 'trilha', desktopLabel: 'Trilha do Dia', mobileLabel: 'Trilha', Icon: Compass },
  { id: 'camera', desktopLabel: 'Câmera', mobileLabel: 'Câmera', Icon: Camera },
  { id: 'tv', desktopLabel: 'Modo TV', mobileLabel: 'Modo TV', Icon: Tv },
  { id: 'sos', desktopLabel: 'SOS & SUS', mobileLabel: 'SOS', Icon: ShieldAlert },
];

const DEFAULT_ROUTINE: VisualRoutineState = {
  nowTitle: 'Brincar',
  nowIcon: 'play',
  nextTitle: 'Tomar banho',
  nextIcon: 'bath',
};

function cloudAccountToProfile(acc: CloudChildAccount): ChildProfile {
  return {
    id: acc.id,
    name: acc.name,
    age: acc.age,
    supportLevel: acc.supportLevel,
    speechLevel: acc.speechLevel,
    behaviors: acc.behaviors,
    behaviorNotes: acc.behaviorNotes,
    hyperfocuses: acc.hyperfocuses,
    sensoryTriggers: acc.sensoryTriggers,
    diagnosesAndMeds: acc.diagnosesAndMeds,
    createdAt: '',
    updatedAt: '',
    initialGuide: acc.initialGuide,
  };
}

function extractEntries<T>(entries: CloudChildEntry[], kind: CloudChildEntry['kind']): T[] {
  return entries.filter((e) => e.kind === kind).map((e) => e.data as T);
}

function ActiveAudioDock() {
  const {
    activeLabel,
    activeSpecialist,
    status,
    currentTime,
    duration,
    togglePauseResume,
    rewind5s,
    stop,
  } = useVoicePlayer();

  if (status !== 'loading' && status !== 'playing' && status !== 'paused') {
    return null;
  }

  const formatSecs = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div
      role="region"
      aria-label="Controle rápido de áudio em reprodução"
      className="fixed bottom-18 lg:bottom-5 left-3 right-3 lg:left-auto lg:right-6 lg:w-[440px] z-40 rounded-2xl bg-[#0F2925] text-white border border-[#2D5E55] shadow-xl px-4 py-2.5 flex items-center gap-3 no-print"
    >
      <SpecialistAvatar
        specialistKey={activeSpecialist}
        size="xs"
        isSpeaking={status === 'playing'}
      />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-[#F4C983] font-bold truncate">
          {status === 'loading'
            ? 'Preparando voz suave...'
            : status === 'paused'
            ? `Pausado · ${activeLabel}`
            : `Ouvindo · ${activeLabel}`}
        </div>
        {duration > 0 && (
          <div className="text-[11px] text-[#CBE2DD] font-mono-num">
            {formatSecs(currentTime)} / {formatSecs(duration)}
          </div>
        )}
      </div>

      {status === 'loading' ? (
        <RefreshCw className="w-5 h-5 animate-spin text-[#F4C983] shrink-0" />
      ) : (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={rewind5s}
            title="Voltar 5 segundos"
            className="min-h-[40px] px-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>-5s</span>
          </button>
          <button
            type="button"
            onClick={togglePauseResume}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {status === 'playing' ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Continuar</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={stop}
            aria-label="Parar explicação em áudio"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/12 hover:bg-[#B83B3B] text-white inline-flex items-center justify-center cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      )}
    </div>
  );
}

function AppContent({
  caregiverName,
  onUpdateCaregiverName,
}: {
  caregiverName: string;
  onUpdateCaregiverName: (name: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    if (typeof window === 'undefined') return 'perfis';
    const params = new URLSearchParams(window.location.search);
    if (params.has('controle')) return 'tv';
    const tabParam = params.get('tab') as TabId | null;
    if (tabParam && VALID_TABS.includes(tabParam)) return tabParam;
    const videoParam = params.get('video') as TutorialChapterId | null;
    const matchedVideo = TUTORIAL_VIDEOS.find((v) => v.id === videoParam);
    if (matchedVideo) return matchedVideo.tabHint;
    return 'perfis';
  });
  const [profiles, setProfiles] = useState<ChildProfile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => {
    const loaded = loadProfiles();
    const savedId = loadActiveProfileId();
    if (savedId && loaded.some((p) => p.id === savedId)) return savedId;
    return loaded[0]?.id ?? null;
  });

  const [dailyTrails, setDailyTrails] = useState<Record<string, DailyTrailResult[]>>(() =>
    loadDailyTrails()
  );
  const [mediaAnalyses, setMediaAnalyses] = useState<Record<string, MediaAnalysisResult[]>>(() =>
    loadMediaAnalyses()
  );
  const [crisisLogs, setCrisisLogs] = useState<CrisisLogEntry[]>(() => loadCrisisLogs());
  const [tvSchedule, setTvSchedule] = useState<Record<string, VisualRoutineState>>(() =>
    loadTVSchedule()
  );
  const [tvAdaptations, setTvAdaptations] = useState<Record<string, TVAdaptationPack>>(() =>
    loadTVAdaptations()
  );
  const [attendantHistory, setAttendantHistory] = useState<Record<string, AttendantMessage[]>>(
    () => loadAttendantHistory()
  );
  const [isFullscreenTV, setIsFullscreenTV] = useState(false);
  const [tvReceiverRoom, setTvReceiverRoom] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const controleParam = params.get('controle');
    if (controleParam) {
      savePhoneRoomCode(controleParam);
    }
    const isTvPath = window.location.pathname === '/tv' || window.location.pathname === '/tv/';
    if (params.has('tv')) {
      const raw = params.get('tv');
      return raw ? normalizeTVRoomCode(raw) : DEFAULT_TV_ROOM;
    }
    if (isTvPath) {
      return loadSavedTVRoomCode();
    }
    return null;
  });
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showOperatorPanel, setShowOperatorPanel] = useState(false);
  const [showAttendantModal, setShowAttendantModal] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const v = params.get('video');
    return Boolean(v && TUTORIAL_VIDEOS.some((item) => item.id === v));
  });
  const [tutorialChapter, setTutorialChapter] = useState<TutorialChapterId>(() => {
    if (typeof window === 'undefined') return 'perfis';
    const params = new URLSearchParams(window.location.search);
    const v = params.get('video') as TutorialChapterId | null;
    if (v && TUTORIAL_VIDEOS.some((item) => item.id === v)) return v;
    return 'perfis';
  });
  const [attendantInitialSpecialist, setAttendantInitialSpecialist] =
    useState<AttendantSelectionMode>('auto');

  const {
    user,
    cloudChildren,
    activeCloudChildId,
    setActiveCloudChildId,
    activeChildDevices,
    activeChildMembers,
    activeChildEntries,
    deviceLimitNotice,
    dismissDeviceLimitNotice,
    syncCreateChild,
    syncUpdateChild,
    syncDeleteChild,
    registerCustomDevice,
    upsertEntry,
    removeEntry,
  } = useFamilyAccount();

  const createdCloudIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    createdCloudIdsRef.current.clear();
  }, [user?.uid]);

  const [donationState] = useState(() => captureDonationFromCurrentUrl());
  const [donationAttribution, setDonationAttribution] = useState<DonationAttribution>(
    donationState.attribution
  );
  const [showAntiScamModal, setShowAntiScamModal] = useState<boolean>(
    donationState.shouldShowAntiScamModal
  );
  const [appPublicConfig, setAppPublicConfig] = useState<AppPublicConfig>({
    id: 'public',
    ownerDisplayName: DEFAULT_OWNER_NAME,
    optimismTitle: DEFAULT_OPTIMISM_TITLE,
    optimismMessage: DEFAULT_OPTIMISM_MESSAGE,
    hasCustomSavedMessage: false,
  });

  useEffect(() => {
    let active = true;
    void fetchAppPublicConfig().then((cfg) => {
      if (active) setAppPublicConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const isAppOwner = isAppOwnerUser(user);
  const sessionGuard = useAppSessionGuard({
    user,
    caregiverName,
    enabled: !tvReceiverRoom,
  });
  const defaultDonorName = isAppOwner
    ? appPublicConfig.ownerDisplayName
    : user?.displayName || caregiverName || '';
  const footerDonorFmt = formatDonorDisplay(
    donationAttribution.donorName,
    appPublicConfig.ownerDisplayName
  );

  const handleAcknowledgeAntiScam = () => {
    setDonationAttribution((curr) => markAntiScamAcknowledged(curr));
    setShowAntiScamModal(false);
  };

  const handleSaveOwnerConfig = async (payload: {
    ownerDisplayName: string;
    optimismTitle: string;
    optimismMessage: string;
  }) => {
    if (!user || !isAppOwner) {
      throw new Error('Apenas o proprietário do aplicativo pode editar esta mensagem.');
    }
    const saved = await saveAppPublicConfig(user, payload);
    setAppPublicConfig(saved);
  };

  const openTutorialVideo = (chapter: TutorialChapterId = 'perfis') => {
    setTutorialChapter(chapter);
    setShowTutorialModal(true);
  };

  const { isInstallable, isInstalled, isIOS } = usePWAInstall();
  const showInstallInHeader = !isInstalled && (isInstallable || isIOS);
  const { landscapeMode, isRotatedPortraitFallback, toggleLandscapeMode } =
    useAppOrientation();

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    saveDailyTrails(dailyTrails);
  }, [dailyTrails]);

  useEffect(() => {
    saveMediaAnalyses(mediaAnalyses);
  }, [mediaAnalyses]);

  useEffect(() => {
    saveCrisisLogs(crisisLogs);
  }, [crisisLogs]);

  useEffect(() => {
    saveTVSchedule(tvSchedule);
  }, [tvSchedule]);

  useEffect(() => {
    saveTVAdaptations(tvAdaptations);
  }, [tvAdaptations]);

  useEffect(() => {
    saveAttendantHistory(attendantHistory);
  }, [attendantHistory]);

  // Redireciona Smart TVs (Samsung Tizen, LG webOS, etc.) direto para o receptor leve /tv-app (CSS clássico 100% compatível)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = (navigator.userAgent || '').toLowerCase();
    const isLegacySmartTv =
      ua.includes('tizen') ||
      ua.includes('smart-tv') ||
      ua.includes('smarttv') ||
      ua.includes('web0s') ||
      ua.includes('webos') ||
      ua.includes('netcast') ||
      ua.includes('vidaa') ||
      ua.includes('hbbtv');
    const params = new URLSearchParams(window.location.search);
    if (
      isLegacySmartTv &&
      !window.location.pathname.startsWith('/tv-app') &&
      params.get('mobile') !== '1' &&
      !params.has('controle')
    ) {
      const targetRoom = normalizeTVRoomCode(
        params.get('tv') || params.get('room') || tvReceiverRoom || DEFAULT_TV_ROOM
      );
      window.location.replace(`/tv-app?tv=${encodeURIComponent(targetRoom)}`);
      return;
    }

    const nav = navigator as Navigator & {
      presentation?: {
        receiver?: {
          connectionList?: Promise<unknown>;
        };
      };
    };
    if (nav.presentation?.receiver) {
      setTvReceiverRoom((curr) => curr || DEFAULT_TV_ROOM);
    }
  }, [tvReceiverRoom]);

  const isSignedIn = Boolean(user);

  const cloudProfiles = useMemo(
    () => Object.values(cloudChildren).map(cloudAccountToProfile),
    [cloudChildren]
  );

  const displayedProfiles = isSignedIn ? cloudProfiles : profiles;
  const activeCloudDoc =
    isSignedIn && activeCloudChildId
      ? cloudChildren[activeCloudChildId] ?? Object.values(cloudChildren)[0] ?? null
      : null;

  const activeProfile = isSignedIn
    ? activeCloudDoc
      ? cloudAccountToProfile(activeCloudDoc)
      : null
    : profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null;

  const activeKey = activeProfile?.id ?? 'default';

  const activeTrails = useMemo(() => {
    if (!isSignedIn) return dailyTrails[activeKey] ?? [];
    return extractEntries<DailyTrailResult>(activeChildEntries, 'trail').sort((a, b) =>
      String(b.generatedAt || '').localeCompare(String(a.generatedAt || ''))
    );
  }, [isSignedIn, activeChildEntries, dailyTrails, activeKey]);

  const activeAnalyses = useMemo(() => {
    if (!isSignedIn) return mediaAnalyses[activeKey] ?? [];
    return extractEntries<MediaAnalysisResult>(activeChildEntries, 'analysis').sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }, [isSignedIn, activeChildEntries, mediaAnalyses, activeKey]);

  const activeCrisisLogs = useMemo(() => {
    if (!isSignedIn) return crisisLogs;
    return extractEntries<CrisisLogEntry>(activeChildEntries, 'crisis').sort((a, b) =>
      String(b.dateISO || '').localeCompare(String(a.dateISO || ''))
    );
  }, [isSignedIn, activeChildEntries, crisisLogs]);

  const activeAttendantMessages = useMemo(() => {
    if (!isSignedIn) return attendantHistory[activeKey] ?? [];
    return extractEntries<AttendantMessage>(activeChildEntries, 'attendant').sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    );
  }, [isSignedIn, activeChildEntries, attendantHistory, activeKey]);

  const activeRoutine: VisualRoutineState = isSignedIn
    ? activeCloudDoc
      ? {
          nowTitle: activeCloudDoc.routineNowTitle || DEFAULT_ROUTINE.nowTitle,
          nowIcon: 'play',
          nextTitle: activeCloudDoc.routineNextTitle || DEFAULT_ROUTINE.nextTitle,
          nextIcon: 'bath',
        }
      : DEFAULT_ROUTINE
    : tvSchedule[activeKey] ?? DEFAULT_ROUTINE;

  const activeAdaptation: TVAdaptationPack | null = isSignedIn
    ? activeCloudDoc?.tvAdaptation ?? null
    : tvAdaptations[activeKey] ?? null;

  const handleSelectProfile = (id: string) => {
    if (isSignedIn) {
      setActiveCloudChildId(id);
    } else {
      setActiveProfileId(id);
    }
  };

  const handleSaveProfile = async (profile: ChildProfile) => {
    if (isSignedIn) {
      const exists =
        Boolean(cloudChildren[profile.id]) || createdCloudIdsRef.current.has(profile.id);
      if (exists) {
        await syncUpdateChild(profile.id, {
          name: profile.name,
          age: profile.age,
          supportLevel: profile.supportLevel,
          speechLevel: profile.speechLevel,
          behaviors: profile.behaviors,
          behaviorNotes: profile.behaviorNotes,
          hyperfocuses: profile.hyperfocuses,
          sensoryTriggers: profile.sensoryTriggers,
          diagnosesAndMeds: profile.diagnosesAndMeds,
          initialGuide: profile.initialGuide,
        });
      } else {
        createdCloudIdsRef.current.add(profile.id);
        try {
          await syncCreateChild(
            profile,
            tvSchedule[profile.id] ?? DEFAULT_ROUTINE,
            tvAdaptations[profile.id]
          );
        } catch (err) {
          createdCloudIdsRef.current.delete(profile.id);
          throw err;
        }
      }
      setActiveCloudChildId(profile.id);
      return;
    }

    setProfiles((prev) => {
      const exists = prev.some((p) => p.id === profile.id);
      if (exists) {
        return prev.map((p) => (p.id === profile.id ? profile : p));
      }
      return [profile, ...prev];
    });
    setActiveProfileId(profile.id);
  };

  const handleDeleteProfile = (id: string) => {
    if (isSignedIn) {
      createdCloudIdsRef.current.delete(id);
      void syncDeleteChild(id);
      void deleteChildMediaBlobs(id);
      return;
    }

    setProfiles((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeProfileId === id) {
        setActiveProfileId(next[0]?.id ?? null);
      }
      return next;
    });
    setDailyTrails((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setMediaAnalyses((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setTvSchedule((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setTvAdaptations((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setAttendantHistory((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setCrisisLogs((prev) => prev.filter((log) => log.childId !== id));
    void deleteChildMediaBlobs(id);
  };

  const handleImportLocalProfiles = async () => {
    if (!isSignedIn || profiles.length === 0) return;
    for (const p of profiles) {
      createdCloudIdsRef.current.add(p.id);
      const created = await syncCreateChild(
        p,
        tvSchedule[p.id] ?? DEFAULT_ROUTINE,
        tvAdaptations[p.id]
      );
      const childId = created?.childId || p.id;
      for (const trail of dailyTrails[p.id] ?? []) {
        await upsertEntry(childId, {
          id: trail.id || trail.generatedAt,
          kind: 'trail',
          title: trail.trailTitle || trail.goal,
          summary: trail.preparationTip,
          data: trail as unknown as Record<string, unknown>,
        });
      }
      for (const analysis of mediaAnalyses[p.id] ?? []) {
        await upsertEntry(childId, {
          id: analysis.id,
          kind: 'analysis',
          title: analysis.emotionalState || 'Análise de mídia',
          summary: analysis.observedSummary,
          data: analysis as unknown as Record<string, unknown>,
        });
      }
      for (const log of crisisLogs.filter((l) => l.childId === p.id)) {
        await upsertEntry(childId, {
          id: log.id,
          kind: 'crisis',
          title: log.trigger || 'Registro de crise',
          summary: log.notes,
          data: log as unknown as Record<string, unknown>,
        });
      }
      for (const msg of attendantHistory[p.id] ?? []) {
        await upsertEntry(childId, {
          id: msg.id,
          kind: 'attendant',
          title: msg.specialistLabel || 'Atendente',
          summary: msg.questionText,
          data: msg as unknown as Record<string, unknown>,
        });
      }
    }
    setProfiles([]);
    setActiveProfileId(null);
    setDailyTrails({});
    setMediaAnalyses({});
    setCrisisLogs([]);
    setTvSchedule({});
    setTvAdaptations({});
    setAttendantHistory({});
  };

  const openAttendantWithMode = (mode: AttendantSelectionMode = 'auto') => {
    setAttendantInitialSpecialist(mode);
    setShowAttendantModal(true);
  };

  const handleSaveTrail = (trail: DailyTrailResult) => {
    if (isSignedIn && activeProfile) {
      void upsertEntry(activeProfile.id, {
        id: trail.id || trail.generatedAt,
        kind: 'trail',
        title: trail.trailTitle || trail.goal,
        summary: trail.preparationTip,
        data: trail as unknown as Record<string, unknown>,
      });
      return;
    }

    setDailyTrails((prev) => ({
      ...prev,
      [activeKey]: [trail, ...(prev[activeKey] ?? []).slice(0, 29)],
    }));
  };

  const handleToggleTrailStep = (generatedAt: string, stepNumber: number) => {
    if (isSignedIn && activeProfile) {
      const target = activeTrails.find((t) => t.generatedAt === generatedAt);
      if (!target) return;
      const curr = target.completedSteps ?? [];
      const nextSteps = curr.includes(stepNumber)
        ? curr.filter((n) => n !== stepNumber)
        : [...curr, stepNumber];
      const updated = { ...target, completedSteps: nextSteps };
      void upsertEntry(activeProfile.id, {
        id: target.id || target.generatedAt,
        kind: 'trail',
        title: updated.trailTitle || updated.goal,
        summary: updated.preparationTip,
        data: updated as unknown as Record<string, unknown>,
      });
      return;
    }

    setDailyTrails((prev) => {
      const list = prev[activeKey] ?? [];
      const updated = list.map((t) => {
        if (t.generatedAt !== generatedAt) return t;
        const curr = t.completedSteps ?? [];
        const nextSteps = curr.includes(stepNumber)
          ? curr.filter((n) => n !== stepNumber)
          : [...curr, stepNumber];
        return { ...t, completedSteps: nextSteps };
      });
      return { ...prev, [activeKey]: updated };
    });
  };

  const handleDeleteTrail = (generatedAt: string) => {
    if (isSignedIn && activeProfile) {
      const target = activeTrails.find((t) => t.generatedAt === generatedAt);
      if (target) {
        void removeEntry(activeProfile.id, target.id || target.generatedAt);
      }
      return;
    }

    setDailyTrails((prev) => ({
      ...prev,
      [activeKey]: (prev[activeKey] ?? []).filter((t) => t.generatedAt !== generatedAt),
    }));
  };

  const handleSaveAnalysis = (result: MediaAnalysisResult) => {
    if (isSignedIn && activeProfile) {
      void upsertEntry(activeProfile.id, {
        id: result.id,
        kind: 'analysis',
        title: result.emotionalState || 'Análise de mídia',
        summary: result.observedSummary,
        data: result as unknown as Record<string, unknown>,
      });
      return;
    }

    setMediaAnalyses((prev) => ({
      ...prev,
      [activeKey]: [result, ...(prev[activeKey] ?? []).slice(0, 29)],
    }));
  };

  const handleDeleteAnalysis = (id: string) => {
    if (isSignedIn && activeProfile) {
      void removeEntry(activeProfile.id, id);
      void deleteMediaBlob(id);
      return;
    }

    setMediaAnalyses((prev) => ({
      ...prev,
      [activeKey]: (prev[activeKey] ?? []).filter((a) => a.id !== id),
    }));
    void deleteMediaBlob(id);
  };

  const handleAddCrisisLog = (entry: CrisisLogEntry) => {
    if (isSignedIn && activeProfile) {
      void upsertEntry(activeProfile.id, {
        id: entry.id,
        kind: 'crisis',
        title: entry.trigger || 'Registro de crise',
        summary: entry.notes,
        data: entry as unknown as Record<string, unknown>,
      });
      return;
    }

    setCrisisLogs((prev) => [entry, ...prev]);
  };

  const handleDeleteCrisisLog = (id: string) => {
    if (isSignedIn && activeProfile) {
      void removeEntry(activeProfile.id, id);
      return;
    }

    setCrisisLogs((prev) => prev.filter((l) => l.id !== id));
  };

  const handleUpdateRoutine = (routine: VisualRoutineState) => {
    if (isSignedIn && activeProfile) {
      void syncUpdateChild(activeProfile.id, {
        routineNowTitle: routine.nowTitle,
        routineNextTitle: routine.nextTitle,
      });
      return;
    }

    setTvSchedule((prev) => ({
      ...prev,
      [activeKey]: routine,
    }));
  };

  const handleSaveTVAdaptation = (pack: TVAdaptationPack) => {
    if (isSignedIn && activeProfile) {
      void syncUpdateChild(activeProfile.id, { tvAdaptation: pack });
      return;
    }

    setTvAdaptations((prev) => ({
      ...prev,
      [activeKey]: pack,
    }));
  };

  const handleAddAttendantMessages = (
    userMsg: AttendantMessage,
    assistantMsg: AttendantMessage
  ) => {
    if (isSignedIn && activeProfile) {
      void upsertEntry(activeProfile.id, {
        id: userMsg.id,
        kind: 'attendant',
        title: userMsg.specialistLabel || 'Cuidador',
        summary: userMsg.questionText,
        data: userMsg as unknown as Record<string, unknown>,
      });
      void upsertEntry(activeProfile.id, {
        id: assistantMsg.id,
        kind: 'attendant',
        title: assistantMsg.specialistLabel || 'Especialista',
        summary: assistantMsg.questionText,
        data: assistantMsg as unknown as Record<string, unknown>,
      });
      return;
    }

    setAttendantHistory((prev) => ({
      ...prev,
      [activeKey]: [...(prev[activeKey] ?? []).slice(-28), userMsg, assistantMsg],
    }));
  };

  const handleClearAttendantHistory = () => {
    if (isSignedIn && activeProfile) {
      for (const msg of activeAttendantMessages) {
        void removeEntry(activeProfile.id, msg.id);
      }
      return;
    }

    setAttendantHistory((prev) => ({
      ...prev,
      [activeKey]: [],
    }));
  };

  const handleMarkAttendantCalm = (messageId: string) => {
    if (isSignedIn && activeProfile) {
      const target = activeAttendantMessages.find((m) => m.id === messageId);
      if (!target) return;
      const updated: AttendantMessage = {
        ...target,
        calmStatus: 'calmo',
        needsRepeatSession: false,
      };
      void upsertEntry(activeProfile.id, {
        id: updated.id,
        kind: 'attendant',
        title: updated.specialistLabel || 'Especialista',
        summary: updated.questionText,
        data: updated as unknown as Record<string, unknown>,
      });
      return;
    }

    setAttendantHistory((prev) => ({
      ...prev,
      [activeKey]: (prev[activeKey] ?? []).map((m) =>
        m.id === messageId
          ? { ...m, calmStatus: 'calmo', needsRepeatSession: false }
          : m
      ),
    }));
  };

  const openTVMirrorDirectly = () => {
    setActiveTab('tv');
    setIsFullscreenTV(false);
  };

  if (tvReceiverRoom) {
    return (
      <TVReceiverView
        initialRoomCode={tvReceiverRoom}
        onExitTVMode={() => {
          setTvReceiverRoom(null);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('tv');
            if (url.pathname === '/tv' || url.pathname === '/tv/') {
              url.pathname = '/';
            }
            window.history.replaceState({}, '', url.toString());
          }
        }}
      />
    );
  }

  return (
    <div
      className={
        isRotatedPortraitFallback
          ? 'app-landscape-shell flex flex-col bg-[#F4F6F5] text-[#182422]'
          : 'min-h-screen flex flex-col bg-[#F4F6F5] text-[#182422]'
      }
    >
      {/* Barra Superior Desktop & Mobile */}
      {!isFullscreenTV && (
        <header className="sticky top-0 z-30 h-12 lg:h-16 landscape-compact-header bg-white/95 backdrop-blur-md border-b border-[#DCE4E1] no-print">
          <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-6">
            {/* Zona 1: Marca em linha única */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('perfis');
              }}
              className="text-base sm:text-xl font-bold tracking-tight text-[#0F2925] whitespace-nowrap shrink-0 font-display"
            >
              Lohan Consulta
            </a>

            {/* Zona 2: Navegação Desktop em linha única */}
            <nav
              aria-label="Navegação principal"
              className="hidden lg:flex items-center gap-6 text-sm font-semibold"
            >
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                const isSos = tab.id === 'sos';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                      active
                        ? isSos
                          ? 'border-[#B83B3B] text-[#B83B3B]'
                          : 'border-[#0F2925] text-[#0F2925]'
                        : isSos
                        ? 'border-transparent text-[#9C2F2F] hover:text-[#B83B3B]'
                        : 'border-transparent text-[#4B5D59] hover:text-[#182422]'
                    }`}
                  >
                    {tab.desktopLabel}
                  </button>
                );
              })}
            </nav>

            {/* Zona 3: Conta Privada + Operador (somente dono) + Deitar tela + ação primária */}
            <div className="flex items-center gap-2 shrink-0">
              {isAppOwner && (
                <button
                  type="button"
                  onClick={() => setShowOperatorPanel(true)}
                  title="Painel do Operador: conexões ao vivo e limites"
                  className="inline-flex items-center gap-1.5 min-h-[38px] lg:min-h-[44px] px-2.5 lg:px-3.5 rounded-xl border border-[#C6A259] bg-[#FDF6E5] hover:bg-[#F7E9C8] text-[#5B3E11] text-xs lg:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#8F6118]" />
                  <span>Operador</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAccountModal(true)}
                title="Conta Privada da Família e 3 Aparelhos"
                className={`inline-flex items-center gap-1.5 min-h-[38px] lg:min-h-[44px] px-2.5 lg:px-3.5 rounded-xl border text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSignedIn
                    ? 'bg-[#EAF3F1] hover:bg-[#D8EAE5] border-[#2E6F67] text-[#0F2925]'
                    : 'bg-[#FDF8EE] hover:bg-[#F8EDD6] border-[#E7D4BA] text-[#5F4423]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#2E6F67]" />
                <span>
                  {isSignedIn
                    ? activeCloudDoc
                      ? `Conta (${activeCloudDoc.deviceCount}/${MAX_DEVICES_PER_CHILD})`
                      : 'Conta'
                    : 'Entrar'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleLandscapeMode}
                title={landscapeMode ? 'Voltar tela para vertical' : 'Deitar tela (modo horizontal)'}
                className={`inline-flex items-center gap-1.5 min-h-[38px] lg:min-h-[44px] px-2.5 lg:px-3.5 rounded-xl border text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  landscapeMode
                    ? 'bg-[#EAF3F1] border-[#2E6F67] text-[#0F2925]'
                    : 'bg-[#F4F6F5] hover:bg-[#E7EEEC] border-[#DCE4E1] text-[#182422]'
                }`}
              >
                <RotateCw className="w-4 h-4 shrink-0 text-[#2E6F67]" />
                <span className="hidden sm:inline">{landscapeMode ? 'Em pé' : 'Deitar app'}</span>
              </button>

              {showInstallInHeader ? (
                <PWAInstallButton compact />
              ) : (
                <button
                  type="button"
                  onClick={openTVMirrorDirectly}
                  className="inline-flex items-center gap-2 min-h-[38px] lg:min-h-[44px] px-3 lg:px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Tv className="w-4 h-4 shrink-0 text-[#F4C983]" />
                  <span>Espelhar TV</span>
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Conteúdo Principal */}
      <main
        id="top"
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 ${
          isFullscreenTV ? 'py-4' : 'py-6 sm:py-8 pb-24 lg:pb-12'
        }`}
      >
        {!isFullscreenTV && deviceLimitNotice && (
          <div className="mb-5 p-4 rounded-2xl bg-[#FDF6E8] border border-[#E7C98F] text-xs sm:text-sm text-[#5F3C07] flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9B6523]" />
              <span>{deviceLimitNotice}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAccountModal(true)}
                className="min-h-[36px] px-3.5 rounded-xl bg-[#0F2925] text-white text-xs font-bold cursor-pointer"
              >
                Gerenciar 3 Aparelhos
              </button>
              <button
                type="button"
                onClick={dismissDeviceLimitNotice}
                className="min-h-[36px] px-3 rounded-xl border border-[#D8B67A] text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        )}

        {!isFullscreenTV && activeTab !== 'perfis' && activeTab !== 'tv' && (
          <div className="mb-6 rounded-2xl bg-[#0F2925] text-white px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div className="text-sm">
              <span className="font-bold text-[#F4C983]">Consulta ao Vivo com a Equipe:</span>{' '}
              <span className="text-[#D4E6E2]">
                Use a câmera do celular e o microfone, transmita na Smart TV e acompanhe a evolução em cada sessão.
              </span>
            </div>
            <button
              type="button"
              onClick={() => openAttendantWithMode('auto')}
              className="min-h-[44px] px-4 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Headphones className="w-4 h-4 shrink-0" />
              <span>Consulta ao Vivo (Câmera + TV)</span>
            </button>
          </div>
        )}

        {activeTab === 'perfis' && (
          <div className="space-y-6">
            <CommunityOptimismCard
              attribution={donationAttribution}
              publicConfig={appPublicConfig}
              isAppOwner={isAppOwner}
              onSaveOwnerConfig={handleSaveOwnerConfig}
              onOpenShareDonate={() => setShowLinkModal(true)}
              onOpenAntiScamInfo={() => setShowAntiScamModal(true)}
            />
            <ProfilesTab
              profiles={displayedProfiles}
              activeProfile={activeProfile}
              caregiverName={caregiverName}
              trails={activeTrails}
              analyses={activeAnalyses}
              crisisLogs={activeCrisisLogs}
              cloudStatus={{
                signedIn: isSignedIn,
                userLabel: user?.displayName || user?.email || undefined,
                deviceCount: activeCloudDoc?.deviceCount ?? activeChildDevices.length,
                maxDevices: MAX_DEVICES_PER_CHILD,
                inviteCode: activeCloudDoc?.inviteCode,
                memberCount: activeChildMembers.length,
                onOpenAccountModal: () => setShowAccountModal(true),
              }}
              onSelectProfile={handleSelectProfile}
              onSaveProfile={handleSaveProfile}
              onDeleteProfile={handleDeleteProfile}
              onDeleteTrail={handleDeleteTrail}
              onDeleteAnalysis={handleDeleteAnalysis}
              onDeleteCrisisLog={handleDeleteCrisisLog}
              onOpenAppLink={() => setShowLinkModal(true)}
              onOpenAttendant={openAttendantWithMode}
              onOpenTutorialVideo={openTutorialVideo}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          </div>
        )}

        {activeTab === 'trilha' && (
          <DailyTrailTab
            activeProfile={activeProfile}
            caregiverName={caregiverName}
            trails={activeTrails}
            onSaveTrail={handleSaveTrail}
            onToggleTrailStep={handleToggleTrailStep}
            onDeleteTrail={handleDeleteTrail}
            onOpenTutorialVideo={openTutorialVideo}
            onGoToProfiles={() => setActiveTab('perfis')}
          />
        )}

        {activeTab === 'camera' && (
          <MediaAnalysisTab
            activeProfile={activeProfile}
            analyses={activeAnalyses}
            onSaveAnalysis={handleSaveAnalysis}
            onDeleteAnalysis={handleDeleteAnalysis}
            onOpenTutorialVideo={openTutorialVideo}
          />
        )}

        {activeTab === 'tv' && (
          <TVModeTab
            activeProfile={activeProfile}
            routine={activeRoutine}
            onUpdateRoutine={handleUpdateRoutine}
            adaptation={activeAdaptation}
            onSaveAdaptation={handleSaveTVAdaptation}
            isFullscreenTV={isFullscreenTV}
            onSetFullscreenTV={setIsFullscreenTV}
            onEnterTVReceiver={(code) => setTvReceiverRoom(code)}
            onOpenAttendant={() => openAttendantWithMode('auto')}
            suppressSync={showAttendantModal}
            onOpenTutorialVideo={(ch) =>
              openTutorialVideo((ch as TutorialChapterId) || 'tv')
            }
            onRegisterCloudTVDevice={
              isSignedIn && activeProfile
                ? (tvName, systemName) =>
                    registerCustomDevice(activeProfile.id, tvName, 'tv', systemName)
                : undefined
            }
          />
        )}

        {activeTab === 'sos' && (
          <SosAndReportTab
            activeProfile={activeProfile}
            crisisLogs={activeCrisisLogs}
            onAddCrisisLog={handleAddCrisisLog}
            onDeleteCrisisLog={handleDeleteCrisisLog}
            onOpenTutorialVideo={openTutorialVideo}
          />
        )}
      </main>

      {/* Rodapé discreto */}
      {!isFullscreenTV && (
        <footer className="border-t border-[#DCE4E1] bg-white/70 py-5 px-4 sm:px-6 mb-16 lg:mb-0 no-print">
          <div className="max-w-7xl mx-auto flex flex-col gap-3 text-xs text-[#546662]">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pb-2.5 border-b border-[#E7EEEB] text-center sm:text-left">
              <p className="font-semibold text-[#182422]">
                App 100% Gratuito (Doação Solidária — Proibida a venda) · Proprietário deste app:{' '}
                <strong className="text-[#0F2925]">{appPublicConfig.ownerDisplayName}</strong> · Doador(a):{' '}
                <strong className="text-[#0F2925]">{footerDonorFmt.displayLabel}</strong>
              </p>
              <button
                type="button"
                onClick={() => setShowAntiScamModal(true)}
                className="font-bold text-[#9E2B2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver Aviso Contra Golpes
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <p>
                Lohan Consulta — Guia educativo familiar (TO · Psicologia · Fono · Psiquiatria · Psicopedagogia · Nutrição). Não substitui acompanhamento médico presencial.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 shrink-0">
                <button
                  type="button"
                  onClick={() => openTutorialVideo('perfis')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0F2925] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5 text-[#2E6F67]" />
                  <span>Vídeo Explicativo de Uso</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAttendantWithMode('auto')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#2E6F67] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>Atendente por Voz</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLinkModal(true)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0F2925] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Doar / Copiar link do app</span>
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Barra Inferior Mobile (Thumb Zone <= 15% altura total combinada) */}
      {!isFullscreenTV && (
        <nav
          aria-label="Menu inferior"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 landscape-compact-nav bg-white/95 backdrop-blur-md border-t border-[#DCE4E1] grid grid-cols-5 items-center no-print"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const isSos = tab.id === 'sos';
            const Icon = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] h-full flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                  active
                    ? isSos
                      ? 'text-[#B83B3B] font-bold'
                      : 'text-[#0F2925] font-bold'
                    : isSos
                    ? 'text-[#9C2F2F]'
                    : 'text-[#546662]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {tab.mobileLabel}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      <ActiveAudioDock />

      <VoiceAttendantModal
        open={showAttendantModal}
        onClose={() => setShowAttendantModal(false)}
        activeProfile={activeProfile}
        allProfiles={displayedProfiles}
        onSwitchChildProfile={handleSelectProfile}
        caregiverName={caregiverName}
        onUpdateCaregiverName={onUpdateCaregiverName}
        initialSpecialist={attendantInitialSpecialist}
        messages={activeAttendantMessages}
        crisisLogs={
          activeProfile ? activeCrisisLogs.filter((l) => l.childId === activeProfile.id) : []
        }
        mediaAnalyses={activeAnalyses}
        onAddMessages={handleAddAttendantMessages}
        onMarkMessageCalm={handleMarkAttendantCalm}
        onClearHistory={handleClearAttendantHistory}
      />

      {isAppOwner && (
        <OperatorControlPanel
          open={showOperatorPanel}
          onClose={() => setShowOperatorPanel(false)}
          user={user}
        />
      )}

      {sessionGuard.blocked && !isAppOwner && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0B1F1C]/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#DCE4E1] shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#FDF4E2] border border-[#E7C98F] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-[#9B6523]" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F2925] font-display">
                  {sessionGuard.reason === 'residence_limit'
                    ? 'Limite de aparelhos na residência'
                    : sessionGuard.reason === 'user_device_limit'
                    ? 'Limite de 3 aparelhos atingido'
                    : sessionGuard.reason === 'paused_by_operator'
                    ? 'Novas conexões em pausa'
                    : sessionGuard.reason === 'operator_disconnected'
                    ? 'Sessão encerrada pelo operador'
                    : 'Servidor com capacidade máxima'}
                </h2>
                <p className="text-sm text-[#4B5D59] mt-1 leading-relaxed">
                  {sessionGuard.message}
                </p>
                {sessionGuard.activeDeviceLabel && (
                  <p className="text-xs text-[#6B7E7A] mt-2">
                    Aparelho ativo agora: <strong>{sessionGuard.activeDeviceLabel}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              {(sessionGuard.reason === 'residence_limit' ||
                sessionGuard.reason === 'user_device_limit' ||
                sessionGuard.reason === 'operator_disconnected') && (
                <button
                  type="button"
                  disabled={sessionGuard.takeoverBusy}
                  onClick={() => void sessionGuard.takeoverHere()}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {sessionGuard.takeoverBusy ? 'Conectando...' : 'Usar neste aparelho'}
                </button>
              )}
              <button
                type="button"
                disabled={sessionGuard.takeoverBusy}
                onClick={() => void sessionGuard.retryNow()}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#DCE4E1] bg-[#F4F6F5] hover:bg-[#E7EEEC] disabled:opacity-60 text-[#182422] text-sm font-semibold cursor-pointer transition-colors"
              >
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      )}

      <FamilyAccountModal
        open={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        localGuestProfiles={profiles}
        onImportLocalProfiles={handleImportLocalProfiles}
        ownerName={appPublicConfig.ownerDisplayName}
        defaultDonorName={defaultDonorName}
      />
      <AppLinkModal
        open={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        ownerName={appPublicConfig.ownerDisplayName}
        defaultDonorName={defaultDonorName}
      />
      <AntiScamWelcomeModal
        open={showAntiScamModal}
        attribution={donationAttribution}
        publicConfig={appPublicConfig}
        onAcknowledge={handleAcknowledgeAntiScam}
      />
      <VideoTutorialModal
        open={showTutorialModal}
        initialChapter={tutorialChapter}
        onClose={() => setShowTutorialModal(false)}
      />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  const [caregiverName, setCaregiverName] = useState<string>(() => loadCaregiverName());

  useEffect(() => {
    saveCaregiverName(caregiverName);
  }, [caregiverName]);

  return (
    <ErrorBoundary>
      <AppOrientationProvider>
        <VoicePlayerProvider>
          <FamilyAccountProvider caregiverName={caregiverName}>
            <AppContent
              caregiverName={caregiverName}
              onUpdateCaregiverName={setCaregiverName}
            />
          </FamilyAccountProvider>
        </VoicePlayerProvider>
      </AppOrientationProvider>
    </ErrorBoundary>
  );
}
