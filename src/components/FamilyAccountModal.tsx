import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Smartphone,
  Tv,
  Tablet,
  Laptop,
  LogIn,
  LogOut,
  Users,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  PlusCircle,
  KeyRound,
  AlertTriangle,
  UploadCloud,
} from 'lucide-react';
import { useFamilyAccount } from '../contexts/FamilyAccountContext';
import {
  MAX_DEVICES_PER_CHILD,
  type CloudDeviceType,
} from '../utils/familySync';
import type { ChildProfile } from '../types';
import {
  DEFAULT_OWNER_NAME,
  formatDonorDisplay,
  loadMyDonorName,
} from '../utils/donationAttribution';
import { buildPublicAppUrl } from '../utils/shareUrl';

interface FamilyAccountModalProps {
  open: boolean;
  onClose: () => void;
  localGuestProfiles: ChildProfile[];
  onImportLocalProfiles: () => Promise<void>;
  ownerName?: string;
  defaultDonorName?: string;
}

const DEVICE_TYPE_OPTIONS: {
  type: CloudDeviceType;
  label: string;
  Icon: typeof Smartphone;
}[] = [
  { type: 'phone', label: 'Celular', Icon: Smartphone },
  { type: 'tv', label: 'Smart TV', Icon: Tv },
  { type: 'tablet', label: 'Tablet', Icon: Tablet },
  { type: 'computer', label: 'Computador', Icon: Laptop },
];

