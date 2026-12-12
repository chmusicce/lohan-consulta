import React from 'react';
import {
  Volume2,
  Pause,
  Play,
  RotateCcw,
  Square,
  RefreshCw,
  Turtle,
} from 'lucide-react';
import type { SpecialistVoiceKey } from '../types';
import { useVoicePlayer } from '../contexts/VoicePlayerContext';

interface AudioExplainButtonProps {
  id: string;
  text: string;
  specialistKey?: SpecialistVoiceKey;
  idleLabel?: string;
  compact?: boolean;
  darkSurface?: boolean;
}

export const AudioExplainButton: React.FC<AudioExplainButtonProps> = ({
  id,
  text,
  specialistKey = 'atendente',
  idleLabel = 'Ouvir explicação',
  compact = false,
  darkSurface = false,
}) => {
  const {
    activeId,
    status,
    currentTime,
    duration,
    slowMode,
    errorMessage,
    playExplanation,
    togglePauseResume,
    rewind5s,
    stop,
    setSlowMode,
  } = useVoicePlayer();

  const isThis = activeId === id;
  const isLoading = isThis && status === 'loading';
  const isPlaying = isThis && status === 'playing';
  const isPaused = isThis && status === 'paused';
  const isError = isThis && status === 'error';

  const formatSecs = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${String(secs).padStart(2, '0')}`;
  };

  if (!isThis || status === 'idle' || isError) {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => playExplanation({ id, text, specialistKey })}
          className={`inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-colors whitespace-nowrap cursor-pointer ${
            compact ? 'min-h-[42px] px-3.5 text-xs' : 'min-h-[48px] px-5 text-sm'
          } ${
            darkSurface
              ? 'bg-[#F4C983] hover:bg-[#ECC074] text-[#182422]'
              : 'bg-[#EAF3F1] hover:bg-[#D6E8E3] border border-[#BFD9D2] text-[#183F3A]'
          }`}
        >
          <Volume2 className="w-4 h-4 shrink-0" />
          <span>{idleLabel}</span>
        </button>
        {isError && errorMessage && (
          <p
            className={`text-xs font-medium ${
              darkSurface ? 'text-[#FCA5A5]' : 'text-[#9E2B2B]'
            }`}
          >
            {errorMessage}
          </p>
        )}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-xl font-semibold ${
          compact ? 'min-h-[42px] px-3.5 text-xs' : 'min-h-[48px] px-5 text-sm'
        } ${
          darkSurface
            ? 'bg-white/15 text-white'
            : 'bg-[#F4F6F5] border border-[#DCE4E1] text-[#394A47]'
        }`}
      >
        <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
        <span>Preparando voz suave...</span>
      </div>
    );
  }

  const progressPct = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;

  return (
    <div
      className={`rounded-2xl p-3 space-y-2.5 ${
        darkSurface
          ? 'bg-white/12 border border-white/20 text-white'
          : 'bg-[#F0F7F5] border border-[#A7CFC6] text-[#182422]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={togglePauseResume}
          className={`min-h-[44px] px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer transition-colors ${
            darkSurface
              ? 'bg-[#F4C983] hover:bg-[#ECC074] text-[#182422]'
              : 'bg-[#0F2925] hover:bg-[#193E38] text-white'
          }`}
        >
          {isPlaying ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 shrink-0" />}
          <span>{isPlaying ? 'Pausar' : isPaused ? 'Continuar' : 'Ouvir'}</span>
        </button>

        <button
          type="button"
          onClick={rewind5s}
          title="Voltar 5 segundos"
          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            darkSurface
              ? 'bg-white/10 hover:bg-white/20 text-white'
              : 'bg-white hover:bg-[#EAF3F1] border border-[#CBD8D3] text-[#182422]'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>-5s</span>
        </button>

        <button
          type="button"
          onClick={() => setSlowMode(!slowMode)}
          title="Falar mais devagar"
          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            slowMode
              ? 'bg-[#2E6F67] text-white'
              : darkSurface
              ? 'bg-white/10 hover:bg-white/20 text-white'
              : 'bg-white hover:bg-[#EAF3F1] border border-[#CBD8D3] text-[#182422]'
          }`}
        >
          <Turtle className="w-3.5 h-3.5" />
          <span>{slowMode ? 'Devagar' : 'Normal'}</span>
        </button>

        <button
          type="button"
          onClick={stop}
          aria-label="Parar áudio"
          className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center cursor-pointer ${
            darkSurface
              ? 'bg-white/10 hover:bg-white/20 text-white'
              : 'bg-white hover:bg-[#FDF2F2] border border-[#E5D3D3] text-[#9C2F2F]'
          }`}
        >
          <Square className="w-3.5 h-3.5 fill-current" />
        </button>

        {duration > 0 && (
          <span className="font-mono-num text-xs ml-auto opacity-80">
            {formatSecs(currentTime)} / {formatSecs(duration)}
          </span>
        )}
      </div>

      {duration > 0 && (
        <div
          className={`w-full h-1.5 rounded-full overflow-hidden ${
            darkSurface ? 'bg-white/20' : 'bg-[#D3E3DE]'
          }`}
        >
          <div
            className={`h-full transition-all duration-200 ${
              darkSurface ? 'bg-[#F4C983]' : 'bg-[#0F2925]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </div>
  );
};
