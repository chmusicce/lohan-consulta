import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Circle,
  Clock,
  RefreshCw,
  AlertCircle,
  Compass,
  History,
  Trash2,
  PlayCircle,
} from 'lucide-react';
import type { ChildProfile, DailyTrailResult } from '../types';
import { getPyramidPhase } from './PyramidMeta';
import { AudioExplainButton } from './AudioExplainButton';
import { stepNumberToSpecialist } from '../contexts/VoicePlayerContext';
import { SpecialistAvatar } from './SpecialistAvatar';
import type { TutorialChapterId } from './VideoTutorialModal';

const PRESET_GOALS = [
  { id: 'fala', label: 'Melhorar a fala', hint: 'Estímulo de sons, gestos e pedidos' },
  { id: 'crises', label: 'Reduzir birras e crises', hint: 'Prevenção sensorial e manejo calmo' },
  { id: 'comer', label: 'Comer melhor', hint: 'Aceitação gradual sem brigas à mesa' },
  { id: 'desfralde', label: 'Desfralde com calma', hint: 'Previsibilidade e sem pressão' },
  { id: 'brincar', label: 'Brincar junto', hint: 'Atenção compartilhada com hiperfoco' },
];

const MOOD_OPTIONS = [
  'Calma e receptiva',
  'Agitada ou inquieta',
  'Cansada ou sensível a barulhos',
];

interface DailyTrailTabProps {
  activeProfile: ChildProfile | null;
  caregiverName?: string;
  trails: DailyTrailResult[];
  onSaveTrail: (trail: DailyTrailResult) => void;
  onToggleTrailStep: (generatedAt: string, stepNumber: number) => void;
  onDeleteTrail: (generatedAt: string) => void;
  onOpenTutorialVideo?: (chapter?: TutorialChapterId) => void;
  onGoToProfiles: () => void;
}

