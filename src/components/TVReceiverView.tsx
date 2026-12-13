import React, { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Tv,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  Clock,
  Droplets,
  Utensils,
  Bath,
  HeartPulse,
  Gamepad2,
  PlusCircle,
  CheckSquare,
  LifeBuoy,
  Wifi,
  WifiOff,
  Smile,
  MessageCircle,
  QrCode,
  Smartphone,
  Layers,
  CheckCircle2,
  Camera,
  HeartHandshake,
  Sparkles,
  RefreshCw,
  Download,
  KeyRound,
  X,
  Wind,
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  ClipboardList,
} from 'lucide-react';
import {
  DEFAULT_TV_ROOM,
  useTVCast,
  type TVRemoteSpeakEvent,
  type TVSyncState,
} from '../hooks/useTVCast';
import { SENSORY_THERMOMETER_LEVELS } from '../utils/clinicalObjects';
import { speakPortuguese } from '../utils/speech';
import { useVoicePlayer } from '../contexts/VoicePlayerContext';
import { usePWAInstall } from '../hooks/usePWA';
import { SpecialistAvatar } from './SpecialistAvatar';
import {
  TV_BRAND_OPTIONS,
  detectTVDeviceFromBrowser,
  generateFourDigitTVCode,
  loadSavedConfirmedTV,
  saveConfirmedTV,
  saveTVRoomCode,
  type TVDeviceInfo,
} from '../utils/tvDevice';
import {
  buildAppUrlForOrigin,
  checkPublicShareStatus,
  getCurrentOrigin,
  getPublicShareOrigin,
  isPrivateDevOrigin,
  type PublicShareStatus,
} from '../utils/shareUrl';

const TV_CAA_CARDS = [
  { id: 'agua', label: 'Água', spokenText: 'Quero água, por favor', bg: 'bg-[#E8F4FA]', border: 'border-[#9CCAE0]', iconColor: 'text-[#185F82]', Icon: Droplets },
  { id: 'comida', label: 'Comida', spokenText: 'Quero comer', bg: 'bg-[#FDF3E3]', border: 'border-[#E6BE7D]', iconColor: 'text-[#8C5611]', Icon: Utensils },
  { id: 'banheiro', label: 'Banheiro', spokenText: 'Preciso ir ao banheiro', bg: 'bg-[#EAF3F1]', border: 'border-[#9AC7BD]', iconColor: 'text-[#1E5C54]', Icon: Bath },
  { id: 'dor', label: 'Dor', spokenText: 'Estou sentindo dor', bg: 'bg-[#FDECEC]', border: 'border-[#E6A3A3]', iconColor: 'text-[#9E2B2B]', Icon: HeartPulse },
  { id: 'brincar', label: 'Brincar', spokenText: 'Quero brincar', bg: 'bg-[#EEF5E8]', border: 'border-[#AED094]', iconColor: 'text-[#39661E]', Icon: Gamepad2 },
  { id: 'mais', label: 'Mais', spokenText: 'Quero mais', bg: 'bg-[#EDF1FA]', border: 'border-[#A7BBE6]', iconColor: 'text-[#284B8C]', Icon: PlusCircle },
  { id: 'acabou', label: 'Acabou', spokenText: 'Acabou', bg: 'bg-[#F3EDF8]', border: 'border-[#C5AFD9]', iconColor: 'text-[#5A397A]', Icon: CheckSquare },
  { id: 'ajuda', label: 'Ajuda', spokenText: 'Preciso de ajuda', bg: 'bg-[#FFF0E6]', border: 'border-[#E6B28E]', iconColor: 'text-[#9A4716]', Icon: LifeBuoy },
];

const FALLBACK_SPEECH = [
  { title: 'Pedir com a mão', cue: 'Apontar ou tocar no cartão', spokenPhrase: 'Eu quero mais!' },
  { title: 'Som de alegria', cue: 'Imitar o som juntos', spokenPhrase: 'Uau, olha só!' },
];

const FALLBACK_EMOTIONS = [
  { title: 'Feliz', cue: 'Sorriso tranquilo', spokenPhrase: 'Estou feliz!' },
  { title: 'Calmo', cue: 'Respiração devagar', spokenPhrase: 'Meu corpo está calmo.' },
];

interface TVReceiverViewProps {
  initialRoomCode: string;
  onExitTVMode: () => void;
}

