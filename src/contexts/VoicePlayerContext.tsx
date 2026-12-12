import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
} from 'react';
import type { SpecialistVoiceKey } from '../types';
import { pickBestPortugueseVoice } from '../utils/speech';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

interface PlayRequest {
  id: string;
  text: string;
  specialistKey?: SpecialistVoiceKey;
  label?: string;
  audioUrl?: string;
  initialAudioBase64?: string;
  initialAudioChunkText?: string;
}

interface VoicePlayerContextValue {
  activeId: string | null;
  activeLabel: string;
  activeSpecialist: SpecialistVoiceKey;
  status: PlayerStatus;
  currentTime: number;
  duration: number;
  slowMode: boolean;
  errorMessage: string | null;
  playExplanation: (req: PlayRequest) => Promise<void>;
  prefetchExplanation: (text: string, specialistKey?: SpecialistVoiceKey) => void;
  togglePauseResume: () => void;
  rewind5s: () => void;
  stop: () => void;
  setSlowMode: (slow: boolean) => void;
  subscribeSpeechEnergy: (cb: (energy: number) => void) => () => void;
}

const VoicePlayerContext = createContext<VoicePlayerContextValue | null>(null);

export const SPECIALIST_LABELS: Record<SpecialistVoiceKey, string> = {
  atendente: 'Marina · Atendente Acolhedora',
  to: 'Dra. Helena · Terapeuta Ocupacional',
  psico: 'Dr. Lucas · Psicólogo ABA',
  fono: 'Dra. Luara Silva · Fonoaudióloga',
  psiquiatra: 'Dr. Paulo · Psiquiatra Infantil',
  pedagoga: 'Profa. Clara · Psicopedagoga',
  nutri: 'Dra. Camila Silva · Nutricionista',
};

export function stepNumberToSpecialist(stepNumber: number): SpecialistVoiceKey {
  if (stepNumber === 1) return 'to';
  if (stepNumber === 2) return 'psico';
  if (stepNumber === 3) return 'fono';
  return 'psiquiatra';
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

function pcmChunksToWavBlobUrl(chunks: Uint8Array[], sampleRate = 24000): string {
  const totalBytes = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const wav = new Uint8Array(44 + totalBytes);
  const view = new DataView(wav.buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) wav[offset + i] = s.charCodeAt(i);
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalBytes, true);

  let offset = 44;
  for (const c of chunks) {
    wav.set(c, offset);
    offset += c.byteLength;
  }
  return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
}

