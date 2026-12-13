import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Mic,
  MicOff,
  Square,
  Send,
  X,
  RefreshCw,
  AlertCircle,
  Volume2,
  Trash2,
  Sparkles,
  UserCheck,
  Pencil,
  CornerDownRight,
  ArrowRightLeft,
  HeartHandshake,
  Lock,
  Camera,
  CameraOff,
  SwitchCamera,
  Tv,
  CheckCircle2,
  RotateCcw,
  FileText,
  Printer,
  Copy,
  Check,
  ChevronLeft,
  RotateCw,
  ScanFace,
  AlertTriangle,
  Wind,
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  ClipboardList,
  Gift,
  KeyRound,
  MessageCircle,
} from 'lucide-react';
import type {
  AttendantMessage,
  CalmStatus,
  CaregiverExerciseGuide,
  ChildProfile,
  ClinicalToolType,
  CrisisLogEntry,
  DetailedConsultationReport,
  InteractiveObjectShowcase,
  MediaAnalysisResult,
  PatientVisualMatch,
  ProgressEvaluation,
  ProgressTrend,
  SpecialistVoiceKey,
  TVConsultationState,
} from '../types';
import { useVoicePlayer } from '../contexts/VoicePlayerContext';
import { useAppOrientation } from '../contexts/AppOrientationContext';
import { AudioExplainButton } from './AudioExplainButton';
import { SpecialistAvatar } from './SpecialistAvatar';
import { ConsultationMedicalReportView } from './ConsultationMedicalReportView';
import { DEFAULT_TV_ROOM, useTVCast } from '../hooks/useTVCast';
import {
  loadSavedPhoneRoomCode,
  loadSavedPhoneSender,
  normalizeTVRoomCode,
  savePhoneRoomCode,
} from '../utils/tvDevice';
import {
  SPECIALIST_CATALOG,
  getRecommendedSpecialistForProfile,
} from '../utils/specialistRouting';
import {
  listRegisteredChildFaceReferences,
  loadChildReferencePhoto,
} from '../utils/childReferencePhotos';
import {
  CLINICAL_FONO_CUES,
  CLINICAL_HOME_EXERCISES,
  SENSORY_THERMOMETER_LEVELS,
  buildObjectShowcaseCard,
  extractChildFavoriteObjects,
} from '../utils/clinicalObjects';

export type AttendantSelectionMode = 'auto' | SpecialistVoiceKey;

const MANUAL_SPECIALISTS: SpecialistVoiceKey[] = [
  'atendente',
  'to',
  'psico',
  'fono',
  'nutri',
  'pedagoga',
  'psiquiatra',
];

const QUICK_DOUBTS: { text: string; hint: string }[] = [
  {
    text: 'Ele está muito agitado, tapando os ouvidos e gritando. O que eu faço agora?',
    hint: 'Chama automaticamente o especialista ideal',
  },
  {
    text: 'Ele ainda não fala. Como posso ajudar ele a pedir água ou brinquedo em casa?',
    hint: 'Triagem automática para comunicação',
  },
  {
    text: 'Ele só aceita comer as mesmas coisas e recusa texturas novas. Como agir?',
    hint: 'Triagem automática alimentar',
  },
  {
    text: 'O sono dele está muito agitado e ele acorda chorando. O que observar?',
    hint: 'Triagem automática clínica/sono',
  },
];

function getCalmStatusText(status?: CalmStatus): {
  label: string;
  toneClass: string;
  boxClass: string;
} {
  if (status === 'calmo') {
    return {
      label: 'Totalmente calmo e regulado',
      toneClass: 'text-[#185B46]',
      boxClass: 'bg-[#ECF7F2] border-[#B6DFCD]',
    };
  }
  if (status === 'agitado') {
    return {
      label: 'Ainda agitado · Recomendado repetir sessão',
      toneClass: 'text-[#8E2A2A]',
      boxClass: 'bg-[#FDF2F2] border-[#E7BABA]',
    };
  }
  return {
    label: 'Em regulação · Acalmando aos poucos',
    toneClass: 'text-[#7C4E18]',
    boxClass: 'bg-[#FDF7EB] border-[#E7CFA2]',
  };
}

interface VoiceAttendantModalProps {
  open: boolean;
  onClose: () => void;
  activeProfile: ChildProfile | null;
  allProfiles?: ChildProfile[];
  onSwitchChildProfile?: (childId: string) => void;
  caregiverName: string;
  onUpdateCaregiverName: (name: string) => void;
  initialSpecialist?: AttendantSelectionMode;
  messages: AttendantMessage[];
  crisisLogs?: CrisisLogEntry[];
  mediaAnalyses?: MediaAnalysisResult[];
  onAddMessages: (userMsg: AttendantMessage, assistantMsg: AttendantMessage) => void;
  onMarkMessageCalm?: (messageId: string) => void;
  onClearHistory: () => void;
}