export const FamilyAccountModal: React.FC<FamilyAccountModalProps> = ({
  open,
  onClose,
  localGuestProfiles,
  onImportLocalProfiles,
  ownerName = DEFAULT_OWNER_NAME,
  defaultDonorName = '',
}) => {
  const {
    user,
    authLoading,
    authError,
    cloudChildren,
    activeCloudChildId,
    setActiveCloudChildId,
    activeChildDevices,
    activeChildMembers,
    currentDeviceId,
    deviceLimitNotice,
    dismissDeviceLimitNotice,
    signIn,
    signOut,
    joinByCode,
    rotateInvite,
    registerCurrentDevice,
    registerCustomDevice,
    removeDevice,
    revokeMember,
  } = useFamilyAccount();

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinFeedback, setJoinFeedback] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceType, setNewDeviceType] = useState<CloudDeviceType>('tv');
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);
  const [busyDeviceOp, setBusyDeviceOp] = useState(false);
  const [importingLocal, setImportingLocal] = useState(false);

  if (!open) return null;

  const activeChild = activeCloudChildId
    ? cloudChildren[activeCloudChildId] ?? null
    : null;
  const isOwner = Boolean(user && activeChild && activeChild.ownerId === user.uid);
  const usedSlots = activeChild?.deviceCount ?? activeChildDevices.length;
  const isCurrentDeviceRegistered = activeChildDevices.some(
    (d) => d.id === currentDeviceId
  );

  const handleJoinFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
    setJoinFeedback(null);
    const res = await joinByCode(joinCodeInput);
    setJoining(false);
    if (res.ok) {
      setJoinCodeInput('');
      setJoinFeedback(
        `Pronto! Agora você faz parte da conta privada de ${res.childName}.`
      );
    } else {
      setJoinFeedback(res.error);
    }
  };

  const handleCopyInvite = async () => {
    if (!activeChild?.inviteCode) return;
    const donorName =
      loadMyDonorName() ||
      defaultDonorName ||
      user?.displayName ||
      ownerName;
    const donorFmt = formatDonorDisplay(donorName, ownerName);
    const appLink = buildPublicAppUrl({ doador: donorName });
    const text = [
      `💙 Convite privado da família de ${activeChild.name} no Lohan Consulta`,
      '',
      '⚠️ ALERTA CONTRA GOLPES: Este aplicativo é 100% GRATUITO e foi doado sem nenhum custo. Nunca pague nada para instalar ou usar!',
      `• Proprietário deste app: ${ownerName}`,
      `• Doador(a): ${donorFmt.displayLabel}`,
      '',
      `1) Abra o app grátis: ${appLink}`,
      '2) Entre com sua conta Google, toque em "Conta" e digite o código privado:',
      `🔑 Código da família: ${activeChild.inviteCode}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      setDeviceNotice(`Código da família: ${activeChild.inviteCode}`);
    }
  };

  const handleAddCustomDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild) return;
    const name =
      newDeviceName.trim() ||
      (newDeviceType === 'tv' ? 'Smart TV Samsung' : 'Aparelho da Família');
    setBusyDeviceOp(true);
    setDeviceNotice(null);
    const res = await registerCustomDevice(activeChild.id, name, newDeviceType);
    setBusyDeviceOp(false);
    if (res.ok) {
      setNewDeviceName('');
      setDeviceNotice(`"${name}" cadastrado na conta de ${activeChild.name}.`);
    } else {
      setDeviceNotice(
        `Limite de ${MAX_DEVICES_PER_CHILD} aparelhos atingido para ${activeChild.name}. Remova um aparelho antigo abaixo para liberar uma vaga.`
      );
    }
  };

  const handleRegisterThisDevice = async () => {
    if (!activeChild) return;
    setBusyDeviceOp(true);
    setDeviceNotice(null);
    const res = await registerCurrentDevice(activeChild.id);
    setBusyDeviceOp(false);
    if (res.ok) {
      setDeviceNotice('Este aparelho foi vinculado à conta com sucesso.');
    } else {
      setDeviceNotice(
        `Esta conta já tem ${MAX_DEVICES_PER_CHILD} de ${MAX_DEVICES_PER_CHILD} aparelhos ocupados. Remova um aparelho abaixo antes de vincular este.`
      );
    }
  };

  const deviceIcon = (type: CloudDeviceType) => {
    if (type === 'tv') return Tv;
    if (type === 'tablet') return Tablet;
    if (type === 'computer') return Laptop;
    return Smartphone;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-[#DCE4E1] p-6 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#0F2925] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#F4C983]" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#182422]">
                Conta Privada da Família · Até {MAX_DEVICES_PER_CHILD} Aparelhos
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5D59]">
                Cada criança tem sua conta isolada com até {MAX_DEVICES_PER_CHILD} aparelhos cadastrados (até 3 conectados na mesma residência, incluindo a Smart TV).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de conta"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-[#F4F6F5] flex items-center justify-center text-[#4B5D59] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] space-y-3">
              <h3 className="text-base font-bold text-[#0F2925]">
                Entre gratuitamente para proteger seus dados e conectar familiares
              </h3>
              <ul className="text-xs sm:text-sm text-[#22312E] space-y-1.5 list-disc pl-5 leading-relaxed">
                <li>
                  <strong>Privacidade entre famílias:</strong> os dados do Lohan ficam separados dos dados de outras famílias que usarem o app.
                </li>
                <li>
                  <strong>Até {MAX_DEVICES_PER_CHILD} aparelhos por usuário e por residência:</strong> conecte celulares e a Smart TV juntos na mesma casa (até 3 aparelhos ao mesmo tempo) sem sobrecarga.
                </li>
                <li>
                  <strong>Sempre atualizado:</strong> qualquer melhoria publicada no app aparece automaticamente para todas as famílias.
                </li>
              </ul>

              {authError && (
                <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#ECCACA] text-xs font-semibold text-[#8E2A2A]">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void signIn()}
                disabled={authLoading}
                className="w-full min-h-[50px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <LogIn className="w-5 h-5 text-[#F4C983]" />
                <span>
                  {authLoading
                    ? 'Abrindo login Google...'
                    : 'Entrar com Google (Grátis e Privado)'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Usuário logado */}
            <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#2E6F67]">
                  Conta Google conectada (Privacidade ativa)
                </div>
                <div className="text-sm font-bold text-[#182422]">
                  {user.displayName || 'Familiar'} ·{' '}
                  <span className="font-normal text-[#4B5D59]">{user.email}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="min-h-[40px] px-3.5 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#FDF2F2] text-xs font-bold text-[#8E2A2A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>

            {localGuestProfiles.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#FDF8EE] border border-[#E7D4BA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-[#5F4423]">
                  <strong>
                    Encontramos {localGuestProfiles.length} perfil(is) salvo(s) neste celular antes do login
                  </strong>{' '}
                  ({localGuestProfiles.map((p) => p.name).join(', ')}). Deseja enviar para sua conta privada na nuvem?
                </div>
                <button
                  type="button"
                  disabled={importingLocal}
                  onClick={async () => {
                    setImportingLocal(true);
                    await onImportLocalProfiles();
                    setImportingLocal(false);
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0F2925] text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
                >
                  <UploadCloud className="w-4 h-4 text-[#F4C983]" />
                  <span>{importingLocal ? 'Enviando...' : 'Salvar na minha Conta'}</span>
                </button>
              </div>
            )}

            {deviceLimitNotice && (
              <div className="p-3.5 rounded-2xl bg-[#FDF6E8] border border-[#E7C98F] text-xs sm:text-sm text-[#5F3C07] flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#9B6523]" />
                  <span>{deviceLimitNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={dismissDeviceLimitNotice}
                  className="text-xs font-bold underline shrink-0 cursor-pointer"
                >
                  Ok
                </button>
              </div>
            )}

            {/* Entrar na conta privada de outra criança por código de convite */}
            <form
              onSubmit={handleJoinFamily}
              className="p-4 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] space-y-2.5"
            >
              <label
                htmlFor="join-family-code"
                className="text-sm font-bold text-[#0F2925] flex items-center gap-2"
              >
                <KeyRound className="w-4 h-4 text-[#2E6F67]" />
                <span>Entrar no cadastro de uma criança com Código da Família</span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="join-family-code"
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Digite o código enviado pela família (ex: LOH4829)"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#BFD9D2] bg-white text-sm font-mono-num font-bold text-[#182422] focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
                />
                <button
                  type="submit"
                  disabled={joining}
                  className="min-h-[44px] px-5 rounded-xl bg-[#2E6F67] hover:bg-[#235750] disabled:opacity-60 text-white text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
                >
                  {joining ? 'Verificando...' : 'Acessar Conta da Criança'}
                </button>
              </div>
              {joinFeedback && (
                <p className="text-xs font-semibold text-[#183F3A]">{joinFeedback}</p>
              )}
            </form>

            {/* Seletor caso a conta tenha mais de 1 criança */}
            {Object.keys(cloudChildren).length > 0 && activeChild ? (
              <div className="space-y-5">
                {Object.values(cloudChildren).length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#4B5D59]">
                      Gerenciar conta de:
                    </span>
                    {Object.values(cloudChildren).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setActiveCloudChildId(c.id)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                          c.id === activeChild.id
                            ? 'bg-[#0F2925] text-white'
                            : 'bg-[#F4F6F5] text-[#182422] hover:bg-[#EAF3F1]'
                        }`}
                      >
                        {c.name} ({c.deviceCount}/{MAX_DEVICES_PER_CHILD} aparelhos)
                      </button>
                    ))}
                  </div>
                )}

                {/* Aparelhos cadastrados (limite de 3) */}
                <div className="rounded-2xl border border-[#DCE4E1] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#182422]">
                        Aparelhos cadastrados de {activeChild.name}
                      </h3>
                      <p className="text-xs text-[#4B5D59]">
                        Máximo de {MAX_DEVICES_PER_CHILD} aparelhos por usuário e até 3 conectados na mesma residência ao mesmo tempo (incluindo a TV).
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono-num font-bold px-3 py-1 rounded-xl ${
                        usedSlots >= MAX_DEVICES_PER_CHILD
                          ? 'bg-[#FDECEC] text-[#9E2B2B] border border-[#E6A3A3]'
                          : 'bg-[#EAF3F1] text-[#183F3A] border border-[#BFD9D2]'
                      }`}
                    >
                      {usedSlots} de {MAX_DEVICES_PER_CHILD} vagas usadas
                    </span>
                  </div>

                  {!isCurrentDeviceRegistered && (
                    <button
                      type="button"
                      disabled={busyDeviceOp}
                      onClick={() => void handleRegisterThisDevice()}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Vincular ESTE aparelho na vaga de {activeChild.name}</span>
                    </button>
                  )}

                  <div className="space-y-2">
                    {activeChildDevices.length === 0 ? (
                      <div className="text-xs text-[#546662] p-3 rounded-xl bg-[#F4F6F5]">
                        Nenhum aparelho cadastrado ainda nesta criança.
                      </div>
                    ) : (
                      activeChildDevices.map((dev, idx) => {
                        const Icon = deviceIcon(dev.deviceType);
                        const isMe = dev.id === currentDeviceId;
                        return (
                          <div
                            key={dev.id}
                            className="p-3 rounded-xl bg-[#FAFCFB] border border-[#DCE4E1] flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-xl bg-[#EAF3F1] text-[#2E6F67] flex items-center justify-center shrink-0">
                                <Icon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-[#182422] truncate">
                                  {idx + 1}. {dev.deviceName}{' '}
                                  {isMe && (
                                    <span className="text-xs font-semibold text-[#2E6F67]">
                                      (Este aparelho)
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-[#546662]">
                                  {dev.platformLabel}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busyDeviceOp}
                              onClick={async () => {
                                setBusyDeviceOp(true);
                                await removeDevice(activeChild.id, dev.id);
                                setBusyDeviceOp(false);
                              }}
                              title="Remover aparelho e liberar vaga"
                              className="min-h-[38px] px-3 rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remover</span>
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {usedSlots < MAX_DEVICES_PER_CHILD && (
                    <form
                      onSubmit={handleAddCustomDevice}
                      className="pt-3 border-t border-[#E6ECE9] flex flex-col sm:flex-row gap-2"
                    >
                      <select
                        value={newDeviceType}
                        onChange={(e) =>
                          setNewDeviceType(e.target.value as CloudDeviceType)
                        }
                        aria-label="Tipo de aparelho"
                        className="min-h-[42px] px-3 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-xs font-bold text-[#182422]"
                      >
                        {DEVICE_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.type} value={opt.type}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={newDeviceName}
                        onChange={(e) => setNewDeviceName(e.target.value)}
                        placeholder={
                          newDeviceType === 'tv'
                            ? 'Ex: Smart TV Samsung da Sala'
                            : 'Ex: Celular da Mãe'
                        }
                        className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-xs sm:text-sm text-[#182422]"
                      />
                      <button
                        type="submit"
                        disabled={busyDeviceOp}
                        className="min-h-[42px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Cadastrar TV/Aparelho
                      </button>
                    </form>
                  )}

                  {deviceNotice && (
                    <div className="p-3 rounded-xl bg-[#EAF3F1] border border-[#BFD9D2] text-xs font-semibold text-[#183F3A]">
                      {deviceNotice}
                    </div>
                  )}
                </div>

                {/* Convite para familiares da mesma criança + lista de membros */}
                <div className="rounded-2xl border border-[#DCE4E1] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#182422] flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#2E6F67]" />
                        <span>Familiares com acesso a {activeChild.name}</span>
                      </h3>
                      <p className="text-xs text-[#4B5D59]">
                        Só quem tiver o código privado entra nesta conta. Outras crianças nunca veem estes dados.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0F2925] text-white flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold text-[#9ED0C7] uppercase">
                        Código Privado desta Criança
                      </div>
                      <div className="font-mono-num text-2xl font-bold tracking-widest text-[#F4C983]">
                        {activeChild.inviteCode}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyInvite()}
                        className="min-h-[40px] px-3.5 rounded-xl bg-white text-[#0F2925] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedInvite ? (
                          <Check className="w-3.5 h-3.5 text-[#2E6F67]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedInvite ? 'Convite copiado!' : 'Copiar convite'}</span>
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => void rotateInvite(activeChild.id)}
                          title="Gerar novo código e invalidar o código anterior"
                          className="min-h-[40px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Trocar código</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {activeChildMembers.map((m) => (
                      <div
                        key={m.uid}
                        className="px-3.5 py-2.5 rounded-xl bg-[#FAFCFB] border border-[#DCE4E1] flex items-center justify-between gap-2 text-xs sm:text-sm"
                      >
                        <div>
                          <span className="font-bold text-[#182422]">{m.displayName}</span>{' '}
                          <span className="text-xs text-[#2E6F67] font-semibold">
                            · {m.role === 'owner' ? 'Responsável principal' : 'Familiar autorizado'}
                          </span>
                        </div>
                        {isOwner && m.uid !== user.uid && (
                          <button
                            type="button"
                            onClick={() => void revokeMember(activeChild.id, m.uid)}
                            className="min-h-[34px] px-3 rounded-lg border border-[#E5D3D3] text-xs font-semibold text-[#9E3535] hover:bg-[#FDF2F2] cursor-pointer"
                          >
                            Remover acesso
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] text-xs sm:text-sm text-[#394A47]">
                Você ainda não cadastrou nenhuma criança nesta conta privada. Feche esta janela e toque em <strong>Nova Criança</strong> (ou digite acima o código de convite da família).
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
