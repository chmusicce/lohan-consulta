import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Tv,
  Minimize2,
  Volume2,
  Droplets,
  Utensils,
  Bath,
  HeartPulse,
  Gamepad2,
  PlusCircle,
  CheckSquare,
  LifeBuoy,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Clock,
  Smile,
  MessageCircle,
  Cast,
  Copy,
  Check,
  Wifi,
  MonitorPlay,
  Share2,
  CheckCircle2,
  PlayCircle,
  Pencil,
  Camera,
  AlertTriangle,
  RefreshCw,
  RotateCw,
  Smartphone,
  Download,
  KeyRound,
  Wind,
  Activity,
  Gift,
  ClipboardList,
} from 'lucide-react';
import type { ChildProfile, TVAdaptationPack } from '../types';
import type { VisualRoutineState } from '../utils/storage';
import { speakPortuguese } from '../utils/speech';
import { DEFAULT_TV_ROOM, useTVCast, type TVSyncState } from '../hooks/useTVCast';
import {
  CLINICAL_FONO_CUES,
  CLINICAL_HOME_EXERCISES,
  SENSORY_THERMOMETER_LEVELS,
  extractChildFavoriteObjects,
} from '../utils/clinicalObjects';
import {
  PHONE_BRAND_OPTIONS,
  TV_BRAND_OPTIONS,
  getWirelessCastGuide,
  loadSavedConfirmedTV,
  loadSavedPhoneRoomCode,
  loadSavedPhoneSender,
  normalizeTVRoomCode,
  saveConfirmedTV,
  savePhoneRoomCode,
  savePhoneSender,
  type PhoneSenderConfig,
  type TVDeviceInfo,
} from '../utils/tvDevice';
import {
  buildTvAppUrlForOrigin,
  checkPublicShareStatus,
  getCurrentOrigin,
  getPublicShareOrigin,
  isPrivateDevOrigin,
  type PublicShareStatus,
} from '../utils/shareUrl';
import { useAppOrientation } from '../contexts/AppOrientationContext';

interface CAACard {
  id: string;
  label: string;
  spokenText: string;
  bg: string;
  border: string;
  iconColor: string;
  Icon: React.FC<{ className?: string }>;
}

const CAA_CARDS: CAACard[] = [
  {
    id: 'agua',
    label: 'Água',
    spokenText: 'Quero água, por favor',
    bg: 'bg-[#E8F4FA]',
    border: 'border-[#9CCAE0]',
    iconColor: 'text-[#185F82]',
    Icon: Droplets,
  },
  {
    id: 'comida',
    label: 'Comida',
    spokenText: 'Quero comer',
    bg: 'bg-[#FDF3E3]',
    border: 'border-[#E6BE7D]',
    iconColor: 'text-[#8C5611]',
    Icon: Utensils,
  },
  {
    id: 'banheiro',
    label: 'Banheiro',
    spokenText: 'Preciso ir ao banheiro',
    bg: 'bg-[#EAF3F1]',
    border: 'border-[#9AC7BD]',
    iconColor: 'text-[#1E5C54]',
    Icon: Bath,
  },
  {
    id: 'dor',
    label: 'Dor',
    spokenText: 'Estou sentindo dor',
    bg: 'bg-[#FDECEC]',
    border: 'border-[#E6A3A3]',
    iconColor: 'text-[#9E2B2B]',
    Icon: HeartPulse,
  },
  {
    id: 'brincar',
    label: 'Brincar',
    spokenText: 'Quero brincar',
    bg: 'bg-[#EEF5E8]',
    border: 'border-[#AED094]',
    iconColor: 'text-[#39661E]',
    Icon: Gamepad2,
  },
  {
    id: 'mais',
    label: 'Mais',
    spokenText: 'Quero mais',
    bg: 'bg-[#EDF1FA]',
    border: 'border-[#A7BBE6]',
    iconColor: 'text-[#284B8C]',
    Icon: PlusCircle,
  },
  {
    id: 'acabou',
    label: 'Acabou',
    spokenText: 'Acabou',
    bg: 'bg-[#F3EDF8]',
    border: 'border-[#C5AFD9]',
    iconColor: 'text-[#5A397A]',
    Icon: CheckSquare,
  },
  {
    id: 'ajuda',
    label: 'Ajuda',
    spokenText: 'Preciso de ajuda',
    bg: 'bg-[#FFF0E6]',
    border: 'border-[#E6B28E]',
    iconColor: 'text-[#9A4716]',
    Icon: LifeBuoy,
  },
];

const ROUTINE_PRESETS = [
  'Brincar',
  'Comer',
  'Tomar banho',
  'Escovar dentes',
  'Guardar brinquedos',
  'Desligar a TV',
  'Descansar',
  'Dormir',
];

const DEFAULT_ADAPTATION: TVAdaptationPack = {
  hyperfocusTheme: 'Estímulos Calmos e Brincadeiras',
  speechPrompts: [
    { title: 'Pedir com a mão', cue: 'Apontar ou tocar no cartão', spokenPhrase: 'Eu quero mais!' },
    { title: 'Som de alegria', cue: 'Imitar o som juntos', spokenPhrase: 'Uau, olha só!' },
    { title: 'Escolher', cue: 'Mostrar duas opções', spokenPhrase: 'Quero esse aqui!' },
    { title: 'Pausar', cue: 'Avisar antes de parar', spokenPhrase: 'Agora acabou, vamos respirar.' },
  ],
  emotionPrompts: [
    { title: 'Feliz', cue: 'Sorriso tranquilo', spokenPhrase: 'Estou feliz!' },
    { title: 'Calmo', cue: 'Respiração devagar', spokenPhrase: 'Meu corpo está calmo.' },
    { title: 'Bravo', cue: 'Precisa de espaço', spokenPhrase: 'Estou bravo, preciso de ajuda.' },
    { title: 'Cansado', cue: 'Hora de descansar', spokenPhrase: 'Estou cansado.' },
  ],
};

interface TVModeTabProps {
  activeProfile: ChildProfile | null;
  routine: VisualRoutineState;
  onUpdateRoutine: (routine: VisualRoutineState) => void;
  adaptation: TVAdaptationPack | null;
  onSaveAdaptation: (pack: TVAdaptationPack) => void;
  isFullscreenTV: boolean;
  onSetFullscreenTV: (value: boolean) => void;
  onEnterTVReceiver: (roomCode: string) => void;
  onOpenAttendant?: () => void;
  onOpenTutorialVideo?: (startChapterId?: string) => void;
  suppressSync?: boolean;
  onRegisterCloudTVDevice?: (
    tvName: string,
    systemName: string
  ) => Promise<{ ok: true } | { ok: false; reason: string }>;
}

