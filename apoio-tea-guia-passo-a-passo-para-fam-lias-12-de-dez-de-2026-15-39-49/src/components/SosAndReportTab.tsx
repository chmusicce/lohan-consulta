import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  FileText,
  Printer,
  Copy,
  Check,
  Plus,
  RefreshCw,
  AlertCircle,
  Wind,
  PlayCircle,
} from 'lucide-react';
import type { ChildProfile, CrisisLogEntry, MedicalReportResult } from '../types';
import { AudioExplainButton } from './AudioExplainButton';
import { stepNumberToSpecialist } from '../contexts/VoicePlayerContext';
import { SpecialistAvatar } from './SpecialistAvatar';
import type { TutorialChapterId } from './VideoTutorialModal';

const SOS_PROTOCOL_STEPS = [
  {
    stepNumber: 1 as const,
    title: '1º Proteja e reduza estímulos agora (Ambiente)',
    actions: [
      'Apague luzes fortes, desligue TV ou som alto e afaste objetos que possam machucar.',
      'Não segure à força, a menos que haja risco físico imediato. Dê espaço para o corpo se regular.',
      'Se a criança aceitar, ofereça um abraço firme ou cobertor pesado em silêncio.',
    ],
  },
  {
    stepNumber: 2 as const,
    title: '2º Sua presença calma vale mais que palavras (Vínculo)',
    actions: [
      'Abaixe na altura da criança, respire devagar e evite dar bronca, explicar regras ou fazer perguntas.',
      'Use no máximo uma frase curta e baixa: "Estou aqui. Você está seguro."',
      'Se houver outras pessoas olhando, peça com calma para se afastarem.',
    ],
  },
  {
    stepNumber: 3 as const,
    title: '3º Só peça comunicação quando a respiração baixar (Fala)',
    actions: [
      'Durante o pico da crise, o cérebro não processa falas longas. Não exija que ela olhe nos olhos.',
      'Quando o choro diminuir, mostre uma opção simples ou gesto: "Água?" ou "Quer colo?"',
    ],
  },
  {
    stepNumber: 4 as const,
    title: '4º Cheque sinais físicos depois que passar (Rotina Clínica)',
    actions: [
      'Observe se há dor de ouvido, dente, cólica, febre, fome, sede ou falta de sono acumulado.',
      'Anote abaixo o horário e o que aconteceu antes para levar na consulta médica.',
    ],
  },
];

interface SosAndReportTabProps {
  activeProfile: ChildProfile | null;
  crisisLogs: CrisisLogEntry[];
  onAddCrisisLog: (entry: CrisisLogEntry) => void;
  onDeleteCrisisLog: (id: string) => void;
  onOpenTutorialVideo?: (chapter?: TutorialChapterId) => void;
}