export const DailyTrailTab: React.FC<DailyTrailTabProps> = ({
  activeProfile,
  caregiverName = '',
  trails,
  onSaveTrail,
  onToggleTrailStep,
  onDeleteTrail,
  onOpenTutorialVideo,
  onGoToProfiles,
}) => {
  const [selectedGoal, setSelectedGoal] = useState<string>('Melhorar a fala');
  const [customGoal, setCustomGoal] = useState('');
  const [todayMood, setTodayMood] = useState<string>('Calma e receptiva');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTrailTimestamp, setSelectedTrailTimestamp] = useState<string | null>(null);

  const [timerSeconds, setTimerSeconds] = useState<number>(300);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);

  const currentTrail =
    trails.find((t) => t.generatedAt === selectedTrailTimestamp) ?? trails[0] ?? null;

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const formatClock = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleGenerateTrail = async () => {
    if (!activeProfile) return;
    const goalToUse = customGoal.trim() || selectedGoal;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/daily-trail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: activeProfile,
          goal: goalToUse,
          todayMood,
          caregiverName,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Não foi possível gerar a Trilha do Dia.');
      }
      const saved: DailyTrailResult = {
        ...(data as DailyTrailResult),
        completedSteps: [],
      };
      onSaveTrail(saved);
      setSelectedTrailTimestamp(saved.generatedAt);
      const firstMins = saved.steps?.[0]?.durationMinutes || 5;
      setTimerSeconds(firstMins * 60);
      setTimerRunning(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar roteiro.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!activeProfile) {
    return (
      <div className="bg-white rounded-3xl border border-[#DCE4E1] p-8 sm:p-12 text-center space-y-4">
        <Compass className="w-10 h-10 text-[#2E6F67] mx-auto" />
        <h2 className="text-xl font-bold text-[#182422]">Cadastre uma criança primeiro</h2>
        <p className="text-sm sm:text-base text-[#4B5D59] max-w-md mx-auto">
          Para montar um roteiro diário de 15 a 20 minutos adaptado ao nível de fala e aos hiperfocos, crie o perfil na aba Perfis.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToProfiles}
            className="min-h-[48px] px-6 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white font-semibold text-sm cursor-pointer"
          >
            Ir para Perfis
          </button>
          {onOpenTutorialVideo && (
            <button
              type="button"
              onClick={() => onOpenTutorialVideo('trilha')}
              className="min-h-[48px] px-5 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 shrink-0" />
              <span>Ver vídeo: Como usar a Trilha</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const completedSteps = currentTrail?.completedSteps ?? [];

  return (
    <div className="space-y-8">
      <header className="rounded-3xl bg-[#0F2925] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs sm:text-sm font-semibold text-[#9ED0C7]">
            Roteiro guiado de 15–20 min · {activeProfile.name}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
            Trilha do Dia: O que fazer primeiro
          </h1>
          <p className="text-sm sm:text-base text-[#D2E4E0] mt-1.5 max-w-2xl">
            Escolha o objetivo de hoje para gerar um passo a passo cronometrado e acompanhar seu progresso salvo no histórico.
          </p>
        </div>
        {onOpenTutorialVideo && (
          <button
            type="button"
            onClick={() => onOpenTutorialVideo('trilha')}
            className="min-h-[48px] px-5 rounded-2xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            <PlayCircle className="w-5 h-5 shrink-0" />
            <span>Ver vídeo: Como usar a Trilha</span>
          </button>
        )}
      </header>

      {/* Seletor de Objetivo + Como está hoje */}
      <section className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-8 space-y-6">
        <div>
          <h2 className="text-base font-bold text-[#182422] mb-3">
            1. Qual é o objetivo de hoje?
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {PRESET_GOALS.map((g) => {
              const active = selectedGoal === g.label && !customGoal.trim();
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setSelectedGoal(g.label);
                    setCustomGoal('');
                  }}
                  className={`min-h-[72px] p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F2925] border-[#0F2925] text-white'
                      : 'bg-[#FAFCFB] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                  }`}
                >
                  <div className="text-sm font-bold leading-snug">{g.label}</div>
                  <div
                    className={`text-xs mt-1 leading-snug ${
                      active ? 'text-[#CBE2DD]' : 'text-[#546662]'
                    }`}
                  >
                    {g.hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
          <div>
            <label htmlFor="custom-goal" className="block text-sm font-semibold text-[#182422] mb-2">
              Ou digite outro objetivo específico (opcional)
            </label>
            <input
              id="custom-goal"
              type="text"
              value={customGoal}
              onChange={(e) => setCustomGoal(e.target.value)}
              placeholder="Ex: Cortar o cabelo sem crise, aceitar escovar os dentes"
              className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#182422] mb-2">
              Como {activeProfile.name} está neste momento?
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MOOD_OPTIONS.map((mood) => {
                const active = todayMood === mood;
                return (
                  <button
                    key={mood}
                    type="button"
                    onClick={() => setTodayMood(mood)}
                    className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EAF3F1] border-[#2E6F67] text-[#183F3A]'
                        : 'bg-[#FAFCFB] border-[#DCE4E1] text-[#394A47] hover:bg-[#F1F5F3]'
                    }`}
                  >
                    {mood}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-xs sm:text-sm text-[#546662]">
            Sequência automática: <strong>1º TO (5 min)</strong> → <strong>2º Psicologia (5 min)</strong> → <strong>3º Fono (5 min)</strong> → <strong>4º Psiquiatria</strong>
          </div>
          <button
            type="button"
            onClick={handleGenerateTrail}
            disabled={isLoading}
            className="min-h-[52px] px-7 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Criando roteiro...' : 'Gerar Roteiro de Hoje'}</span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-[#8E2A2A]"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Roteiro Ativo */}
      {currentTrail && (
        <section className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#4B5D59]">
                <span className="font-bold text-[#2E6F67]">{currentTrail.goal}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{currentTrail.totalMinutes} minutos no total</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">
                  {completedSteps.length} de {currentTrail.steps.length} feitos
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#182422]">
                {currentTrail.trailTitle}
              </h2>
              <p className="text-sm sm:text-base text-[#394A47] leading-relaxed">
                <strong>Antes de começar:</strong> {currentTrail.preparationTip}
              </p>
              <div className="pt-1">
                <AudioExplainButton
                  id={`trail_prep_${currentTrail.generatedAt}`}
                  text={`Roteiro de hoje: ${currentTrail.trailTitle}. Antes de começar: ${currentTrail.preparationTip}`}
                  specialistKey="atendente"
                  idleLabel="Ouvir preparação de hoje"
                  compact
                />
              </div>
            </div>

            <div className="bg-[#0F2925] text-white rounded-2xl p-4 flex items-center justify-between gap-4 shrink-0">
              <div>
                <div className="text-xs font-semibold text-[#9ED0C7] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Timer do passo</span>
                </div>
                <div className="font-mono-num text-2xl font-bold mt-0.5">
                  {formatClock(timerSeconds)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  aria-label={timerRunning ? 'Pausar timer' : 'Iniciar timer'}
                  className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] flex items-center justify-center gap-1.5 text-sm font-bold cursor-pointer"
                >
                  {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{timerRunning ? 'Pausar' : 'Iniciar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(300);
                  }}
                  aria-label="Reiniciar timer para 5 minutos"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {[...currentTrail.steps]
              .sort((a, b) => a.stepNumber - b.stepNumber)
              .map((step) => {
                const meta = getPyramidPhase(step.stepNumber);
                const done = completedSteps.includes(step.stepNumber);
                return (
                  <article
                    key={step.stepNumber}
                    className={`rounded-3xl border p-6 sm:p-7 transition-colors ${
                      done
                        ? 'bg-[#F0F7F5] border-[#A7CFC6]'
                        : 'bg-white border-[#DCE4E1]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <SpecialistAvatar
                          specialistKey={stepNumberToSpecialist(step.stepNumber)}
                          size="md"
                          audioId={`trail_step_${currentTrail.generatedAt}_${step.stepNumber}`}
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                            <span className={`font-bold ${meta.accentText}`}>
                              Passo {step.stepNumber} · {meta.shortName.replace(/^\dº\s/, '')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num text-[#4B5D59]">
                              {step.durationMinutes} min
                            </span>
                          </div>
                          <h3 className="text-lg sm:text-xl font-bold text-[#182422]">
                            {step.headline}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setTimerRunning(true);
                            setTimerSeconds(step.durationMinutes * 60);
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#EAF3F1] text-xs font-semibold text-[#182422] whitespace-nowrap cursor-pointer"
                        >
                          Usar timer ({step.durationMinutes}m)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleTrailStep(currentTrail.generatedAt, step.stepNumber)
                          }
                          className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                            done
                              ? 'bg-[#0F2925] text-white'
                              : 'bg-[#ECF1EF] hover:bg-[#DCE7E3] text-[#182422]'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 shrink-0" />
                          )}
                          <span>{done ? 'Concluído' : 'Marcar feito'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      <AudioExplainButton
                        id={`trail_step_${currentTrail.generatedAt}_${step.stepNumber}`}
                        text={`Passo ${step.stepNumber}, ${meta.shortName.replace(/^\dº\s/, '')}. ${step.headline}. ${step.exactInstructions}. Usando o hiperfoco: ${step.hyperfocusBridge}`}
                        specialistKey={stepNumberToSpecialist(step.stepNumber)}
                        idleLabel={`Ouvir ${meta.shortName.replace(/^\dº\s/, '')}`}
                        compact
                      />
                    </div>

                    <p className="mt-4 text-base text-[#22312E] leading-relaxed">
                      {step.exactInstructions}
                    </p>

                    <div className="mt-4 pt-4 border-t border-[#E7EEEB] grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#4B5D59]">
                      <div>
                        <strong className="text-[#182422]">Usando o hiperfoco:</strong>{' '}
                        {step.hyperfocusBridge}
                      </div>
                      <div>
                        <strong className="text-[#182422]">Sinal para avançar:</strong>{' '}
                        {step.doneCue}
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
      )}

      {/* Histórico de Trilhas Anteriores */}
      {trails.length > 0 && (
        <section className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-[#2E6F67]" />
            <h2 className="text-lg font-bold text-[#182422]">
              Histórico de Trilhas de {activeProfile.name} ({trails.length})
            </h2>
          </div>

          <div className="divide-y divide-[#E7EEEB]">
            {trails.map((t) => {
              const isSelected = currentTrail?.generatedAt === t.generatedAt;
              const doneCount = t.completedSteps?.length ?? 0;
              return (
                <div
                  key={t.generatedAt}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedTrailTimestamp(t.generatedAt)}
                    className="text-left flex-1 cursor-pointer group"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#546662]">
                      <span className="font-mono-num">
                        {new Date(t.generatedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#2E6F67]">{t.goal}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {doneCount}/{t.steps.length} feitos
                      </span>
                    </div>
                    <div
                      className={`text-base font-bold mt-0.5 ${
                        isSelected
                          ? 'text-[#0F2925] underline'
                          : 'text-[#182422] group-hover:text-[#2E6F67]'
                      }`}
                    >
                      {t.trailTitle}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedTrailTimestamp(t.generatedAt)}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F2925] text-white'
                          : 'bg-[#F4F6F5] hover:bg-[#EAF3F1] text-[#182422]'
                      }`}
                    >
                      {isSelected ? 'Aberta agora' : 'Abrir trilha'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrail(t.generatedAt)}
                      aria-label="Excluir trilha"
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
