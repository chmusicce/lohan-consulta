import React, { useState, useEffect } from 'react';
import {
  Link2,
  Copy,
  Check,
  Share2,
  Tv,
  X,
  PlayCircle,
  Globe,
  AlertTriangle,
  RefreshCw,
  ShieldAlert,
  HeartHandshake,
} from 'lucide-react';
import { TUTORIAL_VIDEOS, type TutorialChapterId } from './VideoTutorialModal';
import {
  buildAppUrlForOrigin,
  buildTvAppUrlForOrigin,
  checkPublicShareStatus,
  getPublicShareOrigin,
  isPrivateDevOrigin,
  isPublishedProductionOrigin,
  loadCustomPublishedOrigin,
  saveCustomPublishedOrigin,
  type PublicShareStatus,
} from '../utils/shareUrl';
import {
  buildAntiScamShareMessage,
  DEFAULT_OWNER_NAME,
  formatDonorDisplay,
  loadMyDonorName,
  sanitizeDisplayText,
  saveMyDonorName,
} from '../utils/donationAttribution';

interface AppLinkModalProps {
  open: boolean;
  onClose: () => void;
  ownerName?: string;
  defaultDonorName?: string;
}

export const AppLinkModal: React.FC<AppLinkModalProps> = ({
  open,
  onClose,
  ownerName = DEFAULT_OWNER_NAME,
  defaultDonorName = '',
}) => {
  const [copiedMode, setCopiedMode] = useState<'none' | 'message' | 'url'>('none');
  const [shareTarget, setShareTarget] = useState<'app' | 'tv' | TutorialChapterId>('app');
  const [publicStatus, setPublicStatus] = useState<PublicShareStatus>('checking');
  const [customUrlInput, setCustomUrlInput] = useState<string>(
    () => loadCustomPublishedOrigin() || ''
  );
  const [customUrlNotice, setCustomUrlNotice] = useState<string | null>(null);
  const [donorNameInput, setDonorNameInput] = useState<string>(() => {
    return loadMyDonorName() || defaultDonorName || ownerName;
  });

  const runStatusCheck = async () => {
    setPublicStatus('checking');
    const st = await checkPublicShareStatus();
    setPublicStatus(st);
  };

  useEffect(() => {
    if (!open) return;
    setCopiedMode('none');
    setCustomUrlNotice(null);
    setCustomUrlInput(loadCustomPublishedOrigin() || '');
    const saved = loadMyDonorName();
    setDonorNameInput(saved || defaultDonorName || ownerName);
    void runStatusCheck();
  }, [open, defaultDonorName, ownerName]);

  if (!open) return null;

  const isDev = isPrivateDevOrigin();
  const isProdLive = isPublishedProductionOrigin();
  const baseOrigin = getPublicShareOrigin();

  const cleanDonor = sanitizeDisplayText(donorNameInput, 80) || ownerName;
  const donorFmt = formatDonorDisplay(cleanDonor, ownerName);

  const targetUrl =
    shareTarget === 'app'
      ? buildAppUrlForOrigin(baseOrigin, { doador: cleanDonor })
      : shareTarget === 'tv'
      ? buildTvAppUrlForOrigin(baseOrigin)
      : (() => {
          const found = TUTORIAL_VIDEOS.find((v) => v.id === shareTarget);
          return buildAppUrlForOrigin(baseOrigin, {
            tab: found?.tabHint,
            video: shareTarget,
            doador: cleanDonor,
          });
        })();

  const shareIntro =
    shareTarget === 'tv'
      ? 'Abra este link direto na Smart TV para conectar ao Lohan Consulta.'
      : shareTarget === 'app'
      ? 'Receba gratuitamente o aplicativo Lohan Consulta — Guia Passo a Passo para Famílias.'
      : 'Assista gratuitamente a esta instrução em vídeo do Lohan Consulta.';

  const fullAntiScamMessage = buildAntiScamShareMessage({
    url: targetUrl,
    ownerName,
    donorName: cleanDonor,
    introLine: shareIntro,
  });

  const handleSaveCustomUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomUrlNotice(null);
    if (!customUrlInput.trim()) {
      saveCustomPublishedOrigin('');
      setCustomUrlNotice('Link personalizado removido.');
      await runStatusCheck();
      return;
    }
    if (customUrlInput.includes('ais-dev-')) {
      setCustomUrlNotice(
        'Esse link começa com "ais-dev-" e dá Erro 403 para outras pessoas. Cole o link público que aparece no painel Publish (Cloud Run).'
      );
      return;
    }
    const saved = saveCustomPublishedOrigin(customUrlInput);
    if (!saved) {
      setCustomUrlNotice(
        'Endereço inválido. Cole o link completo começando com https:// (ex: https://seu-app.run.app).'
      );
      return;
    }
    setCustomUrlInput(saved);
    setCustomUrlNotice('Link público publicado salvo! Agora os convites usam esse endereço.');
    await runStatusCheck();
  };

  const handleDonorChange = (value: string) => {
    setDonorNameInput(value);
    saveMyDonorName(value);
    setCopiedMode('none');
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(fullAntiScamMessage);
      setCopiedMode('message');
      window.setTimeout(() => setCopiedMode('none'), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const handleCopyUrlOnly = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedMode('url');
      window.setTimeout(() => setCopiedMode('none'), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Lohan Consulta — Doação Gratuita para Famílias',
          text: fullAntiScamMessage,
        });
      } catch {
        // User cancelled
      }
    } else {
      await handleCopyMessage();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl bg-white border border-[#DCE4E1] p-6 sm:p-8 shadow-2xl space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#0F2925] text-white flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5 text-[#F4C983]" />
            </span>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-[#182422]">
                Doar / Compartilhar Link Gratuito
              </h3>
              <p className="text-xs sm:text-sm text-[#4B5D59]">
                Todo link enviado já avisa que o app é 100% gratuito e mostra o proprietário e o doador.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#F4F6F5] flex items-center justify-center text-[#4B5D59] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Identificação de quem está doando o link */}
        <div className="p-4 rounded-2xl bg-[#FDF8EE] border border-[#E7D4BA] space-y-3">
          <div className="flex items-start gap-2 text-xs font-bold text-[#8E2A2A]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B83B3B]" />
            <span>
              Proteção contra golpes: quem receber este link verá na tela de boas-vindas e após instalar que o app foi doado gratuitamente.
            </span>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="donor-name-input"
              className="block text-xs font-bold text-[#182422]"
            >
              Quem está doando / enviando este link? (Doador / Doadora)
            </label>
            <input
              id="donor-name-input"
              type="text"
              maxLength={80}
              value={donorNameInput}
              onChange={(e) => handleDonorChange(e.target.value)}
              placeholder={`Ex: ${ownerName}, Tcheyssa Pinheiro, amigo(a) da família...`}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFC79A] bg-white text-sm font-semibold text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
            />
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#EFE0C4] text-xs space-y-1 text-[#394A47]">
            <div className="font-bold text-[#0F2925]">
              Como vai aparecer no celular de quem instalar:
            </div>
            <div>
              • <strong>Proprietário deste app:</strong> {ownerName}
            </div>
            <div>
              • <strong>Doador(a):</strong> {donorFmt.displayLabel}
            </div>
          </div>
        </div>

        {publicStatus === 'unpublished' ? (
          <div className="p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-xs sm:text-sm text-[#7F2323] space-y-3 leading-relaxed">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B83B3B]" />
              <div>
                <strong>Evite Erro 403 / 404: você está na prévia privada do AI Studio.</strong>{' '}
                Links que começam com <code className="font-mono-num">ais-dev-</code> são privados e dão <strong>Erro 403</strong> em outros celulares. Clique em <strong>Publish</strong> no AI Studio, aguarde terminar e abra o <strong>link público gerado</strong> (ou cole esse link abaixo).
              </div>
            </div>

            {isDev && (
              <form onSubmit={handleSaveCustomUrl} className="space-y-2 pt-1">
                <label
                  htmlFor="published-origin-input"
                  className="block text-xs font-bold text-[#182422]"
                >
                  Já publicou? Cole aqui o link público do painel Publish:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="published-origin-input"
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    placeholder="https://lohan-consulta-...run.app"
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#DFB9B9] bg-white text-xs text-[#182422]"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F2925] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Salvar Link Público
                  </button>
                </div>
                {customUrlNotice && (
                  <div className="text-xs font-semibold text-[#183F3A]">
                    {customUrlNotice}
                  </div>
                )}
              </form>
            )}

            <button
              type="button"
              onClick={() => void runStatusCheck()}
              className="min-h-[36px] px-3 rounded-xl bg-white border border-[#DFB9B9] text-xs font-bold text-[#7F2323] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Verificar novamente se já está publicado</span>
            </button>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] text-xs sm:text-sm text-[#183F3A] leading-relaxed">
            <Globe className="w-4 h-4 shrink-0 mt-0.5 text-[#2E6F67]" />
            <span>
              {publicStatus === 'checking'
                ? 'Verificando se o link público está aberto para todas as famílias...'
                : isProdLive
                ? 'Aplicativo PUBLICADO e aberto! Qualquer família pode abrir este link sem Erro 403.'
                : 'Link público ativo! Qualquer família pode abrir e instalar gratuitamente.'}
            </span>
          </div>
        )}

        {/* Escolha o que enviar */}
        <div className="space-y-2">
          <label
            htmlFor="share-target-select"
            className="block text-xs font-bold text-[#4B5D59]"
          >
            Escolha o que deseja compartilhar:
          </label>
          <select
            id="share-target-select"
            value={shareTarget}
            onChange={(e) => {
              setShareTarget(e.target.value as 'app' | 'tv' | TutorialChapterId);
              setCopiedMode('none');
            }}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-sm font-semibold text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
          >
            <option value="app">Aplicativo completo (Lohan Consulta — Doação Gratuita)</option>
            <option value="tv">Tela da Smart TV (abre direto com QR Code)</option>
            {TUTORIAL_VIDEOS.map((vid) => (
              <option key={vid.id} value={vid.id}>
                Vídeo: {vid.shortTitle} — {vid.title}
              </option>
            ))}
          </select>
        </div>

        <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#4B5D59] flex items-center gap-1.5">
              {shareTarget !== 'app' && shareTarget !== 'tv' ? (
                <PlayCircle className="w-3.5 h-3.5 text-[#2E6F67]" />
              ) : (
                <Link2 className="w-3.5 h-3.5 text-[#2E6F67]" />
              )}
              <span>Link com identificação do doador</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyUrlOnly()}
              className="text-xs font-bold text-[#2E6F67] hover:underline cursor-pointer"
            >
              {copiedMode === 'url' ? 'URL copiada!' : 'Copiar só URL'}
            </button>
          </div>
          <div className="font-mono-num text-xs sm:text-sm text-[#182422] break-all select-all bg-white p-3 rounded-xl border border-[#DCE4E1]">
            {targetUrl}
          </div>
        </div>

        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155] text-xs leading-relaxed">
          <Tv className="w-4 h-4 shrink-0 mt-0.5 text-[#2E6F67]" />
          <div>
            <strong>Para abrir na TV:</strong> escolha <strong>Tela da Smart TV</strong> acima e abra o link no navegador da TV (ou use o QR Code na aba Modo TV).
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => void handleCopyMessage()}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {copiedMode === 'message' ? (
              <Check className="w-4 h-4 text-[#8CE0CF]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>
              {copiedMode === 'message'
                ? 'Convite Anti-Golpe Copiado!'
                : 'Copiar Aviso + Link'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="flex-1 min-h-[48px] px-5 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[#2E6F67]" />
            <span>Doar via WhatsApp / App</span>
          </button>
        </div>
      </div>
    </div>
  );
};