export const SosAndReportTab: React.FC<SosAndReportTabProps> = ({
  activeProfile,
  crisisLogs,
  onAddCrisisLog,
  onDeleteCrisisLog,
  onOpenTutorialVideo,
}) => {
  const [sosOpen, setSosOpen] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'Inspirar (4s)' | 'Soltar devagar (4s)'>('Inspirar (4s)');

  // Crisis & routine log form
  const [trigger, setTrigger] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number>(10);
  const [sleepQuality, setSleepQuality] = useState<'Bom' | 'Agitado' | 'Fragmentado'>('Bom');
  const [feedingNote, setFeedingNote] = useState('');
  const [whatHelped, setWhatHelped] = useState('');
  const [notes, setNotes] = useState('');
  const [logSavedBanner, setLogSavedBanner] = useState(false);

  // SUS Report generation
  const [parentSummary, setParentSummary] = useState('');
  const [report, setReport] = useState<MedicalReportResult | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!sosOpen) return;
    const id = window.setInterval(() => {
      setBreathPhase((p) =>
        p === 'Inspirar (4s)' ? 'Soltar devagar (4s)' : 'Inspirar (4s)'
      );
    }, 4000);
    return () => window.clearInterval(id);
  }, [sosOpen]);

  const childLogs = activeProfile
    ? crisisLogs.filter((l) => l.childId === activeProfile.id)
    : crisisLogs;

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    const newEntry: CrisisLogEntry = {
      id: `log_${Date.now()}`,
      childId: activeProfile.id,
      dateISO: new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      trigger: trigger.trim() || 'Não identificado',
      durationMinutes,
      sleepQuality,
      feedingNote: feedingNote.trim() || 'Sem alteração anotada',
      whatHelped: whatHelped.trim() || 'Redução de estímulos e acolhimento',
      notes: notes.trim(),
    };
    onAddCrisisLog(newEntry);
    setTrigger('');
    setFeedingNote('');
    setWhatHelped('');
    setNotes('');
    setLogSavedBanner(true);
    window.setTimeout(() => setLogSavedBanner(false), 3000);
  };

  const handleGenerateReport = async () => {
    if (!activeProfile) return;
    setIsGenerating(true);
    setError(null);
    try {
      const response = await fetch('/api/ai/sus-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: activeProfile,
          logs: childLogs,
          parentSummary: parentSummary.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao gerar relatório.');
      }
      setReport(data as MedicalReportResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar relatório médico.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyReport = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.printableText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="space-y-8">
      <header className="rounded-3xl bg-[#0F2925] text-white p-6 sm:p-8 no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs sm:text-sm font-semibold text-[#F4C983]">
            Apoio Imediato e Documentação Clínica
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
            SOS Crise e Relatório para SUS ou Médico
          </h1>
          <p className="text-sm sm:text-base text-[#D2E4E0] mt-1.5 max-w-2xl">
            Passo a passo imediato para momentos de sobrecarga sensorial e organizador de dados objetivos para levar às consultas no posto de saúde, CAPS ou especialista.
          </p>
        </div>
        {onOpenTutorialVideo && (
          <button
            type="button"
            onClick={() => onOpenTutorialVideo('sos')}
            className="min-h-[48px] px-5 rounded-2xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            <PlayCircle className="w-5 h-5 shrink-0" />
            <span>Ver vídeo: Como agir no SOS</span>
          </button>
        )}
      </header>

      {/* Botão Vermelho de Emergência SOS */}
      <section className="no-print space-y-5">
        <button
          type="button"
          onClick={() => setSosOpen((o) => !o)}
          className="w-full min-h-[84px] p-6 rounded-3xl bg-[#B83B3B] hover:bg-[#9C2F2F] text-white flex flex-col sm:flex-row items-center justify-between gap-4 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-4">
            <span className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-8 h-8 text-white" />
            </span>
            <div>
              <div className="text-xl sm:text-2xl font-bold">
                SOS CRISE AGORA — O que fazer neste minuto
              </div>
              <div className="text-sm text-[#FADADA] mt-0.5">
                {sosOpen
                  ? 'Toque para fechar o guia rápido de crise'
                  : 'Toque aqui para abrir os 4 passos imediatos para acalmar uma crise'}
              </div>
            </div>
          </div>
          <span className="px-5 py-2.5 rounded-xl bg-white text-[#9C2F2F] font-bold text-sm whitespace-nowrap shrink-0">
            {sosOpen ? 'Fechar SOS' : 'Abrir Passos'}
          </span>
        </button>

        {sosOpen && (
          <div className="bg-white rounded-3xl border-2 border-[#E6B2B2] p-6 sm:p-8 space-y-6">
            {/* Guia de respiração para o cuidador */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#FDF6F6] border border-[#F0D5D5]">
              <div className="flex items-center gap-3">
                <Wind className="w-6 h-6 text-[#9C2F2F] shrink-0" />
                <div>
                  <div className="text-sm font-bold text-[#182422]">
                    Primeiro, regule a sua respiração (o adulto é a âncora da criança)
                  </div>
                  <div className="text-xs text-[#546662]">
                    Acompanhe o ritmo calmo abaixo enquanto lê os passos:
                  </div>
                </div>
              </div>
              <div className="px-4 py-2 rounded-xl bg-white border border-[#E6B2B2] text-sm font-bold text-[#9C2F2F] text-center whitespace-nowrap">
                {breathPhase}
              </div>
            </div>

            <AudioExplainButton
              id="sos_full_calm"
              text={SOS_PROTOCOL_STEPS.map((s) => `${s.title}. ${s.actions.join(' ')}`).join(' ')}
              specialistKey="to"
              idleLabel="Ouvir todos os passos de crise em voz bem calma"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SOS_PROTOCOL_STEPS.map((step) => {
                return (
                  <article
                    key={step.stepNumber}
                    className="rounded-2xl border border-[#DCE4E1] p-5 space-y-3 bg-[#FAFCFB]"
                  >
                    <div className="flex items-center gap-3">
                      <SpecialistAvatar
                        specialistKey={stepNumberToSpecialist(step.stepNumber)}
                        size="sm"
                        audioId={`sos_step_${step.stepNumber}`}
                      />
                      <h3 className="text-base font-bold text-[#182422]">{step.title}</h3>
                    </div>
                    <AudioExplainButton
                      id={`sos_step_${step.stepNumber}`}
                      text={`${step.title}. ${step.actions.join(' ')}`}
                      specialistKey={stepNumberToSpecialist(step.stepNumber)}
                      idleLabel="Ouvir este passo"
                      compact
                    />
                    <ul className="space-y-2 text-sm sm:text-base text-[#22312E] list-disc pl-5">
                      {step.actions.map((act, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {act}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Registro Rápido + Gerador de Relatório SUS */}
      {!activeProfile ? (
        <div className="bg-white rounded-3xl border border-[#DCE4E1] p-8 text-center text-sm text-[#4B5D59]">
          Cadastre um perfil na aba Perfis para registrar ocorrências e gerar o Relatório para Consulta SUS/Médica.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Coluna Esquerda: Registrar ocorrência para o médico */}
          <form
            onSubmit={handleSaveLog}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#DCE4E1] p-6 space-y-4 no-print"
          >
            <div>
              <h2 className="text-lg font-bold text-[#182422]">
                Anotar Ocorrência ou Dia de {activeProfile.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#546662] mt-1">
                Esses registros ficam salvos no aparelho e enriquecem o relatório médico.
              </p>
            </div>

            <div>
              <label htmlFor="log-trigger" className="block text-sm font-semibold text-[#182422] mb-1.5">
                O que desencadeou ou chamou atenção?
              </label>
              <input
                id="log-trigger"
                type="text"
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                placeholder="Ex: Barulho forte, mudança de rota, recusa alimentar"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="log-duration" className="block text-sm font-semibold text-[#182422] mb-1.5">
                  Duração (minutos)
                </label>
                <input
                  id="log-duration"
                  type="number"
                  min={1}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) || 5)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm font-mono-num"
                />
              </div>

              <div>
                <label htmlFor="log-sleep" className="block text-sm font-semibold text-[#182422] mb-1.5">
                  Como foi o sono?
                </label>
                <select
                  id="log-sleep"
                  value={sleepQuality}
                  onChange={(e) =>
                    setSleepQuality(e.target.value as 'Bom' | 'Agitado' | 'Fragmentado')
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
                >
                  <option value="Bom">Bom</option>
                  <option value="Agitado">Agitado</option>
                  <option value="Fragmentado">Acordou várias vezes</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="log-feeding" className="block text-sm font-semibold text-[#182422] mb-1.5">
                Alimentação / Sinais físicos
              </label>
              <input
                id="log-feeding"
                type="text"
                value={feedingNote}
                onChange={(e) => setFeedingNote(e.target.value)}
                placeholder="Ex: Aceitou bem arroz e banana; intestino preso"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
              />
            </div>

            <div>
              <label htmlFor="log-helped" className="block text-sm font-semibold text-[#182422] mb-1.5">
                O que ajudou a acalmar?
              </label>
              <input
                id="log-helped"
                type="text"
                value={whatHelped}
                onChange={(e) => setWhatHelped(e.target.value)}
                placeholder="Ex: Quarto escuro, música calma, brinquedo de dinossauro"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
              />
            </div>

            <div>
              <label htmlFor="log-notes" className="block text-sm font-semibold text-[#182422] mb-1.5">
                Observação extra (opcional)
              </label>
              <textarea
                id="log-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#182422] hover:bg-[#2A3B38] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Salvar Registro na Caderneta</span>
            </button>

            {logSavedBanner && (
              <div className="text-xs font-semibold text-[#2E6F67] text-center">
                Registro salvo no aparelho!
              </div>
            )}

            {childLogs.length > 0 && (
              <div className="pt-4 border-t border-[#E7EEEB] space-y-2.5">
                <div className="text-xs font-bold text-[#4B5D59]">
                  Histórico de registros salvos ({childLogs.length})
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {childLogs.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[#F4F6F5] text-xs text-[#22312E] space-y-1 flex items-start justify-between gap-2"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-semibold">
                          <span>{item.trigger}</span>
                          <span className="font-mono-num text-[#546662]">
                            · {item.durationMinutes} min
                          </span>
                        </div>
                        <div className="text-[#546662]">
                          {item.dateISO} · Sono: {item.sleepQuality} · Ajudou: {item.whatHelped}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteCrisisLog(item.id)}
                        aria-label="Remover registro"
                        className="text-[#9E3535] hover:underline font-semibold shrink-0 cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>

          {/* Coluna Direita: Gerador de Relatório SUS / Médico */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-6">
            <div className="no-print space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <FileText className="w-6 h-6 text-[#2E6F67] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-xl font-bold text-[#182422]">
                      Relatório de Evolução para Consulta (SUS / Médico)
                    </h2>
                    <p className="text-sm text-[#4B5D59] mt-1">
                      Organiza os registros de comportamento, sono, alimentação e evolução da fala em um documento claro para o médico ou equipe multiprofissional.
                    </p>
                  </div>
                </div>
                {onOpenTutorialVideo && (
                  <button
                    type="button"
                    onClick={() => onOpenTutorialVideo('sus')}
                    className="min-h-[42px] px-3.5 rounded-xl border border-[#BFD9D2] bg-[#EAF3F1] hover:bg-[#D8EAE5] text-[#183F3A] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start"
                  >
                    <PlayCircle className="w-4 h-4 text-[#2E6F67]" />
                    <span>Ver vídeo: Relatório SUS</span>
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="parent-summary" className="block text-sm font-semibold text-[#182422] mb-1.5">
                  O que você quer destacar para o médico nesta consulta? (opcional)
                </label>
                <textarea
                  id="parent-summary"
                  rows={2}
                  value={parentSummary}
                  onChange={(e) => setParentSummary(e.target.value)}
                  placeholder="Ex: Melhorou o contato visual, mas está acordando às 3h da manhã e recusando frutas..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm"
                />
              </div>

              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={isGenerating}
                className="min-h-[52px] px-6 rounded-xl bg-[#2E6F67] hover:bg-[#235750] disabled:opacity-60 text-white font-bold text-sm sm:text-base inline-flex items-center gap-2.5 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>
                  {isGenerating
                    ? 'Organizando relatório...'
                    : 'Gerar Relatório SUS / Médico'}
                </span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-[#8E2A2A]"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {report && (
              <div className="space-y-6 pt-4 border-t border-[#E7EEEB]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-[#182422]">
                      Relatório Familiar — {activeProfile.name}
                    </h3>
                    <div className="text-xs text-[#546662] font-mono-num">
                      Gerado em {new Date(report.generatedAt).toLocaleDateString('pt-BR')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={copyReport}
                      className="min-h-[44px] px-4 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-sm font-semibold text-[#182422] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4 text-[#2E6F67]" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="min-h-[44px] px-4 rounded-xl bg-[#182422] hover:bg-[#2A3B38] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Imprimir / PDF</span>
                    </button>
                  </div>
                </div>

                <div className="no-print">
                  <AudioExplainButton
                    id={`sus_report_${report.generatedAt}`}
                    text={`Resumo do relatório médico de ${activeProfile.name}. ${report.headerSummary}. Regulação sensorial e rotina: ${report.clinicalObservations.sensoryAndRoutine}. Comportamento e vínculo: ${report.clinicalObservations.behavioralPatterns}. Comunicação: ${report.clinicalObservations.communicationEvolution}. Rotina biológica e medicações: ${report.clinicalObservations.biologicalAndMeds}`}
                    specialistKey="psiquiatra"
                    idleLabel="Ouvir o que está escrito no relatório (voz calma)"
                  />
                </div>

                <p className="text-sm sm:text-base text-[#22312E] leading-relaxed bg-[#F4F6F5] p-4 rounded-2xl">
                  {report.headerSummary}
                </p>

                <div className="divide-y divide-[#E7EEEB]">
                  <div className="py-3.5">
                    <div className="text-xs font-bold text-[#1F534C]">
                      1. Regulação Sensorial e Rotina (TO)
                    </div>
                    <p className="text-sm text-[#22312E] mt-1 leading-relaxed">
                      {report.clinicalObservations.sensoryAndRoutine}
                    </p>
                  </div>
                  <div className="py-3.5">
                    <div className="text-xs font-bold text-[#244664]">
                      2. Padrões Comportamentais e Vínculo (Psicologia)
                    </div>
                    <p className="text-sm text-[#22312E] mt-1 leading-relaxed">
                      {report.clinicalObservations.behavioralPatterns}
                    </p>
                  </div>
                  <div className="py-3.5">
                    <div className="text-xs font-bold text-[#7C4E18]">
                      3. Evolução da Comunicação (Fonoaudiologia)
                    </div>
                    <p className="text-sm text-[#22312E] mt-1 leading-relaxed">
                      {report.clinicalObservations.communicationEvolution}
                    </p>
                  </div>
                  <div className="py-3.5">
                    <div className="text-xs font-bold text-[#553D66]">
                      4. Rotina Biológica e Medicações (Psiquiatria / Pediatria)
                    </div>
                    <p className="text-sm text-[#22312E] mt-1 leading-relaxed">
                      {report.clinicalObservations.biologicalAndMeds}
                    </p>
                  </div>
                </div>

                <div className="bg-[#EAF3F1] rounded-2xl p-5 space-y-2.5">
                  <h4 className="text-sm font-bold text-[#183F3A]">
                    Perguntas sugeridas para fazer ao médico na consulta
                  </h4>
                  <ul className="space-y-1.5 text-sm text-[#1F4E48] list-disc pl-5">
                    {report.questionsForDoctor.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
