import React, { useState, useEffect, useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  RefreshCw,
  ShieldCheck,
  Users,
  Home,
  Tv,
  PowerOff,
  PauseCircle,
  PlayCircle,
  AlertTriangle,
  Check,
} from 'lucide-react';

interface OperatorSessionRow {
  sessionId: string;
  userLabel: string;
  deviceLabel: string;
  residenceCode: string;
  isOwner: boolean;
  connectedAt: number;
  lastSeenAt: number;
}

interface OperatorConnectionsPayload {
  totalOnline: number;
  uniqueResidences: number;
  connectedTVs: number;
  settings: {
    maxGlobalOnlineUsers: number;
    maxDevicesPerUser: number;
    maxPerResidence: number;
    pauseNewConnections: boolean;
  };
  sessions: OperatorSessionRow[];
}

interface OperatorControlPanelProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
}

export const OperatorControlPanel: React.FC<OperatorControlPanelProps> = ({
  open,
  onClose,
  user,
}) => {
  const [data, setData] = useState<OperatorConnectionsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [maxGlobalDraft, setMaxGlobalDraft] = useState(60);
  const [maxUserDraft, setMaxUserDraft] = useState(3);
  const [maxResidenceDraft, setMaxResidenceDraft] = useState(3);

  const fetchConnections = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/operator/connections', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await resp.json();
      if (!resp.ok) {
        throw new Error(json.error || 'Não foi possível carregar as conexões ao vivo.');
      }
      const payload = json as OperatorConnectionsPayload;
      setData(payload);
      setMaxGlobalDraft(payload.settings.maxGlobalOnlineUsers);
      setMaxUserDraft(payload.settings.maxDevicesPerUser);
      setMaxResidenceDraft(payload.settings.maxPerResidence);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao consultar painel do operador.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open || !user) return;
    void fetchConnections();
    const id = window.setInterval(() => {
      void fetchConnections();
    }, 8000);
    return () => window.clearInterval(id);
  }, [open, user, fetchConnections]);

  if (!open || !user) return null;

  const updateSettings = async (patch: {
    maxGlobalOnlineUsers?: number;
    maxDevicesPerUser?: number;
    maxPerResidence?: number;
    pauseNewConnections?: boolean;
  }) => {
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/operator/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const json = await resp.json();
      if (!resp.ok) {
        throw new Error(json.error || 'Não foi possível salvar os limites.');
      }
      setSavedNotice('Limites atualizados em tempo real.');
      window.setTimeout(() => setSavedNotice(null), 2500);
      await fetchConnections();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar limites.');
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async (payload: {
    sessionId?: string;
    disconnectAllGuests?: boolean;
  }) => {
    setSaving(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/operator/disconnect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        const json = await resp.json().catch(() => ({}));
        throw new Error(json.error || 'Não foi possível desconectar.');
      }
      await fetchConnections();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao desconectar sessão.');
    } finally {
      setSaving(false);
    }
  };

  const formatMinutesAgo = (ts: number) => {
    const secs = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (secs < 60) return `há ${secs}s`;
    const mins = Math.floor(secs / 60);
    return `há ${mins} min`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl bg-white border border-[#DCE4E1] p-6 sm:p-8 shadow-2xl space-y-6 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#0F2925] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#F4C983]" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#182422]">
                Painel do Operador · Controle de Conexões
              </h2>
              <p className="text-xs sm:text-sm text-[#4B5D59]">
                Exclusivo do proprietário ({user.email}). Controle total contra sobrecarga do servidor.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchConnections()}
              disabled={loading}
              title="Atualizar lista"
              className="min-h-[42px] px-3 rounded-xl border border-[#CBD8D3] bg-[#F4F6F5] hover:bg-[#EAF3F1] text-xs font-bold text-[#0F2925] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel do operador"
              className="min-h-[42px] min-w-[42px] rounded-xl hover:bg-[#F4F6F5] flex items-center justify-center text-[#4B5D59] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-xs sm:text-sm text-[#8E2A2A] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Resumo ao vivo */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#2E6F67]">
              <Users className="w-4 h-4" />
              <span>Conectados agora</span>
            </div>
            <div className="mt-1 text-2xl font-bold text-[#0F2925] font-mono-num">
              {data ? `${data.totalOnline} / ${data.settings.maxGlobalOnlineUsers}` : '—'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#4B5D59]">
              <Home className="w-4 h-4 text-[#2E6F67]" />
              <span>Residências ativas</span>
            </div>
            <div className="mt-1 text-2xl font-bold text-[#182422] font-mono-num">
              {data ? data.uniqueResidences : '—'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#4B5D59]">
              <Tv className="w-4 h-4 text-[#2E6F67]" />
              <span>Smart TVs pareadas</span>
            </div>
            <div className="mt-1 text-2xl font-bold text-[#182422] font-mono-num">
              {data ? data.connectedTVs : '—'}
            </div>
          </div>
        </div>

        {/* Limites anti-sobrecarga */}
        <div className="rounded-2xl border border-[#DCE4E1] p-4 sm:p-5 space-y-4 bg-[#FAFCFB]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#182422]">
                Regras de Proteção contra Sobrecarga
              </h3>
              <p className="text-xs text-[#4B5D59]">
                Padrão ativo: até 3 aparelhos por usuário e até 3 conectados na mesma residência (incluindo Smart TV).
              </p>
            </div>
            <button
              type="button"
              disabled={saving || !data}
              onClick={() =>
                void updateSettings({
                  pauseNewConnections: !data?.settings.pauseNewConnections,
                })
              }
              className={`min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                data?.settings.pauseNewConnections
                  ? 'bg-[#B83B3B] hover:bg-[#9C2F2F] text-white'
                  : 'bg-[#0F2925] hover:bg-[#193E38] text-white'
              }`}
            >
              {data?.settings.pauseNewConnections ? (
                <>
                  <PlayCircle className="w-4 h-4 text-[#F4C983]" />
                  <span>Liberar Novas Conexões</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4 text-[#F4C983]" />
                  <span>Pausar Novas Conexões</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#182422] mb-1">
                Máx. pessoas simultâneas
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={maxGlobalDraft}
                onChange={(e) => setMaxGlobalDraft(Number(e.target.value) || 1)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD8D3] bg-white text-sm font-bold text-[#182422]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#182422] mb-1">
                Máx. aparelhos por usuário
              </label>
              <input
                type="number"
                min={1}
                max={3}
                value={maxUserDraft}
                onChange={(e) => setMaxUserDraft(Math.min(3, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD8D3] bg-white text-sm font-bold text-[#182422]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#182422] mb-1">
                Máx. na mesma residência
              </label>
              <input
                type="number"
                min={1}
                max={3}
                value={maxResidenceDraft}
                onChange={(e) => setMaxResidenceDraft(Math.min(3, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD8D3] bg-white text-sm font-bold text-[#182422]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void updateSettings({
                  maxGlobalOnlineUsers: maxGlobalDraft,
                  maxDevicesPerUser: maxUserDraft,
                  maxPerResidence: maxResidenceDraft,
                })
              }
              className="min-h-[42px] px-5 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Salvando...' : 'Aplicar Limites'}</span>
            </button>

            {savedNotice && (
              <span className="text-xs font-bold text-[#185B46]">{savedNotice}</span>
            )}
          </div>
        </div>

        {/* Lista de aparelhos ativos agora */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-[#182422]">
              Aparelhos conectados neste momento ({data?.sessions.length ?? 0})
            </h3>
            {data && data.sessions.some((s) => !s.isOwner) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDisconnect({ disconnectAllGuests: true })}
                className="min-h-[36px] px-3.5 rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PowerOff className="w-3.5 h-3.5" />
                <span>Desconectar todos os usuários</span>
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {!data || data.sessions.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#F4F6F5] text-xs text-[#546662]">
                Nenhuma conexão ativa encontrada neste instante.
              </div>
            ) : (
              data.sessions.map((s) => (
                <div
                  key={s.sessionId}
                  className="p-3 rounded-xl bg-[#FAFCFB] border border-[#DCE4E1] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#182422] truncate">
                      {s.userLabel}{' '}
                      {s.isOwner && (
                        <span className="text-xs font-bold text-[#2E6F67]">
                          (Operador)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#546662]">
                      {s.deviceLabel} · Residência{' '}
                      <span className="font-mono-num font-semibold">{s.residenceCode}</span> ·
                      ativo {formatMinutesAgo(s.lastSeenAt)}
                    </div>
                  </div>
                  {!s.isOwner && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDisconnect({ sessionId: s.sessionId })}
                      className="min-h-[36px] px-3 rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      <span>Desconectar</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