export const VoiceAttendantModal: React.FC<VoiceAttendantModalProps> = ({
  open,
  onClose,
  activeProfile,
  allProfiles = [],
  onSwitchChildProfile,
  caregiverName,
  onUpdateCaregiverName,
  initialSpecialist = 'auto',
  messages,
  crisisLogs = [],
  mediaAnalyses = [],
  onAddMessages,
  onMarkMessageCalm,
  onClearHistory,
}) => {
  const [selectedMode, setSelectedMode] =
    useState<AttendantSelectionMode>(initialSpecialist);
  const [allowAutoHandoff, setAllowAutoHandoff] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [nameDraft, setNameDraft] = useState(caregiverName);
  const [editingCaregiverName, setEditingCaregiverName] = useState(false);

  // Gravação de áudio
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');

  // Câmera ao vivo do celular + escuta automática sem apertar nada
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [handsFreeListening, setHandsFreeListening] = useState(true);
  const [handsFreeStatus, setHandsFreeStatus] = useState<
    'idle' | 'listening' | 'paused_speaking' | 'sending' | 'unsupported'
  >('idle');
  const [handsFreeDraft, setHandsFreeDraft] = useState('');

  // Transmissão ao vivo para TV + ciclo de repetição
  const [castToTV, setCastToTV] = useState(true);
  const [sessionCycle, setSessionCycle] = useState(1);
  const [autoRepeatUntilCalm, setAutoRepeatUntilCalm] = useState(false);
  const [repeatCountdown, setRepeatCountdown] = useState<number | null>(null);
  const [concludedIds, setConcludedIds] = useState<Record<string, boolean>>({});

  // Relatório detalhado opcional para apresentar ao médico
  const [showReportBuilder, setShowReportBuilder] = useState(false);
  const [caregiverExtraNotes, setCaregiverExtraNotes] = useState('');
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [consultationReport, setConsultationReport] =
    useState<DetailedConsultationReport | null>(null);
  const [viewReportPreview, setViewReportPreview] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ferramentas clínicas reais na consulta ao vivo (objetos favoritos, respiração, termômetro, fono, exercícios)
  const [activeClinicalTool, setActiveClinicalTool] = useState<ClinicalToolType | undefined>(
    undefined
  );
  const [activeShownObject, setActiveShownObject] = useState<InteractiveObjectShowcase | null>(
    null
  );
  const [activeSensoryLevel, setActiveSensoryLevel] = useState<1 | 2 | 3 | 4 | 5 | undefined>(
    undefined
  );
  const [breathingActive, setBreathingActive] = useState(false);
  const [activeFonoCue, setActiveFonoCue] = useState<{
    title: string;
    gesture: string;
    instruction: string;
  } | null>(null);
  const [activeCaregiverExercise, setActiveCaregiverExercise] =
    useState<CaregiverExerciseGuide | null>(null);
  const [openToolDrawer, setOpenToolDrawer] = useState<
    'none' | 'objetos' | 'termometro' | 'fono' | 'exercicios'
  >('none');
  const [editingTvCode, setEditingTvCode] = useState(false);
  const [tvCodeDraft, setTvCodeDraft] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const liveTranscriptRef = useRef<string>('');
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);
  const maxMicRmsRef = useRef<number>(0);
  const recStartedAtRef = useRef<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevCameraFrameRef = useRef<string | undefined>(undefined);
  const handsFreeRecRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);
  const handsFreeSilenceTimerRef = useRef<number | null>(null);
  const handsFreeRestartTimerRef = useRef<number | null>(null);
  const handsFreeTranscriptRef = useRef<string>('');

  const {
    playExplanation,
    status: playerStatus,
    activeId,
    activeSpecialist,
  } = useVoicePlayer();

  const { landscapeMode, toggleLandscapeMode } = useAppOrientation();

  const [phoneRoomCode, setPhoneRoomCode] = useState<string>(() =>
    loadSavedPhoneRoomCode()
  );

  useEffect(() => {
    if (open) {
      setPhoneRoomCode(loadSavedPhoneRoomCode());
    }
  }, [open]);

  const {
    connected: tvSocketConnected,
    tvCount,
    sendStateToTV,
    sendSpeakToTV,
    sendCameraFrameToTV,
    registerPhoneDevice,
    discoverNearbyTV,
  } = useTVCast({
    roomCode: phoneRoomCode || DEFAULT_TV_ROOM,
    role: 'phone',
    enabled: open,
  });

  // Auto-descobre Smart TV aberta no mesmo Wi-Fi para evitar erro de código diferente
  useEffect(() => {
    if (!open || tvCount > 0) return;
    let cancelled = false;
    const checkNearby = async () => {
      const found = await discoverNearbyTV();
      if (cancelled || !found?.found || !found.roomCode) return;
      const normalized = normalizeTVRoomCode(found.roomCode);
      if (normalized && normalized !== phoneRoomCode) {
        savePhoneRoomCode(normalized);
        setPhoneRoomCode(normalized);
      }
    };
    void checkNearby();
    const id = window.setInterval(checkNearby, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [open, tvCount, phoneRoomCode, discoverNearbyTV]);

  useEffect(() => {
    if (!open || !tvSocketConnected) return;
    const savedPhone = loadSavedPhoneSender();
    void registerPhoneDevice({
      brand: savedPhone?.brand || 'Celular',
      modelLabel: savedPhone?.modelLabel || 'Celular conectado',
    });
  }, [open, tvSocketConnected, registerPhoneDevice]);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (facing: 'environment' | 'user' = cameraFacing) => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Câmera não disponível neste aparelho.');
        return;
      }
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 960 },
            height: { ideal: 540 },
          },
          audio: false,
        });
        cameraStreamRef.current = stream;
        setCameraActive(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraActive(false);
        setCameraError(
          'Permita o acesso à câmera nas configurações do navegador para o especialista observar ao vivo.'
        );
      }
    },
    [cameraFacing]
  );

  // Garante que o <video> receba a stream sempre que montar
  useEffect(() => {
    if (cameraActive && videoRef.current && cameraStreamRef.current) {
      if (videoRef.current.srcObject !== cameraStreamRef.current) {
        videoRef.current.srcObject = cameraStreamRef.current;
        void videoRef.current.play().catch(() => {});
      }
    }
  }, [cameraActive]);

  // Captura periódica de quadro anterior (~4s) para o especialista comparar evolução comportamental em tempo real
  useEffect(() => {
    if (!open || !cameraActive) {
      prevCameraFrameRef.current = undefined;
      return;
    }
    const grabBaseline = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) return;
      try {
        const scale = Math.min(1, 640 / video.videoWidth);
        const w = Math.max(1, Math.round(video.videoWidth * scale));
        const h = Math.max(1, Math.round(video.videoHeight * scale));
        const canvas = captureCanvasRef.current || document.createElement('canvas');
        captureCanvasRef.current = canvas;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, w, h);
        prevCameraFrameRef.current = canvas.toDataURL('image/jpeg', 0.74);
      } catch {
        // Ignora erro pontual de frame
      }
    };
    const firstId = window.setTimeout(grabBaseline, 1800);
    const intervalId = window.setInterval(grabBaseline, 4200);
    return () => {
      window.clearTimeout(firstId);
      window.clearInterval(intervalId);
    };
  }, [open, cameraActive]);

  const captureCameraFrame = useCallback(
    (maxWidth = 640, quality = 0.78): string | undefined => {
      const video = videoRef.current;
      if (!cameraActive || !video || video.readyState < 2 || !video.videoWidth) {
        return undefined;
      }
      let canvas = captureCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        captureCanvasRef.current = canvas;
      }
      const scale = Math.min(1, maxWidth / video.videoWidth);
      const w = Math.max(160, Math.round(video.videoWidth * scale));
      const h = Math.max(90, Math.round(video.videoHeight * scale));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(video, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', quality);
    },
    [cameraActive]
  );

  useEffect(() => {
    setNameDraft(caregiverName);
  }, [caregiverName]);

  useEffect(() => {
    if (!open) {
      setEditingCaregiverName(false);
      setHandoffNotice(null);
      setRepeatCountdown(null);
      setViewReportPreview(false);
      stopCamera();
      return;
    }
    setSelectedMode(initialSpecialist);
    setAllowAutoHandoff(true);
    setCastToTV(true);
  }, [open, initialSpecialist, stopCamera]);

  // Limpa relatório em tela ao trocar de criança cadastrada
  useEffect(() => {
    setConsultationReport(null);
    setViewReportPreview(false);
    setShowReportBuilder(false);
    setCaregiverExtraNotes('');
    setReportError(null);
  }, [activeProfile?.id]);

  // Ativa modo de impressão multipágina limpa apenas quando a prévia do relatório médico está aberta
  useEffect(() => {
    const activePrint = Boolean(open && consultationReport && viewReportPreview);
    document.body.classList.toggle('printing-consultation-report', activePrint);
    return () => {
      document.body.classList.remove('printing-consultation-report');
    };
  }, [open, consultationReport, viewReportPreview]);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length, liveTranscript]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (micRafRef.current !== null) {
        window.cancelAnimationFrame(micRafRef.current);
        micRafRef.current = null;
      }
      if (micAudioCtxRef.current) {
        void micAudioCtxRef.current.close().catch(() => {});
        micAudioCtxRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [stopCamera]);

  const lastAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant');

  const recommendedForProfile = activeProfile
    ? getRecommendedSpecialistForProfile(activeProfile)
    : null;

  const stageSpecialist: SpecialistVoiceKey =
    playerStatus === 'playing' &&
    (activeId?.startsWith('att_') || activeId?.startsWith('attendant_'))
      ? activeSpecialist
      : selectedMode !== 'auto'
      ? selectedMode
      : lastAssistantMsg?.specialistKey ||
        recommendedForProfile?.specialistKey ||
        'atendente';

  const stageInfo = SPECIALIST_CATALOG[stageSpecialist] || SPECIALIST_CATALOG.atendente;
  const isStageSpeaking =
    playerStatus === 'playing' && activeSpecialist === stageSpecialist;

  const buildTVConsultationState = useCallback(
    (
      override?: Partial<TVConsultationState> & { previewUrl?: string }
    ): TVConsultationState => {
      const msgCalm: CalmStatus = lastAssistantMsg
        ? concludedIds[lastAssistantMsg.id]
          ? 'calmo'
          : lastAssistantMsg.calmStatus || 'em_regulacao'
        : 'em_regulacao';
      const preview =
        override?.previewUrl ?? (cameraActive ? captureCameraFrame(320, 0.52) : undefined);

      return {
        active: true,
        specialistKey: override?.specialistKey || stageSpecialist,
        specialistLabel: override?.specialistLabel || stageInfo.label,
        childName: activeProfile?.name || '',
        caregiverName: caregiverName || '',
        patientSpeech:
          override?.patientSpeech ??
          lastAssistantMsg?.patientSpeech ??
          (activeProfile
            ? `Oi ${activeProfile.name}, estou aqui com você! Olhe para a tela e respire devagar comigo.`
            : 'Oi! Estou aqui com você para ajudar com calma.'),
        caregiverGuidance:
          override?.caregiverGuidance ??
          lastAssistantMsg?.caregiverGuidance ??
          'Ligue a câmera ou fale no microfone para o especialista avaliar e acompanhar a evolução junto com você.',
        interactionCue:
          override?.interactionCue ??
          lastAssistantMsg?.interactionCue ??
          `Olhe para ${stageInfo.humanName} e respire devagar`,
        calmStatus: override?.calmStatus || msgCalm,
        evaluationSummary:
          override?.evaluationSummary ??
          lastAssistantMsg?.evaluationSummary ??
          'Consulta ao vivo pronta para avaliar e apoiar.',
        comparisonWithPrevious:
          override?.comparisonWithPrevious ??
          lastAssistantMsg?.comparisonWithPrevious ??
          '',
        patientVisualMatch:
          override?.patientVisualMatch ?? lastAssistantMsg?.patientVisualMatch,
        visualIdentitySummary:
          override?.visualIdentitySummary ??
          lastAssistantMsg?.visualIdentitySummary ??
          '',
        matchedChildName:
          override?.matchedChildName ?? lastAssistantMsg?.matchedChildName ?? '',
        sessionCycle: override?.sessionCycle ?? lastAssistantMsg?.sessionCycle ?? sessionCycle,
        needsRepeatSession:
          override?.needsRepeatSession ??
          (lastAssistantMsg
            ? concludedIds[lastAssistantMsg.id]
              ? false
              : Boolean(lastAssistantMsg.needsRepeatSession)
            : false),
        didSwitchSpecialist:
          override?.didSwitchSpecialist ?? Boolean(lastAssistantMsg?.didSwitchSpecialist),
        handoffNote: override?.handoffNote,
        cameraActive: override?.cameraActive ?? cameraActive,
        cameraPreviewDataUrl: preview,
        cameraFrameTs: preview ? Date.now() : undefined,
        activeClinicalTool: override?.activeClinicalTool ?? activeClinicalTool,
        shownObject:
          override?.shownObject !== undefined
            ? override.shownObject
            : activeShownObject || lastAssistantMsg?.shownObject || null,
        progressEvaluation:
          override?.progressEvaluation !== undefined
            ? override.progressEvaluation
            : lastAssistantMsg?.progressEvaluation || null,
        caregiverExercise:
          override?.caregiverExercise !== undefined
            ? override.caregiverExercise
            : activeCaregiverExercise || lastAssistantMsg?.caregiverExercise || null,
        sensoryLevel:
          override?.sensoryLevel !== undefined ? override.sensoryLevel : activeSensoryLevel,
        breathingActive:
          override?.breathingActive !== undefined ? override.breathingActive : breathingActive,
        fonoCue: override?.fonoCue !== undefined ? override.fonoCue : activeFonoCue,
        updatedAt: Date.now(),
      };
    },
    [
      activeCaregiverExercise,
      activeClinicalTool,
      activeFonoCue,
      activeProfile,
      activeSensoryLevel,
      activeShownObject,
      breathingActive,
      cameraActive,
      captureCameraFrame,
      caregiverName,
      concludedIds,
      lastAssistantMsg,
      sessionCycle,
      stageInfo.humanName,
      stageInfo.label,
      stageSpecialist,
    ]
  );

  // Sincroniza estado completo da consulta na Smart TV
  useEffect(() => {
    if (!open || !castToTV) return;
    const syncOnce = () => {
      void sendStateToTV({
        childName: activeProfile?.name || '',
        tvSection: 'consulta',
        consultation: buildTVConsultationState(),
      });
    };
    syncOnce();

    if (!cameraActive) return;
    const id = window.setInterval(syncOnce, 3000);
    return () => window.clearInterval(id);
  }, [
    open,
    castToTV,
    cameraActive,
    activeProfile?.name,
    buildTVConsultationState,
    sendStateToTV,
  ]);

  // Transmissão contínua de vídeo da câmera ao vivo para a Smart TV (~2.5 quadros/s com fallback HTTP automático)
  useEffect(() => {
    if (!open || !castToTV || !cameraActive) return;
    const pushFrame = () => {
      const frame = captureCameraFrame(400, 0.58);
      if (frame) {
        sendCameraFrameToTV(frame);
      }
    };
    const firstId = window.setTimeout(pushFrame, 180);
    const id = window.setInterval(pushFrame, 380);
    return () => {
      window.clearTimeout(firstId);
      window.clearInterval(id);
    };
  }, [open, castToTV, cameraActive, captureCameraFrame, sendCameraFrameToTV]);

  const stopMicMonitor = () => {
    if (micRafRef.current !== null) {
      window.cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micAudioCtxRef.current) {
      void micAudioCtxRef.current.close().catch(() => {});
      micAudioCtxRef.current = null;
    }
    setMicLevel(0);
  };

  const stopTracks = () => {
    stopMicMonitor();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Falha ao ler gravação.'));
      reader.readAsDataURL(blob);
    });

  const handleSaveCaregiverName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (!cleaned) return;
    onUpdateCaregiverName(cleaned);
    setEditingCaregiverName(false);

    const welcomeReply = activeProfile
      ? `Prazer falar com você, ${cleaned}! Já anotei seu nome. Estou aqui com nossa equipe pronta para ajudar você e ${activeProfile.name}. Pode ligar a câmera, apertar o microfone ou escrever sua dúvida agora!`
      : `Prazer falar com você, ${cleaned}! Já anotei seu nome. Pode ligar a câmera ou apertar o microfone agora!`;

    void playExplanation({
      id: `attendant_named_welcome_${Date.now()}`,
      text: welcomeReply,
      specialistKey: 'atendente',
      label: SPECIALIST_CATALOG.atendente.label,
    });
  };

  const sendToAttendant = useCallback(
    async (params: {
      question?: string;
      audioBlob?: Blob;
      modeOverride?: AttendantSelectionMode;
      isRepeat?: boolean;
      forceCameraSnapshot?: boolean;
      isHandsFree?: boolean;
    }) => {
      const modeToSend = params.modeOverride ?? selectedMode;
      const autoHandoffForRequest = modeToSend === 'auto' ? true : allowAutoHandoff;
      const nextCycle = params.isRepeat ? sessionCycle + 1 : sessionCycle;

      setRepeatCountdown(null);
      setIsThinking(true);
      setError(null);

      try {
        let audioData: string | undefined;
        let audioMimeType: string | undefined;
        if (params.audioBlob) {
          audioData = await blobToBase64(params.audioBlob);
          audioMimeType = params.audioBlob.type || 'audio/webm';
        }

        const capturedCameraImage = cameraActive
          ? captureCameraFrame(800, 0.84)
          : undefined;
        const previousCameraImage =
          cameraActive && prevCameraFrameRef.current && prevCameraFrameRef.current !== capturedCameraImage
            ? prevCameraFrameRef.current
            : undefined;
        const tvPreviewThumb = cameraActive
          ? captureCameraFrame(360, 0.62)
          : undefined;

        const previousEvaluations = messages
          .filter((m) => m.role === 'assistant')
          .slice(-5)
          .map((m) => ({
            createdAt: m.createdAt,
            specialistLabel: m.specialistLabel,
            calmStatus: concludedIds[m.id] ? 'calmo' : m.calmStatus,
            evaluationSummary: m.evaluationSummary || m.spokenExplanation,
            questionText: m.questionText,
          }));

        const activeChildFaceRef = capturedCameraImage
          ? loadChildReferencePhoto(activeProfile?.id) || undefined
          : undefined;
        const registeredFacesList = capturedCameraImage
          ? listRegisteredChildFaceReferences(
              allProfiles.length > 0
                ? allProfiles
                : activeProfile
                ? [activeProfile]
                : []
            )
          : [];

        const response = await fetch('/api/ai/attendant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: activeProfile,
            specialistKey: modeToSend,
            currentSpecialistKey: stageSpecialist,
            allowAutoHandoff: autoHandoffForRequest,
            questionText:
              params.question ||
              (params.isRepeat
                ? `Repetir sessão (ciclo #${nextCycle}): o paciente ainda não está totalmente calmo. Observe atentamente cada comportamento e ajude a acalmar.`
                : params.forceCameraSnapshot
                ? 'Observar o máximo de comportamento do paciente agora pela câmera ao vivo e comparar com os momentos anteriores.'
                : ''),
            audioData,
            audioMimeType,
            imageData: capturedCameraImage,
            previousImageData: previousCameraImage,
            imageMimeType: capturedCameraImage ? 'image/jpeg' : undefined,
            childReferencePhoto: activeChildFaceRef,
            registeredChildrenFaces: registeredFacesList,
            isHandsFree: Boolean(params.isHandsFree),
            sessionCycle: nextCycle,
            isRepeatSession: Boolean(params.isRepeat),
            previousEvaluations,
            caregiverName,
            history: messages.slice(-4).map((m) => ({
              role: m.role,
              specialistKey: m.specialistKey,
              specialistLabel: m.specialistLabel,
              questionText: m.questionText,
              spokenExplanation: m.spokenExplanation,
            })),
          }),
        });
        if (capturedCameraImage) {
          prevCameraFrameRef.current = capturedCameraImage;
        }

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Não foi possível responder agora.');
        }

        if (
          typeof data.detectedCaregiverName === 'string' &&
          data.detectedCaregiverName.trim()
        ) {
          onUpdateCaregiverName(data.detectedCaregiverName.trim());
        }

        const routedKey: SpecialistVoiceKey =
          (data.routedSpecialistKey as SpecialistVoiceKey) ||
          (data.specialistKey as SpecialistVoiceKey) ||
          (modeToSend === 'auto' ? 'atendente' : modeToSend);

        const resolvedInfo =
          SPECIALIST_CATALOG[routedKey] || SPECIALIST_CATALOG.atendente;
        const didSwitch = Boolean(data.didSwitchSpecialist) && routedKey !== stageSpecialist;
        const previousLabel =
          typeof data.previousSpecialistLabel === 'string'
            ? data.previousSpecialistLabel
            : '';
        const calmStatus: CalmStatus =
          data.calmStatus === 'calmo' ||
          data.calmStatus === 'agitado' ||
          data.calmStatus === 'em_regulacao'
            ? data.calmStatus
            : 'em_regulacao';
        const needsRepeat = calmStatus !== 'calmo' && Boolean(data.needsRepeatSession);
        const now = new Date().toISOString();

        const userMsg: AttendantMessage = {
          id: `u_${Date.now()}`,
          role: 'user',
          specialistKey: routedKey,
          specialistLabel: caregiverName || data.detectedCaregiverName || 'Você',
          questionText:
            data.understoodQuestion ||
            params.question ||
            (capturedCameraImage ? 'Avaliação pela câmera ao vivo' : 'Pergunta por áudio'),
          usedCamera: Boolean(capturedCameraImage),
          createdAt: now,
        };
        const rawProg = data.progressEvaluation as Partial<ProgressEvaluation> | undefined;
        const parsedProgress: ProgressEvaluation | undefined =
          rawProg && (rawProg.headline || rawProg.careOpinion)
            ? {
                trend:
                  rawProg.trend === 'evoluindo' ||
                  rawProg.trend === 'estavel' ||
                  rawProg.trend === 'regredindo' ||
                  rawProg.trend === 'avaliacao_inicial'
                    ? (rawProg.trend as ProgressTrend)
                    : 'avaliacao_inicial',
                headline: String(rawProg.headline || '').trim(),
                careOpinion: String(rawProg.careOpinion || '').trim(),
                evidenceObserved: String(rawProg.evidenceObserved || '').trim(),
                nextAdjustment: String(rawProg.nextAdjustment || '').trim(),
              }
            : undefined;

        const rawExercise = data.caregiverExercise as Partial<CaregiverExerciseGuide> | undefined;
        const parsedExercise: CaregiverExerciseGuide | undefined =
          rawExercise && rawExercise.title && String(rawExercise.title).trim().length > 0
            ? {
                title: String(rawExercise.title).trim(),
                goal: String(rawExercise.goal || '').trim(),
                durationMinutes: Number(rawExercise.durationMinutes || 5),
                stepByStep: Array.isArray(rawExercise.stepByStep)
                  ? rawExercise.stepByStep
                      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                      .slice(0, 5)
                  : [],
                howToPraise: String(rawExercise.howToPraise || '').trim(),
                avoidMistake: String(rawExercise.avoidMistake || '').trim(),
              }
            : undefined;

        const rawObj = data.suggestedObject as
          | { name?: string; interactionPrompt?: string }
          | undefined;
        const parsedShownObject: InteractiveObjectShowcase | undefined =
          rawObj && typeof rawObj.name === 'string' && rawObj.name.trim().length > 0
            ? buildObjectShowcaseCard(
                rawObj.name.trim(),
                typeof rawObj.interactionPrompt === 'string'
                  ? rawObj.interactionPrompt.trim()
                  : undefined,
                activeProfile?.name
              )
            : undefined;

        if (parsedShownObject) {
          setActiveShownObject(parsedShownObject);
        }
        if (parsedExercise) {
          setActiveCaregiverExercise(parsedExercise);
        }

        const assistantMsgId = `a_${Date.now() + 1}`;
        const assistantMsg: AttendantMessage = {
          id: assistantMsgId,
          role: 'assistant',
          specialistKey: routedKey,
          specialistLabel: data.specialistName || resolvedInfo.label,
          routingReason: data.routingReason || '',
          handoffFromLabel: didSwitch && previousLabel ? previousLabel : undefined,
          didSwitchSpecialist: didSwitch,
          interactionCue:
            typeof data.interactionCue === 'string' ? data.interactionCue.trim() : '',
          patientSpeech:
            typeof data.patientSpeech === 'string' ? data.patientSpeech.trim() : '',
          caregiverGuidance:
            typeof data.caregiverGuidance === 'string' ? data.caregiverGuidance.trim() : '',
          calmStatus,
          evaluationSummary:
            typeof data.evaluationSummary === 'string' ? data.evaluationSummary.trim() : '',
          comparisonWithPrevious:
            typeof data.comparisonWithPrevious === 'string'
              ? data.comparisonWithPrevious.trim()
              : '',
          progressEvaluation: parsedProgress,
          caregiverExercise: parsedExercise,
          shownObject: parsedShownObject,
          patientVisualMatch:
            typeof data.patientVisualMatch === 'string'
              ? (data.patientVisualMatch as PatientVisualMatch)
              : undefined,
          visualIdentitySummary:
            typeof data.visualIdentitySummary === 'string'
              ? data.visualIdentitySummary.trim()
              : '',
          matchedChildName:
            typeof data.matchedChildName === 'string'
              ? data.matchedChildName.trim()
              : '',
          needsRepeatSession: needsRepeat,
          repeatReason:
            typeof data.repeatReason === 'string' ? data.repeatReason.trim() : '',
          sessionCycle: nextCycle,
          usedCamera: Boolean(capturedCameraImage),
          questionText: data.understoodQuestion || '',
          spokenExplanation: data.spokenExplanation,
          practicalSummarySteps: data.practicalSummarySteps || [],
          followUpSuggestions: Array.isArray(data.followUpSuggestions)
            ? data.followUpSuggestions
            : [],
          createdAt: now,
        };

        if (didSwitch && selectedMode !== 'auto') {
          setSelectedMode(routedKey);
        }

        if (calmStatus === 'calmo') {
          setSessionCycle(1);
        } else {
          setSessionCycle(nextCycle);
        }

        const prevShort = previousLabel ? previousLabel.split(' · ')[0] : 'Equipe';
        const handoffTxt = didSwitch
          ? `Troca automática: ${prevShort} passou o atendimento para ${resolvedInfo.humanName} (${resolvedInfo.area})`
          : `${resolvedInfo.humanName} está atendendo vocês ao vivo`;
        setHandoffNotice(handoffTxt);

        onAddMessages(userMsg, assistantMsg);
        setTextInput('');

        // Espelha imediatamente a consulta + avaliação + objeto favorito + exercício na Smart TV
        if (castToTV) {
          void sendStateToTV(
            {
              childName: activeProfile?.name || '',
              tvSection: 'consulta',
              consultation: buildTVConsultationState({
                specialistKey: routedKey,
                specialistLabel: assistantMsg.specialistLabel,
                patientSpeech: assistantMsg.patientSpeech || '',
                caregiverGuidance: assistantMsg.caregiverGuidance || '',
                interactionCue:
                  assistantMsg.interactionCue ||
                  `Olhe para ${resolvedInfo.humanName}`,
                calmStatus,
                evaluationSummary: assistantMsg.evaluationSummary || '',
                comparisonWithPrevious: assistantMsg.comparisonWithPrevious || '',
                progressEvaluation: parsedProgress || null,
                caregiverExercise: parsedExercise || activeCaregiverExercise || null,
                shownObject: parsedShownObject || activeShownObject || null,
                patientVisualMatch: assistantMsg.patientVisualMatch,
                visualIdentitySummary: assistantMsg.visualIdentitySummary,
                matchedChildName: assistantMsg.matchedChildName,
                sessionCycle: nextCycle,
                needsRepeatSession: needsRepeat,
                didSwitchSpecialist: didSwitch,
                handoffNote: didSwitch ? handoffTxt : undefined,
                cameraActive,
                previewUrl: tvPreviewThumb,
              }),
            },
            true
          );

          if (assistantMsg.patientSpeech || data.spokenExplanation) {
            void sendSpeakToTV(
              assistantMsgId,
              assistantMsg.patientSpeech || data.spokenExplanation,
              {
                specialistKey: routedKey,
                label: assistantMsg.specialistLabel,
              }
            );
          }
        }

        // Reproduz no celular a consulta completa (fala notável ao paciente + orientação)
        if (data.spokenExplanation) {
          void playExplanation({
            id: `att_${assistantMsgId}`,
            text: data.spokenExplanation,
            specialistKey: routedKey,
            label: assistantMsg.specialistLabel,
          });
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Erro ao conversar com a equipe.'
        );
      } finally {
        setIsThinking(false);
      }
    },
    [
      activeProfile,
      allProfiles,
      allowAutoHandoff,
      buildTVConsultationState,
      cameraActive,
      captureCameraFrame,
      caregiverName,
      castToTV,
      concludedIds,
      messages,
      onAddMessages,
      onUpdateCaregiverName,
      playExplanation,
      selectedMode,
      sendSpeakToTV,
      sendStateToTV,
      sessionCycle,
      stageSpecialist,
    ]
  );

  // Contagem regressiva opcional para repetir sessão automaticamente se paciente ainda não acalmou
  useEffect(() => {
    const latestNeedsRepeat =
      lastAssistantMsg &&
      !concludedIds[lastAssistantMsg.id] &&
      lastAssistantMsg.needsRepeatSession;

    if (
      !open ||
      !autoRepeatUntilCalm ||
      !latestNeedsRepeat ||
      isThinking ||
      isRecording ||
      playerStatus === 'playing' ||
      playerStatus === 'loading'
    ) {
      setRepeatCountdown(null);
      return;
    }

    setRepeatCountdown(10);
    const id = window.setInterval(() => {
      setRepeatCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(id);
          void sendToAttendant({ isRepeat: true });
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    open,
    autoRepeatUntilCalm,
    lastAssistantMsg,
    concludedIds,
    isThinking,
    isRecording,
    playerStatus,
    sendToAttendant,
  ]);

  // Escuta automática contínua sem apertar nada durante a consulta online pela câmera
  useEffect(() => {
    const clearHandsFreeResources = () => {
      if (handsFreeSilenceTimerRef.current !== null) {
        window.clearTimeout(handsFreeSilenceTimerRef.current);
        handsFreeSilenceTimerRef.current = null;
      }
      if (handsFreeRestartTimerRef.current !== null) {
        window.clearTimeout(handsFreeRestartTimerRef.current);
        handsFreeRestartTimerRef.current = null;
      }
      if (handsFreeRecRef.current) {
        try {
          if (handsFreeRecRef.current.abort) {
            handsFreeRecRef.current.abort();
          } else {
            handsFreeRecRef.current.stop();
          }
        } catch {
          // Ignore
        }
        handsFreeRecRef.current = null;
      }
    };

    if (!open || !cameraActive || !handsFreeListening || isRecording) {
      clearHandsFreeResources();
      setHandsFreeStatus('idle');
      setHandsFreeDraft('');
      handsFreeTranscriptRef.current = '';
      return;
    }

    if (isThinking) {
      clearHandsFreeResources();
      setHandsFreeStatus('sending');
      return;
    }

    if (playerStatus === 'playing' || playerStatus === 'loading') {
      clearHandsFreeResources();
      setHandsFreeStatus('paused_speaking');
      setHandsFreeDraft('');
      handsFreeTranscriptRef.current = '';
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult:
          | ((ev: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void)
          | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort?: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult:
          | ((ev: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void)
          | null;
        onerror: ((ev: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort?: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setHandsFreeStatus('unsupported');
      return;
    }

    let cancelled = false;

    const startListeningCycle = () => {
      if (cancelled) return;
      clearHandsFreeResources();
      handsFreeTranscriptRef.current = '';
      setHandsFreeDraft('');

      try {
        const rec = new SpeechRec();
        rec.lang = 'pt-BR';
        rec.interimResults = true;
        rec.continuous = true;

        rec.onresult = (ev) => {
          if (cancelled) return;
          let combined = '';
          for (let i = 0; i < ev.results.length; i++) {
            const part = ev.results[i]?.[0]?.transcript;
            if (part) combined += (combined ? ' ' : '') + part;
          }
          const clean = combined.trim();
          handsFreeTranscriptRef.current = clean;
          setHandsFreeDraft(clean);

          if (handsFreeSilenceTimerRef.current !== null) {
            window.clearTimeout(handsFreeSilenceTimerRef.current);
          }

          if (clean.length >= 2) {
            handsFreeSilenceTimerRef.current = window.setTimeout(() => {
              if (cancelled) return;
              const finalSpoken = handsFreeTranscriptRef.current.trim();
              if (finalSpoken.length < 2) return;
              cancelled = true;
              clearHandsFreeResources();
              setHandsFreeDraft('');
              handsFreeTranscriptRef.current = '';
              setHandsFreeStatus('sending');
              void sendToAttendant({
                question: finalSpoken,
                isHandsFree: true,
              });
            }, 1450);
          }
        };

        rec.onerror = (ev) => {
          if (cancelled) return;
          const code = ev?.error || '';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setHandsFreeListening(false);
            setHandsFreeStatus('idle');
            setError(
              'Permita o microfone no navegador para o especialista ouvir suas respostas automaticamente.'
            );
          }
        };

        rec.onend = () => {
          if (cancelled) return;
          const pendingText = handsFreeTranscriptRef.current.trim();
          if (pendingText.length >= 2) {
            cancelled = true;
            clearHandsFreeResources();
            setHandsFreeDraft('');
            handsFreeTranscriptRef.current = '';
            setHandsFreeStatus('sending');
            void sendToAttendant({
              question: pendingText,
              isHandsFree: true,
            });
            return;
          }
          handsFreeRestartTimerRef.current = window.setTimeout(() => {
            if (!cancelled) {
              startListeningCycle();
            }
          }, 550);
        };

        rec.start();
        handsFreeRecRef.current = rec;
        setHandsFreeStatus('listening');
      } catch {
        setHandsFreeStatus('unsupported');
      }
    };

    // Pausa curta (750ms) após o fim da fala do especialista para evitar eco da TV/celular
    handsFreeRestartTimerRef.current = window.setTimeout(startListeningCycle, 750);

    return () => {
      cancelled = true;
      clearHandsFreeResources();
    };
  }, [
    open,
    cameraActive,
    handsFreeListening,
    isRecording,
    isThinking,
    playerStatus,
    sendToAttendant,
  ]);

  if (!open) return null;

  const stopSpeechRecognition = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
  };

  const handleToggleVoiceQuestion = async () => {
    setError(null);
    if (isRecording) {
      stopSpeechRecognition();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'Microfone não disponível neste aparelho. Você pode ligar a câmera, digitar ou tocar numa dúvida abaixo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setIsRecording(true);
      setRecSeconds(0);
      setMicLevel(0);
      maxMicRmsRef.current = 0;
      recStartedAtRef.current = Date.now();
      setLiveTranscript('');
      liveTranscriptRef.current = '';

      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          micAudioCtxRef.current = ctx;
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          src.connect(analyser);
          const samples = new Float32Array(analyser.fftSize);
          let lastUiUpdate = 0;

          const sampleLoop = (now: number) => {
            analyser.getFloatTimeDomainData(samples);
            let sumSquares = 0;
            for (let i = 0; i < samples.length; i++) {
              sumSquares += samples[i] * samples[i];
            }
            const rms = Math.sqrt(sumSquares / samples.length);
            if (rms > maxMicRmsRef.current) {
              maxMicRmsRef.current = rms;
            }
            if (now - lastUiUpdate >= 60) {
              lastUiUpdate = now;
              setMicLevel(Math.min(1, rms * 6.5));
            }
            micRafRef.current = window.requestAnimationFrame(sampleLoop);
          };
          micRafRef.current = window.requestAnimationFrame(sampleLoop);
        }
      } catch {
        // Ignora barra visual se indisponível
      }

      try {
        const win = window as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((ev: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((ev: { results: ArrayLike<{ 0?: { transcript?: string } }> }) => void) | null;
            onerror: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        };
        const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (SpeechRec) {
          const rec = new SpeechRec();
          rec.lang = 'pt-BR';
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (ev) => {
            let combined = '';
            for (let i = 0; i < ev.results.length; i++) {
              const part = ev.results[i]?.[0]?.transcript;
              if (part) combined += (combined ? ' ' : '') + part;
            }
            const clean = combined.trim();
            liveTranscriptRef.current = clean;
            setLiveTranscript(clean);
          };
          rec.onerror = () => {};
          rec.start();
          recognitionRef.current = rec;
        }
      } catch {
        // Sem suporte a SpeechRecognition
      }

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const durationMs = Date.now() - recStartedAtRef.current;
        const peakRms = maxMicRmsRef.current;
        stopSpeechRecognition();
        stopTracks();
        setIsRecording(false);
        const fallbackText = liveTranscriptRef.current.trim();
        setLiveTranscript('');

        if (
          blob.size <= 400 ||
          durationMs < 450 ||
          (peakRms > 0 && peakRms < 0.012 && !fallbackText)
        ) {
          setError(
            'Não conseguimos ouvir sua voz no microfone. Fale um pouco mais perto do microfone ou digite sua dúvida abaixo.'
          );
          return;
        }

        if (blob.size > 400) {
          void sendToAttendant({
            audioBlob: blob,
            question: fallbackText || undefined,
          });
        } else if (fallbackText) {
          void sendToAttendant({ question: fallbackText });
        }
      };
      recorderRef.current = recorder;
      recorder.start();
    } catch {
      setError('Permita o uso do microfone no navegador para falar sua dúvida.');
      stopSpeechRecognition();
      stopTracks();
      setIsRecording(false);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isThinking) return;
    void sendToAttendant({ question: textInput.trim() });
  };

  const handleMarkCalm = (msg: AttendantMessage) => {
    setRepeatCountdown(null);
    setAutoRepeatUntilCalm(false);
    setSessionCycle(1);
    setConcludedIds((prev) => ({ ...prev, [msg.id]: true }));
    onMarkMessageCalm?.(msg.id);
    if (castToTV) {
      void sendStateToTV({
        childName: activeProfile?.name || '',
        tvSection: 'consulta',
        consultation: buildTVConsultationState({
          specialistKey: msg.specialistKey,
          specialistLabel: msg.specialistLabel,
          patientSpeech: activeProfile
            ? `Muito bem, ${activeProfile.name}! Você conseguiu ficar bem calmo agora.`
            : 'Muito bem! Você conseguiu ficar calmo agora.',
          interactionCue: 'Parabéns! Tudo calmo agora',
          calmStatus: 'calmo',
          needsRepeatSession: false,
          evaluationSummary:
            msg.evaluationSummary ||
            'Acompanhante confirmou que o paciente ficou totalmente calmo nesta sessão.',
        }),
      });
    }
  };

  const handleGenerateMedicalReport = async () => {
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const normalizedMessages = messages.map((m) =>
        m.role === 'assistant' && concludedIds[m.id]
          ? { ...m, calmStatus: 'calmo', needsRepeatSession: false }
          : m
      );

      const response = await fetch('/api/ai/consultation-medical-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: activeProfile,
          caregiverName,
          messages: normalizedMessages,
          caregiverExtraNotes: caregiverExtraNotes.trim(),
          crisisLogs,
          mediaAnalyses: mediaAnalyses.map((a) => ({
            createdAt: a.createdAt,
            mediaKind: a.mediaKind,
            emotionalState: a.emotionalState,
            observedSummary: a.observedSummary,
            contextNotes: a.contextNotes,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Não foi possível gerar o relatório médico.');
      }

      setConsultationReport(data as DetailedConsultationReport);
      setViewReportPreview(true);
      setShowReportBuilder(false);
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Erro ao gerar relatório detalhado para o médico.'
      );
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleCopyReport = async () => {
    if (!consultationReport) return;
    try {
      await navigator.clipboard.writeText(consultationReport.printableFormattedDocument);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2500);
    } catch {
      // Ignora restrição de área de transferência
    }
  };

  const handlePrintMedicalReport = () => {
    document.body.classList.add('printing-consultation-report');
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const hasAssistantMessages = messages.some((m) => m.role === 'assistant');

  const greetingSubject = caregiverName ? caregiverName : 'amigo';
  const welcomeAudioText = caregiverName
    ? `Oi, ${caregiverName}! Aqui é a Marina. Ligue a câmera do celular ou aperte o microfone para mostrarmos${activeProfile ? ` o ${activeProfile.name}` : ' o paciente'} para o especialista ao vivo aqui e na TV.`
    : 'Oi! Seja muito bem-vindo ao Lohan Consulta. Eu sou a Marina. Diga seu nome e ligue a câmera para atendermos com voz e imagem aqui no celular e na Smart TV.';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-4">
      <div className="w-full max-w-5xl h-[95vh] sm:h-[92vh] rounded-3xl bg-[#F4F6F5] border border-[#DCE4E1] shadow-2xl flex flex-col overflow-hidden">
        {/* Palco Realista de Videochamada + Câmera ao Vivo + Transmissão para TV */}
        <div className="bg-[#0F2925] text-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 shrink-0">
          <div className="flex flex-col sm:flex-row items-start gap-4 flex-1 min-w-0">
            <SpecialistAvatar
              specialistKey={stageSpecialist}
              size="stage"
              isSpeaking={isStageSpeaking}
              className="mx-auto sm:mx-0"
            />
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-[#F4C983]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isStageSpeaking ? 'bg-[#F4C983] animate-ping' : 'bg-[#6EE7B7]'
                    }`}
                  />
                  <span>{isStageSpeaking ? 'Falando ao vivo' : `Sessão #${sessionCycle}`}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#CBE2DD]">
                  {selectedMode === 'auto' ? 'Troca automática' : stageInfo.area}
                </span>
                {caregiverName && !editingCaregiverName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-white inline-flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-[#F4C983]" />
                      {caregiverName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(caregiverName);
                        setEditingCaregiverName(true);
                      }}
                      className="text-xs text-[#9ED0C7] hover:text-white underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Trocar</span>
                    </button>
                  </>
                )}
              </div>

              <h2 className="text-lg sm:text-2xl font-bold leading-snug truncate">
                {stageInfo.label}
              </h2>

              {editingCaregiverName && (
                <form
                  onSubmit={handleSaveCaregiverName}
                  className="flex items-center gap-2 pt-1 max-w-xs"
                >
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Seu nome..."
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-white text-[#182422] text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-3 rounded-xl bg-[#F4C983] text-[#182422] text-xs font-bold cursor-pointer"
                  >
                    Salvar
                  </button>
                </form>
              )}

              {/* Alerta / Confirmação de Reconhecimento Facial e Realismo Visual */}
              {lastAssistantMsg?.visualIdentitySummary && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2 border ${
                    lastAssistantMsg.patientVisualMatch === 'match'
                      ? 'bg-[#15453C] border-[#6EE7B7]/60 text-[#B7F7DF]'
                      : 'bg-[#463110] border-[#F4C983] text-[#FFE4AD]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {lastAssistantMsg.patientVisualMatch === 'match' ? (
                      <ScanFace className="w-4 h-4 shrink-0 text-[#6EE7B7]" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-[#F4C983]" />
                    )}
                    <span>{lastAssistantMsg.visualIdentitySummary}</span>
                  </span>
                  {lastAssistantMsg.patientVisualMatch === 'other_registered_child' &&
                    lastAssistantMsg.matchedChildName &&
                    onSwitchChildProfile &&
                    (() => {
                      const targetChild = allProfiles.find(
                        (p) =>
                          p.name.toLowerCase() ===
                          lastAssistantMsg.matchedChildName?.toLowerCase()
                      );
                      if (!targetChild) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => onSwitchChildProfile(targetChild.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#F4C983] text-[#182422] text-xs font-bold cursor-pointer"
                        >
                          Trocar para {targetChild.name}
                        </button>
                      );
                    })()}
                </div>
              )}

              {/* Fala & Chamada Visual Notável para o Paciente */}
              {lastAssistantMsg?.interactionCue && (
                <div className="rounded-2xl bg-[#18443D] border border-[#F4C983]/50 px-3.5 py-2.5 space-y-1">
                  <div className="text-xs font-bold text-[#F4C983] flex items-center gap-1.5">
                    <HeartHandshake className="w-4 h-4 shrink-0" />
                    <span>
                      Interação com {activeProfile?.name || 'o paciente'}:
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-bold text-white leading-snug">
                    {lastAssistantMsg.interactionCue}
                  </div>
                  {lastAssistantMsg.patientSpeech && (
                    <p className="text-xs sm:text-sm text-[#FFF2D4]">
                      “{lastAssistantMsg.patientSpeech}”
                    </p>
                  )}
                </div>
              )}

              {/* Controles rápidos: Ouvir + Câmera + Transmitir para TV + Troca Automática */}
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (cameraActive) {
                      stopCamera();
                    } else {
                      void startCamera(cameraFacing);
                    }
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    cameraActive
                      ? 'bg-[#8EE0C7] text-[#0F2925]'
                      : 'bg-[#F4C983] hover:bg-[#ECC074] text-[#182422]'
                  }`}
                >
                  {cameraActive ? (
                    <>
                      <CameraOff className="w-4 h-4" />
                      <span>Desligar Câmera</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>Ligar Câmera do Celular</span>
                    </>
                  )}
                </button>

                {cameraActive && (
                  <button
                    type="button"
                    onClick={() => setHandsFreeListening((v) => !v)}
                    className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      handsFreeListening
                        ? 'bg-[#1D5248] border-[#6EE7B7] text-[#A7F3D0]'
                        : 'bg-white/10 border-white/25 text-white'
                    }`}
                  >
                    {handsFreeListening ? (
                      <>
                        <Mic className="w-4 h-4 shrink-0" />
                        <span>
                          {handsFreeStatus === 'listening'
                            ? 'Ouvindo sem apertar nada'
                            : handsFreeStatus === 'paused_speaking'
                            ? 'Escuta auto (pausada na fala)'
                            : handsFreeStatus === 'sending'
                            ? 'Respondendo...'
                            : 'Escuta automática: Ligada'}
                        </span>
                      </>
                    ) : (
                      <>
                        <MicOff className="w-4 h-4 shrink-0" />
                        <span>Escuta automática: Pausada</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const next = !castToTV;
                    setCastToTV(next);
                    if (next) {
                      void sendStateToTV(
                        {
                          childName: activeProfile?.name || '',
                          tvSection: 'consulta',
                          consultation: buildTVConsultationState(),
                        },
                        true
                      );
                    } else {
                      void sendStateToTV({ tvSection: 'rotina' }, true);
                    }
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    castToTV
                      ? 'bg-[#1D5248] border-[#6EE7B7]/60 text-[#A7F3D0]'
                      : 'bg-white/10 border-white/25 text-white'
                  }`}
                >
                  <Tv className="w-4 h-4 shrink-0" />
                  <span>
                    {castToTV
                      ? tvCount > 0
                        ? `Na TV ao vivo (${tvCount})`
                        : tvSocketConnected
                        ? `TV Canal: ${phoneRoomCode}`
                        : 'Transmitir na TV'
                      : 'TV pausada'}
                  </span>
                </button>

                {!editingTvCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTvCodeDraft(phoneRoomCode);
                      setEditingTvCode(true);
                    }}
                    className="min-h-[38px] px-3 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#F4C983]" />
                    <span>Código TV: {phoneRoomCode}</span>
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = savePhoneRoomCode(normalizeTVRoomCode(tvCodeDraft));
                      setPhoneRoomCode(clean);
                      setEditingTvCode(false);
                    }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={tvCodeDraft}
                      onChange={(e) => setTvCodeDraft(e.target.value.toUpperCase())}
                      placeholder="Ex: 4417"
                      className="w-24 min-h-[36px] px-2.5 rounded-lg bg-white text-[#182422] text-xs font-mono-num font-bold"
                    />
                    <button
                      type="submit"
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#F4C983] text-[#182422] text-xs font-bold cursor-pointer"
                    >
                      OK
                    </button>
                  </form>
                )}

                <AudioExplainButton
                  id="attendant_welcome_msg"
                  text={welcomeAudioText}
                  specialistKey="atendente"
                  idleLabel={
                    caregiverName ? `Ouvir Marina` : 'Ouvir boas-vindas'
                  }
                  compact
                  darkSurface
                />

                <button
                  type="button"
                  onClick={toggleLandscapeMode}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    landscapeMode
                      ? 'bg-[#F4C983] border-[#F4C983] text-[#182422]'
                      : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5 shrink-0" />
                  <span>{landscapeMode ? 'Tela em pé' : 'Deitar tela'}</span>
                </button>

                {selectedMode !== 'auto' && (
                  <button
                    type="button"
                    onClick={() => setAllowAutoHandoff((v) => !v)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      allowAutoHandoff
                        ? 'bg-[#18443D] border-[#3F8277] text-[#B7F2DF]'
                        : 'bg-white/10 border-white/25 text-white'
                    }`}
                  >
                    {allowAutoHandoff ? (
                      <>
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Troca automática: Ativa</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Fixo</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {cameraActive && handsFreeListening && (
                <div className="mt-1.5 rounded-xl bg-[#133832] border border-[#6EE7B7]/45 px-3 py-2 text-xs text-[#D7F7EC]">
                  {handsFreeDraft ? (
                    <span>
                      <strong className="text-[#F4C983]">Ouvindo você ao vivo:</strong> “{handsFreeDraft}”
                    </span>
                  ) : handsFreeStatus === 'listening' ? (
                    <span>
                      <strong className="text-[#8EE0C7]">Consulta online livre ativa:</strong> pode responder falando normalmente sem apertar nenhum botão — o especialista está observando o comportamento pela câmera e ouvindo você.
                    </span>
                  ) : handsFreeStatus === 'paused_speaking' ? (
                    <span>
                      Microfone pausado automaticamente enquanto o especialista fala — volta a ouvir sozinho assim que terminar.
                    </span>
                  ) : handsFreeStatus === 'sending' ? (
                    <span>
                      Analisando sua resposta e o comportamento observado pela câmera...
                    </span>
                  ) : handsFreeStatus === 'unsupported' ? (
                    <span>
                      Seu navegador não suporta escuta automática contínua; use o botão do microfone abaixo.
                    </span>
                  ) : null}
                </div>
              )}

              {handoffNotice && (
                <div className="text-xs font-semibold text-[#A7F3D0] inline-flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{handoffNotice}</span>
                </div>
              )}
            </div>
          </div>

          {/* Janela da Câmera do Celular ao Vivo + Botões Fechar/Limpar */}
          <div className="flex items-start justify-between lg:justify-end gap-3 shrink-0">
            {cameraActive && (
              <div className="w-48 sm:w-56 rounded-2xl overflow-hidden border-2 border-[#8EE0C7] bg-black space-y-1.5 p-1.5">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedData={() => {
                      if (castToTV) {
                        const firstFrame = captureCameraFrame(400, 0.58);
                        if (firstFrame) sendCameraFrameToTV(firstFrame);
                      }
                    }}
                    onPlaying={() => {
                      if (castToTV) {
                        const liveFrame = captureCameraFrame(400, 0.58);
                        if (liveFrame) sendCameraFrameToTV(liveFrame);
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextFacing =
                        cameraFacing === 'environment' ? 'user' : 'environment';
                      setCameraFacing(nextFacing);
                      void startCamera(nextFacing);
                    }}
                    title="Virar câmera"
                    aria-label="Virar câmera"
                    className="absolute top-1.5 right-1.5 min-h-[32px] min-w-[32px] px-2 rounded-lg bg-black/70 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={isThinking || isRecording}
                  onClick={() => void sendToAttendant({ forceCameraSnapshot: true })}
                  className="w-full min-h-[36px] px-2.5 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] disabled:opacity-50 text-[#182422] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  <span>Avaliar pela Câmera Agora</span>
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              {hasAssistantMessages && (
                <button
                  type="button"
                  onClick={() => {
                    if (consultationReport) {
                      setViewReportPreview((v) => !v);
                    } else {
                      setShowReportBuilder(true);
                      window.setTimeout(() => {
                        scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }, 80);
                    }
                  }}
                  title="Relatório opcional para apresentar ao médico"
                  className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    viewReportPreview
                      ? 'bg-[#F4C983] text-[#182422]'
                      : 'bg-white/12 hover:bg-white/22 text-white'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">
                    {consultationReport
                      ? viewReportPreview
                        ? 'Ver Conversa'
                        : 'Ver Relatório Médico'
                      : 'Relatório Médico (Opcional)'}
                  </span>
                </button>
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSessionCycle(1);
                    setConcludedIds({});
                    setRepeatCountdown(null);
                    setConsultationReport(null);
                    setViewReportPreview(false);
                    setShowReportBuilder(false);
                    setCaregiverExtraNotes('');
                    onClearHistory();
                  }}
                  title="Limpar conversa"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar consulta"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {cameraError && (
          <div className="bg-[#FDF2F2] border-b border-[#E7BABA] px-4 py-2 text-xs text-[#8E2A2A] font-medium shrink-0">
            {cameraError}
          </div>
        )}

        {/* Seletor: Modo Automático por Comportamento + Retratos Vivos da Equipe */}
        <div className="bg-white border-b border-[#DCE4E1] px-4 sm:px-6 py-2.5 shrink-0">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedMode('auto')}
              className={`min-h-[50px] px-3.5 py-1.5 rounded-2xl border text-left shrink-0 flex items-center gap-2.5 transition-colors cursor-pointer ${
                selectedMode === 'auto'
                  ? 'bg-[#0F2925] border-[#0F2925] text-white'
                  : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedMode === 'auto'
                    ? 'bg-[#F4C983] text-[#182422]'
                    : 'bg-[#DCE7E3] text-[#0F2925]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs sm:text-sm font-bold whitespace-nowrap">
                  Automático
                </div>
                <div
                  className={`text-[11px] whitespace-nowrap ${
                    selectedMode === 'auto' ? 'text-[#CBE2DD]' : 'text-[#546662]'
                  }`}
                >
                  Troca pelo comportamento
                </div>
              </div>
            </button>

            {MANUAL_SPECIALISTS.map((key) => {
              const info = SPECIALIST_CATALOG[key];
              const active = selectedMode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedMode(key)}
                  className={`min-h-[50px] pr-3.5 pl-2 py-1.5 rounded-2xl border text-left shrink-0 flex items-center gap-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F2925] border-[#0F2925] text-white'
                      : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                  }`}
                >
                  <SpecialistAvatar specialistKey={key} size="xs" />
                  <div>
                    <div className="text-xs sm:text-sm font-bold whitespace-nowrap">
                      {info.humanName}
                    </div>
                    <div
                      className={`text-[11px] whitespace-nowrap ${
                        active ? 'text-[#CBE2DD]' : 'text-[#546662]'
                      }`}
                    >
                      {info.area}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Barra de Ferramentas Clínicas Reais para Interagir na Consulta & TV */}
          <div className="mt-2 pt-2 border-t border-[#EBF0EE] space-y-2">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() =>
                  setOpenToolDrawer((d) => (d === 'objetos' ? 'none' : 'objetos'))
                }
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  openToolDrawer === 'objetos' || activeShownObject
                    ? 'bg-[#FFF5DF] border-[#E5BC6E] text-[#6B4409]'
                    : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                }`}
              >
                <Gift className="w-4 h-4 text-[#B87314]" />
                <span>
                  Objetos Favoritos ({extractChildFavoriteObjects(activeProfile).length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !breathingActive;
                  setBreathingActive(next);
                  const nextTool: ClinicalToolType | undefined = next ? 'respiracao' : undefined;
                  setActiveClinicalTool(nextTool);
                  if (castToTV) {
                    void sendStateToTV(
                      {
                        childName: activeProfile?.name || '',
                        tvSection: 'consulta',
                        consultation: buildTVConsultationState({
                          breathingActive: next,
                          activeClinicalTool: nextTool,
                        }),
                      },
                      true
                    );
                  }
                }}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  breathingActive
                    ? 'bg-[#0F2925] border-[#0F2925] text-white'
                    : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                }`}
              >
                <Wind className="w-4 h-4 text-[#2E6F67]" />
                <span>{breathingActive ? 'Respiração na TV: Ativa' : 'Respiração Guiada (TO)'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOpenToolDrawer((d) => (d === 'termometro' ? 'none' : 'termometro'))
                }
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  openToolDrawer === 'termometro' || activeClinicalTool === 'termometro'
                    ? 'bg-[#0F2925] border-[#0F2925] text-white'
                    : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                }`}
              >
                <Activity className="w-4 h-4 text-[#2E6F67]" />
                <span>
                  Termômetro Sensorial{activeSensoryLevel ? ` (${activeSensoryLevel}/5)` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOpenToolDrawer((d) => (d === 'fono' ? 'none' : 'fono'))}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  openToolDrawer === 'fono' || activeClinicalTool === 'fono_gestos'
                    ? 'bg-[#0F2925] border-[#0F2925] text-white'
                    : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                }`}
              >
                <MessageCircle className="w-4 h-4 text-[#2E6F67]" />
                <span>Fono (Gestos e Sons)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setOpenToolDrawer((d) => (d === 'exercicios' ? 'none' : 'exercicios'))
                }
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  openToolDrawer === 'exercicios'
                    ? 'bg-[#0F2925] border-[#0F2925] text-white'
                    : 'bg-[#EAF3F1] border-[#BFD9D2] text-[#183F3A] hover:bg-[#D8EAE5]'
                }`}
              >
                <ClipboardList className="w-4 h-4 text-[#2E6F67]" />
                <span>Exercícios p/ Responsável</span>
              </button>
            </div>

            {openToolDrawer === 'objetos' && (
              <div className="rounded-2xl bg-[#FFFDF7] border border-[#EBD5A7] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#6B4409]">
                    Toque em um objeto favorito do cadastro de {activeProfile?.name || 'seu filho'} para mostrar grande na TV e interagir:
                  </div>
                  {activeShownObject && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveShownObject(null);
                        if (castToTV) {
                          void sendStateToTV(
                            {
                              childName: activeProfile?.name || '',
                              tvSection: 'consulta',
                              consultation: buildTVConsultationState({ shownObject: null }),
                            },
                            true
                          );
                        }
                      }}
                      className="text-xs font-bold text-[#8E2A2A] underline cursor-pointer"
                    >
                      Ocultar objeto da TV
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {extractChildFavoriteObjects(activeProfile).map((obj) => {
                    const selected = activeShownObject?.id === obj.id;
                    return (
                      <button
                        key={obj.id}
                        type="button"
                        onClick={() => {
                          setActiveShownObject(obj);
                          setActiveClinicalTool('objeto_favorito');
                          if (castToTV) {
                            void sendStateToTV(
                              {
                                childName: activeProfile?.name || '',
                                tvSection: 'consulta',
                                consultation: buildTVConsultationState({
                                  shownObject: obj,
                                  activeClinicalTool: 'objeto_favorito',
                                  patientSpeech: obj.interactionPrompt,
                                  interactionCue: `Olha o ${obj.name} na tela!`,
                                }),
                              },
                              true
                            );
                            void sendSpeakToTV(`obj_${obj.id}`, obj.interactionPrompt, {
                              specialistKey: stageSpecialist,
                              label: stageInfo.label,
                            });
                          }
                          void playExplanation({
                            id: `att_obj_${obj.id}_${Date.now()}`,
                            text: obj.interactionPrompt,
                            specialistKey: stageSpecialist,
                            label: stageInfo.label,
                          });
                        }}
                        className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#F4C983]/35 border-[#B87314] ring-2 ring-[#B87314]'
                            : 'bg-white border-[#E7D4BA] hover:bg-[#FFF9EC]'
                        }`}
                      >
                        <div
                          className="w-12 h-12"
                          dangerouslySetInnerHTML={{ __html: obj.svgMarkup || '' }}
                        />
                        <span className="text-xs font-bold text-[#182422] leading-tight">
                          {obj.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {openToolDrawer === 'termometro' && (
              <div className="rounded-2xl bg-[#F4F8F7] border border-[#BFD9D2] p-3 space-y-2">
                <div className="text-xs font-bold text-[#183F3A]">
                  Marque como {activeProfile?.name || 'o paciente'} está agora (exibe na TV e orienta a regulação):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {SENSORY_THERMOMETER_LEVELS.map((lv) => {
                    const active = activeSensoryLevel === lv.level;
                    return (
                      <button
                        key={lv.level}
                        type="button"
                        onClick={() => {
                          setActiveSensoryLevel(lv.level);
                          setActiveClinicalTool('termometro');
                          if (castToTV) {
                            void sendStateToTV(
                              {
                                childName: activeProfile?.name || '',
                                tvSection: 'consulta',
                                consultation: buildTVConsultationState({
                                  activeClinicalTool: 'termometro',
                                  sensoryLevel: lv.level,
                                }),
                              },
                              true
                            );
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          active
                            ? 'border-[#0F2925] ring-2 ring-[#0F2925] bg-white'
                            : 'border-[#DCE4E1] bg-white hover:bg-[#EAF3F1]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: lv.color }}
                          />
                          <span className="text-xs font-bold text-[#182422]">
                            {lv.level} · {lv.shortLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#4B5D59] mt-1 leading-tight">
                          {lv.clinicalAction}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {openToolDrawer === 'fono' && (
              <div className="rounded-2xl bg-[#F4F8F7] border border-[#BFD9D2] p-3 space-y-2">
                <div className="text-xs font-bold text-[#183F3A]">
                  Estímulos de Fonoaudiologia (toque para projetar e falar na TV):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CLINICAL_FONO_CUES.map((cue) => (
                    <button
                      key={cue.id}
                      type="button"
                      onClick={() => {
                        setActiveFonoCue({
                          title: cue.title,
                          gesture: cue.gesture,
                          instruction: cue.instruction,
                        });
                        setActiveClinicalTool('fono_gestos');
                        if (castToTV) {
                          void sendStateToTV(
                            {
                              childName: activeProfile?.name || '',
                              tvSection: 'consulta',
                              consultation: buildTVConsultationState({
                                activeClinicalTool: 'fono_gestos',
                                fonoCue: {
                                  title: cue.title,
                                  gesture: cue.gesture,
                                  instruction: cue.instruction,
                                },
                              }),
                            },
                            true
                          );
                          void sendSpeakToTV(`fono_${cue.id}`, cue.spokenPhrase, {
                            specialistKey: 'fono',
                            label: SPECIALIST_CATALOG.fono.label,
                          });
                        }
                        void playExplanation({
                          id: `att_fono_${cue.id}_${Date.now()}`,
                          text: cue.spokenPhrase,
                          specialistKey: 'fono',
                          label: SPECIALIST_CATALOG.fono.label,
                        });
                      }}
                      className="p-2.5 rounded-xl bg-white border border-[#DCE4E1] hover:bg-[#EAF3F1] text-left cursor-pointer"
                    >
                      <div className="text-xs font-bold text-[#0F2925]">
                        {cue.title} · <span className="text-[#9B6523]">{cue.gesture}</span>
                      </div>
                      <div className="text-[11px] text-[#4B5D59] mt-0.5 leading-snug">
                        {cue.instruction}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {openToolDrawer === 'exercicios' && (
              <div className="rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] p-3 space-y-2.5 max-h-60 overflow-y-auto">
                <div className="text-xs font-bold text-[#0F2925]">
                  Guia de Exercícios e Estímulo para o Responsável praticar em casa:
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {CLINICAL_HOME_EXERCISES.map((ex, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white border border-[#DCE4E1] p-3 space-y-1.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#0F2925]">
                          {ex.title} ({ex.durationMinutes} min)
                        </div>
                        <div className="text-[11px] text-[#2E6F67] font-semibold">{ex.goal}</div>
                        <ol className="list-decimal pl-4 text-[11px] text-[#22312E] space-y-0.5">
                          {ex.stepByStep.map((s, sIdx) => (
                            <li key={sIdx}>{s}</li>
                          ))}
                        </ol>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCaregiverExercise(ex);
                          if (castToTV) {
                            void sendStateToTV(
                              {
                                childName: activeProfile?.name || '',
                                tvSection: 'consulta',
                                consultation: buildTVConsultationState({
                                  caregiverExercise: ex,
                                }),
                              },
                              true
                            );
                          }
                        }}
                        className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#0F2925] text-white text-[11px] font-bold cursor-pointer mt-1"
                      >
                        Exibir exercício na TV
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Área da Conversa & Avaliações Comparativas OU Prévia do Relatório Médico */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {viewReportPreview && consultationReport ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0F2925] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[#F4C983]">
                    Documento Opcional Pronto para Apresentar ao Médico
                  </div>
                  <div className="text-sm sm:text-base font-bold">
                    Confira os detalhes e clique em Imprimir / Salvar PDF
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrintMedicalReport}
                    className="min-h-[44px] px-4 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Imprimir / Salvar PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyReport()}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-4 h-4 text-[#8EE0C7]" />
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copiar Texto</span>
                      </>
                    )}
                  </button>
                  {consultationReport.spokenSummary && (
                    <AudioExplainButton
                      id="consultation_report_summary_audio"
                      text={consultationReport.spokenSummary}
                      specialistKey="psiquiatra"
                      idleLabel="Ouvir resumo"
                      compact
                      darkSurface
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setViewReportPreview(false);
                      setShowReportBuilder(true);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Atualizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewReportPreview(false)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-white text-[#182422] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Voltar à Consulta</span>
                  </button>
                </div>
              </div>

              <ConsultationMedicalReportView report={consultationReport} />
            </div>
          ) : (
            <>
              {!caregiverName && (
                <div className="rounded-3xl bg-[#EAF3F1] border border-[#BFD9D2] p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <SpecialistAvatar
                    specialistKey="atendente"
                    size="lg"
                    audioId="attendant_ask_name_greeting"
                  />
                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#2E6F67]">
                          Marina · Primeiro contato
                        </div>
                        <p className="text-sm sm:text-base font-bold text-[#182422] leading-snug">
                          Oi! Qual é o seu nome para eu e os doutores te chamarmos pelo nome?
                        </p>
                      </div>
                      <AudioExplainButton
                        id="attendant_ask_name_greeting"
                        text="Oi! Seja muito bem-vindo ao Lohan Consulta. Eu sou a Marina. Qual é o seu nome? Pode falar no microfone ou digitar aqui na tela."
                        specialistKey="atendente"
                        idleLabel="Ouvir boas-vindas"
                        compact
                      />
                    </div>
                    <form
                      onSubmit={handleSaveCaregiverName}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        placeholder="Digite seu nome (ex: Maria, João...)"
                        className="flex-1 min-h-[46px] px-4 rounded-xl border border-[#BFD9D2] bg-white text-[#182422] text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                      />
                      <button
                        type="submit"
                        disabled={!nameDraft.trim()}
                        className="min-h-[46px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-45 text-white text-sm font-bold whitespace-nowrap cursor-pointer"
                      >
                        Confirmar nome
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {messages.length === 0 && (
                <div className="space-y-4">
                  {!cameraActive && (
                    <div className="rounded-3xl bg-white border border-[#DCE4E1] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#2E6F67]">
                          Consulta pela Câmera do Celular + Smart TV
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-[#182422]">
                          Ligue a câmera para o profissional ver {activeProfile?.name || 'a criança'} ao vivo e interagir na TV
                        </h3>
                        <p className="text-xs sm:text-sm text-[#4B5D59]">
                          Cada consulta gera uma avaliação comparada com as anteriores e permite repetir a sessão até a criança ficar totalmente calma.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void startCamera('environment')}
                        className="min-h-[48px] px-5 rounded-2xl bg-[#0F2925] hover:bg-[#193E38] text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Camera className="w-5 h-5 text-[#F4C983]" />
                        <span>Ligar Câmera Agora</span>
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {QUICK_DOUBTS.map((q, idx) => (
                      <div
                        key={idx}
                        className="bg-white rounded-2xl border border-[#DCE4E1] p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="text-[11px] font-bold text-[#2E6F67] mb-1">
                            {q.hint}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void sendToAttendant({
                                question: q.text,
                                modeOverride: 'auto',
                              })
                            }
                            disabled={isThinking}
                            className="text-left text-sm font-bold text-[#182422] hover:text-[#2E6F67] cursor-pointer leading-snug"
                          >
                            “{q.text}”
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EBF0EE]">
                          <button
                            type="button"
                            onClick={() =>
                              void playExplanation({
                                id: `qd_${idx}`,
                                text: q.text,
                                specialistKey: 'atendente',
                              })
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2E6F67] hover:underline cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Ouvir pergunta</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void sendToAttendant({
                                question: q.text,
                                modeOverride: 'auto',
                              })
                            }
                            disabled={isThinking}
                            className="min-h-[36px] px-3 rounded-lg bg-[#EAF3F1] hover:bg-[#D6E8E3] text-xs font-bold text-[#183F3A] cursor-pointer"
                          >
                            Perguntar isso
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl bg-[#0F2925] text-white px-5 py-3.5 text-sm sm:text-base">
                        <div className="text-[11px] text-[#9ED0C7] font-semibold mb-1">
                          {msg.specialistLabel || greetingSubject}
                          {msg.usedCamera ? ' · Com câmera ao vivo' : ''}
                        </div>
                        <p>{msg.questionText}</p>
                      </div>
                    </div>
                  );
                }

                const isThisSpeaking =
                  playerStatus === 'playing' &&
                  (activeId === `att_${msg.id}` ||
                    activeId === `att_pat_${msg.id}` ||
                    activeId === `att_cg_${msg.id}`);
                const hasDualAudience = Boolean(msg.patientSpeech || msg.caregiverGuidance);
                const effectiveCalmStatus: CalmStatus | undefined = concludedIds[msg.id]
                  ? 'calmo'
                  : msg.calmStatus;
                const effectiveNeedsRepeat = concludedIds[msg.id]
                  ? false
                  : Boolean(msg.needsRepeatSession);
                const calmMeta = getCalmStatusText(effectiveCalmStatus);
                const isLatestAssistant = msg.id === lastAssistantMsg?.id;

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[98%] sm:max-w-[92%] rounded-3xl bg-white border border-[#DCE4E1] p-5 sm:p-6 space-y-4">
                      {msg.visualIdentitySummary && (
                        <div
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-2 border ${
                            msg.patientVisualMatch === 'match'
                              ? 'bg-[#ECF7F2] border-[#B6DFCD] text-[#185B46]'
                              : 'bg-[#FDF6E8] border-[#E7C98F] text-[#7A4B0E]'
                          }`}
                        >
                          {msg.patientVisualMatch === 'match' ? (
                            <ScanFace className="w-4 h-4 shrink-0 text-[#2E6F67]" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0 text-[#B87314]" />
                          )}
                          <span>{msg.visualIdentitySummary}</span>
                        </div>
                      )}
                      {msg.didSwitchSpecialist && (
                        <div className="rounded-xl bg-[#EAF3F1] border border-[#BFD9D2] px-3.5 py-2 text-xs font-bold text-[#16423B] flex items-center gap-2">
                          <ArrowRightLeft className="w-4 h-4 text-[#2E6F67] shrink-0" />
                          <span>
                            Troca automática por situação:{' '}
                            {msg.handoffFromLabel
                              ? `${msg.handoffFromLabel.split(' · ')[0]} passou o atendimento para ${msg.specialistLabel.split(' · ')[0]}`
                              : `${msg.specialistLabel.split(' · ')[0]} entrou para assumir este momento`}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <SpecialistAvatar
                            specialistKey={msg.specialistKey}
                            size="lg"
                            isSpeaking={isThisSpeaking}
                          />
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-bold text-[#182422]">
                              {msg.specialistLabel}
                            </div>
                            <div className="text-xs text-[#2E6F67] font-medium leading-snug">
                              {msg.routingReason || 'Atendimento ao vivo'}
                              {msg.sessionCycle ? ` · Sessão #${msg.sessionCycle}` : ''}
                              {msg.usedCamera ? ' · Observado pela câmera' : ''}
                            </div>
                          </div>
                        </div>

                        {msg.spokenExplanation && (
                          <AudioExplainButton
                            id={`att_${msg.id}`}
                            text={msg.spokenExplanation}
                            specialistKey={msg.specialistKey}
                            idleLabel={
                              hasDualAudience
                                ? 'Ouvir consulta completa'
                                : 'Ouvir em voz natural'
                            }
                          />
                        )}
                      </div>

                      {hasDualAudience ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {msg.patientSpeech && (
                            <div className="rounded-2xl bg-[#FFF9EC] border border-[#EBD5A7] p-4 space-y-2.5">
                              <div className="text-xs font-bold text-[#8A5A12] inline-flex items-center gap-1.5">
                                <HeartHandshake className="w-4 h-4 shrink-0" />
                                <span>
                                  Interação direta com {activeProfile?.name || 'o paciente'}
                                </span>
                              </div>
                              {msg.interactionCue && (
                                <div className="text-sm font-bold text-[#5F3C07]">
                                  {msg.interactionCue}
                                </div>
                              )}
                              <p className="text-sm sm:text-base font-medium text-[#2A2010] leading-relaxed">
                                “{msg.patientSpeech}”
                              </p>
                              <AudioExplainButton
                                id={`att_pat_${msg.id}`}
                                text={msg.patientSpeech}
                                specialistKey={msg.specialistKey}
                                idleLabel={`Ouvir fala para ${activeProfile?.name || 'paciente'}`}
                                compact
                              />
                            </div>
                          )}

                          {msg.caregiverGuidance && (
                            <div className="rounded-2xl bg-[#F4F8F7] border border-[#CFE0DC] p-4 space-y-2.5">
                              <div className="text-xs font-bold text-[#18443D] inline-flex items-center gap-1.5">
                                <UserCheck className="w-4 h-4 shrink-0 text-[#2E6F67]" />
                                <span>
                                  Orientação para {caregiverName || 'o acompanhante'}
                                </span>
                              </div>
                              <p className="text-sm sm:text-base text-[#182422] leading-relaxed">
                                {msg.caregiverGuidance}
                              </p>
                              <AudioExplainButton
                                id={`att_cg_${msg.id}`}
                                text={msg.caregiverGuidance}
                                specialistKey={msg.specialistKey}
                                idleLabel="Ouvir orientação"
                                compact
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        msg.spokenExplanation && (
                          <p className="text-sm sm:text-base text-[#182422] leading-relaxed">
                            {msg.spokenExplanation}
                          </p>
                        )
                      )}

                      {/* Avaliação desta Consulta e Comparação com Consultas Anteriores */}
                      {(msg.evaluationSummary || msg.comparisonWithPrevious) && (
                        <div className={`rounded-2xl border p-4 space-y-2 ${calmMeta.boxClass}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className={`text-xs sm:text-sm font-bold ${calmMeta.toneClass}`}>
                              Avaliação da Consulta: {calmMeta.label}
                            </span>
                          </div>
                          {msg.evaluationSummary && (
                            <p className="text-xs sm:text-sm text-[#182422] leading-relaxed">
                              <strong>Como está agora:</strong> {msg.evaluationSummary}
                            </p>
                          )}
                          {msg.comparisonWithPrevious && (
                            <p className="text-xs sm:text-sm text-[#2B3D39] leading-relaxed">
                              <strong>Comparação com anteriores:</strong> {msg.comparisonWithPrevious}
                            </p>
                          )}

                          {isLatestAssistant && effectiveNeedsRepeat && (
                            <div className="pt-2.5 border-t border-black/10 space-y-2.5">
                              {msg.repeatReason && (
                                <p className="text-xs font-semibold text-[#5F3C07]">
                                  Sugestão para esta repetição: {msg.repeatReason}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  disabled={isThinking || isRecording}
                                  onClick={() => void sendToAttendant({ isRepeat: true })}
                                  className="min-h-[46px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                                >
                                  <RotateCcw className="w-4 h-4 text-[#F4C983]" />
                                  <span>
                                    Repetir Sessão para Acalmar (Ciclo #{sessionCycle + 1})
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleMarkCalm(msg)}
                                  className="min-h-[46px] px-4 rounded-xl bg-white hover:bg-[#EAF3F1] border border-[#BFD9D2] text-[#183F3A] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-4 h-4 text-[#2E6F67]" />
                                  <span>Paciente já está calmo · Concluir</span>
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setAutoRepeatUntilCalm((v) => !v)}
                                  className="text-xs font-bold text-[#183F3A] underline cursor-pointer"
                                >
                                  {autoRepeatUntilCalm
                                    ? 'Desativar repetição automática até acalmar'
                                    : 'Ativar repetição automática se continuar agitado'}
                                </button>
                                {repeatCountdown !== null && (
                                  <span className="text-xs font-bold text-[#8E2A2A]">
                                    Próxima sessão em {repeatCountdown}s...
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Opinião Clínica sobre Evolução ou Regressão dos Cuidados */}
                      {msg.progressEvaluation &&
                        (msg.progressEvaluation.headline || msg.progressEvaluation.careOpinion) && (() => {
                          const pe = msg.progressEvaluation!;
                          const isEvo = pe.trend === 'evoluindo';
                          const isReg = pe.trend === 'regredindo';
                          return (
                            <div
                              className={`rounded-2xl border p-4 space-y-2 ${
                                isEvo
                                  ? 'bg-[#ECF7F2] border-[#9CD5BC]'
                                  : isReg
                                  ? 'bg-[#FDF4E7] border-[#E7BA78]'
                                  : 'bg-[#F4F6F5] border-[#CBD8D3]'
                              }`}
                            >
                              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                                {isEvo ? (
                                  <TrendingUp className="w-4 h-4 text-[#185B46] shrink-0" />
                                ) : isReg ? (
                                  <TrendingDown className="w-4 h-4 text-[#9B4D12] shrink-0" />
                                ) : (
                                  <Minus className="w-4 h-4 text-[#2E6F67] shrink-0" />
                                )}
                                <span
                                  className={
                                    isEvo
                                      ? 'text-[#185B46]'
                                      : isReg
                                      ? 'text-[#9B4D12]'
                                      : 'text-[#183F3A]'
                                  }
                                >
                                  {isEvo
                                    ? 'Opinião sobre os Cuidados: EVOLUINDO'
                                    : isReg
                                    ? 'Atenção sobre os Cuidados: SINAIS DE REGRESSÃO'
                                    : pe.trend === 'estavel'
                                    ? 'Opinião sobre os Cuidados: ESTÁVEL'
                                    : 'Avaliação Inicial dos Cuidados'}
                                </span>
                              </div>
                              {pe.headline && (
                                <p className="text-sm font-bold text-[#182422]">{pe.headline}</p>
                              )}
                              {pe.careOpinion && (
                                <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed">
                                  {pe.careOpinion}
                                </p>
                              )}
                              {pe.evidenceObserved && (
                                <p className="text-xs text-[#394A47] leading-relaxed">
                                  <strong>Sinais observados:</strong> {pe.evidenceObserved}
                                </p>
                              )}
                              {pe.nextAdjustment && (
                                <p className="text-xs font-semibold text-[#183F3A] leading-relaxed">
                                  <strong>Ajuste recomendado:</strong> {pe.nextAdjustment}
                                </p>
                              )}
                            </div>
                          );
                        })()}

                      {/* Objeto Favorito Mostrado na Interação */}
                      {msg.shownObject && msg.shownObject.name && (
                        <div className="rounded-2xl bg-[#FFFDF7] border border-[#EBD5A7] p-4 flex flex-col sm:flex-row items-center gap-4">
                          <div
                            className="w-20 h-20 rounded-xl bg-[#F4F6F5] border border-[#DCE4E1] p-1.5 shrink-0 flex items-center justify-center"
                            dangerouslySetInnerHTML={{ __html: msg.shownObject.svgMarkup || '' }}
                          />
                          <div className="flex-1 text-center sm:text-left space-y-1">
                            <div className="text-[11px] font-bold uppercase text-[#8A5A12]">
                              Objeto favorito do cadastro usado na interação
                            </div>
                            <div className="text-base font-bold text-[#182422]">
                              {msg.shownObject.name}
                            </div>
                            <p className="text-xs sm:text-sm text-[#4B5D59]">
                              {msg.shownObject.interactionPrompt}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveShownObject(msg.shownObject!);
                              if (castToTV) {
                                void sendStateToTV(
                                  {
                                    childName: activeProfile?.name || '',
                                    tvSection: 'consulta',
                                    consultation: buildTVConsultationState({
                                      shownObject: msg.shownObject!,
                                      activeClinicalTool: 'objeto_favorito',
                                    }),
                                  },
                                  true
                                );
                              }
                            }}
                            className="min-h-[40px] px-3.5 rounded-xl bg-[#0F2925] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                          >
                            Mostrar na TV
                          </button>
                        </div>
                      )}

                      {/* Exercício de Estímulo para o Responsável Fazer em Casa */}
                      {msg.caregiverExercise && msg.caregiverExercise.title && (
                        <div className="rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0F2925]">
                              <ClipboardList className="w-4 h-4 text-[#2E6F67] shrink-0" />
                              <span>
                                Exercício de Estímulo em Casa ({msg.caregiverExercise.durationMinutes || 5} min):{' '}
                                {msg.caregiverExercise.title}
                              </span>
                            </div>
                            <AudioExplainButton
                              id={`att_ex_${msg.id}`}
                              text={`Exercício para fazer em casa: ${msg.caregiverExercise.title}. Objetivo: ${msg.caregiverExercise.goal}. Passo a passo: ${msg.caregiverExercise.stepByStep.join('. ')}. Como elogiar: ${msg.caregiverExercise.howToPraise}.`}
                              specialistKey={msg.specialistKey}
                              idleLabel="Ouvir exercício"
                              compact
                            />
                          </div>
                          {msg.caregiverExercise.goal && (
                            <p className="text-xs sm:text-sm text-[#18443D] font-semibold">
                              Objetivo: {msg.caregiverExercise.goal}
                            </p>
                          )}
                          {msg.caregiverExercise.stepByStep?.length > 0 && (
                            <ol className="list-decimal pl-5 space-y-1 text-xs sm:text-sm text-[#182422]">
                              {msg.caregiverExercise.stepByStep.map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ol>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                            {msg.caregiverExercise.howToPraise && (
                              <div className="rounded-xl bg-white/80 p-2.5 text-[#185B46]">
                                <strong>Como elogiar:</strong> {msg.caregiverExercise.howToPraise}
                              </div>
                            )}
                            {msg.caregiverExercise.avoidMistake && (
                              <div className="rounded-xl bg-white/80 p-2.5 text-[#7C4E18]">
                                <strong>O que evitar:</strong> {msg.caregiverExercise.avoidMistake}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {msg.practicalSummarySteps && msg.practicalSummarySteps.length > 0 && (
                        <div className="pt-3 border-t border-[#EBF0EE] space-y-2">
                          <div className="text-xs font-bold text-[#2E6F67]">
                            Resumo prático em passos simples:
                          </div>
                          <ul className="space-y-1.5 text-sm text-[#22312E] list-disc pl-5">
                            {msg.practicalSummarySteps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {isLatestAssistant &&
                        msg.followUpSuggestions &&
                        msg.followUpSuggestions.length > 0 && (
                          <div className="pt-3 border-t border-[#EBF0EE] space-y-2.5">
                            <div className="text-xs font-bold text-[#183F3A] flex items-center gap-1.5">
                              <CornerDownRight className="w-3.5 h-3.5 text-[#2E6F67]" />
                              <span>Continue a conversa com um toque ou fale no microfone:</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {msg.followUpSuggestions.map((sug, sIdx) => (
                                <button
                                  key={sIdx}
                                  type="button"
                                  disabled={isThinking || isRecording}
                                  onClick={() => void sendToAttendant({ question: sug })}
                                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#BFD9D2] bg-[#EAF3F1] hover:bg-[#D8EAE5] text-[#183F3A] text-xs sm:text-sm font-semibold text-left transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {sug}
                                </button>
                              ))}
                              <button
                                type="button"
                                disabled={isThinking}
                                onClick={handleToggleVoiceQuestion}
                                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <Mic className="w-4 h-4 text-[#F4C983]" />
                                <span>Responder falando</span>
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}

              {/* Opção de Finalização e Relatório Médico Detalhado (100% Opcional) */}
              {hasAssistantMessages && !isThinking && (
                <section className="rounded-3xl bg-white border border-[#BFD9D2] p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#2E6F67]">
                        Encerramento da Consulta · Opcional
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#182422]">
                        {lastAssistantMsg &&
                        (concludedIds[lastAssistantMsg.id] ||
                          lastAssistantMsg.calmStatus === 'calmo')
                          ? 'Sessão concluída! Deseja gerar um relatório completo para levar ao médico?'
                          : 'Se quiser, você pode gerar um relatório detalhado desta consulta para o médico'}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#546662]">
                        A geração é totalmente opcional e reúne tudo o que foi observado, falado e comparado para o médico não ter dúvidas.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {consultationReport ? (
                        <button
                          type="button"
                          onClick={() => setViewReportPreview(true)}
                          className="min-h-[46px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                        >
                          <Printer className="w-4 h-4 text-[#F4C983]" />
                          <span>Abrir Relatório para Imprimir</span>
                        </button>
                      ) : !showReportBuilder ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowReportBuilder(true);
                            window.setTimeout(() => {
                              scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                            }, 80);
                          }}
                          className="min-h-[46px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                        >
                          <FileText className="w-4 h-4 text-[#F4C983]" />
                          <span>Gerar Relatório para o Médico (Opcional)</span>
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[46px] px-4 rounded-xl border border-[#CBD8D3] bg-[#F4F6F5] hover:bg-[#E7EEEC] text-[#182422] text-xs sm:text-sm font-semibold cursor-pointer"
                      >
                        Encerrar sem relatório
                      </button>
                    </div>
                  </div>

                  {showReportBuilder && (
                    <div className="pt-3 border-t border-[#E6EEEC] space-y-3">
                      <label
                        htmlFor="consultation-doctor-notes"
                        className="block text-xs sm:text-sm font-bold text-[#18443D]"
                      >
                        Quer acrescentar alguma observação para o médico? (opcional)
                      </label>
                      <textarea
                        id="consultation-doctor-notes"
                        rows={2}
                        value={caregiverExtraNotes}
                        onChange={(e) => setCaregiverExtraNotes(e.target.value)}
                        placeholder="Ex: Tomou a medicação às 8h, teve febre ontem, professora relatou cansaço na escola..."
                        disabled={isGeneratingReport}
                        className="w-full p-3.5 rounded-2xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                      />
                      {reportError && (
                        <div className="rounded-xl bg-[#FDF2F2] border border-[#ECCACA] p-3 text-xs text-[#8E2A2A] font-medium">
                          {reportError}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={isGeneratingReport}
                          onClick={() => void handleGenerateMedicalReport()}
                          className="min-h-[48px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-55 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                        >
                          {isGeneratingReport ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin text-[#F4C983]" />
                              <span>Organizando dossiê detalhado para o médico...</span>
                            </>
                          ) : (
                            <>
                              <FileText className="w-4 h-4 text-[#F4C983]" />
                              <span>Gerar Relatório Completo para Imprimir</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isGeneratingReport}
                          onClick={() => setShowReportBuilder(false)}
                          className="min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-xs sm:text-sm font-semibold text-[#4B5D59] cursor-pointer"
                        >
                          Agora não
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {isRecording && (
                <div className="rounded-2xl bg-[#FDF2F2] border border-[#E6B8B8] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs font-bold text-[#8E2A2A] flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#B83B3B] animate-pulse" />
                      <span>Ouvindo você falar agora ({recSeconds}s)...</span>
                    </div>
                    <div
                      className="w-24 h-2 rounded-full bg-[#F1D5D5] overflow-hidden"
                      aria-label="Nível do microfone"
                    >
                      <div
                        className="h-full bg-[#B83B3B] transition-all duration-75"
                        style={{ width: `${Math.max(8, Math.round(micLevel * 100))}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-sm text-[#182422] italic">
                    {liveTranscript
                      ? `“${liveTranscript}”`
                      : 'Pode falar naturalmente. Quando terminar, toque em Parar e Enviar.'}
                  </p>
                </div>
              )}

              {isThinking && (
                <div className="bg-white rounded-2xl border border-[#DCE4E1] p-5 flex items-center gap-3.5 text-sm font-semibold text-[#182422]">
                  <RefreshCw className="w-5 h-5 text-[#2E6F67] animate-spin shrink-0" />
                  <span>
                    {cameraActive
                      ? 'Observando pela câmera ao vivo, comparando com consultas anteriores e preparando a resposta na TV...'
                      : 'Avaliando a consulta, comparando com anteriores e chamando o especialista ideal...'}
                  </span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-[#8E2A2A] text-sm"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Barra Inferior: Botão Gigante de Falar + Câmera Rápida + Campo de Texto */}
        {!(viewReportPreview && consultationReport) && (
          <div className="bg-white border-t border-[#DCE4E1] p-4 sm:p-5 shrink-0">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={handleToggleVoiceQuestion}
                disabled={isThinking}
                className={`min-h-[54px] px-5 rounded-2xl font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 transition-colors shrink-0 cursor-pointer ${
                  isRecording
                    ? 'bg-[#B83B3B] hover:bg-[#9C2F2F] text-white'
                    : 'bg-[#0F2925] hover:bg-[#193E38] text-white'
                } disabled:opacity-60`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-5 h-5 fill-current" />
                    <span className="font-mono-num">
                      Parar e Enviar ({recSeconds}s)
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5 text-[#F4C983]" />
                    <span>Falar sua dúvida</span>
                  </>
                )}
              </button>

              <form onSubmit={handleTextSubmit} className="flex-1 flex items-center gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={
                    caregiverName
                      ? `Escreva para ${stageInfo.humanName}, ${caregiverName}...`
                      : 'Diga seu nome ou escreva o que está acontecendo...'
                  }
                  disabled={isThinking || isRecording}
                  className="flex-1 min-h-[52px] px-4 rounded-2xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim() || isThinking || isRecording}
                  aria-label="Enviar pergunta"
                  className="min-h-[52px] min-w-[52px] px-4 rounded-2xl bg-[#2E6F67] hover:bg-[#235750] disabled:opacity-45 text-white flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {consultationReport &&
        viewReportPreview &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="consultation-print-portal">
            <ConsultationMedicalReportView
              report={consultationReport}
              isPrintVersion
            />
          </div>,
          document.body
        )}
    </div>
  );
};
