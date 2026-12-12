import React, { useState } from 'react';
import {
  History,
  Compass,
  Video,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Trash2,
  Calendar,
} from 'lucide-react';
import type {
  ChildProfile,
  CrisisLogEntry,
  DailyTrailResult,
  MediaAnalysisResult,
} from '../types';
import { getPyramidPhase } from './PyramidMeta';
import { StoredMediaViewer } from './StoredMediaViewer';

interface HistorySectionProps {
  activeProfile: ChildProfile;
  trails: DailyTrailResult[];
  analyses: MediaAnalysisResult[];
  crisisLogs: CrisisLogEntry[];
  onDeleteTrail?: (generatedAt: string) => void;
  onDeleteAnalysis?: (id: string) => void;
  onDeleteCrisisLog?: (id: string) => void;
}

type HistoryFilter = 'todos' | 'trilhas' | 'midias' | 'ocorrencias';

interface TimelineEntry {
  key: string;
  kind: 'trilha' | 'midia' | 'ocorrencia';
  timestamp: number;
  dateLabel: string;
  title: string;
  subtitle: string;
  trail?: DailyTrailResult;
  analysis?: MediaAnalysisResult;
  crisis?: CrisisLogEntry;
}

function parsePtDate(dateStr: string): number {
  const isoTry = Date.parse(dateStr);
  if (!Number.isNaN(isoTry)) return isoTry;
  // Format dd/mm/yyyy, hh:mm
  const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4}).*?(\d{2}):(\d{2})/);
  if (match) {
    const [, dd, mm, yyyy, hh, min] = match;
    return new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(min)).getTime();
  }
  return Date.now();
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  activeProfile,
  trails,
  analyses,
  crisisLogs,
  onDeleteTrail,
  onDeleteAnalysis,
  onDeleteCrisisLog,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('todos');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const childLogs = crisisLogs.filter((l) => l.childId === activeProfile.id);

  const entries: TimelineEntry[] = [
    ...trails.map((t) => ({
      key: `trail_${t.generatedAt}`,
      kind: 'trilha' as const,
      timestamp: parsePtDate(t.generatedAt),
      dateLabel: new Date(t.generatedAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      title: t.trailTitle,
      subtitle: `${t.goal} · ${t.completedSteps?.length ?? 0} de ${t.steps.length} passos concluídos`,
      trail: t,
    })),
    ...analyses.map((a) => ({
      key: `media_${a.id}`,
      kind: 'midia' as const,
      timestamp: parsePtDate(a.createdAt),
      dateLabel: new Date(a.createdAt).toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      title: `Análise de ${
        a.mediaKind === 'audio' ? 'Áudio' : a.mediaKind === 'image' ? 'Foto' : 'Vídeo'
      }: ${a.emotionalState}`,
      subtitle: a.contextNotes || a.observedSummary.slice(0, 90),
      analysis: a,
    })),
    ...childLogs.map((c) => ({
      key: `log_${c.id}`,
      kind: 'ocorrencia' as const,
      timestamp: parsePtDate(c.dateISO),
      dateLabel: c.dateISO,
      title: `Registro: ${c.trigger}`,
      subtitle: `Duração ${c.durationMinutes} min · Sono: ${c.sleepQuality} · Ajudou: ${c.whatHelped}`,
      crisis: c,
    })),
  ].sort((a, b) => b.timestamp - a.timestamp);

  const visibleEntries = entries.filter((e) => {
    if (filter === 'todos') return true;
    if (filter === 'trilhas') return e.kind === 'trilha';
    if (filter === 'midias') return e.kind === 'midia';
    return e.kind === 'ocorrencia';
  });

  const completedTrailsCount = trails.filter(
    (t) => (t.completedSteps?.length ?? 0) >= Math.max(1, t.steps.length - 1)
  ).length;

  return (
    <section className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E7EEEB]">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#0F2925] text-white flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-[#182422]">
              Histórico de Acompanhamento — {activeProfile.name}
            </h2>
            <p className="text-sm text-[#4B5D59] mt-0.5">
              Todas as trilhas, análises de vídeo/áudio e ocorrências ficam salvas aqui para acompanhar a evolução.
            </p>
          </div>
        </div>

        {/* Filtros funcionais */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F6F5] rounded-xl border border-[#DCE4E1] self-start">
          {(
            [
              { id: 'todos', label: 'Tudo' },
              { id: 'trilhas', label: 'Trilhas' },
              { id: 'midias', label: 'Vídeos/Áudios' },
              { id: 'ocorrencias', label: 'Registros' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#0F2925] text-white'
                  : 'text-[#4B5D59] hover:text-[#182422]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Faixa de Resumo Numérico (Tabular) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#E2EAE7]">
          <div className="text-xs font-semibold text-[#4B5D59]">Trilhas geradas</div>
          <div className="font-mono-num text-2xl font-bold text-[#182422] mt-1">
            {trails.length}
          </div>
          <div className="text-xs text-[#2E6F67] mt-0.5 font-mono-num">
            {completedTrailsCount} concluídas
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#E2EAE7]">
          <div className="text-xs font-semibold text-[#4B5D59]">Análises de mídia</div>
          <div className="font-mono-num text-2xl font-bold text-[#182422] mt-1">
            {analyses.length}
          </div>
          <div className="text-xs text-[#4B5D59] mt-0.5">vídeo, áudio ou foto</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#E2EAE7]">
          <div className="text-xs font-semibold text-[#4B5D59]">Registros clínicos</div>
          <div className="font-mono-num text-2xl font-bold text-[#182422] mt-1">
            {childLogs.length}
          </div>
          <div className="text-xs text-[#4B5D59] mt-0.5">para consulta SUS/médico</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#E2EAE7]">
          <div className="text-xs font-semibold text-[#4B5D59]">Guias gerados</div>
          <div className="font-mono-num text-2xl font-bold text-[#182422] mt-1">
            {(activeProfile.guideHistory?.length ?? (activeProfile.initialGuide ? 1 : 0))}
          </div>
          <div className="text-xs text-[#4B5D59] mt-0.5">atualizações do plano</div>
        </div>
      </div>

      {/* Linha do Tempo */}
      {visibleEntries.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-[#CBD8D3] rounded-2xl bg-[#FAFCFB]">
          <Calendar className="w-7 h-7 text-[#6E827D] mx-auto" />
          <p className="text-sm font-semibold text-[#182422]">
            Ainda não há registros neste filtro
          </p>
          <p className="text-xs text-[#546662] max-w-md mx-auto">
            Gere uma Trilha do Dia, analise um vídeo/áudio ou anote uma ocorrência em SOS & SUS para acompanhar a evolução de {activeProfile.name}.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E7EEEB]">
          {visibleEntries.map((entry) => {
            const isOpen = expandedKey === entry.key;
            const KindIcon =
              entry.kind === 'trilha'
                ? Compass
                : entry.kind === 'midia'
                ? Video
                : ShieldAlert;
            const kindStyle =
              entry.kind === 'trilha'
                ? 'bg-[#EAF3F1] text-[#1F534C]'
                : entry.kind === 'midia'
                ? 'bg-[#EAF0F6] text-[#244664]'
                : 'bg-[#FDF2F2] text-[#9C2F2F]';

            return (
              <div key={entry.key} className="py-4 first:pt-1 last:pb-1">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isOpen ? null : entry.key)}
                    className="flex-1 flex items-start gap-3.5 text-left cursor-pointer group"
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${kindStyle}`}
                    >
                      <KindIcon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#546662]">
                        <span className="font-mono-num font-semibold text-[#182422]">
                          {entry.dateLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.kind === 'trilha'
                            ? 'Trilha do Dia'
                            : entry.kind === 'midia'
                            ? 'Análise Multimodal'
                            : 'Ocorrência / Rotina'}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#182422] group-hover:text-[#2E6F67] transition-colors mt-0.5">
                        {entry.title}
                      </h3>
                      <p className="text-sm text-[#4B5D59] mt-0.5 line-clamp-2">
                        {entry.subtitle}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedKey(isOpen ? null : entry.key)}
                      aria-label={isOpen ? 'Recolher detalhes' : 'Ver detalhes'}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-[#DCE4E1] hover:bg-[#F4F6F5] flex items-center justify-center text-[#394A47] cursor-pointer"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Detalhes expandidos */}
                {isOpen && (
                  <div className="mt-4 ml-0 sm:ml-14 p-5 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] space-y-4">
                    {entry.trail && (
                      <>
                        <p className="text-sm text-[#22312E]">
                          <strong>Preparação:</strong> {entry.trail.preparationTip}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {[...entry.trail.steps]
                            .sort((a, b) => a.stepNumber - b.stepNumber)
                            .map((s) => {
                              const meta = getPyramidPhase(s.stepNumber);
                              const done = entry.trail?.completedSteps?.includes(s.stepNumber);
                              return (
                                <div
                                  key={s.stepNumber}
                                  className="p-3.5 rounded-xl bg-white border border-[#DCE4E1] space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2 text-xs font-bold">
                                    <span className={meta.accentText}>
                                      {meta.shortName} · {s.durationMinutes} min
                                    </span>
                                    {done && (
                                      <span className="inline-flex items-center gap-1 text-[#2E6F67]">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Feito
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-sm font-bold text-[#182422]">
                                    {s.headline}
                                  </div>
                                  <p className="text-xs text-[#394A47] leading-relaxed">
                                    {s.exactInstructions}
                                  </p>
                                </div>
                              );
                            })}
                        </div>
                        {onDeleteTrail && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => onDeleteTrail(entry.trail!.generatedAt)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C2F2F] hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remover do histórico
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {entry.analysis && (
                      <>
                        <p className="text-sm text-[#22312E] leading-relaxed">
                          {entry.analysis.observedSummary}
                        </p>
                        <StoredMediaViewer
                          id={entry.analysis.id}
                          mediaKind={entry.analysis.mediaKind}
                          compact
                        />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {[...entry.analysis.actionPlan]
                            .sort((a, b) => a.stepNumber - b.stepNumber)
                            .map((step) => {
                              const meta = getPyramidPhase(step.stepNumber);
                              return (
                                <div
                                  key={step.stepNumber}
                                  className="p-3.5 rounded-xl bg-white border border-[#DCE4E1] space-y-1"
                                >
                                  <div className={`text-xs font-bold ${meta.accentText}`}>
                                    {meta.shortName} — {step.phaseLabel}
                                  </div>
                                  <p className="text-xs text-[#22312E] leading-relaxed">
                                    {step.instruction}
                                  </p>
                                </div>
                              );
                            })}
                        </div>
                        {onDeleteAnalysis && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => onDeleteAnalysis(entry.analysis!.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C2F2F] hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remover do histórico
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {entry.crisis && (
                      <div className="space-y-2 text-sm text-[#22312E]">
                        <div>
                          <strong>Alimentação / Sinais:</strong> {entry.crisis.feedingNote}
                        </div>
                        <div>
                          <strong>O que ajudou:</strong> {entry.crisis.whatHelped}
                        </div>
                        {entry.crisis.notes && (
                          <div>
                            <strong>Observações:</strong> {entry.crisis.notes}
                          </div>
                        )}
                        {onDeleteCrisisLog && (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => onDeleteCrisisLog(entry.crisis!.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9C2F2F] hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remover registro
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
