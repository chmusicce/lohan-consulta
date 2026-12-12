import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  HeartHandshake,
  Sun,
  Pencil,
  Check,
  X,
  Share2,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import {
  formatDonorDisplay,
  type AppPublicConfig,
  type DonationAttribution,
} from '../utils/donationAttribution';

interface AntiScamWelcomeModalProps {
  open: boolean;
  attribution: DonationAttribution;
  publicConfig: AppPublicConfig;
  onAcknowledge: () => void;
}

export const AntiScamWelcomeModal: React.FC<AntiScamWelcomeModalProps> = ({
  open,
  attribution,
  publicConfig,
  onAcknowledge,
}) => {
  if (!open) return null;

  const donorFmt = formatDonorDisplay(
    attribution.donorName,
    publicConfig.ownerDisplayName
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="anti-scam-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white border border-[#DCE4E1] p-6 sm:p-8 shadow-2xl space-y-5 my-auto">
        <div className="flex items-start gap-3.5">
          <span className="w-12 h-12 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-[#B83B3B] flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </span>
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wide text-[#9E2B2B]">
              Aviso Importante Contra Golpes
            </div>
            <h2
              id="anti-scam-title"
              className="text-xl sm:text-2xl font-bold text-[#182422] leading-snug"
            >
              Este aplicativo foi DOADO GRATUITAMENTE
            </h2>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FDF6E8] border border-[#E7C98F] text-sm text-[#5F3C07] leading-relaxed">
          O <strong>Lohan Consulta</strong> é um projeto solidário{' '}
          <strong>100% gratuito</strong> para apoiar famílias.{' '}
          <strong>
            Nunca pague Pix, mensalidade ou taxa para instalar ou usar.
          </strong>{' '}
          Se alguém cobrar dinheiro por este aplicativo, recuse — é golpe!
        </div>

        <div className="p-4 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#2E6F67]">
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span>Identificação Oficial desta Doação</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
            <div className="p-3 rounded-xl bg-white border border-[#DCE4E1]">
              <div className="text-[11px] font-bold text-[#546662] uppercase">
                Proprietário deste app
              </div>
              <div className="text-base font-bold text-[#0F2925] mt-0.5">
                {publicConfig.ownerDisplayName}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white border border-[#DCE4E1]">
              <div className="text-[11px] font-bold text-[#546662] uppercase">
                Doador(a) deste link
              </div>
              <div className="text-base font-bold text-[#0F2925] mt-0.5">
                {donorFmt.displayLabel}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0F2925] text-white space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#F4C983]">
            <Sun className="w-4 h-4 shrink-0" />
            <span>{publicConfig.optimismTitle}</span>
          </div>
          <p className="text-sm text-[#E5F2EF] leading-relaxed">
            “{publicConfig.optimismMessage}”
          </p>
          <div className="text-xs text-[#9ED0C7] font-semibold pt-0.5">
            — {publicConfig.ownerDisplayName} (Proprietário do App)
          </div>
        </div>

        <button
          type="button"
          onClick={onAcknowledge}
          className="w-full min-h-[52px] px-5 rounded-2xl bg-[#0F2925] hover:bg-[#193E38] text-white font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5 text-[#F4C983]" />
          <span>Entendi — Usar o App Gratuitamente</span>
        </button>
      </div>
    </div>
  );
};

interface CommunityOptimismCardProps {
  attribution: DonationAttribution;
  publicConfig: AppPublicConfig;
  isAppOwner: boolean;
  onSaveOwnerConfig: (payload: {
    ownerDisplayName: string;
    optimismTitle: string;
    optimismMessage: string;
  }) => Promise<void>;
  onOpenShareDonate: () => void;
  onOpenAntiScamInfo: () => void;
}

export const CommunityOptimismCard: React.FC<CommunityOptimismCardProps> = ({
  attribution,
  publicConfig,
  isAppOwner,
  onSaveOwnerConfig,
  onOpenShareDonate,
  onOpenAntiScamInfo,
}) => {
  const [editing, setEditing] = useState(false);
  const [ownerInput, setOwnerInput] = useState(publicConfig.ownerDisplayName);
  const [titleInput, setTitleInput] = useState(publicConfig.optimismTitle);
  const [messageInput, setMessageInput] = useState(publicConfig.optimismMessage);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setOwnerInput(publicConfig.ownerDisplayName);
    setTitleInput(publicConfig.optimismTitle);
    setMessageInput(publicConfig.optimismMessage);
  }, [
    publicConfig.ownerDisplayName,
    publicConfig.optimismTitle,
    publicConfig.optimismMessage,
  ]);

  const donorFmt = formatDonorDisplay(
    attribution.donorName,
    publicConfig.ownerDisplayName
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim()) {
      setSaveError('Digite uma mensagem de otimismo antes de publicar.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      await onSaveOwnerConfig({
        ownerDisplayName: ownerInput.trim() || 'Chiquinho',
        optimismTitle: titleInput.trim() || 'Mensagem de Otimismo para sua Família',
        optimismMessage: messageInput.trim(),
      });
      setEditing(false);
      setSaveNotice('Mensagem de otimismo publicada para todas as famílias!');
      window.setTimeout(() => setSaveNotice(null), 4000);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar a mensagem agora.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white border border-[#DCE4E1] overflow-hidden shadow-xs">
      {/* Faixa Anti-Golpe + Proprietário e Doador */}
      <div className="px-5 sm:px-7 py-3.5 bg-[#FDF8EE] border-b border-[#EFE0C4] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-[#5F4423]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-[#B83B3B]" />
          <div className="leading-relaxed">
            <strong className="text-[#8E2A2A]">
              APP DOADO GRATUITAMENTE (PROIBIDA A VENDA):
            </strong>{' '}
            <span>
              Proprietário deste app:{' '}
              <strong className="text-[#182422]">
                {publicConfig.ownerDisplayName}
              </strong>
            </span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span>
              Doador(a):{' '}
              <strong className="text-[#182422]">{donorFmt.displayLabel}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAntiScamInfo}
            className="min-h-[36px] px-3 rounded-xl border border-[#DFC79A] bg-white hover:bg-[#FCF3E0] text-xs font-bold text-[#5F4423] cursor-pointer"
          >
            Alerta Anti-Golpe
          </button>
          <button
            type="button"
            onClick={onOpenShareDonate}
            className="min-h-[36px] px-3.5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#F4C983]" />
            <span>Doar App para Outra Família</span>
          </button>
        </div>
      </div>

      {/* Mensagem de Otimismo do Proprietário */}
      <div className="p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] text-[#2E6F67] flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5" />
            </span>
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#2E6F67] uppercase tracking-wide flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{publicConfig.optimismTitle}</span>
              </div>
              <p className="text-sm sm:text-base text-[#182422] leading-relaxed">
                “{publicConfig.optimismMessage}”
              </p>
              <div className="text-xs font-semibold text-[#546662] pt-0.5">
                — {publicConfig.ownerDisplayName} (Proprietário do App)
              </div>
            </div>
          </div>

          {isAppOwner && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[#EAF3F1] hover:bg-[#D8EAE5] border border-[#BFD9D2] text-[#183F3A] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar Mensagem (Proprietário)</span>
            </button>
          )}
        </div>

        {saveNotice && (
          <div className="p-3 rounded-xl bg-[#EAF3F1] border border-[#BFD9D2] text-xs font-bold text-[#183F3A] flex items-center gap-2">
            <Check className="w-4 h-4 text-[#2E6F67]" />
            <span>{saveNotice}</span>
          </div>
        )}

        {isAppOwner && editing && (
          <form
            onSubmit={handleSave}
            className="pt-4 border-t border-[#E7EEEB] space-y-3.5"
          >
            <div className="text-xs font-bold text-[#0F2925]">
              Painel Exclusivo do Proprietário — Atualize a mensagem para todas as famílias
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="owner-display-name"
                  className="block text-xs font-bold text-[#394A47] mb-1"
                >
                  Nome do Proprietário exibido no app
                </label>
                <input
                  id="owner-display-name"
                  type="text"
                  maxLength={80}
                  value={ownerInput}
                  onChange={(e) => setOwnerInput(e.target.value)}
                  placeholder="Ex: Chiquinho"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                />
              </div>
              <div>
                <label
                  htmlFor="optimism-title"
                  className="block text-xs font-bold text-[#394A47] mb-1"
                >
                  Título da mensagem
                </label>
                <input
                  id="optimism-title"
                  type="text"
                  maxLength={120}
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Ex: Mensagem de Otimismo para sua Família"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="optimism-message"
                className="block text-xs font-bold text-[#394A47] mb-1"
              >
                Mensagem de otimismo (até 600 caracteres)
              </label>
              <textarea
                id="optimism-message"
                rows={3}
                maxLength={600}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Escreva uma palavra de fé, carinho e esperança para todas as famílias..."
                className="w-full p-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
              <div className="text-[11px] text-[#546662] text-right font-mono-num mt-0.5">
                {messageInput.length}/600
              </div>
            </div>

            {saveError && (
              <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#ECCACA] text-xs font-semibold text-[#8E2A2A]">
                {saveError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setSaveError(null);
                  setOwnerInput(publicConfig.ownerDisplayName);
                  setTitleInput(publicConfig.optimismTitle);
                  setMessageInput(publicConfig.optimismMessage);
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#CBD8D3] bg-white text-xs font-bold text-[#4B5D59] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancelar</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 text-[#F4C983]" />
                <span>
                  {saving
                    ? 'Publicando...'
                    : 'Publicar Mensagem para Todas as Famílias'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
};
