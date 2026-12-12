import React from 'react';
import type { DetailedConsultationReport } from '../types';

interface ConsultationMedicalReportViewProps {
  report: DetailedConsultationReport;
  isPrintVersion?: boolean;
}

export const ConsultationMedicalReportView: React.FC<
  ConsultationMedicalReportViewProps
> = ({ report, isPrintVersion = false }) => {
  const formattedDate = new Date(report.generatedAt).toLocaleString('pt-BR', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  const wrapperClass = isPrintVersion
    ? 'bg-white text-[#111827] p-6 space-y-5 text-[12px] leading-relaxed'
    : 'bg-white rounded-3xl border border-[#CBD8D3] p-5 sm:p-8 space-y-6 text-[#182422] shadow-sm';

  return (
    <article className={wrapperClass}>
      {/* Cabeçalho do Documento Médico */}
      <header className="border-b-2 border-[#0F2925] pb-4 space-y-2 print-avoid-break">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-[#2E6F67]">
          <span>Lohan Consulta · Dossiê Clínico de Teleorientação</span>
          <span className="font-mono-num">Emitido em {formattedDate}</span>
        </div>
        <h2
          className={`${
            isPrintVersion ? 'text-lg' : 'text-xl sm:text-2xl'
          } font-bold text-[#0F2925] leading-snug`}
        >
          {report.reportTitle}
        </h2>
        <div className="rounded-xl bg-[#F4F8F7] border border-[#DCE4E1] p-3.5 text-xs sm:text-sm text-[#182422] leading-relaxed">
          <div className="font-bold text-[#0F2925] mb-1">
            1. Identificação do Paciente e Informante
          </div>
          <p className="whitespace-pre-line">{report.patientIdentification}</p>
        </div>
      </header>

      {/* 2. Visão Geral da Consulta */}
      <section className="space-y-1.5 print-avoid-break">
        <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
          2. Resumo Executivo da Teleconsulta
        </h3>
        <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed whitespace-pre-line">
          {report.consultationOverview}
        </p>
      </section>

      {/* 3. Evolução Cronológica Sessão a Sessão */}
      {report.chronologicalSessions && report.chronologicalSessions.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
            3. Registro Cronológico Detalhado (Rodada a Rodada)
          </h3>
          <div className="space-y-3">
            {report.chronologicalSessions.map((session, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-[#DCE4E1] bg-[#FAFCFB] p-4 space-y-2 print-avoid-break"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5ECE9] pb-2">
                  <div className="text-xs sm:text-sm font-bold text-[#0F2925]">
                    {session.sessionLabel} — {session.specialist}
                  </div>
                  {session.timestamp && (
                    <div className="text-[11px] font-mono-num text-[#4B5D59]">
                      {session.timestamp}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2 text-xs sm:text-sm">
                  <div>
                    <span className="font-bold text-[#18443D]">
                      Contexto / Gatilho:{' '}
                    </span>
                    <span className="text-[#22312E]">{session.contextOrTrigger}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#18443D]">
                      Estado / Calma:{' '}
                    </span>
                    <span className="text-[#22312E]">{session.calmProgression}</span>
                  </div>
                  <div className="md:col-span-2">
                    <span className="font-bold text-[#18443D]">
                      Observação Clínica / Câmera:{' '}
                    </span>
                    <span className="text-[#22312E]">
                      {session.visualAndClinicalObservation}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-[#18443D]">
                      Conduta Aplicada:{' '}
                    </span>
                    <span className="text-[#22312E]">{session.interventionApplied}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#18443D]">
                      Resposta do Paciente:{' '}
                    </span>
                    <span className="text-[#22312E]">{session.patientResponse}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Análise por Eixos Clínicos */}
      <section className="space-y-3 print-avoid-break">
        <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
          4. Análise Clínica Estruturada por Eixo
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[#DCE4E1] p-4 space-y-1">
            <div className="text-xs font-bold text-[#2E6F67]">
              A. Regulação Sensorial e Ambiente (TO)
            </div>
            <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed whitespace-pre-line">
              {report.clinicalDomains.sensoryRegulation}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE4E1] p-4 space-y-1">
            <div className="text-xs font-bold text-[#2E6F67]">
              B. Comportamento, Vínculo e Crises (Psicologia / ABA)
            </div>
            <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed whitespace-pre-line">
              {report.clinicalDomains.behavioralAndEmotional}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE4E1] p-4 space-y-1">
            <div className="text-xs font-bold text-[#2E6F67]">
              C. Comunicação Funcional e Fala (Fonoaudiologia)
            </div>
            <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed whitespace-pre-line">
              {report.clinicalDomains.communicationAndSpeech}
            </p>
          </div>
          <div className="rounded-2xl border border-[#DCE4E1] p-4 space-y-1">
            <div className="text-xs font-bold text-[#2E6F67]">
              D. Rotina Biológica, Sono, Alimentação e Medicações
            </div>
            <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed whitespace-pre-line">
              {report.clinicalDomains.sleepFeedingAndMeds}
            </p>
          </div>
        </div>
      </section>

      {/* 5. Comparação Evolutiva */}
      <section className="rounded-2xl border border-[#DCE4E1] bg-[#F8FBFA] p-4 space-y-1.5 print-avoid-break">
        <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
          5. Comparação Evolutiva (Consultas Anteriores e Ciclos de Regulação)
        </h3>
        <p className="text-xs sm:text-sm text-[#22312E] leading-relaxed whitespace-pre-line">
          {report.comparativeEvolution}
        </p>
      </section>

      {/* 6. O que Acalmou vs. O que Aumentou Agitação */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 print-avoid-break">
        <div className="rounded-2xl border border-[#B6DFCD] bg-[#F2FAF6] p-4 space-y-2">
          <h3 className="text-xs sm:text-sm font-bold text-[#185B46]">
            6A. O que ajudou a acalmar e estabilizar
          </h3>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#182422] list-disc pl-5">
            {report.whatCalmedPatient.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-[#E7BABA] bg-[#FDF5F5] p-4 space-y-2">
          <h3 className="text-xs sm:text-sm font-bold text-[#8E2A2A]">
            6B. Gatilhos e fatores que elevaram a agitação
          </h3>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#182422] list-disc pl-5">
            {report.whatIncreasedAgitation.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 7. Pontos para Investigação Médica Presencial */}
      <section className="rounded-2xl border border-[#DCE4E1] p-4 space-y-2 print-avoid-break">
        <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
          7. Pontos Objetivos para Investigação Médica Presencial
        </h3>
        <ol className="space-y-1.5 text-xs sm:text-sm text-[#22312E] list-decimal pl-5">
          {report.pointsForMedicalEvaluation.map((pt, idx) => (
            <li key={idx} className="leading-relaxed">
              {pt}
            </li>
          ))}
        </ol>
      </section>

      {/* 8. Perguntas para a Consulta */}
      <section className="rounded-2xl border border-[#DCE4E1] p-4 space-y-2 print-avoid-break">
        <h3 className="text-sm sm:text-base font-bold text-[#0F2925]">
          8. Questões Prioritárias para Discussão com o Médico Assistente
        </h3>
        <ul className="space-y-1.5 text-xs sm:text-sm text-[#22312E] list-disc pl-5">
          {report.suggestedDoctorQuestions.map((q, idx) => (
            <li key={idx} className="leading-relaxed">
              {q}
            </li>
          ))}
        </ul>
      </section>

      {/* Rodapé Técnico e Espaço para Assinatura / Anotações Médicas */}
      <footer className="pt-4 border-t border-[#DCE4E1] space-y-4 print-avoid-break">
        <p className="text-[11px] text-[#546662] leading-relaxed">
          Nota clínica: Documento gerado a partir dos registros do perfil, caderneta de rotina e teleorientação familiar assistida no Lohan Consulta. Tem finalidade informativa para subsidiar a anamnese presencial e não substitui avaliação médica, diagnóstico ou prescrição.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-3 text-xs text-[#3A4A47]">
          <div className="space-y-1">
            <div className="h-8 border-b border-[#9FB0AB]" />
            <div>Assinatura do Responsável / Acompanhante</div>
          </div>
          <div className="space-y-1">
            <div className="h-8 border-b border-[#9FB0AB]" />
            <div>Observações / Conduta do Médico Assistente (CRM)</div>
          </div>
        </div>
      </footer>
    </article>
  );
};