export const TVReceiverView: React.FC<TVReceiverViewProps> = ({
  initialRoomCode,
  onExitTVMode,
}) => {
  const [roomCode, setRoomCode] = useState<string>(() =>
    saveTVRoomCode(initialRoomCode || DEFAULT_TV_ROOM)
  );
  const [tvSoundEnabled, setTvSoundEnabled] = useState(true);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [liveBannerText, setLiveBannerText] = useState<string | null>(null);
  const [phoneQrDataUrl, setPhoneQrDataUrl] = useState<string>('');
  const [manualShowQR, setManualShowQR] = useState<boolean | null>(null);
  const [pipSupported, setPipSupported] = useState(false);
  const [showTvInstallHelp, setShowTvInstallHelp] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [localDevice, setLocalDevice] = useState<TVDeviceInfo>(() => {
    const detected = detectTVDeviceFromBrowser();
    const saved = loadSavedConfirmedTV();
    if (saved) {
      return {
        ...detected,
        brand: saved.brand,
        modelLabel: saved.modelLabel,
        systemName: saved.systemName,
        confirmedByUser: saved.confirmedByUser,
        confirmedAt: saved.confirmedAt,
      };
    }
    return detected;
  });

  const {
    playExplanation,
    status: voiceStatus,
    activeId: voiceActiveId,
    errorMessage: voiceErrorMessage,
  } = useVoicePlayer();

  const [liveCamFrame, setLiveCamFrame] = useState<string>('');
  const [localBreathingDemo, setLocalBreathingDemo] = useState(false);
  const lastWsFrameAtRef = React.useRef<number>(0);

  const [syncedState, setSyncedState] = useState<TVSyncState>({
    roomCode,
    childName: '',
    tvSection: 'consulta',
    routine: {
      nowTitle: 'Brincar',
      nowIcon: 'play',
      nextTitle: 'Tomar banho',
      nextIcon: 'bath',
    },
    adaptation: null,
    consultation: null,
    timer: {
      totalTimerSecs: 300,
      remainingSecs: 300,
      timerRunning: false,
    },
    tvDevice: null,
    lastSpeak: null,
    tvCount: 1,
    phoneCount: 0,
  });

  const [publicStatus, setPublicStatus] = useState<PublicShareStatus>('checking');

  useEffect(() => {
    void checkPublicShareStatus().then(setPublicStatus);
  }, []);

  const qrBaseOrigin =
    isPrivateDevOrigin() && publicStatus !== 'live'
      ? getCurrentOrigin()
      : getPublicShareOrigin();

  const phoneControllerUrl = buildAppUrlForOrigin(qrBaseOrigin, {
    tab: 'tv',
    controle: roomCode,
  });

  useEffect(() => {
    QRCode.toDataURL(phoneControllerUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0F2925', light: '#FFFFFF' },
    })
      .then(setPhoneQrDataUrl)
      .catch(() => {});
  }, [phoneControllerUrl]);

  // Ativa manifesto PWA exclusivo "Lohan TV" enquanto o app receptor da TV estiver aberto
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const manifestEl = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prevHref = manifestEl?.getAttribute('href') || null;
    if (manifestEl) {
      manifestEl.setAttribute('href', '/tv-manifest.webmanifest');
    } else {
      const created = document.createElement('link');
      created.rel = 'manifest';
      created.href = '/tv-manifest.webmanifest';
      document.head.appendChild(created);
    }
    const prevTitle = document.title;
    document.title = 'Lohan Consulta TV · Receptor da Smart TV';
    return () => {
      document.title = prevTitle;
      const el = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      if (el && prevHref) {
        el.setAttribute('href', prevHref);
      }
    };
  }, []);

  // Mantém a tela da TV sempre acordada e ativa o suporte a janela flutuante quando disponível
  useEffect(() => {
    setPipSupported('documentPictureInPicture' in window);

    let wakeLockSentinel: { release?: () => Promise<void> } | null = null;
    const requestWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
        };
        if (nav.wakeLock?.request) {
          wakeLockSentinel = await nav.wakeLock.request('screen');
        }
      } catch {
        // Ignora se navegador/TV bloquear Wake Lock
      }
    };

    void requestWakeLock();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wakeLockSentinel?.release) {
        void wakeLockSentinel.release().catch(() => {});
      }
    };
  }, []);

  const handleRemoteState = useCallback((st: TVSyncState) => {
    setSyncedState(st);
    if (st.tvDevice?.confirmedByUser) {
      setLocalDevice(st.tvDevice);
      saveConfirmedTV(st.tvDevice);
    }
  }, []);

  const handleRemoteSpeak = useCallback(
    (sp: TVRemoteSpeakEvent) => {
      setHighlightedId(sp.id);
      if (sp.text) {
        setLiveBannerText(sp.text);
      }
      if (tvSoundEnabled && sp.text) {
        if (sp.specialistKey) {
          void playExplanation({
            id: `tv_${sp.id}`,
            text: sp.text,
            specialistKey: sp.specialistKey,
            label: sp.label,
          });
        } else {
          speakPortuguese(sp.text, () => {
            setHighlightedId((curr) => (curr === sp.id ? null : curr));
          });
        }
      }
      window.setTimeout(() => {
        setHighlightedId((curr) => (curr === sp.id ? null : curr));
        setLiveBannerText((curr) => (curr === sp.text ? null : curr));
      }, sp.specialistKey ? 5200 : 2600);
    },
    [playExplanation, tvSoundEnabled]
  );

  const handleRemoteCameraFrame = useCallback((frame: string) => {
    lastWsFrameAtRef.current = Date.now();
    setLiveCamFrame(frame);
    setSyncedState((prev) => ({
      ...prev,
      tvSection: 'consulta',
      consultation: prev.consultation
        ? {
            ...prev.consultation,
            active: true,
            cameraActive: true,
            cameraPreviewDataUrl: frame,
          }
        : prev.consultation,
    }));
  }, []);

  const { connected, phoneCount, registerTVDevice } = useTVCast({
    roomCode,
    role: 'tv',
    enabled: true,
    onRemoteState: handleRemoteState,
    onRemoteSpeak: handleRemoteSpeak,
    onRemoteCameraFrame: handleRemoteCameraFrame,
  });

  // Fallback contínuo de vídeo JPEG ao vivo caso quadros via WebSocket atrasem
  useEffect(() => {
    const camOn = Boolean(syncedState.consultation?.active && syncedState.consultation?.cameraActive);
    if (!camOn) return;
    let inFlight = false;
    const id = window.setInterval(() => {
      if (inFlight || Date.now() - lastWsFrameAtRef.current < 1200) return;
      inFlight = true;
      const nextUrl = `/api/tv-cast/live-frame.jpg?room=${encodeURIComponent(roomCode)}&t=${Date.now()}`;
      const probe = new Image();
      probe.onload = () => {
        inFlight = false;
        setLiveCamFrame(nextUrl);
      };
      probe.onerror = () => {
        inFlight = false;
      };
      probe.src = nextUrl;
    }, 600);
    return () => window.clearInterval(id);
  }, [roomCode, syncedState.consultation?.active, syncedState.consultation?.cameraActive]);

  useEffect(() => {
    if (!connected) return;
    void registerTVDevice(localDevice);
  }, [connected, localDevice, registerTVDevice]);

  const handleSelectTVBrandOnScreen = (brand: string, systemName: string, modelLabel: string) => {
    const updated: TVDeviceInfo = {
      ...localDevice,
      brand,
      systemName,
      modelLabel,
      confirmedByUser: true,
      confirmedAt: new Date().toISOString(),
    };
    setLocalDevice(updated);
    saveConfirmedTV(updated);
    void registerTVDevice(updated);
  };

  const handleOpenFloatingWindow = async () => {
    try {
      const dpi = (
        window as unknown as {
          documentPictureInPicture?: {
            requestWindow: (opts: { width: number; height: number }) => Promise<Window>;
          };
        }
      ).documentPictureInPicture;
      if (!dpi) return;
      const pipWin = await dpi.requestWindow({ width: 420, height: 290 });
      pipWin.document.body.style.margin = '0';
      pipWin.document.body.style.fontFamily = 'sans-serif';
      pipWin.document.body.style.background = '#0D211E';
      pipWin.document.body.style.color = '#FFFFFF';
      pipWin.document.body.style.padding = '20px';
      pipWin.document.body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-size:13px;color:#F4C983;font-weight:700;">Lohan Consulta · Modo Flutuante</div>
          <div style="font-size:24px;font-weight:800;">Agora: ${syncedState.routine.nowTitle}</div>
          <div style="font-size:18px;color:#CBE2DD;">Depois: ${syncedState.routine.nextTitle}</div>
          <div style="font-size:14px;color:#9ED0C7;margin-top:8px;">Mantenha a aba principal da TV aberta para receber os comandos ao vivo do celular.</div>
        </div>
      `;
    } catch {
      // Ignora caso navegador bloqueie Picture-in-Picture
    }
  };

  // Relógio local suave quando timer está rodando na TV
  useEffect(() => {
    if (!syncedState.timer.timerRunning) return;
    const id = window.setInterval(() => {
      setSyncedState((prev) => {
        if (!prev.timer.timerRunning || prev.timer.remainingSecs <= 0) return prev;
        const nextRem = prev.timer.remainingSecs - 1;
        if (nextRem === 0 && tvSoundEnabled) {
          speakPortuguese(`O tempo acabou! Agora é hora de ${prev.routine.nextTitle}.`);
        }
        return {
          ...prev,
          timer: {
            ...prev.timer,
            remainingSecs: nextRem,
            timerRunning: nextRem > 0,
          },
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [syncedState.timer.timerRunning, tvSoundEnabled]);

  const progressRatio =
    syncedState.timer.totalTimerSecs > 0
      ? syncedState.timer.remainingSecs / syncedState.timer.totalTimerSecs
      : 0;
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

  const pack = syncedState.adaptation;
  const shouldShowQRPanel = manualShowQR !== null ? manualShowQR : phoneCount === 0;

  return (
    <div className="min-h-screen bg-[#0D211E] text-white p-4 sm:p-8 flex flex-col gap-6">
      {/* Barra Superior Limpa da Smart TV */}
      <header className="flex flex-wrap items-center justify-between gap-4 bg-white/8 border border-white/15 rounded-3xl px-5 py-4">
        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-2xl bg-[#F4C983] text-[#182422] flex items-center justify-center shrink-0">
            <Tv className="w-6 h-6" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-[#CBE2DD]">
              <span>Lohan Consulta TV · App da Smart TV</span>
              <span aria-hidden="true">·</span>
              <span className="text-white">{localDevice.modelLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[#F4C983]">Código: {roomCode}</span>
              {syncedState.childName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F4C983]">{syncedState.childName}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs mt-0.5">
              {connected ? (
                <span className="inline-flex items-center gap-1.5 text-[#8EE0C7] font-semibold">
                  <Wifi className="w-3.5 h-3.5" />
                  {phoneCount > 0
                    ? `Conectado com: ${
                        syncedState.phoneDevice?.modelLabel || 'Celular'
                      } — recebendo ao vivo`
                    : `App da TV pronto — digite o código ${roomCode} no celular ou leia o QR Code`}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#F4C983]">
                  <WifiOff className="w-3.5 h-3.5" />
                  Conectando App da TV ao servidor...
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isInstalled && (
            <button
              type="button"
              onClick={async () => {
                if (isInstallable) {
                  const accepted = await install();
                  if (!accepted) setShowTvInstallHelp(true);
                } else {
                  setShowTvInstallHelp(true);
                }
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#2E6F67] hover:bg-[#38867C] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#F4C983]" />
              <span>Instalar App na TV</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setManualShowQR((prev) => (prev === null ? !shouldShowQRPanel : !prev))}
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
              shouldShowQRPanel
                ? 'bg-[#F4C983] text-[#182422]'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>{shouldShowQRPanel ? 'Ocultar Código e QR' : 'Mostrar Código e QR'}</span>
          </button>

          {pipSupported && (
            <button
              type="button"
              onClick={handleOpenFloatingWindow}
              className="min-h-[44px] px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>Janela Flutuante</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !tvSoundEnabled;
              setTvSoundEnabled(next);
              if (next) speakPortuguese('Som da televisão ativado');
            }}
            className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
              tvSoundEnabled
                ? 'bg-[#2E6F67] text-white'
                : 'bg-white/15 text-[#F4C983]'
            }`}
          >
            {tvSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{tvSoundEnabled ? 'Som da TV Ligado' : 'Ativar Som da TV'}</span>
          </button>

          <button
            type="button"
            onClick={onExitTVMode}
            className="min-h-[44px] px-4 rounded-xl bg-white text-[#182422] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Usar Modo Celular</span>
          </button>
        </div>
      </header>

      {/* Modal de instruções para fixar / instalar na Smart TV */}
      {showTvInstallHelp && (
        <section className="rounded-3xl bg-[#163B35] border-2 border-[#8EE0C7]/50 p-5 sm:p-6 space-y-3 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F4C983]">
                Como instalar ou fixar o Lohan Consulta TV nesta Smart TV
              </h3>
              <p className="text-xs sm:text-sm text-[#D2E4E0] mt-1">
                Deixe este aplicativo salvo na tela inicial da sua TV para abrir com 1 clique pelo controle remoto:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTvInstallHelp(false)}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/15 hover:bg-white/25 inline-flex items-center justify-center cursor-pointer"
              aria-label="Fechar instruções"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <ol className="space-y-1.5 text-xs sm:text-sm text-[#E5F2EF] list-decimal pl-5">
            <li>
              <strong>Smart TV Samsung (Navegador Internet):</strong> aperte o botão de Menu (≡) ou Estrela (Favoritos) no navegador da TV e escolha <strong>Adicionar à Tela Inicial / Favoritos</strong>.
            </li>
            <li>
              <strong>Android TV / Google TV:</strong> no menu do navegador toque em <strong>Instalar aplicativo / Adicionar à tela inicial</strong> para criar o ícone <strong>Lohan TV</strong>.
            </li>
            <li>
              <strong>Para instalar via Tizen Studio (PC):</strong> na aba Modo TV do celular há o botão para baixar o pacote oficial <strong>Samsung Tizen (.zip)</strong> deste app.
            </li>
          </ol>
        </section>
      )}

      {/* Painel do Código + QR Code na TV + Confirmação do Modelo da TV */}
      {shouldShowQRPanel && phoneQrDataUrl && (
        <section className="rounded-3xl bg-[#13332E] border-2 border-[#F4C983]/60 p-5 sm:p-7 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#F4C983]">
              <Smartphone className="w-4 h-4" />
              <span>Pareamento imediato com o celular</span>
            </div>
            <h2 className="text-xl sm:text-3xl font-bold text-white leading-tight">
              Digite o código abaixo no celular ou leia o QR Code
            </h2>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-2xl bg-[#0B1E1B] border-2 border-[#F4C983] px-5 py-3 flex items-center gap-3">
                <KeyRound className="w-6 h-6 text-[#F4C983]" />
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#9ED0C7] font-bold">
                    Código desta TV
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono-num tracking-widest text-white">
                    {roomCode}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = saveTVRoomCode(
                    roomCode === DEFAULT_TV_ROOM
                      ? generateFourDigitTVCode()
                      : DEFAULT_TV_ROOM
                  );
                  setRoomCode(next);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white/12 hover:bg-white/22 text-xs sm:text-sm font-bold text-white cursor-pointer"
              >
                {roomCode === DEFAULT_TV_ROOM
                  ? 'Gerar Código PIN de 4 números'
                  : 'Voltar para canal automático (DIRETO)'}
              </button>
            </div>

            <p className="text-sm sm:text-base text-[#D2E4E0] leading-relaxed">
              No celular (aba <strong>Modo TV</strong>), digite <strong>{roomCode}</strong> e toque em <strong>Conectar neste Código</strong> — ou aponte a câmera para o QR Code ao lado.
            </p>

            <div className="pt-2 border-t border-white/15 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    localDevice.confirmedByUser ? 'text-[#8EE0C7]' : 'text-[#F4C983]'
                  }`}
                />
                <span className="font-bold text-white">
                  {localDevice.confirmedByUser
                    ? `TV confirmada: ${localDevice.modelLabel}`
                    : `TV detectada: ${localDevice.modelLabel}`}
                </span>
                <span className="text-[#9ED0C7]">
                  ({localDevice.systemName} · {localDevice.screenSize})
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {TV_BRAND_OPTIONS.slice(0, 6).map((opt) => {
                  const selected = localDevice.brand === opt.brand;
                  return (
                    <button
                      key={opt.brand}
                      type="button"
                      onClick={() =>
                        handleSelectTVBrandOnScreen(
                          opt.brand,
                          opt.systemName,
                          opt.defaultModelLabel
                        )
                      }
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#F4C983] text-[#182422]'
                          : 'bg-white/12 hover:bg-white/22 text-white'
                      }`}
                    >
                      {opt.brand}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 bg-white p-3.5 rounded-3xl shadow-2xl shrink-0">
            <img
              src={phoneQrDataUrl}
              alt="QR Code na TV para ler com a câmera do celular e controlar o Lohan Consulta"
              referrerPolicy="no-referrer"
              className="w-44 h-44 sm:w-52 sm:h-52 rounded-xl"
            />
            <span className="text-xs font-bold text-[#0F2925] text-center">
              Ler com a câmera do celular
            </span>
          </div>
        </section>
      )}

      {liveBannerText && syncedState.tvSection !== 'consulta' && (
        <div className="rounded-3xl bg-[#F4C983] text-[#182422] px-6 py-4 flex items-center justify-center gap-3 shadow-xl text-xl sm:text-3xl font-bold text-center">
          <Volume2 className="w-7 h-7 shrink-0" />
          <span>“{liveBannerText}”</span>
        </div>
      )}

      {/* Conteúdo Espelhado em Tempo Real pelo Celular */}
      <main className="flex-1 flex flex-col justify-center">
        {syncedState.tvSection === 'consulta' && !syncedState.consultation && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-3xl bg-[#11312C] border-2 border-[#2E6F67] p-6 sm:p-8 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F4C983]">
                Sala Clínica Real Pronta na TV
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                Aguardando a consulta ao vivo do celular
              </h2>
              <p className="text-sm sm:text-base text-[#D2E4E0] leading-relaxed">
                Ligue a câmera na consulta do celular para transmitir o vídeo ao vivo aqui junto com o especialista, os objetos favoritos do cadastro da criança, a avaliação de evolução e os exercícios de estímulo para casa.
              </p>
              <div className="rounded-2xl bg-[#0B1E1B] border border-white/15 p-4 text-xs sm:text-sm text-[#8EE0C7] font-semibold">
                Ferramentas clínicas disponíveis: Vídeo ao vivo · Objetos Favoritos · Primeiro → Depois · Termômetro Sensorial · Respiração Guiada · Exercícios para Casa
              </div>
            </section>

            <section className="rounded-3xl bg-[#11312C] border-2 border-[#2E6F67] p-6 sm:p-8 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9ED0C7]">
                Quadro Primeiro → Depois &amp; Regulação
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white text-[#182422] p-4 text-center">
                  <div className="text-xs font-bold text-[#2E6F67]">PRIMEIRO</div>
                  <div className="text-xl font-bold mt-1">{syncedState.routine.nowTitle}</div>
                </div>
                <div className="rounded-2xl bg-white text-[#182422] p-4 text-center">
                  <div className="text-xs font-bold text-[#9B6523]">DEPOIS</div>
                  <div className="text-xl font-bold mt-1">{syncedState.routine.nextTitle}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLocalBreathingDemo((v) => !v)}
                className="min-h-[46px] px-5 rounded-xl bg-[#F4C983] text-[#182422] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Wind className="w-4 h-4" />
                <span>{localBreathingDemo ? 'Ocultar Guia de Respiração' : 'Abrir Guia de Respiração Calma'}</span>
              </button>
              {localBreathingDemo && (
                <div className="rounded-2xl bg-[#0B1E1B] border border-[#8EE0C7]/50 p-4 flex items-center gap-4">
                  <div className="w-20 h-20 rounded-full bg-[#2E6F67] border-4 border-[#8EE0C7] flex items-center justify-center text-xs font-bold text-center animate-pulse shrink-0">
                    Inspire 4s<br />Solte 4s
                  </div>
                  <p className="text-sm text-[#E5F2EF]">
                    Puxe o ar devagar pelo nariz (cheirando a florzinha) e solte bem suave pela boca (soprando a velinha).
                  </p>
                </div>
              )}
            </section>
          </div>
        )}

        {syncedState.tvSection === 'consulta' && syncedState.consultation && (() => {
          const c = syncedState.consultation;
          const isTvSpeaking =
            voiceStatus === 'playing' &&
            Boolean(voiceActiveId?.startsWith('tv_consult'));
          const calmLabel =
            c.calmStatus === 'calmo'
              ? 'Totalmente calmo e regulado'
              : c.calmStatus === 'agitado'
              ? 'Ainda agitado · Acompanhamento ativo'
              : 'Em regulação · Acalmando aos poucos';
          const effectiveCamSrc = liveCamFrame || c.cameraPreviewDataUrl || '';

          return (
            <div className="space-y-5">
              {voiceErrorMessage && (
                <div className="rounded-2xl bg-[#F4C983] text-[#182422] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm sm:text-base font-bold">
                    Toque para liberar a voz do especialista na TV:
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void playExplanation({
                        id: `tv_consult_${c.updatedAt}`,
                        text: c.patientSpeech || c.caregiverGuidance,
                        specialistKey: c.specialistKey,
                        label: c.specialistLabel,
                      })
                    }
                    className="min-h-[44px] px-5 rounded-xl bg-[#0F2925] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5 text-[#F4C983]" />
                    <span>Ouvir {c.specialistLabel.split(' · ')[0]} na TV</span>
                  </button>
                </div>
              )}

              <section className="rounded-3xl bg-[#11312C] border-2 border-[#F4C983]/60 p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
                <div className="flex flex-col items-center gap-4">
                  <SpecialistAvatar
                    specialistKey={c.specialistKey}
                    size="hero"
                    isSpeaking={isTvSpeaking}
                  />
                  <div className="text-center">
                    <div className="text-lg sm:text-xl font-bold text-white">
                      {c.specialistLabel}
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-[#8EE0C7]">
                      {isTvSpeaking ? 'Falando ao vivo na TV' : `Sessão #${c.sessionCycle || 1}`}
                    </div>
                  </div>

                  {c.cameraActive && (
                    <div className="w-full rounded-2xl overflow-hidden border-3 border-[#8EE0C7] bg-black shadow-xl">
                      <div className="px-3 py-1.5 bg-[#16443C] text-xs font-bold text-[#8EE0C7] flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5" />
                          <span>CÂMERA AO VIVO DO CELULAR</span>
                        </span>
                        <span>AO VIVO</span>
                      </div>
                      {effectiveCamSrc ? (
                        <img
                          src={effectiveCamSrc}
                          alt="Câmera ao vivo do celular"
                          referrerPolicy="no-referrer"
                          className="w-full aspect-video object-cover"
                        />
                      ) : (
                        <div className="aspect-video flex items-center justify-center p-4 text-center text-xs font-semibold text-[#9ED0C7]">
                          Recebendo vídeo da câmera do celular...
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {/* Vitrine de Objeto Favorito da Criança */}
                  {c.shownObject && c.shownObject.name && (
                    <div className="rounded-3xl bg-[#FFFDF7] text-[#182422] border-4 border-[#F4C983] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4">
                      {c.shownObject.svgMarkup && (
                        <div
                          className="w-32 h-32 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] p-2 shrink-0 flex items-center justify-center"
                          dangerouslySetInnerHTML={{ __html: c.shownObject.svgMarkup }}
                        />
                      )}
                      <div className="text-center sm:text-left">
                        <div className="text-xs font-bold uppercase tracking-wide text-[#2E6F67]">
                          Objeto favorito do cadastro
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold text-[#0F2925]">
                          {c.shownObject.name}
                        </div>
                        <p className="text-base sm:text-lg text-[#2B3D39] mt-1">
                          {c.shownObject.interactionPrompt}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Ferramentas Clínicas Interativas Ativas na TV */}
                  {(c.breathingActive || c.activeClinicalTool === 'respiracao') && (
                    <div className="rounded-2xl bg-[#0B1E1B] border-2 border-[#8EE0C7] p-4 flex items-center gap-4">
                      <div className="w-24 h-24 rounded-full bg-[#2E6F67] border-4 border-[#8EE0C7] flex items-center justify-center text-xs font-bold text-center animate-pulse shrink-0">
                        Inspire 4s<br />Solte 4s
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase text-[#F4C983]">
                          Ferramenta Clínica (TO) · Respiração Calma
                        </div>
                        <div className="text-lg font-bold text-white mt-0.5">
                          Respire bem devagar acompanhando o círculo
                        </div>
                        <p className="text-sm text-[#CBE2DD]">
                          Cheire a florzinha puxando o ar... e sopre a velinha soltando bem devagar.
                        </p>
                      </div>
                    </div>
                  )}

                  {(c.activeClinicalTool === 'termometro' || typeof c.sensoryLevel === 'number') && (
                    <div className="rounded-2xl bg-[#0B1E1B] border-2 border-[#8EE0C7] p-4 space-y-2.5">
                      <div className="text-xs font-bold uppercase text-[#F4C983] flex items-center gap-1.5">
                        <Activity className="w-4 h-4" />
                        <span>Termômetro Sensorial e Emocional (1 a 5)</span>
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {SENSORY_THERMOMETER_LEVELS.map((lv) => {
                          const active = c.sensoryLevel === lv.level;
                          return (
                            <div
                              key={lv.level}
                              className={`rounded-xl p-2.5 text-center border-2 ${
                                active
                                  ? 'border-white text-[#182422] font-bold scale-[1.03]'
                                  : 'border-white/15 bg-[#13332E] text-[#CBE2DD]'
                              }`}
                              style={active ? { backgroundColor: lv.color } : undefined}
                            >
                              <div className="text-xs sm:text-sm font-bold">{lv.level} · {lv.shortLabel}</div>
                              <div className="text-[11px] mt-0.5 leading-tight">{lv.clinicalAction}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {c.activeClinicalTool === 'fono_gestos' && c.fonoCue && (
                    <div className="rounded-2xl bg-[#0B1E1B] border-2 border-[#8EE0C7] p-4 space-y-1">
                      <div className="text-xs font-bold uppercase text-[#F4C983]">
                        Fonoaudiologia · Estímulo Visual e Imitação
                      </div>
                      <div className="text-2xl font-bold text-white">
                        {c.fonoCue.title} — <span className="text-[#F4C983]">{c.fonoCue.gesture}</span>
                      </div>
                      <p className="text-base text-[#D2E4E0]">{c.fonoCue.instruction}</p>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-sm font-bold text-[#F4C983]">
                      <HeartHandshake className="w-5 h-5" />
                      <span>Atenção especial para {c.childName || 'você'}</span>
                    </div>
                    {c.interactionCue && (
                      <h2 className="text-2xl sm:text-3xl font-bold text-[#FFF6E0] leading-tight text-balance">
                        {c.interactionCue}
                      </h2>
                    )}
                  </div>

                  {c.didSwitchSpecialist && c.handoffNote && (
                    <div className="rounded-2xl bg-[#18443D] border border-[#3F8277] px-4 py-2.5 text-sm font-semibold text-[#B7F2DF]">
                      {c.handoffNote}
                    </div>
                  )}

                  {c.patientSpeech && (
                    <div className="rounded-3xl bg-white text-[#182422] p-5 space-y-3">
                      <p className="text-xl sm:text-2xl font-bold leading-snug">
                        “{c.patientSpeech}”
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void playExplanation({
                            id: `tv_consult_pat_${c.updatedAt}`,
                            text: c.patientSpeech,
                            specialistKey: c.specialistKey,
                            label: c.specialistLabel,
                          })
                        }
                        className="min-h-[44px] px-5 rounded-xl bg-[#0F2925] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4 text-[#F4C983]" />
                        <span>Ouvir de novo para {c.childName || 'o paciente'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>

              {/* Painel de Evolução/Regressão + Exercício para Casa + Orientação */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {c.progressEvaluation && (c.progressEvaluation.headline || c.progressEvaluation.careOpinion) ? (
                  <div
                    className={`rounded-3xl border-2 p-5 sm:p-6 space-y-2.5 ${
                      c.progressEvaluation.trend === 'evoluindo'
                        ? 'bg-[#103228] border-[#6EE7B7]'
                        : c.progressEvaluation.trend === 'regredindo'
                        ? 'bg-[#36230D] border-[#F59E0B]'
                        : 'bg-white/10 border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-bold text-[#F4C983]">
                      {c.progressEvaluation.trend === 'evoluindo' ? (
                        <TrendingUp className="w-5 h-5 text-[#6EE7B7]" />
                      ) : c.progressEvaluation.trend === 'regredindo' ? (
                        <TrendingDown className="w-5 h-5 text-[#F59E0B]" />
                      ) : (
                        <Minus className="w-5 h-5 text-[#9ED0C7]" />
                      )}
                      <span>
                        {c.progressEvaluation.trend === 'evoluindo'
                          ? 'Opinião Clínica: EVOLUINDO'
                          : c.progressEvaluation.trend === 'regredindo'
                          ? 'Atenção Clínica: SINAIS DE REGRESSÃO'
                          : c.progressEvaluation.trend === 'estavel'
                          ? 'Opinião Clínica: ESTÁVEL'
                          : 'Avaliação Inicial dos Cuidados'}
                      </span>
                    </div>
                    {c.progressEvaluation.headline && (
                      <p className="text-base font-bold text-white">
                        {c.progressEvaluation.headline}
                      </p>
                    )}
                    {c.progressEvaluation.careOpinion && (
                      <p className="text-sm text-[#E5F2EF] leading-relaxed">
                        {c.progressEvaluation.careOpinion}
                      </p>
                    )}
                    {c.progressEvaluation.nextAdjustment && (
                      <p className="text-xs sm:text-sm text-[#F4C983] font-semibold">
                        Ajuste recomendado: {c.progressEvaluation.nextAdjustment}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-3xl bg-white/10 border border-white/15 p-5 sm:p-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[#F4C983]">
                        <Sparkles className="w-4 h-4" />
                        <span>Avaliação &amp; Comparação</span>
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-[#8EE0C7] inline-flex items-center gap-1.5">
                        {c.needsRepeatSession && <RefreshCw className="w-3.5 h-3.5" />}
                        <span>{calmLabel}</span>
                      </span>
                    </div>
                    {c.evaluationSummary && (
                      <p className="text-sm sm:text-base text-white leading-relaxed">
                        {c.evaluationSummary}
                      </p>
                    )}
                    {c.comparisonWithPrevious && (
                      <p className="text-xs sm:text-sm text-[#CBE2DD] leading-relaxed">
                        <strong className="text-white">Comparado às anteriores:</strong>{' '}
                        {c.comparisonWithPrevious}
                      </p>
                    )}
                  </div>
                )}

                {c.caregiverExercise && c.caregiverExercise.title ? (
                  <div className="rounded-3xl bg-white/10 border border-[#8EE0C7]/45 p-5 sm:p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#8EE0C7]">
                      <ClipboardList className="w-5 h-5" />
                      <span>
                        Exercício de Estímulo em Casa ({c.caregiverExercise.durationMinutes || 5} min)
                      </span>
                    </div>
                    <div className="text-base font-bold text-white">
                      {c.caregiverExercise.title}
                    </div>
                    {c.caregiverExercise.goal && (
                      <p className="text-xs sm:text-sm text-[#CBE2DD]">
                        Objetivo: {c.caregiverExercise.goal}
                      </p>
                    )}
                    {c.caregiverExercise.stepByStep?.length > 0 && (
                      <ol className="list-decimal pl-5 space-y-1 text-sm text-white">
                        {c.caregiverExercise.stepByStep.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ol>
                    )}
                    {c.caregiverExercise.howToPraise && (
                      <p className="text-xs sm:text-sm text-[#8EE0C7] font-semibold">
                        Como elogiar: {c.caregiverExercise.howToPraise}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-3xl bg-white/10 border border-white/15 p-5 sm:p-6 space-y-2.5">
                    <div className="text-sm font-bold text-[#9ED0C7]">
                      Orientação para {c.caregiverName || 'o responsável'}
                    </div>
                    <p className="text-sm sm:text-base text-white leading-relaxed">
                      {c.caregiverGuidance || 'Acompanhe as instruções que o profissional acabou de enviar pelo celular.'}
                    </p>
                  </div>
                )}
              </section>
            </div>
          );
        })()}

        {syncedState.tvSection === 'caa' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 sm:gap-6">
            {TV_CAA_CARDS.map((card) => {
              const Icon = card.Icon;
              const isHighlighted = highlightedId === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleRemoteSpeak({ id: card.id, text: card.spokenText, nonce: Date.now() })}
                  className={`min-h-[180px] sm:min-h-[230px] p-6 rounded-3xl border-4 flex flex-col items-center justify-center gap-4 transition-all cursor-pointer ${
                    card.bg
                  } ${card.border} ${
                    isHighlighted
                      ? 'ring-6 ring-[#F4C983] scale-[1.04] shadow-2xl'
                      : ''
                  }`}
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                    <Icon className={`w-12 h-12 sm:w-14 sm:h-14 ${card.iconColor}`} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl sm:text-3xl font-bold text-[#182422]">
                      {card.label}
                    </span>
                    <Volume2 className={`w-6 h-6 ${card.iconColor}`} />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {syncedState.tvSection === 'rotina' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch gap-6">
              <div className="bg-white text-[#182422] rounded-3xl border-4 border-[#2E6F67] p-10 text-center flex flex-col items-center justify-center gap-3">
                <span className="text-base font-bold tracking-wider text-[#2E6F67]">AGORA</span>
                <span className="text-4xl sm:text-5xl font-bold">
                  {syncedState.routine.nowTitle}
                </span>
              </div>

              <div className="flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-[#F4C983] text-[#182422] flex items-center justify-center rotate-90 md:rotate-0">
                  <ArrowRight className="w-8 h-8" />
                </div>
              </div>

              <div className="bg-white text-[#182422] rounded-3xl border-4 border-[#9CCAE0] p-10 text-center flex flex-col items-center justify-center gap-3">
                <span className="text-base font-bold tracking-wider text-[#325A7D]">DEPOIS</span>
                <span className="text-4xl sm:text-5xl font-bold">
                  {syncedState.routine.nextTitle}
                </span>
              </div>
            </div>

            <div className="bg-white text-[#182422] rounded-3xl p-8 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-lg font-bold text-[#2E6F67]">
                  <Clock className="w-6 h-6" />
                  <span>Timer Visual</span>
                </div>
                <div className="font-mono-num text-5xl sm:text-6xl font-bold text-[#182422]">
                  {formatTimer(syncedState.timer.remainingSecs)}
                </div>
              </div>
              <div className="w-full h-14 rounded-2xl bg-[#E8EEEC] overflow-hidden p-2">
                <div
                  className={`h-full rounded-xl transition-all duration-500 ${timerColor}`}
                  style={{ width: `${Math.max(4, Math.round(progressRatio * 100))}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {syncedState.tvSection === 'estimulos' && (
          <div className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#F4C983] text-center">
              {pack?.hyperfocusTheme || 'Brincadeiras de Fala e Emoções'}
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-lg font-bold text-[#F4C983]">
                  <MessageCircle className="w-5 h-5" />
                  <span>Fala e Pedidos</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(pack?.speechPrompts?.length ? pack.speechPrompts : FALLBACK_SPEECH).map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleRemoteSpeak({ id: `sp_${idx}`, text: item.spokenPhrase, nonce: Date.now() })}
                      className={`min-h-[140px] p-6 rounded-3xl bg-[#F8F0E4] text-[#182422] text-left flex flex-col justify-between gap-2 cursor-pointer ${
                        highlightedId === `sp_${idx}` ? 'ring-4 ring-[#F4C983]' : ''
                      }`}
                    >
                      <div>
                        <div className="text-xl font-bold">{item.title}</div>
                        <div className="text-sm text-[#5F4423] mt-1">{item.cue}</div>
                      </div>
                      <div className="text-base font-bold text-[#7C4E18]">“{item.spokenPhrase}”</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-lg font-bold text-[#9ED0C7]">
                  <Smile className="w-5 h-5" />
                  <span>Emoções</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(pack?.emotionPrompts?.length ? pack.emotionPrompts : FALLBACK_EMOTIONS).map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleRemoteSpeak({ id: `em_${idx}`, text: item.spokenPhrase, nonce: Date.now() })}
                      className={`min-h-[140px] p-6 rounded-3xl bg-[#EAF0F6] text-[#182422] text-left flex flex-col justify-between gap-2 cursor-pointer ${
                        highlightedId === `em_${idx}` ? 'ring-4 ring-[#F4C983]' : ''
                      }`}
                    >
                      <div>
                        <div className="text-xl font-bold">{item.title}</div>
                        <div className="text-sm text-[#35526B] mt-1">{item.cue}</div>
                      </div>
                      <div className="text-base font-bold text-[#244664]">“{item.spokenPhrase}”</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