function cleanSpeechText(raw: string): string {
  return raw.replace(/[*#_`~]/g, '').replace(/\s+/g, ' ').trim().slice(0, 3200);
}

function splitIntoSpeechChunks(raw: string): string[] {
  const clean = cleanSpeechText(raw);
  if (!clean) return [];
  if (clean.length <= 380) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const s of sentences) {
    if (!s) continue;
    if (!current) {
      current = s.length > 380 ? s.slice(0, 380) : s;
    } else if ((current + ' ' + s).length <= 380) {
      current = current + ' ' + s;
    } else {
      chunks.push(current);
      current = s.length > 380 ? s.slice(0, 380) : s;
    }
  }
  if (current) chunks.push(current);

  return chunks;
}

export const VoicePlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeLabel, setActiveLabel] = useState<string>('');
  const [activeSpecialist, setActiveSpecialist] = useState<SpecialistVoiceKey>('atendente');
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [slowMode, setSlowModeState] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const inflightRef = useRef<Map<string, Promise<string>>>(new Map());
  const usingDeviceSpeechRef = useRef<boolean>(false);
  const speechTickerRef = useRef<number | null>(null);
  const activeRequestRef = useRef<number>(0);
  const slowModeRef = useRef<boolean>(false);

  // Streaming PCM state
  const streamAbortRef = useRef<AbortController | null>(null);
  const streamSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamAnalyserRef = useRef<AnalyserNode | null>(null);
  const isStreamingModeRef = useRef<boolean>(false);
  const streamPausedRef = useRef<boolean>(false);
  const streamTickerRef = useRef<number | null>(null);

  // Energia vocal em tempo real (0..1)
  const energySubscribersRef = useRef<Set<(energy: number) => void>>(new Set());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserMapRef = useRef<WeakMap<HTMLAudioElement, AnalyserNode>>(new WeakMap());
  const speechPulseBoostRef = useRef<number>(0);
  const smoothedEnergyRef = useRef<number>(0);

  const emitSpeechEnergy = useCallback((val: number) => {
    energySubscribersRef.current.forEach((cb) => cb(val));
  }, []);

  const subscribeSpeechEnergy = useCallback((cb: (energy: number) => void) => {
    energySubscribersRef.current.add(cb);
    cb(smoothedEnergyRef.current);
    return () => {
      energySubscribersRef.current.delete(cb);
    };
  }, []);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  // Loop suave (~24fps) apenas enquanto houver áudio tocando
  useEffect(() => {
    if (status !== 'playing') {
      smoothedEnergyRef.current = 0;
      speechPulseBoostRef.current = 0;
      emitSpeechEnergy(0);
      return;
    }

    let rafId = 0;
    let lastEmit = 0;
    const freqBuffer = new Uint8Array(64);

    const tick = (now: number) => {
      if (now - lastEmit >= 40) {
        lastEmit = now;
        let target = 0;

        if (usingDeviceSpeechRef.current) {
          const baseSyllable =
            Math.abs(Math.sin(now * 0.0135)) * 0.48 +
            Math.abs(Math.sin(now * 0.0285)) * 0.32;
          speechPulseBoostRef.current *= 0.82;
          target = Math.min(1, 0.16 + baseSyllable + speechPulseBoostRef.current);
        } else if (isStreamingModeRef.current && streamAnalyserRef.current) {
          streamAnalyserRef.current.getByteFrequencyData(freqBuffer);
          let sum = 0;
          for (let i = 2; i < 22; i++) {
            sum += freqBuffer[i];
          }
          const avg = sum / (20 * 255);
          target = Math.min(1, Math.max(0.12, avg * 2.45));
        } else if (audioRef.current && !audioRef.current.paused) {
          const analyser = analyserMapRef.current.get(audioRef.current);
          if (analyser) {
            analyser.getByteFrequencyData(freqBuffer);
            let sum = 0;
            for (let i = 2; i < 22; i++) {
              sum += freqBuffer[i];
            }
            const avg = sum / (20 * 255);
            target = Math.min(1, avg * 2.35);
          } else {
            target =
              0.22 +
              Math.abs(Math.sin(now * 0.015)) * 0.45 +
              Math.abs(Math.sin(now * 0.031)) * 0.25;
          }
        }

        smoothedEnergyRef.current =
          smoothedEnergyRef.current * 0.58 + target * 0.42;
        emitSpeechEnergy(smoothedEnergyRef.current);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [status, emitSpeechEnergy]);

  const attachAudioAnalyser = useCallback(
    (audio: HTMLAudioElement) => {
      if (typeof window === 'undefined') return;
      if (analyserMapRef.current.has(audio)) return;
      try {
        const ctx = ensureAudioContext();
        if (!ctx) return;
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        analyserMapRef.current.set(audio, analyser);
      } catch {
        // Silencioso caso já conectado ou sem WebAudio
      }
    },
    [ensureAudioContext]
  );

  const stopSpeechTicker = useCallback(() => {
    if (speechTickerRef.current !== null) {
      window.clearInterval(speechTickerRef.current);
      speechTickerRef.current = null;
    }
    if (streamTickerRef.current !== null) {
      window.clearInterval(streamTickerRef.current);
      streamTickerRef.current = null;
    }
  }, []);

  const stopStreamAudio = useCallback(() => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    streamSourcesRef.current.forEach((src) => {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore
      }
    });
    streamSourcesRef.current.clear();
    if (streamAnalyserRef.current) {
      try {
        streamAnalyserRef.current.disconnect();
      } catch {
        // Ignore
      }
      streamAnalyserRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    isStreamingModeRef.current = false;
    streamPausedRef.current = false;
  }, []);

  const cleanupAudio = useCallback(() => {
    stopSpeechTicker();
    stopStreamAudio();
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onloadedmetadata = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    usingDeviceSpeechRef.current = false;
  }, [stopSpeechTicker, stopStreamAudio]);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      cleanupAudio();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [cleanupAudio]);

  const fetchChunkUrl = useCallback(
    async (chunkText: string, specialistKey: SpecialistVoiceKey): Promise<string> => {
      const clean = cleanSpeechText(chunkText);
      const cacheKey = `${specialistKey}::${clean}`;
      const cached = cacheRef.current.get(cacheKey);
      if (cached) return cached;

      const existingPromise = inflightRef.current.get(cacheKey);
      if (existingPromise) return existingPromise;

      const promise = (async () => {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 35000);
        try {
          const response = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: clean, specialist: specialistKey }),
            signal: controller.signal,
          });
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.error || 'Falha no serviço de voz');
          }
          const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
          cacheRef.current.set(cacheKey, url);
          return url;
        } finally {
          window.clearTimeout(timeoutId);
        }
      })();

      inflightRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inflightRef.current.delete(cacheKey);
      }
    },
    []
  );

  const prefetchExplanation = useCallback(
    (text: string, specialistKey: SpecialistVoiceKey = 'atendente') => {
      const chunks = splitIntoSpeechChunks(text);
      if (chunks[0]) {
        void fetchChunkUrl(chunks[0], specialistKey).catch(() => {});
      }
    },
    [fetchChunkUrl]
  );

  const speakWithDeviceVoice = useCallback(
    (textToSpeak: string, requestToken: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setStatus('error');
        setErrorMessage('Áudio indisponível neste momento.');
        return;
      }

      const ptVoice = pickBestPortugueseVoice();
      if (!ptVoice) {
        setStatus('error');
        setErrorMessage('Sem internet no momento para carregar a voz realista.');
        return;
      }

      const clean = cleanSpeechText(textToSpeak);
      usingDeviceSpeechRef.current = true;
      window.speechSynthesis.cancel();

      const approxTotalSecs = Math.max(3, Math.round(clean.length / 13));
      setDuration(approxTotalSecs);
      setCurrentTime(0);

      const utt = new SpeechSynthesisUtterance(clean);
      utt.lang = 'pt-BR';
      utt.rate = slowModeRef.current ? 0.84 : 0.96;
      utt.pitch = 1.0;
      utt.voice = ptVoice;

      utt.onboundary = () => {
        if (requestToken !== activeRequestRef.current) return;
        speechPulseBoostRef.current = 0.42;
      };

      utt.onstart = () => {
        if (requestToken !== activeRequestRef.current) return;
        setStatus('playing');
        stopSpeechTicker();
        speechTickerRef.current = window.setInterval(() => {
          if (!window.speechSynthesis.paused) {
            setCurrentTime((prev) => Math.min(approxTotalSecs, prev + 0.5));
          }
        }, 500);
      };

      utt.onend = () => {
        if (requestToken !== activeRequestRef.current) return;
        stopSpeechTicker();
        usingDeviceSpeechRef.current = false;
        setStatus('idle');
        setActiveId(null);
        setCurrentTime(0);
      };

      utt.onerror = () => {
        if (requestToken !== activeRequestRef.current) return;
        stopSpeechTicker();
        usingDeviceSpeechRef.current = false;
        setStatus('idle');
        setActiveId(null);
      };

      window.speechSynthesis.speak(utt);
      setStatus('playing');
    },
    [stopSpeechTicker]
  );

  const setSlowMode = useCallback((slow: boolean) => {
    slowModeRef.current = slow;
    setSlowModeState(slow);
    if (audioRef.current) {
      audioRef.current.playbackRate = slow ? 0.86 : 1.0;
    }
  }, []);

  const stop = useCallback(() => {
    activeRequestRef.current += 1;
    cleanupAudio();
    setStatus('idle');
    setActiveId(null);
    setCurrentTime(0);
    setDuration(0);
    setErrorMessage(null);
  }, [cleanupAudio]);

  const playExplanation = useCallback(
    async ({
      id,
      text,
      specialistKey = 'atendente',
      label,
      audioUrl,
      initialAudioBase64,
      initialAudioChunkText,
    }: PlayRequest) => {
      const requestToken = ++activeRequestRef.current;
      cleanupAudio();
      // Garante desbloqueio do Web Audio ainda dentro do gesto de toque
      ensureAudioContext();

      setActiveId(id);
      setActiveSpecialist(specialistKey);
      setActiveLabel(label || SPECIALIST_LABELS[specialistKey]);
      setErrorMessage(null);
      setCurrentTime(0);
      setDuration(0);

      // Caminho 1: Áudio estático direto (ex: vídeos explicativos pré-gravados completos -> 10ms!)
      if (audioUrl) {
        setStatus('loading');
        try {
          const audio = new Audio(audioUrl);
          audio.preload = 'auto';
          audio.playbackRate = slowModeRef.current ? 0.86 : 1.0;
          audioRef.current = audio;
          attachAudioAnalyser(audio);

          audio.onloadedmetadata = () => {
            if (requestToken !== activeRequestRef.current) return;
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              setDuration(audio.duration);
            }
          };

          audio.ontimeupdate = () => {
            if (requestToken !== activeRequestRef.current) return;
            setCurrentTime(audio.currentTime || 0);
          };

          audio.onended = () => {
            if (requestToken !== activeRequestRef.current) return;
            setStatus('idle');
            setCurrentTime(0);
          };

          audio.onerror = () => {
            if (requestToken !== activeRequestRef.current) return;
            // Se o arquivo estático falhar, tenta o stream da API
            void playExplanation({ id, text, specialistKey, label });
          };

          await audio.play();
          if (requestToken === activeRequestRef.current) {
            setStatus('playing');
          }
          return;
        } catch (playErr) {
          if (requestToken !== activeRequestRef.current) return;
          const isAutoplayBlocked =
            playErr instanceof Error && playErr.name === 'NotAllowedError';
          if (isAutoplayBlocked) {
            setStatus('idle');
            setErrorMessage('Toque no botão de áudio para ouvir a voz realista.');
            return;
          }
          // Se erro ao carregar URL estática, segue para streaming abaixo
        }
      }

      if (initialAudioBase64 && initialAudioChunkText) {
        const preKey = `${specialistKey}::${cleanSpeechText(initialAudioChunkText)}`;
        if (!cacheRef.current.has(preKey)) {
          cacheRef.current.set(
            preKey,
            base64ToBlobUrl(initialAudioBase64, 'audio/wav')
          );
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        speakWithDeviceVoice(text, requestToken);
        return;
      }

      const chunks = splitIntoSpeechChunks(text);
      if (chunks.length === 0) {
        setStatus('idle');
        return;
      }

      const firstCached = cacheRef.current.get(`${specialistKey}::${chunks[0]}`);
      if (!firstCached) {
        setStatus('loading');
      }

      let elapsedBeforeChunk = 0;

      const playWavUrl = async (url: string, chunkIndex: number): Promise<void> => {
        if (requestToken !== activeRequestRef.current) return;

        if (audioRef.current) {
          audioRef.current.onended = null;
          audioRef.current.onerror = null;
          audioRef.current.ontimeupdate = null;
          audioRef.current.pause();
        }

        const audio = new Audio(url);
        audio.playbackRate = slowModeRef.current ? 0.86 : 1.0;
        audioRef.current = audio;
        attachAudioAnalyser(audio);

        let chunkDuration = 0;
        audio.onloadedmetadata = () => {
          chunkDuration = Number.isFinite(audio.duration) ? audio.duration : 0;
          if (chunks.length === 1) {
            setDuration(chunkDuration);
          } else {
            const remainingChars = chunks
              .slice(chunkIndex + 1)
              .reduce((acc, s) => acc + s.length, 0);
            setDuration(elapsedBeforeChunk + chunkDuration + remainingChars / 14);
          }
        };

        audio.ontimeupdate = () => {
          if (requestToken !== activeRequestRef.current) return;
          setCurrentTime(elapsedBeforeChunk + (audio.currentTime || 0));
        };

        audio.onended = () => {
          if (requestToken !== activeRequestRef.current) return;
          elapsedBeforeChunk += chunkDuration || audio.duration || 0;
          if (chunkIndex + 1 < chunks.length) {
            setStatus('loading');
            void playChunkAt(chunkIndex + 1);
          } else {
            setStatus('idle');
            setCurrentTime(0);
          }
        };

        audio.onerror = () => {
          if (requestToken !== activeRequestRef.current) return;
          setStatus('error');
          setErrorMessage('Não foi possível reproduzir o áudio agora. Toque para tentar de novo.');
        };

        try {
          await audio.play();
          if (requestToken === activeRequestRef.current) {
            setStatus('playing');
          }
        } catch (playErr) {
          if (requestToken !== activeRequestRef.current) return;
          const isAutoplayBlocked =
            playErr instanceof Error && playErr.name === 'NotAllowedError';
          if (isAutoplayBlocked) {
            setStatus('idle');
            setErrorMessage('Toque no botão de áudio para ouvir a voz realista.');
          } else {
            setStatus('error');
            setErrorMessage('Não foi possível reproduzir o áudio agora. Toque para tentar de novo.');
          }
        }
      };

      const playChunkAt = async (chunkIndex: number) => {
        if (requestToken !== activeRequestRef.current) return;
        if (chunkIndex >= chunks.length) {
          setStatus('idle');
          setCurrentTime(0);
          return;
        }

        const chunkText = chunks[chunkIndex];
        const cacheKey = `${specialistKey}::${chunkText}`;
        const memHit = cacheRef.current.get(cacheKey);

        if (memHit) {
          if (chunkIndex + 1 < chunks.length) {
            void fetchChunkUrl(chunks[chunkIndex + 1], specialistKey).catch(() => {});
          }
          await playWavUrl(memHit, chunkIndex);
          return;
        }

        // Usa streaming em tempo real (/api/ai/tts-stream) -> começa a falar em ~0.8s!
        const controller = new AbortController();
        streamAbortRef.current = controller;
        const timeoutId = window.setTimeout(() => controller.abort(), 38000);

        try {
          const response = await fetch('/api/ai/tts-stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: chunkText, specialist: specialistKey }),
            signal: controller.signal,
          });
          window.clearTimeout(timeoutId);

          if (!response.ok) {
            let errMsg = 'Falha no serviço de voz';
            try {
              const errJson = (await response.json()) as { error?: string };
              if (errJson.error) errMsg = errJson.error;
            } catch {
              // Ignore
            }
            throw new Error(errMsg);
          }

          if (requestToken !== activeRequestRef.current) return;

          const format = response.headers.get('X-Audio-Format');

          if (format === 'wav' || !response.body) {
            const blob = await response.blob();
            if (requestToken !== activeRequestRef.current) return;
            const url = URL.createObjectURL(blob);
            cacheRef.current.set(cacheKey, url);
            if (chunkIndex + 1 < chunks.length) {
              void fetchChunkUrl(chunks[chunkIndex + 1], specialistKey).catch(() => {});
            }
            await playWavUrl(url, chunkIndex);
            return;
          }

          // Modo Streaming PCM 24kHz contínuo
          const ctx = ensureAudioContext();
          if (!ctx) {
            // Fallback se WebAudio indisponível
            const blobUrl = await fetchChunkUrl(chunkText, specialistKey);
            await playWavUrl(blobUrl, chunkIndex);
            return;
          }

          isStreamingModeRef.current = true;
          streamPausedRef.current = false;

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.65;
          analyser.connect(ctx.destination);
          streamAnalyserRef.current = analyser;

          const sampleRate = Number(response.headers.get('X-Sample-Rate') || '24000');
          const reader = response.body.getReader();
          const collectedChunks: Uint8Array[] = [];
          let leftover: number | null = null;
          let nextStartTime = ctx.currentTime + 0.04;
          const playbackStartedAt = nextStartTime;
          let scheduledDuration = 0;
          let firstAudioArrived = false;
          let lastScheduledSource: AudioBufferSourceNode | null = null;

          const remainingApprox = chunks
            .slice(chunkIndex + 1)
            .reduce((acc, s) => acc + s.length, 0) / 14;
          const approxThis = Math.max(2.5, chunkText.length / 15);
          setDuration(elapsedBeforeChunk + approxThis + remainingApprox);

          if (streamTickerRef.current !== null) {
            window.clearInterval(streamTickerRef.current);
          }
          streamTickerRef.current = window.setInterval(() => {
            if (requestToken !== activeRequestRef.current || streamPausedRef.current) return;
            const played = Math.max(0, ctx.currentTime - playbackStartedAt);
            setCurrentTime(elapsedBeforeChunk + Math.min(played, scheduledDuration + 0.2));
          }, 100);

          while (true) {
            const { value, done } = await reader.read();
            if (requestToken !== activeRequestRef.current) {
              return;
            }
            if (done) break;
            if (!value || value.byteLength === 0) continue;

            collectedChunks.push(value);

            // Monta array com byte par garantido (PCM16 little-endian)
            let aligned: Uint8Array;
            if (leftover !== null) {
              aligned = new Uint8Array(1 + value.byteLength);
              aligned[0] = leftover;
              aligned.set(value, 1);
              leftover = null;
            } else {
              aligned = value;
            }

            if (aligned.byteLength % 2 === 1) {
              leftover = aligned[aligned.byteLength - 1];
              aligned = aligned.subarray(0, aligned.byteLength - 1);
            }

            if (aligned.byteLength < 2) continue;

            const sampleCount = aligned.byteLength / 2;
            const view = new DataView(aligned.buffer, aligned.byteOffset, aligned.byteLength);
            const audioBuffer = ctx.createBuffer(1, sampleCount, sampleRate);
            const channel = audioBuffer.getChannelData(0);
            for (let i = 0; i < sampleCount; i++) {
              channel[i] = view.getInt16(i * 2, true) / 32768;
            }

            const src = ctx.createBufferSource();
            src.buffer = audioBuffer;
            const rate = slowModeRef.current ? 0.86 : 1.0;
            src.playbackRate.value = rate;
            src.connect(analyser);

            const startAt = Math.max(ctx.currentTime + 0.02, nextStartTime);
            src.start(startAt);
            const actualSec = audioBuffer.duration / rate;
            nextStartTime = startAt + actualSec;
            scheduledDuration += actualSec;
            streamSourcesRef.current.add(src);
            lastScheduledSource = src;
            src.onended = () => {
              streamSourcesRef.current.delete(src);
            };

            if (!firstAudioArrived) {
              firstAudioArrived = true;
              setStatus('playing');
              // Se houver próximo bloco, já pré-aquece silenciosamente em paralelo
              if (chunkIndex + 1 < chunks.length) {
                void fetchChunkUrl(chunks[chunkIndex + 1], specialistKey).catch(() => {});
              }
            }
          }

          if (requestToken !== activeRequestRef.current) return;

          if (collectedChunks.length > 0) {
            const fullUrl = pcmChunksToWavBlobUrl(collectedChunks, sampleRate);
            cacheRef.current.set(cacheKey, fullUrl);
          }

          setDuration(elapsedBeforeChunk + scheduledDuration + remainingApprox);

          const finishChunk = () => {
            if (requestToken !== activeRequestRef.current) return;
            stopSpeechTicker();
            isStreamingModeRef.current = false;
            elapsedBeforeChunk += scheduledDuration;
            if (chunkIndex + 1 < chunks.length) {
              setStatus('loading');
              void playChunkAt(chunkIndex + 1);
            } else {
              setStatus('idle');
              setCurrentTime(0);
            }
          };

          const remainingMs = Math.max(0, (nextStartTime - ctx.currentTime) * 1000);
          if (lastScheduledSource && remainingMs > 40) {
            lastScheduledSource.onended = () => {
              streamSourcesRef.current.delete(lastScheduledSource!);
              finishChunk();
            };
          } else {
            finishChunk();
          }
        } catch (err) {
          window.clearTimeout(timeoutId);
          stopStreamAudio();
          if (requestToken !== activeRequestRef.current) return;
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            const remainingText = chunks.slice(chunkIndex).join(' ');
            speakWithDeviceVoice(remainingText, requestToken);
            return;
          }
          setStatus('error');
          setErrorMessage(
            err instanceof Error && err.message && err.name !== 'AbortError'
              ? err.message
              : 'Não foi possível carregar a voz realista agora. Toque para tentar de novo.'
          );
        }
      };

      await playChunkAt(0);
    },
    [
      attachAudioAnalyser,
      cleanupAudio,
      ensureAudioContext,
      fetchChunkUrl,
      speakWithDeviceVoice,
      stopSpeechTicker,
      stopStreamAudio,
    ]
  );

  const togglePauseResume = useCallback(() => {
    if (usingDeviceSpeechRef.current && 'speechSynthesis' in window) {
      if (status === 'playing') {
        window.speechSynthesis.pause();
        setStatus('paused');
      } else if (status === 'paused') {
        window.speechSynthesis.resume();
        setStatus('playing');
      }
      return;
    }

    if (isStreamingModeRef.current && audioCtxRef.current) {
      if (status === 'playing') {
        streamPausedRef.current = true;
        void audioCtxRef.current.suspend().then(() => setStatus('paused')).catch(() => {});
      } else if (status === 'paused') {
        streamPausedRef.current = false;
        void audioCtxRef.current.resume().then(() => setStatus('playing')).catch(() => {});
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      audio.play().then(() => setStatus('playing')).catch(() => {});
    } else {
      audio.pause();
      setStatus('paused');
    }
  }, [status]);

  const rewind5s = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, audio.currentTime - 5);
  }, []);

  return (
    <VoicePlayerContext.Provider
      value={{
        activeId,
        activeLabel,
        activeSpecialist,
        status,
        currentTime,
        duration,
        slowMode,
        errorMessage,
        playExplanation,
        prefetchExplanation,
        togglePauseResume,
        rewind5s,
        stop,
        setSlowMode,
        subscribeSpeechEnergy,
      }}
    >
      {children}
    </VoicePlayerContext.Provider>
  );
};

export function useVoicePlayer() {
  const ctx = useContext(VoicePlayerContext);
  if (!ctx) {
    throw new Error('useVoicePlayer deve ser usado dentro de VoicePlayerProvider');
  }
  return ctx;
}

export function useSpeechEnergy(enabled: boolean): number {
  const { subscribeSpeechEnergy } = useVoicePlayer();
  const [energy, setEnergy] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setEnergy(0);
      return;
    }
    return subscribeSpeechEnergy(setEnergy);
  }, [enabled, subscribeSpeechEnergy]);

  return energy;
}