export const TVModeTab: React.FC<TVModeTabProps> = ({
  activeProfile,
  routine,
  onUpdateRoutine,
  adaptation,
  onSaveAdaptation,
  isFullscreenTV,
  onSetFullscreenTV,
  onEnterTVReceiver,
  onOpenAttendant,
  onOpenTutorialVideo,
  suppressSync = false,
  onRegisterCloudTVDevice,
}) => {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [tvSection, setTvSection] = useState<'ferramentas' | 'rotina' | 'estimulos' | 'caa'>(
    'ferramentas'
  );
  const [activeSensoryLevel, setActiveSensoryLevel] = useState<number>(2);
  const [breathingOnTV, setBreathingOnTV] = useState<boolean>(false);
  const [selectedObjId, setSelectedObjId] = useState<string | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [publicStatus, setPublicStatus] = useState<PublicShareStatus>('checking');
  const [useSameAccountTVLink, setUseSameAccountTVLink] = useState(false);

  const [remoteTVDevice, setRemoteTVDevice] = useState<TVDeviceInfo | null>(null);
  const [confirmedTV, setConfirmedTV] = useState<TVDeviceInfo | null>(() =>
    loadSavedConfirmedTV()
  );
  const [selectedBrand, setSelectedBrand] = useState<string>(
    () => loadSavedConfirmedTV()?.brand || 'Samsung'
  );
  const [customModelInput, setCustomModelInput] = useState<string>(
    () => loadSavedConfirmedTV()?.modelLabel || ''
  );
  const [tvConfirmNotice, setTvConfirmNotice] = useState<string | null>(null);

  const [savedPhoneSender, setSavedPhoneSender] = useState<PhoneSenderConfig | null>(() =>
    loadSavedPhoneSender()
  );
  const [phoneBrand, setPhoneBrand] = useState<string>(
    () => loadSavedPhoneSender()?.brand || 'Motorola'
  );
  const [phoneModelInput, setPhoneModelInput] = useState<string>(
    () => loadSavedPhoneSender()?.modelLabel || 'Motorola J34'
  );
  const [wirelessNotice, setWirelessNotice] = useState<string | null>(null);
  const [nearbyCastState, setNearbyCastState] = useState<
    'checking' | 'available' | 'none' | 'unsupported' | 'blocked_iframe'
  >('checking');
  const [activeRoomCode, setActiveRoomCode] = useState<string>(() =>
    loadSavedPhoneRoomCode()
  );
  const [roomCodeInput, setRoomCodeInput] = useState<string>(() =>
    loadSavedPhoneRoomCode()
  );
  const [roomCodeNotice, setRoomCodeNotice] = useState<string | null>(null);

  const [totalTimerSecs, setTotalTimerSecs] = useState<number>(300);
  const [remainingSecs, setRemainingSecs] = useState<number>(300);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const { landscapeMode, toggleLandscapeMode } = useAppOrientation();
  const currentPack = adaptation ?? DEFAULT_ADAPTATION;

  const refreshPublicStatus = React.useCallback(async () => {
    setPublicStatus('checking');
    const st = await checkPublicShareStatus();
    setPublicStatus(st);
  }, []);

  useEffect(() => {
    void refreshPublicStatus();
  }, [refreshPublicStatus]);

  const handleRemoteTVState = React.useCallback((st: TVSyncState) => {
    if (st.tvDevice) {
      setRemoteTVDevice(st.tvDevice);
      setSelectedBrand((curr) => (st.tvDevice?.brand ? st.tvDevice.brand : curr));
      if (st.tvDevice.confirmedByUser) {
        setConfirmedTV(st.tvDevice);
        saveConfirmedTV(st.tvDevice);
      }
    }
  }, []);

  const {
    connected,
    tvCount,
    sendStateToTV,
    sendSpeakToTV,
    confirmTVDevice,
    registerPhoneDevice,
    discoverNearbyTV,
  } = useTVCast({
    roomCode: activeRoomCode || DEFAULT_TV_ROOM,
    role: 'phone',
    enabled: true,
    onRemoteState: handleRemoteTVState,
  });

  // Auto-detecta Smart TV aberta no mesmo Wi-Fi e sincroniza código automaticamente
  useEffect(() => {
    if (tvCount > 0) return;
    let cancelled = false;
    const check = async () => {
      const found = await discoverNearbyTV();
      if (cancelled || !found?.found || !found.roomCode) return;
      const norm = normalizeTVRoomCode(found.roomCode);
      if (norm && norm !== activeRoomCode) {
        savePhoneRoomCode(norm);
        setActiveRoomCode(norm);
        setRoomCodeInput(norm);
        setRoomCodeNotice(`Smart TV encontrada automaticamente no mesmo Wi-Fi (canal ${norm})!`);
      }
    };
    void check();
    const id = window.setInterval(check, 6000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [tvCount, activeRoomCode, discoverNearbyTV]);

  useEffect(() => {
    if (!connected) return;
    void registerPhoneDevice({
      brand: phoneBrand,
      modelLabel: phoneModelInput.trim() || phoneBrand,
    });
  }, [connected, phoneBrand, phoneModelInput, activeRoomCode, registerPhoneDevice]);

  const isDevOrigin = isPrivateDevOrigin();
  const tvReceiverBase =
    useSameAccountTVLink && isDevOrigin
      ? getCurrentOrigin()
      : getPublicShareOrigin();
  const tvReceiverUrl = buildTvAppUrlForOrigin(tvReceiverBase, activeRoomCode);
  const tizenZipDownloadUrl = `/api/tv-app/samsung-tizen-zip?origin=${encodeURIComponent(
    tvReceiverBase
  )}`;

  useEffect(() => {
    QRCode.toDataURL(tvReceiverUrl, {
      width: 172,
      margin: 1,
      color: { dark: '#0F2925', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [tvReceiverUrl]);

  // Verifica em tempo real se o navegador consegue enxergar alguma TV próxima via Google Cast
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const inIframe = window.self !== window.top;
    const PresentationRequestCtor = (
      window as unknown as {
        PresentationRequest?: new (urls: string[]) => {
          getAvailability?: () => Promise<{
            value: boolean;
            onchange: (() => void) | null;
          }>;
        };
      }
    ).PresentationRequest;

    if (!PresentationRequestCtor) {
      setNearbyCastState(inIframe ? 'blocked_iframe' : 'unsupported');
      return;
    }

    let cancelled = false;
    let availabilityObj: { value: boolean; onchange: (() => void) | null } | null = null;

    const checkCast = async () => {
      try {
        const req = new PresentationRequestCtor([tvReceiverUrl]);
        if (!req.getAvailability) {
          if (!cancelled) setNearbyCastState(inIframe ? 'blocked_iframe' : 'unsupported');
          return;
        }
        const av = await req.getAvailability();
        availabilityObj = av;
        if (!cancelled) {
          setNearbyCastState(av.value ? 'available' : 'none');
        }
        av.onchange = () => {
          if (!cancelled) {
            setNearbyCastState(av.value ? 'available' : 'none');
          }
        };
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : '';
        if (inIframe || name === 'SecurityError' || name === 'NotAllowedError') {
          setNearbyCastState('blocked_iframe');
        } else {
          setNearbyCastState('none');
        }
      }
    };

    void checkCast();

    return () => {
      cancelled = true;
      if (availabilityObj) {
        availabilityObj.onchange = null;
      }
    };
  }, [tvReceiverUrl]);

  // Sincroniza estado completo para a TV sempre que algo muda no celular (exceto durante consulta ao vivo aberta)
  useEffect(() => {
    if (suppressSync) return;
    const mappedSection: 'consulta' | 'rotina' | 'estimulos' | 'caa' =
      tvSection === 'ferramentas' ? 'consulta' : tvSection;
    void sendStateToTV({
      childName: activeProfile?.name || '',
      tvSection: mappedSection,
      routine,
      adaptation: currentPack,
      timer: {
        totalTimerSecs,
        remainingSecs,
        timerRunning,
      },
    });
  }, [
    suppressSync,
    connected,
    activeProfile?.name,
    tvSection,
    routine,
    currentPack,
    totalTimerSecs,
    remainingSecs,
    timerRunning,
    sendStateToTV,
  ]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSecs((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          const endPhrase = `O tempo acabou! Agora é hora de ${routine.nextTitle}.`;
          speakPortuguese(endPhrase);
          void sendSpeakToTV('timer_end', endPhrase);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, routine.nextTitle, sendSpeakToTV]);

  const copyTVLink = async () => {
    try {
      await navigator.clipboard.writeText(tvReceiverUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setSentNotice(`Link direto da TV: ${tvReceiverUrl}`);
    }
  };

  const shareTVLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Lohan Consulta na TV',
          text: 'Abra este link direto na Smart TV para receber sem código:',
          url: tvReceiverUrl,
        });
        return;
      } catch {
        // Fallback para copiar
      }
    }
    await copyTVLink();
  };

  const handleSendToTVNow = async () => {
    setSentNotice(null);
    const mappedSection: 'consulta' | 'rotina' | 'estimulos' | 'caa' =
      tvSection === 'ferramentas' ? 'consulta' : tvSection;
    await sendStateToTV(
      {
        childName: activeProfile?.name || '',
        tvSection: mappedSection,
        routine,
        adaptation: currentPack,
        timer: {
          totalTimerSecs,
          remainingSecs,
          timerRunning,
        },
      },
      true
    );

    const readyText = activeProfile
      ? `Tela enviada para ${activeProfile.name}`
      : 'Tela enviada para a TV';
    void sendSpeakToTV('tv_ready', readyText);

    const nav = navigator as Navigator & {
      presentation?: {
        defaultRequest?: unknown;
      };
    };
    const PresentationRequestCtor = (
      window as unknown as {
        PresentationRequest?: new (urls: string[]) => {
          start: () => Promise<unknown>;
        };
      }
    ).PresentationRequest;

    if (PresentationRequestCtor && nav.presentation) {
      try {
        const req = new PresentationRequestCtor([tvReceiverUrl]);
        await req.start();
        setSentNotice(
          'TV conectada ao Lohan Consulta! Mesmo com outro programa passando, a tela do Lohan Consulta assume a TV automaticamente.'
        );
        return;
      } catch (err) {
        const errName = err instanceof DOMException ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'SecurityError') {
          setSentNotice(
            'A detecção automática de TV próxima foi bloqueada porque o app está aberto dentro da prévia (iframe). Toque em "Abrir app em aba própria" abaixo para liberar a busca do navegador — ou use o app SmartThings no Motorola para espelhar na Smart TV Samsung.'
          );
          return;
        }
        if (errName === 'NotFoundError') {
          setSentNotice(
            phoneBrand.toLowerCase().includes('motorola') &&
              selectedBrand.toLowerCase().includes('samsung')
              ? 'Nenhuma TV com Chromecast/Google TV foi encontrada. O Motorola não consegue espelhar direto para a Smart TV Samsung pelo botão do navegador nem pelo SmartThings (pois não são compatíveis entre si). Para conectar sem fio: abra o link abaixo no navegador "Internet" da própria TV Samsung (após publicar o app) ou conecte um Chromecast na TV.'
              : 'Nenhuma TV compatível com Google Cast/Chromecast apareceu na rede Wi‑Fi para o navegador. Confirme se celular e TV estão no mesmo Wi‑Fi ou abra o link no navegador da própria TV.'
          );
          return;
        }
      }
    }

    if (tvCount > 0) {
      setSentNotice(
        `Conectado! Sua ${confirmedTV?.modelLabel || `TV ${selectedBrand}`} está com a tela aberta e recebendo ao vivo (${tvCount}).`
      );
    } else if (publicStatus === 'unpublished') {
      setSentNotice(
        'Ainda não conectou (0 TVs abertas): o aplicativo ainda não foi publicado (o link público da TV dá erro 404) e o Motorola não consegue espelhar direto para TV Samsung sem Chromecast. Para testar com a TV agora, gere o QR da sua conta abaixo e tente abrir no navegador da TV com sua conta Google, ou publique o app primeiro.'
      );
    } else if (
      phoneBrand.toLowerCase().includes('motorola') &&
      selectedBrand.toLowerCase().includes('samsung')
    ) {
      setSentNotice(
        `Nenhuma TV conectada ainda (0 TVs). O ${phoneModelInput.trim() || 'Motorola'} não consegue ligar ou espelhar na TV Samsung sozinho pelo Wi‑Fi: abra o navegador "Internet" dentro da Smart TV Samsung com o endereço abaixo até aparecer "Smart TV conectada".`
      );
    } else {
      setSentNotice(
        'Nenhuma TV conectada ainda (0 TVs). Abra o endereço abaixo no navegador da sua Smart TV até o status mudar para "Smart TV conectada".'
      );
    }
  };

  const enterTVMode = async () => {
    onSetFullscreenTV(true);
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignora restrição de iframe
    }
  };

  const exitTVMode = async () => {
    onSetFullscreenTV(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore
    }
  };

  const handleTapCard = (id: string, spokenText: string) => {
    setActiveCardId(id);
    speakPortuguese(spokenText, () => {
      setActiveCardId((curr) => (curr === id ? null : curr));
    });
    sendSpeakToTV(id, spokenText);
    window.setTimeout(() => {
      setActiveCardId((curr) => (curr === id ? null : curr));
    }, 1200);
  };

  const selectTimerMinutes = (mins: number) => {
    setTimerRunning(false);
    setTotalTimerSecs(mins * 60);
    setRemainingSecs(mins * 60);
  };

  const progressRatio = totalTimerSecs > 0 ? remainingSecs / totalTimerSecs : 0;
  const timerColor =
    progressRatio > 0.4
      ? 'bg-[#2E6F67]'
      : progressRatio > 0.15
      ? 'bg-[#C58B2A]'
      : 'bg-[#B83B3B]';

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleGenerateTVAdaptation = async () => {
    if (!activeProfile) return;
    setIsLoadingAI(true);
    setAiError(null);
    try {
      const response = await fetch('/api/ai/tv-adaptations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: activeProfile }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao adaptar estímulos.');
      }
      onSaveAdaptation(data as TVAdaptationPack);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao gerar estímulos.');
    } finally {
      setIsLoadingAI(false);
    }
  };

  const renderInteractiveCanvas = (fullscreen: boolean) => (
    <div
      className={`${
        fullscreen
          ? 'fixed inset-0 z-50 bg-[#F4F6F5] overflow-y-auto p-4 sm:p-8 flex flex-col gap-6'
          : 'space-y-8'
      }`}
    >
      {/* Barra superior limpa do Modo TV */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-[#DCE4E1] overflow-x-auto">
          <button
            type="button"
            onClick={() => setTvSection('ferramentas')}
            className={`min-h-[46px] px-4 sm:px-5 rounded-xl text-sm sm:text-base font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tvSection === 'ferramentas'
                ? 'bg-[#2E6F67] text-white'
                : 'text-[#394A47] hover:bg-[#EAF3F1]'
            }`}
          >
            Ferramentas Clínicas
          </button>
          <button
            type="button"
            onClick={() => setTvSection('rotina')}
            className={`min-h-[46px] px-4 sm:px-5 rounded-xl text-sm sm:text-base font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tvSection === 'rotina'
                ? 'bg-[#2E6F67] text-white'
                : 'text-[#394A47] hover:bg-[#EAF3F1]'
            }`}
          >
            Agora / Depois e Timer
          </button>
          <button
            type="button"
            onClick={() => setTvSection('estimulos')}
            className={`min-h-[46px] px-4 sm:px-5 rounded-xl text-sm sm:text-base font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tvSection === 'estimulos'
                ? 'bg-[#2E6F67] text-white'
                : 'text-[#394A47] hover:bg-[#EAF3F1]'
            }`}
          >
            Fono e Emoções
          </button>
          <button
            type="button"
            onClick={() => setTvSection('caa')}
            className={`min-h-[46px] px-4 sm:px-5 rounded-xl text-sm sm:text-base font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tvSection === 'caa'
                ? 'bg-[#2E6F67] text-white'
                : 'text-[#394A47] hover:bg-[#EAF3F1]'
            }`}
          >
            Prancha CAA (Opcional)
          </button>
        </div>

        {fullscreen ? (
          <button
            type="button"
            onClick={exitTVMode}
            className="min-h-[48px] px-5 rounded-xl bg-[#182422] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            <span>Sair da Tela Cheia</span>
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {onOpenAttendant && (
              <button
                type="button"
                onClick={onOpenAttendant}
                className="min-h-[48px] px-4 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Consulta pela Câmera na TV</span>
              </button>
            )}
            {onOpenTutorialVideo && (
              <button
                type="button"
                onClick={() => onOpenTutorialVideo('prancha')}
                className="min-h-[48px] px-4 rounded-xl border border-[#BFD9D2] bg-[#EAF3F1] hover:bg-[#D8EAE5] text-[#183F3A] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 text-[#2E6F67]" />
                <span>Ver vídeo: Ferramentas</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleLandscapeMode}
              className="min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <RotateCw className="w-4 h-4 text-[#2E6F67]" />
              <span>{landscapeMode ? 'Tela em pé' : 'Deitar app'}</span>
            </button>
            <button
              type="button"
              onClick={enterTVMode}
              className="min-h-[48px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Tv className="w-4 h-4 text-[#F4C983]" />
              <span>Tela Cheia neste Aparelho</span>
            </button>
          </div>
        )}
      </div>

      {/* 1. Ferramentas Clínicas Reais para Consulta & Estímulo na TV */}
      {tvSection === 'ferramentas' && (() => {
        const favoriteObjs = extractChildFavoriteObjects(activeProfile);
        const sendClinicalToolToTV = (patch: Record<string, unknown>, spoken?: string) => {
          void sendStateToTV(
            {
              childName: activeProfile?.name || '',
              tvSection: 'consulta',
              consultation: {
                active: true,
                specialistKey: 'to',
                specialistLabel: 'Dra. Helena · Terapeuta Ocupacional',
                childName: activeProfile?.name || '',
                caregiverName: '',
                patientSpeech:
                  spoken ||
                  (activeProfile
                    ? `Oi ${activeProfile.name}, vamos fazer essa atividade juntos com calma!`
                    : 'Vamos fazer essa atividade juntos com calma!'),
                caregiverGuidance:
                  'Ferramenta clínica ativa na Smart TV para estimular e acompanhar o paciente.',
                interactionCue: 'Acompanhe na tela da TV',
                calmStatus: 'em_regulacao',
                evaluationSummary: '',
                comparisonWithPrevious: '',
                sessionCycle: 1,
                needsRepeatSession: false,
                didSwitchSpecialist: false,
                cameraActive: false,
                updatedAt: Date.now(),
                ...patch,
              },
            },
            true
          );
          if (spoken) {
            speakPortuguese(spoken);
            void sendSpeakToTV(`tool_${Date.now()}`, spoken, {
              specialistKey: 'to',
              label: 'Dra. Helena · Terapeuta Ocupacional',
            });
          }
        };

        return (
          <section className="space-y-6">
            {/* A. Objetos Favoritos do Cadastro para Mostrar Grande na TV */}
            <div className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#182422] flex items-center gap-2">
                    <Gift className="w-5 h-5 text-[#B87314]" />
                    <span>
                      Objetos Favoritos de {activeProfile?.name || 'seu filho'} (do Cadastro)
                    </span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4B5D59] mt-0.5">
                    Toque em um objeto para o especialista mostrar bem grande na TV e estimular o olhar, a fala e o vínculo.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {favoriteObjs.map((obj) => {
                  const active = selectedObjId === obj.id;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => {
                        setSelectedObjId(obj.id);
                        sendClinicalToolToTV(
                          {
                            activeClinicalTool: 'objeto_favorito',
                            shownObject: obj,
                            interactionCue: `Olha o ${obj.name} aqui na TV!`,
                          },
                          obj.interactionPrompt
                        );
                      }}
                      className={`p-3.5 rounded-2xl border-2 text-center flex flex-col items-center gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#FFF5DF] border-[#B87314]'
                          : 'bg-[#FAFCFB] border-[#DCE4E1] hover:bg-[#FFF9EC]'
                      }`}
                    >
                      <div
                        className="w-16 h-16"
                        dangerouslySetInnerHTML={{ __html: obj.svgMarkup || '' }}
                      />
                      <span className="text-sm font-bold text-[#182422]">{obj.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* B. Termômetro Sensorial (1 a 5) + Respiração Guiada (TO) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#182422] flex items-center gap-2">
                    <Activity className="w-5 h-5 text-[#2E6F67]" />
                    <span>Termômetro Sensorial e Emocional (1 a 5)</span>
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {SENSORY_THERMOMETER_LEVELS.map((lv) => {
                    const active = activeSensoryLevel === lv.level;
                    return (
                      <button
                        key={lv.level}
                        type="button"
                        onClick={() => {
                          setActiveSensoryLevel(lv.level);
                          sendClinicalToolToTV({
                            activeClinicalTool: 'termometro',
                            sensoryLevel: lv.level,
                            interactionCue: `Nível ${lv.level}: ${lv.shortLabel}`,
                            caregiverGuidance: lv.clinicalAction,
                          });
                        }}
                        className={`p-3 rounded-2xl border text-left cursor-pointer ${
                          active
                            ? 'border-[#0F2925] ring-2 ring-[#0F2925] bg-[#F4F8F7]'
                            : 'border-[#DCE4E1] bg-white hover:bg-[#F4F6F5]'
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
                        <div className="text-[11px] text-[#4B5D59] mt-1 leading-snug">
                          {lv.clinicalAction}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#182422] flex items-center gap-2">
                    <Wind className="w-5 h-5 text-[#2E6F67]" />
                    <span>Respiração Guiada &amp; Fono (Gestos e Sons)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !breathingOnTV;
                      setBreathingOnTV(next);
                      sendClinicalToolToTV(
                        {
                          activeClinicalTool: next ? 'respiracao' : undefined,
                          breathingActive: next,
                          interactionCue: 'Respire devagar acompanhando o círculo',
                        },
                        next
                          ? 'Vamos respirar bem devagar juntos: puxa o ar cheirando a florzinha... e solta soprando a velinha.'
                          : undefined
                      );
                    }}
                    className={`min-h-[42px] px-4 rounded-xl text-xs font-bold cursor-pointer ${
                      breathingOnTV
                        ? 'bg-[#0F2925] text-white'
                        : 'bg-[#EAF3F1] text-[#183F3A] border border-[#BFD9D2]'
                    }`}
                  >
                    {breathingOnTV ? 'Respiração Ativa na TV' : 'Abrir Respiração na TV'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CLINICAL_FONO_CUES.map((cue) => (
                    <button
                      key={cue.id}
                      type="button"
                      onClick={() =>
                        sendClinicalToolToTV(
                          {
                            specialistKey: 'fono',
                            specialistLabel: 'Fga. Camila · Fonoaudióloga',
                            activeClinicalTool: 'fono_gestos',
                            fonoCue: {
                              title: cue.title,
                              gesture: cue.gesture,
                              instruction: cue.instruction,
                            },
                            interactionCue: `${cue.title}: ${cue.gesture}`,
                          },
                          cue.spokenPhrase
                        )
                      }
                      className="p-3 rounded-2xl bg-[#FAFCFB] border border-[#DCE4E1] hover:bg-[#EAF3F1] text-left cursor-pointer"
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
            </div>

            {/* C. Orientação de Exercícios e Estímulo para o Responsável fazer em casa */}
            <div className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#182422] flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[#2E6F67]" />
                  <span>Exercícios de Estímulo em Casa para o Responsável</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5D59] mt-0.5">
                  Atividades práticas usadas em consultório de TO, ABA e Fono para você aplicar com tranquilidade em casa e acompanhar a evolução.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {CLINICAL_HOME_EXERCISES.map((ex, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[#F4F8F7] border border-[#CFE0DC] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-[#2E6F67]">
                        Duração: {ex.durationMinutes} min
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">{ex.title}</h3>
                      <p className="text-xs text-[#394A47] font-medium">Objetivo: {ex.goal}</p>
                      <ol className="list-decimal pl-4 space-y-1 text-xs text-[#182422]">
                        {ex.stepByStep.map((s, sIdx) => (
                          <li key={sIdx}>{s}</li>
                        ))}
                      </ol>
                      <div className="text-[11px] text-[#185B46] bg-white rounded-xl p-2">
                        <strong>Como elogiar:</strong> {ex.howToPraise}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        sendClinicalToolToTV({
                          caregiverExercise: ex,
                          interactionCue: `Exercício: ${ex.title}`,
                          caregiverGuidance: ex.goal,
                        })
                      }
                      className="w-full min-h-[42px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs font-bold cursor-pointer"
                    >
                      Exibir este exercício na TV
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      })()}

      {/* 4. Prancha de Comunicação Alternativa (CAA) — Opcional */}
      {tvSection === 'caa' && (
        <section className="space-y-4">
          {!fullscreen && (
            <p className="text-sm text-[#4B5D59]">
              Prancha opcional de cartões com voz: só aparece na TV se você selecionar esta aba.
            </p>
          )}
          <div
            className={`grid gap-4 sm:gap-5 ${
              fullscreen
                ? 'grid-cols-2 sm:grid-cols-4 flex-1'
                : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {CAA_CARDS.map((card) => {
              const Icon = card.Icon;
              const speaking = activeCardId === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleTapCard(card.id, card.spokenText)}
                  className={`min-h-[150px] sm:min-h-[190px] p-5 rounded-3xl border-2 flex flex-col items-center justify-center gap-4 transition-transform active:scale-[0.97] cursor-pointer ${
                    card.bg
                  } ${card.border} ${
                    speaking ? 'ring-4 ring-[#2E6F67] scale-[1.02]' : ''
                  }`}
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/85 flex items-center justify-center shadow-xs">
                    <Icon className={`w-10 h-10 sm:w-12 sm:h-12 ${card.iconColor}`} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl font-bold text-[#182422]">
                      {card.label}
                    </span>
                    <Volume2 className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Rotina Visual (Agora / Depois) e Timer Visual Colorido */}
      {tvSection === 'rotina' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch gap-4">
            <button
              type="button"
              onClick={() => {
                const phrase = `Agora é hora de ${routine.nowTitle}`;
                speakPortuguese(phrase);
                sendSpeakToTV('now', phrase);
              }}
              className="bg-white rounded-3xl border-2 border-[#2E6F67] p-7 sm:p-10 text-center flex flex-col items-center justify-center gap-3 cursor-pointer hover:bg-[#F7FBFA] transition-colors"
            >
              <span className="text-sm font-bold tracking-wide text-[#2E6F67]">
                AGORA
              </span>
              <span className="text-3xl sm:text-4xl font-bold text-[#182422]">
                {routine.nowTitle}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#4B5D59]">
                <Volume2 className="w-4 h-4 text-[#2E6F67]" />
                Toque para ouvir e mostrar na TV
              </span>
            </button>

            <div className="flex items-center justify-center py-2">
              <div className="w-12 h-12 rounded-full bg-[#EAF3F1] text-[#2E6F67] flex items-center justify-center rotate-90 md:rotate-0">
                <ArrowRight className="w-6 h-6" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const phrase = `Depois vamos ${routine.nextTitle}`;
                speakPortuguese(phrase);
                sendSpeakToTV('next', phrase);
              }}
              className="bg-white rounded-3xl border-2 border-[#CBD8D3] p-7 sm:p-10 text-center flex flex-col items-center justify-center gap-3 cursor-pointer hover:bg-[#FAFCFB] transition-colors"
            >
              <span className="text-sm font-bold tracking-wide text-[#325A7D]">
                DEPOIS
              </span>
              <span className="text-3xl sm:text-4xl font-bold text-[#182422]">
                {routine.nextTitle}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#4B5D59]">
                <Volume2 className="w-4 h-4 text-[#325A7D]" />
                Toque para ouvir e mostrar na TV
              </span>
            </button>
          </div>

          {!fullscreen && (
            <div className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label htmlFor="now-routine" className="block text-sm font-bold text-[#182422] mb-2">
                  Definir atividade AGORA
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {ROUTINE_PRESETS.slice(0, 4).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onUpdateRoutine({ ...routine, nowTitle: p })}
                      className="min-h-[40px] px-3 rounded-xl bg-[#ECF1EF] hover:bg-[#DCE7E3] text-xs font-semibold text-[#182422] cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  id="now-routine"
                  type="text"
                  value={routine.nowTitle}
                  onChange={(e) => onUpdateRoutine({ ...routine, nowTitle: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
                />
              </div>

              <div>
                <label htmlFor="next-routine" className="block text-sm font-bold text-[#182422] mb-2">
                  Definir atividade DEPOIS
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {ROUTINE_PRESETS.slice(4).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onUpdateRoutine({ ...routine, nextTitle: p })}
                      className="min-h-[40px] px-3 rounded-xl bg-[#ECF1EF] hover:bg-[#DCE7E3] text-xs font-semibold text-[#182422] cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  id="next-routine"
                  type="text"
                  value={routine.nextTitle}
                  onChange={(e) => onUpdateRoutine({ ...routine, nextTitle: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
                />
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#2E6F67]">
                  <Clock className="w-4 h-4" />
                  <span>Timer Visual para Transição sem Crise</span>
                </div>
                <div className="font-mono-num text-4xl sm:text-5xl font-bold text-[#182422] mt-1">
                  {formatTimer(remainingSecs)}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[1, 2, 5, 10].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => selectTimerMinutes(m)}
                    className={`min-h-[44px] px-4 rounded-xl text-sm font-bold font-mono-num cursor-pointer ${
                      totalTimerSecs === m * 60
                        ? 'bg-[#182422] text-white'
                        : 'bg-[#ECF1EF] text-[#182422] hover:bg-[#DCE7E3]'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full h-10 sm:h-12 rounded-2xl bg-[#E8EEEC] overflow-hidden p-1.5">
              <div
                className={`h-full rounded-xl transition-all duration-500 ${timerColor}`}
                style={{ width: `${Math.max(4, Math.round(progressRatio * 100))}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="min-h-[52px] px-7 rounded-xl bg-[#2E6F67] hover:bg-[#235750] text-white font-bold text-base inline-flex items-center gap-2 cursor-pointer"
              >
                {timerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                <span>{timerRunning ? 'Pausar Timer' : 'Iniciar Timer'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setRemainingSecs(totalTimerSecs);
                }}
                className="min-h-[52px] px-5 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reiniciar</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3. Estímulos de Fono e Emoções adaptados ao hiperfoco */}
      {tvSection === 'estimulos' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-6">
            <div>
              <div className="text-xs font-bold text-[#2E6F67]">
                Tema conectado ao hiperfoco
              </div>
              <h2 className="text-xl font-bold text-[#182422] mt-0.5">
                {currentPack.hyperfocusTheme}
              </h2>
            </div>
            {!fullscreen && activeProfile && (
              <button
                type="button"
                onClick={handleGenerateTVAdaptation}
                disabled={isLoadingAI}
                className="min-h-[48px] px-5 rounded-xl bg-[#2E6F67] hover:bg-[#235750] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {isLoadingAI
                    ? 'Adaptando ao hiperfoco...'
                    : `Adaptar para ${activeProfile.name}`}
                </span>
              </button>
            )}
          </div>

          {aiError && (
            <div className="p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-sm text-[#8E2A2A]">
              {aiError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-[#182422] flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-[#9B6523]" />
                <span>Brincadeiras de Fala (toque para ouvir)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentPack.speechPrompts.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleTapCard(`sp_${idx}`, item.spokenPhrase)}
                    className="min-h-[124px] p-5 rounded-2xl bg-[#F8F0E4] border border-[#E7D4BA] text-left flex flex-col justify-between gap-2 hover:brightness-98 active:scale-[0.98] transition cursor-pointer"
                  >
                    <div>
                      <div className="text-lg font-bold text-[#182422]">{item.title}</div>
                      <div className="text-sm text-[#5F4423] mt-1">{item.cue}</div>
                    </div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#7C4E18]">
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>“{item.spokenPhrase}”</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-bold text-[#182422] flex items-center gap-2">
                <Smile className="w-5 h-5 text-[#325A7D]" />
                <span>Como estou me sentindo (Emoções)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentPack.emotionPrompts.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleTapCard(`em_${idx}`, item.spokenPhrase)}
                    className="min-h-[124px] p-5 rounded-2xl bg-[#EAF0F6] border border-[#C6D5E4] text-left flex flex-col justify-between gap-2 hover:brightness-98 active:scale-[0.98] transition cursor-pointer"
                  >
                    <div>
                      <div className="text-lg font-bold text-[#182422]">{item.title}</div>
                      <div className="text-sm text-[#35526B] mt-1">{item.cue}</div>
                    </div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#244664]">
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>“{item.spokenPhrase}”</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );

  const activeBrandMeta =
    TV_BRAND_OPTIONS.find((b) => b.brand === selectedBrand) || TV_BRAND_OPTIONS[0];

  const handleConfirmTVModel = async (overrideDevice?: TVDeviceInfo) => {
    const baseDevice: TVDeviceInfo = overrideDevice || {
      brand: selectedBrand,
      systemName:
        remoteTVDevice?.brand === selectedBrand
          ? remoteTVDevice.systemName
          : activeBrandMeta.systemName,
      modelLabel:
        customModelInput.trim() ||
        (remoteTVDevice?.brand === selectedBrand
          ? remoteTVDevice.modelLabel
          : activeBrandMeta.defaultModelLabel),
      screenSize: remoteTVDevice?.screenSize || 'Smart TV',
      detectedAutomatically: Boolean(
        remoteTVDevice?.detectedAutomatically && remoteTVDevice.brand === selectedBrand
      ),
      confirmedByUser: true,
      confirmedAt: new Date().toISOString(),
    };
    const confirmed = await confirmTVDevice(baseDevice);
    const finalDevice = confirmed || baseDevice;
    setConfirmedTV(finalDevice);
    saveConfirmedTV(finalDevice);
    setCustomModelInput(finalDevice.modelLabel);
    setTvConfirmNotice(
      `Modelo confirmado e vinculado ao seu celular: ${finalDevice.modelLabel}.`
    );
  };

  const activePhoneMeta =
    PHONE_BRAND_OPTIONS.find((p) => p.brand === phoneBrand) || PHONE_BRAND_OPTIONS[0];

  const wirelessGuide = getWirelessCastGuide(
    phoneBrand,
    phoneModelInput,
    selectedBrand
  );

  const handleSaveWirelessConfig = async (
    overridePhoneBrand?: string,
    overridePhoneModel?: string,
    overrideTvBrand?: string,
    overrideTvModel?: string
  ) => {
    const finalPhoneBrand = overridePhoneBrand || phoneBrand;
    const finalPhoneModel =
      (overridePhoneModel ?? phoneModelInput).trim() ||
      activePhoneMeta.defaultModelLabel;
    const finalTvBrand = overrideTvBrand || selectedBrand;
    const tvMeta =
      TV_BRAND_OPTIONS.find((b) => b.brand === finalTvBrand) || TV_BRAND_OPTIONS[0];
    const finalTvModel =
      (overrideTvModel ?? customModelInput).trim() || tvMeta.defaultModelLabel;

    setPhoneBrand(finalPhoneBrand);
    setPhoneModelInput(finalPhoneModel);
    setSelectedBrand(finalTvBrand);
    setCustomModelInput(finalTvModel);

    const nextPhone: PhoneSenderConfig = {
      brand: finalPhoneBrand,
      modelLabel: finalPhoneModel,
      preferredMethod: finalTvBrand.toLowerCase().includes('samsung')
        ? 'smartthings_mirror'
        : 'chromecast_cast',
      savedAt: new Date().toISOString(),
    };
    setSavedPhoneSender(nextPhone);
    savePhoneSender(nextPhone);

    const nextTv: TVDeviceInfo = {
      brand: finalTvBrand,
      systemName: tvMeta.systemName,
      modelLabel: finalTvModel,
      screenSize: remoteTVDevice?.screenSize || 'Smart TV Wi‑Fi',
      detectedAutomatically: false,
      confirmedByUser: true,
      confirmedAt: new Date().toISOString(),
    };
    const confirmed = await confirmTVDevice(nextTv);
    const finalDevice = confirmed || nextTv;
    setConfirmedTV(finalDevice);
    saveConfirmedTV(finalDevice);
    let slotLimitReached = false;
    if (onRegisterCloudTVDevice) {
      const slotRes = await onRegisterCloudTVDevice(
        finalDevice.modelLabel,
        finalDevice.systemName
      );
      if (!slotRes.ok && slotRes.reason === 'LIMIT_5_REACHED') {
        slotLimitReached = true;
      }
    }
    setTvConfirmNotice(
      slotLimitReached
        ? `Preferência local salva (${finalDevice.modelLabel}), mas a conta privada atingiu o limite de 5 aparelhos. Remova um aparelho em "Conta" para registrar esta TV.`
        : tvCount > 0
        ? `Modelo salvo e TV conectada agora: ${finalDevice.modelLabel}.`
        : `Preferência de TV salva: ${finalDevice.modelLabel}. Atenção: nenhuma TV está conectada ainda (0 TVs abertas).`
    );
    setWirelessNotice(
      tvCount > 0
        ? `Preferência salva (${finalPhoneModel} → ${finalDevice.modelLabel}) e TV conectada ao vivo!`
        : `Preferência salva (${finalPhoneModel} → ${finalDevice.modelLabel}), mas atenção: ISSO NÃO CONECTA A TV SOZINHO (0 TVs conectadas agora). Veja abaixo o motivo real e o que precisa abrir na TV.`
    );
  };

  return (
    <div className="space-y-6">
      {!isFullscreenTV && (
        <>
          <header className="rounded-3xl bg-[#0F2925] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <div className="text-xs sm:text-sm font-semibold text-[#9ED0C7]">
                Transmissão Sem Cabo (Wi‑Fi) · Celular → Smart TV
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
                Transmitir do Celular para a Smart TV
              </h1>
              <p className="text-sm sm:text-base text-[#D2E4E0] mt-1.5 max-w-2xl">
                Configure seu celular (ex: <strong>Motorola J34</strong>) e sua Smart TV (ex: <strong>Samsung</strong>) para transmitir totalmente sem fios pelo Wi‑Fi.
              </p>
            </div>
            {onOpenTutorialVideo && (
              <button
                type="button"
                onClick={() => onOpenTutorialVideo('tv')}
                className="min-h-[48px] px-5 rounded-2xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
              >
                <PlayCircle className="w-5 h-5 shrink-0" />
                <span>Ver Vídeo: Como ligar na TV</span>
              </button>
            )}
          </header>

          {/* Configurador dedicado de Transmissão Sem Cabo (Celular -> Smart TV) */}
          <section className="rounded-3xl bg-white border border-[#DCE4E1] p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#182422] flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#2E6F67]" />
                  <span>Configurar Celular para Transmissão Sem Cabo</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5D59] mt-0.5">
                  Escolha seu aparelho e a TV para receber o passo a passo exato de envio sem cabo.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  void handleSaveWirelessConfig(
                    'Motorola',
                    'Motorola J34',
                    'Samsung',
                    'Smart TV Samsung'
                  )
                }
                className="min-h-[44px] px-4 rounded-xl bg-[#EAF3F1] hover:bg-[#D8EAE5] border border-[#BFD9D2] text-[#183F3A] text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
              >
                <Cast className="w-4 h-4 text-[#2E6F67]" />
                <span>Atalho: Motorola J34 → TV Samsung</span>
              </button>
            </div>

            {savedPhoneSender && confirmedTV?.confirmedByUser && (
              <div
                className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex flex-wrap items-center gap-2 ${
                  tvCount > 0
                    ? 'bg-[#EAF3F1] border-[#BFD9D2] text-[#183F3A]'
                    : 'bg-[#FDF6E8] border-[#E7C98F] text-[#5F3C07]'
                }`}
              >
                {tvCount > 0 ? (
                  <CheckCircle2 className="w-4 h-4 text-[#2E6F67] shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#9B6523] shrink-0" />
                )}
                <span>
                  {tvCount > 0
                    ? `Conectado ao vivo: ${savedPhoneSender.modelLabel} → ${confirmedTV.modelLabel} (${tvCount} TV)`
                    : `Aparelhos salvos (${savedPhoneSender.modelLabel} → ${confirmedTV.modelLabel}), mas 0 TVs conectadas agora`}
                </span>
              </div>
            )}

            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wide text-[#4B5D59]">
                1. Seu celular transmissor
              </div>
              <div className="flex flex-wrap gap-2">
                {PHONE_BRAND_OPTIONS.map((opt) => {
                  const active = phoneBrand === opt.brand;
                  return (
                    <button
                      key={opt.brand}
                      type="button"
                      onClick={() => {
                        setPhoneBrand(opt.brand);
                        setPhoneModelInput(opt.defaultModelLabel);
                      }}
                      className={`min-h-[42px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2925] border-[#0F2925] text-white'
                          : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                      }`}
                    >
                      {opt.brand}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                <div className="flex-1 relative">
                  <Smartphone className="w-4 h-4 text-[#546662] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={phoneModelInput}
                    onChange={(e) => setPhoneModelInput(e.target.value)}
                    placeholder={`Modelo do celular (ex: ${activePhoneMeta.defaultModelLabel})`}
                    aria-label="Modelo do celular"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveWirelessConfig()}
                  className="min-h-[46px] px-5 rounded-xl bg-[#2E6F67] hover:bg-[#235750] text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Salvar Transmissão Sem Cabo</span>
                </button>
              </div>
            </div>

            {wirelessNotice && (
              <div className="p-3.5 rounded-2xl bg-[#F2FAF6] border border-[#B6DFCD] text-xs sm:text-sm text-[#185B46] font-semibold">
                {wirelessNotice}
              </div>
            )}

            {/* Guia exato para o par escolhido (ex: Motorola J34 -> Smart TV Samsung) */}
            <div className="rounded-2xl bg-[#FAFCFB] border border-[#DCE4E1] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
                  {wirelessGuide.headline}
                </h3>
                <span className="text-xs font-bold text-[#2E6F67]">
                  {wirelessGuide.recommendedMethodLabel}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#5F4423] bg-[#FDF8EE] border border-[#E7D4BA] rounded-xl p-3 leading-relaxed">
                {wirelessGuide.compatibilityNote}
              </p>
              <ol className="space-y-2 text-xs sm:text-sm text-[#22312E] list-decimal pl-5">
                {wirelessGuide.steps.map((step, i) => (
                  <li key={i} className="leading-relaxed">
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Painel Direto Celular -> Smart TV (Zero Código + QR Code + Confirmação de Modelo) */}
          <section className="rounded-3xl bg-white border border-[#DCE4E1] p-5 sm:p-7 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 items-center">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold">
                  <Wifi
                    className={`w-5 h-5 shrink-0 ${
                      tvCount > 0 ? 'text-[#2E6F67]' : 'text-[#8C5611]'
                    }`}
                  />
                  <span className={tvCount > 0 ? 'text-[#183F3A]' : 'text-[#8E2A2A]'}>
                    {tvCount > 0
                      ? `Smart TV conectada e aceitando tudo ao vivo (${tvCount})`
                      : connected
                      ? 'Nenhuma TV conectada ainda (0 TVs abertas neste canal)'
                      : 'Conectando ao servidor do app...'}
                  </span>
                </div>

                {/* Diagnóstico honesto da detecção de TV próxima no celular */}
                <div className="p-3.5 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] text-xs sm:text-sm text-[#22312E] space-y-2">
                  <div className="font-bold text-[#0F2925]">
                    Diagnóstico real da conexão com a TV:
                  </div>
                  <ul className="space-y-1 text-xs text-[#394A47] list-disc pl-4">
                    <li>
                      <strong>Detecção direta pelo navegador:</strong>{' '}
                      {nearbyCastState === 'available'
                        ? 'TV com Chromecast/Google TV encontrada na rede — toque em "Ligar para a TV / Enviar Agora".'
                        : nearbyCastState === 'blocked_iframe'
                        ? 'Bloqueada dentro da prévia incorporada. Abra o app em uma aba própria do navegador para liberar (só detecta Chromecast/Google TV).'
                        : nearbyCastState === 'unsupported'
                        ? 'Este navegador não suporta busca direta de TV (Chrome no Android suporta apenas Chromecast/Google TV, não Smart TV Samsung).'
                        : 'Nenhuma TV com Chromecast/Google TV encontrada. Motorola não espelha direto para Smart TV Samsung (nem pelo SmartThings). Sem Chromecast, é preciso abrir o link no navegador "Internet" da própria TV Samsung.'}
                    </li>
                    <li>
                      <strong>Status do link da TV:</strong>{' '}
                      {publicStatus === 'live'
                        ? 'Link público publicado e pronto para abrir na TV.'
                        : publicStatus === 'checking'
                        ? 'Verificando se o link público está publicado...'
                        : 'App ainda não publicado (link público retorna 404 na TV). Por isso a TV não abre o link público sozinha — só testando com "Gerar QR da minha conta" (com login Google na TV) ou publicando o app.'}
                    </li>
                  </ul>
                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#0F2925] text-white text-xs font-bold inline-flex items-center gap-2"
                    >
                      <span>Abrir app em aba própria (fora da prévia)</span>
                    </a>
                  )}
                </div>

                {/* Pareamento por Código + App Compatível Smart TV Samsung (/tv-app) */}
                <div className="p-4 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0F2925] flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-[#2E6F67]" />
                        <span>App Compatível Smart TV Samsung (/tv-app)</span>
                      </div>
                      <p className="text-xs text-[#394A47] mt-0.5 leading-relaxed">
                        Versão leve exclusiva para o navegador da Smart TV Samsung (Tizen), LG e Android TV. Abra na TV o endereço{' '}
                        <strong className="font-mono-num break-all">{tvReceiverUrl}</strong>{' '}
                        e conecte com o código <strong>{activeRoomCode}</strong>.
                      </p>
                    </div>
                    <span className="text-xs font-mono-num font-bold px-3 py-1 rounded-xl bg-white border border-[#BFD9D2] text-[#0F2925] shrink-0 self-start">
                      Canal: {activeRoomCode}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      placeholder="Código da TV (ex: 4821 ou DIRETO)"
                      aria-label="Código de pareamento exibido na TV"
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#BFD9D2] bg-white text-sm font-mono-num font-bold text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = savePhoneRoomCode(
                          normalizeTVRoomCode(roomCodeInput)
                        );
                        setActiveRoomCode(next);
                        setRoomCodeInput(next);
                        setRoomCodeNotice(
                          `Celular sintonizado no código "${next}". Abra ${buildTvAppUrlForOrigin(tvReceiverBase, next)} na TV para conectar ao vivo.`
                        );
                      }}
                      className="min-h-[44px] px-5 rounded-xl bg-[#2E6F67] hover:bg-[#235750] text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
                    >
                      Conectar neste Código
                    </button>
                  </div>

                  {roomCodeNotice && (
                    <div className="text-xs font-semibold text-[#183F3A]">
                      {roomCodeNotice}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#BFD9D2]/70 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const pingText = activeProfile?.name
                          ? `Olá ${activeProfile.name}! Teste de som e comunicação do celular para a Smart TV funcionando.`
                          : 'Teste de som e comunicação do celular para a Smart TV funcionando!';
                        void sendStateToTV(
                          {
                            childName: activeProfile?.name || '',
                            tvSection: tvSection === 'ferramentas' ? 'consulta' : tvSection,
                            routine,
                            adaptation: currentPack,
                            timer: { totalTimerSecs, remainingSecs, timerRunning },
                          },
                          true
                        );
                        void sendSpeakToTV('tv_ping', pingText, {
                          specialistKey: 'atendente',
                          label: 'Teste Celular → TV',
                        });
                        setSentNotice(
                          tvCount > 0
                            ? `Teste enviado para a TV conectada no canal ${activeRoomCode}! Verifique o aviso e o som na tela da TV.`
                            : `Mensagem de teste colocada no canal ${activeRoomCode}, mas nenhuma TV está aberta ainda (0 TVs). Abra o endereço /tv-app na TV ou na aba ao lado para testar.`
                        );
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#F4C983]" />
                      <span>Enviar Mensagem de Teste para TV</span>
                    </button>

                    <a
                      href={tizenZipDownloadUrl}
                      download="LohanConsultaTV-Tizen.zip"
                      className="min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-[#F7FBFA] border border-[#BFD9D2] text-[#0F2925] text-xs font-bold inline-flex items-center gap-2"
                    >
                      <Download className="w-3.5 h-3.5 text-[#2E6F67]" />
                      <span>Baixar Pacote Samsung Tizen (.zip)</span>
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSendToTVNow}
                    className="min-h-[52px] px-6 rounded-2xl bg-[#0F2925] hover:bg-[#193E38] text-white text-sm sm:text-base font-bold inline-flex items-center gap-2.5 cursor-pointer"
                  >
                    <Cast className="w-5 h-5 text-[#F4C983]" />
                    <span>Ligar para a TV / Enviar Agora</span>
                  </button>

                  <a
                    href={buildTvAppUrlForOrigin(getCurrentOrigin(), activeRoomCode)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[52px] px-5 rounded-2xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Tv className="w-5 h-5 text-[#182422]" />
                    <span>Testar App Compatível da TV em Nova Aba</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => onEnterTVReceiver(activeRoomCode || DEFAULT_TV_ROOM)}
                    className="min-h-[52px] px-5 rounded-2xl bg-[#EAF3F1] hover:bg-[#D8EAE5] border border-[#BFD9D2] text-[#183F3A] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <MonitorPlay className="w-5 h-5 text-[#2E6F67]" />
                    <span>Simular TV neste Aparelho</span>
                  </button>

                  <button
                    type="button"
                    onClick={shareTVLink}
                    className="min-h-[48px] px-4 rounded-2xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {copiedLink ? (
                      <Check className="w-4 h-4 text-[#2E6F67]" />
                    ) : (
                      <Share2 className="w-4 h-4 text-[#2E6F67]" />
                    )}
                    <span>{copiedLink ? 'Link copiado!' : 'Enviar link para TV'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={copyTVLink}
                    className="min-h-[48px] px-4 rounded-2xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#4B5D59] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copiar endereço</span>
                  </button>
                </div>

                {sentNotice && (
                  <div className="p-4 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] text-xs sm:text-sm text-[#183F3A] leading-relaxed font-medium">
                    {sentNotice}
                  </div>
                )}

                {publicStatus === 'unpublished' && (
                  <div className="p-4 rounded-2xl bg-[#FDF6E8] border border-[#E7C98F] text-xs sm:text-sm text-[#5F3C07] space-y-2.5 leading-relaxed">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9B6523]" />
                      <div>
                        <strong>Por que o link público ainda não abre na TV:</strong> o aplicativo ainda precisa ser publicado (<strong>Publish</strong>) no painel para o endereço público ficar ativo sem exigir login Google na Smart TV. Enquanto não publicar, o endereço público dá erro 404 na TV; você pode testar tentando abrir o link da sua conta abaixo no navegador da TV (com login Google) ou usar primeiro direto no celular.
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void refreshPublicStatus()}
                        className="min-h-[36px] px-3 rounded-xl bg-white border border-[#DEC087] text-xs font-bold text-[#5F3C07] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Verificar após publicar</span>
                      </button>
                      {isDevOrigin && (
                        <button
                          type="button"
                          onClick={() => {
                            setUseSameAccountTVLink((v) => !v);
                            setCopiedLink(false);
                          }}
                          className="min-h-[36px] px-3 rounded-xl bg-[#0F2925] text-white text-xs font-bold cursor-pointer"
                        >
                          {useSameAccountTVLink
                            ? 'Voltar QR para link público'
                            : 'Gerar QR da minha conta (TV logada no Google)'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {qrDataUrl && (
                <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] shrink-0 mx-auto lg:mx-0">
                  <img
                    src={qrDataUrl}
                    alt="QR Code para abrir a tela da TV que recebe direto do celular"
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 rounded-xl bg-white p-1.5"
                  />
                  <span className="text-[11px] font-bold text-[#183F3A] text-center max-w-[168px]">
                    {useSameAccountTVLink && isDevOrigin
                      ? 'QR de teste (mesma conta Google)'
                      : 'Abrir na Smart TV (gera QR para o celular)'}
                  </span>
                </div>
              )}
            </div>

            {/* Bloco dedicado: Confirmação do Modelo da TV vinculada ao celular */}
            <div className="pt-6 border-t border-[#E6ECE9] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#182422]">
                    2. Confirmar Modelo da Smart TV
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4B5D59] mt-0.5">
                    {remoteTVDevice
                      ? `Identificado na tela da TV: ${remoteTVDevice.modelLabel} (${remoteTVDevice.systemName}${remoteTVDevice.screenSize ? ` · ${remoteTVDevice.screenSize}` : ''}). Confirme ou ajuste abaixo.`
                      : 'Selecione a marca ou digite o modelo da sua TV (ex: Smart TV Samsung Q60C, Crystal UHD) para confirmar o vínculo sem cabo.'}
                  </p>
                </div>

                {confirmedTV?.confirmedByUser && (
                  <div
                    className={`inline-flex items-center gap-2 text-xs sm:text-sm font-bold shrink-0 ${
                      tvCount > 0 ? 'text-[#183F3A]' : 'text-[#8C5611]'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        tvCount > 0 ? 'text-[#2E6F67]' : 'text-[#C58B2A]'
                      }`}
                    />
                    <span>
                      {tvCount > 0
                        ? `TV conectada: ${confirmedTV.modelLabel}`
                        : `Modelo salvo: ${confirmedTV.modelLabel} (desconectada)`}
                    </span>
                  </div>
                )}
              </div>

              {remoteTVDevice && !confirmedTV?.confirmedByUser && (
                <div className="p-4 rounded-2xl bg-[#FDF8EE] border border-[#E7D4BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm text-[#5F4423]">
                    <span className="font-bold">TV aguardando sua confirmação: </span>
                    <span>
                      {remoteTVDevice.modelLabel} ({remoteTVDevice.systemName})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConfirmTVModel(remoteTVDevice)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#F4C983]" />
                    <span>Confirmar que é esta TV</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {TV_BRAND_OPTIONS.map((opt) => {
                  const active = selectedBrand === opt.brand;
                  return (
                    <button
                      key={opt.brand}
                      type="button"
                      onClick={() => {
                        setSelectedBrand(opt.brand);
                        setCustomModelInput(opt.defaultModelLabel);
                      }}
                      className={`min-h-[42px] px-3.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2925] border-[#0F2925] text-white'
                          : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                      }`}
                    >
                      {opt.brand}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                <div className="flex-1 relative">
                  <Pencil className="w-4 h-4 text-[#546662] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={customModelInput}
                    onChange={(e) => setCustomModelInput(e.target.value)}
                    placeholder={`Modelo exato (ex: ${activeBrandMeta.defaultModelLabel})`}
                    aria-label="Modelo exato da TV"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveWirelessConfig()}
                  className="min-h-[46px] px-5 rounded-xl bg-[#2E6F67] hover:bg-[#235750] text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar Modelo desta TV</span>
                </button>
              </div>

              <p className="text-xs text-[#4B5D59] leading-relaxed">
                <strong>Dica para {selectedBrand}:</strong> {activeBrandMeta.quickHint}
              </p>

              {tvConfirmNotice && (
                <div className="p-3.5 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] text-xs sm:text-sm text-[#183F3A] font-semibold">
                  {tvConfirmNotice}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {renderInteractiveCanvas(isFullscreenTV)}
    </div>
  );
};
