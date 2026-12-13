import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Check,
  AlertCircle,
  Sparkles,
  Pencil,
  Trash2,
  ShieldCheck,
  RefreshCw,
  Ban,
  Link2,
  ArrowUpRight,
  Headphones,
  PlayCircle,
  Camera,
  Upload,
  ScanFace,
  X,
} from 'lucide-react';
import type {
  ChildProfile,
  CrisisLogEntry,
  DailyTrailResult,
  InitialGuide,
  MediaAnalysisResult,
  SpeechLevel,
  SupportLevel,
} from '../types';
import { getPyramidPhase } from './PyramidMeta';
import { HistorySection } from './HistorySection';
import { AudioExplainButton } from './AudioExplainButton';
import { stepNumberToSpecialist } from '../contexts/VoicePlayerContext';
import { SpecialistAvatar } from './SpecialistAvatar';
import { getRecommendedSpecialistForProfile } from '../utils/specialistRouting';
import {
  compressImageFileToFacePhoto,
  loadChildReferencePhoto,
  saveChildReferencePhoto,
} from '../utils/childReferencePhotos';
import type { AttendantSelectionMode } from './VoiceAttendantModal';
import type { TutorialChapterId } from './VideoTutorialModal';

const BEHAVIOR_OPTIONS = [
  'Crises de choro ou birra',
  'Agitação motora',
  'Pouco contato visual / isolamento',
  'Estereotipias (balanço, flapping)',
  'Seletividade alimentar',
  'Dificuldade com mudanças na rotina',
  'Sensibilidade a barulhos',
  'Fuga de demandas ou tarefas',
];

const SPEECH_LEVELS: SpeechLevel[] = ['Não-verbal', 'Sons/Sílabas', 'Ecolalia', 'Frases'];

const SUPPORT_OPTIONS: { level: SupportLevel; label: string; hint: string }[] = [
  { level: 1, label: 'Nível 1', hint: 'Precisa de apoio' },
  { level: 2, label: 'Nível 2', hint: 'Apoio substancial' },
  { level: 3, label: 'Nível 3', hint: 'Apoio muito substancial' },
];

interface ProfilesTabProps {
  profiles: ChildProfile[];
  activeProfile: ChildProfile | null;
  caregiverName?: string;
  trails: DailyTrailResult[];
  analyses: MediaAnalysisResult[];
  crisisLogs: CrisisLogEntry[];
  cloudStatus?: {
    signedIn: boolean;
    userLabel?: string;
    deviceCount: number;
    maxDevices: number;
    inviteCode?: string;
    memberCount: number;
    onOpenAccountModal: () => void;
  };
  onSelectProfile: (id: string) => void;
  onSaveProfile: (profile: ChildProfile) => void | Promise<void>;
  onDeleteProfile: (id: string) => void;
  onDeleteTrail: (generatedAt: string) => void;
  onDeleteAnalysis: (id: string) => void;
  onDeleteCrisisLog: (id: string) => void;
  onOpenAppLink: () => void;
  onOpenAttendant: (specialist?: AttendantSelectionMode) => void;
  onOpenTutorialVideo: (chapter?: TutorialChapterId) => void;
  onNavigateTab: (tab: 'trilha' | 'camera' | 'tv' | 'sos') => void;
}

export const ProfilesTab: React.FC<ProfilesTabProps> = ({
  profiles,
  activeProfile,
  caregiverName = '',
  trails,
  analyses,
  crisisLogs,
  cloudStatus,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
  onDeleteTrail,
  onDeleteAnalysis,
  onDeleteCrisisLog,
  onOpenAppLink,
  onOpenAttendant,
  onOpenTutorialVideo,
  onNavigateTab,
}) => {
  const [isEditing, setIsEditing] = useState<boolean>(profiles.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [supportLevel, setSupportLevel] = useState<SupportLevel>(2);
  const [speechLevel, setSpeechLevel] = useState<SpeechLevel>('Sons/Sílabas');
  const [behaviors, setBehaviors] = useState<string[]>([]);
  const [behaviorNotes, setBehaviorNotes] = useState('');
  const [hyperfocuses, setHyperfocuses] = useState('');
  const [sensoryTriggers, setSensoryTriggers] = useState('');
  const [diagnosesAndMeds, setDiagnosesAndMeds] = useState('');
  const [facePhotoDraft, setFacePhotoDraft] = useState<string | null>(null);
  const [facePhotoBusy, setFacePhotoBusy] = useState(false);
  const [facePhotoError, setFacePhotoError] = useState<string | null>(null);
  const [faceVersion, setFaceVersion] = useState(0);

  const [isLoadingGuide, setIsLoadingGuide] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);

  const prevCountRef = React.useRef(profiles.length);
  useEffect(() => {
    if (profiles.length === 0) {
      setIsEditing(true);
      setEditingId(null);
    } else if (prevCountRef.current === 0 && profiles.length > 0 && !name.trim() && !editingId) {
      setIsEditing(false);
    }
    prevCountRef.current = profiles.length;
  }, [profiles.length, name, editingId]);

  const startNewProfile = () => {
    setEditingId(null);
    setName('');
    setAge('');
    setSupportLevel(2);
    setSpeechLevel('Sons/Sílabas');
    setBehaviors([]);
    setBehaviorNotes('');
    setHyperfocuses('');
    setSensoryTriggers('');
    setDiagnosesAndMeds('');
    setFacePhotoDraft(null);
    setFacePhotoError(null);
    setGuideError(null);
    setIsEditing(true);
  };

  const startEditProfile = (profile: ChildProfile) => {
    setEditingId(profile.id);
    setName(profile.name);
    setAge(profile.age);
    setSupportLevel(profile.supportLevel);
    setSpeechLevel(profile.speechLevel);
    setBehaviors(profile.behaviors);
    setBehaviorNotes(profile.behaviorNotes);
    setHyperfocuses(profile.hyperfocuses);
    setSensoryTriggers(profile.sensoryTriggers);
    setDiagnosesAndMeds(profile.diagnosesAndMeds);
    setFacePhotoDraft(loadChildReferencePhoto(profile.id));
    setFacePhotoError(null);
    setGuideError(null);
    setIsEditing(true);
  };

  const handleFacePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFacePhotoBusy(true);
    setFacePhotoError(null);
    try {
      const compressed = await compressImageFileToFacePhoto(file);
      setFacePhotoDraft(compressed);
    } catch (err) {
      setFacePhotoError(
        err instanceof Error ? err.message : 'Não foi possível preparar a foto do rosto.'
      );
    } finally {
      setFacePhotoBusy(false);
    }
  };

  const fillExampleCesare = () => {
    setName('Cesare');
    setAge('5 anos');
    setSupportLevel(2);
    setSpeechLevel('Sons/Sílabas');
    setBehaviors([
      'Agitação motora',
      'Sensibilidade a barulhos',
      'Seletividade alimentar',
      'Dificuldade com mudanças na rotina',
    ]);
    setBehaviorNotes(
      'Fica muito agitado quando muda de ambiente ou escuta barulho alto como liquidificador. Evita olhar nos olhos na hora das tarefas e joga objetos quando está frustrado.'
    );
    setHyperfocuses('Dinossauros, trens e água correndo');
    setSensoryTriggers('Barulho de liquidificador, luz fluorescente forte e roupas com etiqueta');
    setDiagnosesAndMeds('TEA Nível 2 em avaliação pelo CAPS Infantil; sem medicação contínua no momento.');
  };

  const toggleBehavior = (item: string) => {
    setBehaviors((prev) =>
      prev.includes(item) ? prev.filter((b) => b !== item) : [...prev, item]
    );
  };

  const requestInitialGuide = async (profileToAnalyze: ChildProfile) => {
    setIsLoadingGuide(true);
    setGuideError(null);
    try {
      const response = await fetch('/api/ai/initial-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: profileToAnalyze, caregiverName }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao gerar orientação inicial.');
      }
      const newGuide = data as InitialGuide;
      const existingHistory = profileToAnalyze.guideHistory ?? [];
      const updatedProfile: ChildProfile = {
        ...profileToAnalyze,
        initialGuide: newGuide,
        guideHistory: [newGuide, ...existingHistory].slice(0, 10),
        updatedAt: new Date().toISOString(),
      };
      await onSaveProfile(updatedProfile);
    } catch (err) {
      setGuideError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar a orientação automática.'
      );
    } finally {
      setIsLoadingGuide(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setGuideError('Por favor, informe o nome ou apelido da criança.');
      return;
    }

    const existing = editingId ? profiles.find((p) => p.id === editingId) : undefined;
    const now = new Date().toISOString();
    const savedProfile: ChildProfile = {
      id: existing ? existing.id : `child_${Date.now()}`,
      name: name.trim(),
      age: age.trim() || 'Não informada',
      supportLevel,
      speechLevel,
      behaviors,
      behaviorNotes: behaviorNotes.trim(),
      hyperfocuses: hyperfocuses.trim(),
      sensoryTriggers: sensoryTriggers.trim(),
      diagnosesAndMeds: diagnosesAndMeds.trim(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
      initialGuide: existing?.initialGuide,
      guideHistory: existing?.guideHistory,
    };

    saveChildReferencePhoto(savedProfile.id, facePhotoDraft);
    setFaceVersion((v) => v + 1);
    await onSaveProfile(savedProfile);
    onSelectProfile(savedProfile.id);
    setIsEditing(false);
    await requestInitialGuide(savedProfile);
  };

  return (
    <div className="space-y-8">
      {/* Hero Arrojado de Boas-Vindas e Pirâmide */}
      <section className="rounded-3xl bg-[#0F2925] text-white p-6 sm:p-9 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#9ED0C7]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {cloudStatus?.signedIn
                  ? 'Conta Privada da Família Ativa'
                  : 'Privacidade isolada por família (100% gratuito)'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Até 3 aparelhos por criança e por residência (inclui TV)</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance leading-[1.15]">
              {activeProfile && !isEditing
                ? `Plano de Desenvolvimento de ${activeProfile.name}`
                : 'Lohan Consulta: Guia Passo a Passo para Famílias'}
            </h1>
            <p className="text-sm sm:text-base text-[#D2E4E0] max-w-2xl leading-relaxed">
              Primeiro acalmamos o corpo e o ambiente (TO), depois conquistamos o vínculo (Psicologia), estimulamos a fala (Fono) e organizamos a rotina clínica (Psiquiatria).
            </p>

            {cloudStatus && (
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-[#E5F2EF]">
                  {cloudStatus.signedIn ? (
                    activeProfile ? (
                      <span>
                        <strong>{activeProfile.name}:</strong>{' '}
                        <strong className="text-[#F4C983]">
                          {cloudStatus.deviceCount}/{cloudStatus.maxDevices} aparelhos
                        </strong>{' '}
                        · {cloudStatus.memberCount} familiar(es)
                        {cloudStatus.inviteCode && (
                          <>
                            {' '}
                            · Código:{' '}
                            <strong className="font-mono-num text-[#F4C983]">
                              {cloudStatus.inviteCode}
                            </strong>
                          </>
                        )}
                      </span>
                    ) : (
                      <span>
                        Conectado como <strong>{cloudStatus.userLabel}</strong>. Cadastre uma criança ou digite um código da família.
                      </span>
                    )
                  ) : (
                    <span>
                      Entre gratuitamente com sua conta Google para conectar até <strong>3 aparelhos</strong> na mesma residência (celulares e Smart TV).
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={cloudStatus.onOpenAccountModal}
                  className="min-h-[40px] px-4 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  {cloudStatus.signedIn
                    ? 'Gerenciar 3 Aparelhos e Convite'
                    : 'Entrar / Convidar Família'}
                </button>
              </div>
            )}

            {/* Barra de seleção multi-crianças e ações */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              {profiles.map((p) => {
                const selected = activeProfile?.id === p.id && !isEditing;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProfile(p.id);
                      setIsEditing(false);
                      setGuideError(null);
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'bg-white text-[#0F2925]'
                        : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                    }`}
                  >
                    {p.name} · Nível {p.supportLevel}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={startNewProfile}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 shrink-0" />
                <span>Nova Criança</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAttendant('auto')}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#2E6F67] hover:bg-[#388379] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Headphones className="w-4 h-4 shrink-0 text-[#F4C983]" />
                <span>Consulta ao Vivo (Câmera + Voz)</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenTutorialVideo('perfis')}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 shrink-0 text-[#F4C983]" />
                <span>Vídeo: Cadastrar Perfil</span>
              </button>

              <button
                type="button"
                onClick={onOpenAppLink}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Link2 className="w-4 h-4 shrink-0" />
                <span>Link do App</span>
              </button>
            </div>
          </div>

          {/* Equipe Virtual ao Vivo + Ordem da Pirâmide */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4 flex items-center gap-3.5">
              <SpecialistAvatar
                specialistKey={
                  activeProfile
                    ? getRecommendedSpecialistForProfile(activeProfile).specialistKey
                    : 'atendente'
                }
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-xs font-bold text-[#F4C983]">
                  Equipe Virtual Pronta
                </div>
                <div className="text-sm font-bold text-white leading-snug truncate">
                  {activeProfile
                    ? getRecommendedSpecialistForProfile(activeProfile).label
                    : 'Marina · Atendente Acolhedora'}
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  {(['atendente', 'to', 'psico', 'fono', 'psiquiatra'] as const).map((k) => (
                    <SpecialistAvatar key={k} specialistKey={k} size="xs" />
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white/8 border border-white/12 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-bold text-[#F4C983]">
                Ordem da Pirâmide Clínica
              </div>
              <div className="space-y-1.5">
                {[
                  { num: '01', name: 'TO · Regulação Sensorial', w: 'w-full', bg: 'bg-[#2E6F67]' },
                  { num: '02', name: 'Psico / ABA · Vínculo', w: 'w-[90%]', bg: 'bg-[#325A7D]' },
                  { num: '03', name: 'Fono · Comunicação e Fala', w: 'w-[80%]', bg: 'bg-[#9B6523]' },
                  { num: '04', name: 'Psiquiatria · Rotina Biológica', w: 'w-[70%]', bg: 'bg-[#684F7A]' },
                ].map((tier) => (
                  <div
                    key={tier.num}
                    className={`${tier.w} ${tier.bg} rounded-xl px-3 py-1.5 flex items-center gap-2 text-xs font-bold text-white`}
                  >
                    <span className="font-mono-num opacity-85">{tier.num}</span>
                    <span className="truncate">{tier.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {guideError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-[#8E2A2A]"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm leading-relaxed">{guideError}</div>
        </div>
      )}

      {/* Formulário de Cadastro / Edição */}
      {isEditing ? (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-8 space-y-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-[#E7EEEB]">
            <div>
              <h2 className="text-xl font-bold text-[#182422]">
                {editingId ? 'Editar Perfil da Criança' : 'Cadastrar Criança ou Jovem'}
              </h2>
              <p className="text-sm text-[#546662] mt-1">
                Ao salvar, os 4 especialistas geram um plano inicial na ordem certa para começar hoje.
              </p>
            </div>
            {!editingId && (
              <button
                type="button"
                onClick={fillExampleCesare}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#ECF1EF] hover:bg-[#DCE7E3] text-[#1F534C] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Preencher exemplo (Cesare)</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="child-name" className="block text-sm font-semibold text-[#182422] mb-2">
                Nome ou apelido
              </label>
              <input
                id="child-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Cesare"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
            </div>

            <div>
              <label htmlFor="child-age" className="block text-sm font-semibold text-[#182422] mb-2">
                Idade
              </label>
              <input
                id="child-age"
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Ex: 5 anos"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
            </div>
          </div>

          {/* Foto de Referência para Reconhecimento Facial na Consulta ao Vivo */}
          <div className="rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-white border-2 border-[#2E6F67]/40 overflow-hidden flex items-center justify-center shrink-0">
              {facePhotoDraft ? (
                <img
                  src={facePhotoDraft}
                  alt="Foto de referência facial da criança"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ScanFace className="w-9 h-9 text-[#2E6F67]" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <div className="text-sm font-bold text-[#0F2925] flex items-center gap-1.5">
                  <ScanFace className="w-4 h-4 text-[#2E6F67]" />
                  <span>Foto do rosto para reconhecimento facial na câmera (Recomendado)</span>
                </div>
                <p className="text-xs text-[#394A47] leading-relaxed mt-0.5">
                  Salve uma foto nítida do rosto da criança. Na consulta ao vivo, a câmera reconhecerá automaticamente qual paciente está na tela e nunca confundirá com adultos ou quadros. Fica guardada com privacidade só neste aparelho.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs font-bold cursor-pointer">
                  <Camera className="w-3.5 h-3.5 text-[#F4C983]" />
                  <span>{facePhotoBusy ? 'Salvando...' : 'Tirar Foto do Rosto'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    onChange={(e) => void handleFacePhotoFileChange(e)}
                    className="hidden"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white hover:bg-[#F4F6F5] border border-[#BFD9D2] text-[#0F2925] text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#2E6F67]" />
                  <span>Escolher da Galeria</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleFacePhotoFileChange(e)}
                    className="hidden"
                  />
                </label>
                {facePhotoDraft && (
                  <button
                    type="button"
                    onClick={() => setFacePhotoDraft(null)}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-[#E5D3D3] bg-white text-[#9E3535] text-xs font-semibold cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remover foto</span>
                  </button>
                )}
              </div>
              {facePhotoError && (
                <p className="text-xs font-semibold text-[#8E2A2A]">{facePhotoError}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <span className="block text-sm font-semibold text-[#182422] mb-2">
                Nível de Suporte
              </span>
              <div className="grid grid-cols-3 gap-2.5">
                {SUPPORT_OPTIONS.map((opt) => {
                  const active = supportLevel === opt.level;
                  return (
                    <button
                      key={opt.level}
                      type="button"
                      onClick={() => setSupportLevel(opt.level)}
                      className={`min-h-[56px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2925] border-[#0F2925] text-white'
                          : 'bg-[#FAFCFB] border-[#CBD8D3] text-[#182422] hover:bg-[#EAF3F1]'
                      }`}
                    >
                      <div className="text-sm font-bold">{opt.label}</div>
                      <div
                        className={`text-xs mt-0.5 ${
                          active ? 'text-[#CBE2DD]' : 'text-[#546662]'
                        }`}
                      >
                        {opt.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#182422] mb-2">
                Nível de Fala / Comunicação
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SPEECH_LEVELS.map((lvl) => {
                  const active = speechLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSpeechLevel(lvl)}
                      className={`min-h-[56px] px-3 py-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2925] border-[#0F2925] text-white'
                          : 'bg-[#FAFCFB] border-[#CBD8D3] text-[#182422] hover:bg-[#EAF3F1]'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-[#182422] mb-2.5">
              Comportamentos Atuais (toque nos que acontecem hoje)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {BEHAVIOR_OPTIONS.map((item) => {
                const selected = behaviors.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleBehavior(item)}
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left text-sm flex items-center gap-2.5 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EAF3F1] border-[#2E6F67] text-[#183F3A] font-semibold'
                        : 'bg-[#FAFCFB] border-[#DCE4E1] text-[#394A47] hover:bg-[#F1F5F3]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                        selected
                          ? 'bg-[#2E6F67] border-[#2E6F67] text-white'
                          : 'border-[#B8C7C2] bg-white'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span className="leading-snug">{item}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="behavior-notes"
              className="block text-sm font-semibold text-[#182422] mb-2"
            >
              Conte com suas palavras como são as crises, agitação, isolamento ou alimentação
            </label>
            <textarea
              id="behavior-notes"
              rows={3}
              value={behaviorNotes}
              onChange={(e) => setBehaviorNotes(e.target.value)}
              placeholder="Ex: Chora quando muda o caminho da escola, não aceita alimentos pastosos, balança as mãos quando está animado ou nervoso..."
              className="w-full p-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label htmlFor="hyperfocus" className="block text-sm font-semibold text-[#182422] mb-2">
                Hiperfocos (o que ele mais ama)
              </label>
              <input
                id="hyperfocus"
                type="text"
                value={hyperfocuses}
                onChange={(e) => setHyperfocuses(e.target.value)}
                placeholder="Ex: Dinossauros, números, água"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
            </div>

            <div>
              <label htmlFor="triggers" className="block text-sm font-semibold text-[#182422] mb-2">
                Gatilhos Sensoriais
              </label>
              <input
                id="triggers"
                type="text"
                value={sensoryTriggers}
                onChange={(e) => setSensoryTriggers(e.target.value)}
                placeholder="Ex: Liquidificador, luz forte, etiquetas"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
            </div>

            <div>
              <label htmlFor="meds" className="block text-sm font-semibold text-[#182422] mb-2">
                Laudos e Medicações (opcional)
              </label>
              <input
                id="meds"
                type="text"
                value={diagnosesAndMeds}
                onChange={(e) => setDiagnosesAndMeds(e.target.value)}
                placeholder="Ex: TEA Nível 2; sem medicação"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-[#E7EEEB]">
            <div>
              {editingId && (
                confirmDeleteId === editingId ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProfile(editingId);
                        setConfirmDeleteId(null);
                        setIsEditing(false);
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-[#B83B3B] hover:bg-[#9C2F2F] text-white text-sm font-bold cursor-pointer"
                    >
                      Sim, excluir {name || 'criança'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[44px] px-3 rounded-xl border border-[#CBD8D3] text-sm text-[#4B5D59] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(editingId)}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Excluir Criança</span>
                  </button>
                )
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-3">
              {profiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="min-h-[48px] px-6 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#394A47] font-semibold text-sm transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={isLoadingGuide}
                className="min-h-[52px] px-7 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white font-bold text-base transition-colors cursor-pointer"
              >
                {isLoadingGuide
                  ? 'Analisando perfil...'
                  : 'Salvar Perfil e Gerar Orientação'}
              </button>
            </div>
          </div>
        </form>
      ) : activeProfile ? (
        <div className="space-y-8">
          {/* Resumo do Perfil Ativo + Ações Rápidas */}
          <div className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
              <div className="flex items-start gap-4">
                {(() => {
                  const savedFace = faceVersion >= 0 ? loadChildReferencePhoto(activeProfile.id) : null;
                  return savedFace ? (
                    <img
                      src={savedFace}
                      alt={`Foto facial de ${activeProfile.name}`}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-[#2E6F67] shrink-0"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEditProfile(activeProfile)}
                      title="Cadastrar foto facial para reconhecimento pela câmera"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 border-dashed border-[#BFD9D2] bg-[#EAF3F1] hover:bg-[#DCECE7] text-[#2E6F67] flex flex-col items-center justify-center gap-1 shrink-0 cursor-pointer"
                    >
                      <ScanFace className="w-6 h-6" />
                      <span className="text-[10px] font-bold leading-tight text-center px-1">
                        Foto facial
                      </span>
                    </button>
                  );
                })()}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-[#4B5D59]">
                    <span className="font-bold text-[#2E6F67]">Perfil em acompanhamento</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeProfile.age}</span>
                    <span aria-hidden="true">·</span>
                    <span>Suporte Nível {activeProfile.supportLevel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Fala: {activeProfile.speechLevel}</span>
                    {loadChildReferencePhoto(activeProfile.id) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#185B46]">
                          <ScanFace className="w-3.5 h-3.5" />
                          Reconhecimento facial ativo
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#182422]">
                    {activeProfile.name}
                  </h2>
                </div>
              </div>
              <div className="hidden" />
            </div>
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
              <div className="space-y-2 flex-1">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-[#394A47]">
                  <div>
                    <span className="block font-bold text-[#182422]">Hiperfocos</span>
                    <span>{activeProfile.hyperfocuses || 'Não informado'}</span>
                  </div>
                  <div>
                    <span className="block font-bold text-[#182422]">Gatilhos sensoriais</span>
                    <span>{activeProfile.sensoryTriggers || 'Não informado'}</span>
                  </div>
                  <div>
                    <span className="block font-bold text-[#182422]">Laudos / Medicações</span>
                    <span>{activeProfile.diagnosesAndMeds || 'Não informado'}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startEditProfile(activeProfile)}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestInitialGuide(activeProfile)}
                  disabled={isLoadingGuide}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingGuide ? 'animate-spin' : ''}`} />
                  <span>Atualizar Guia</span>
                </button>
                {confirmDeleteId === activeProfile.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProfile(activeProfile.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-[#B83B3B] hover:bg-[#9C2F2F] text-white text-sm font-bold cursor-pointer"
                    >
                      Sim, excluir {activeProfile.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[44px] px-3 rounded-xl border border-[#CBD8D3] text-sm text-[#4B5D59] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeProfile.id)}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Excluir Criança</span>
                  </button>
                )}
              </div>
            </div>

            {confirmDeleteId === activeProfile.id && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] p-4 text-sm text-[#8E2A2A]"
              >
                Ao confirmar, o perfil de <strong>{activeProfile.name}</strong> e todos os roteiros, análises e conversas salvos dessa criança serão removidos deste aparelho.
              </div>
            )}

            {/* Atalhos diretos de fluxo */}
            <div className="pt-5 border-t border-[#E7EEEB] grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { id: 'trilha' as const, label: 'Fazer Trilha do Dia', sub: '15–20 min guiados' },
                { id: 'camera' as const, label: 'Analisar Vídeo/Áudio', sub: 'Câmera ou galeria' },
                { id: 'tv' as const, label: 'Abrir Modo TV', sub: 'CAA com voz e Timer' },
                { id: 'sos' as const, label: 'SOS Crise & SUS', sub: 'Apoio e relatório' },
              ].map((shortcut) => (
                <button
                  key={shortcut.id}
                  type="button"
                  onClick={() => onNavigateTab(shortcut.id)}
                  className="p-3.5 rounded-2xl bg-[#F4F6F5] hover:bg-[#EAF3F1] border border-[#DCE4E1] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-[#182422]">{shortcut.label}</div>
                    <div className="text-xs text-[#546662]">{shortcut.sub}</div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#2E6F67] shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Profissional Indicado Automaticamente pelo Comportamento */}
          {(() => {
            const rec = getRecommendedSpecialistForProfile(activeProfile);
            const recAudioId = `rec_spec_${activeProfile.id}_${rec.specialistKey}`;
            const greetingName = caregiverName ? `, ${caregiverName}` : '';
            return (
              <section className="rounded-3xl bg-white border border-[#DCE4E1] p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-4 sm:gap-5">
                  <SpecialistAvatar
                    specialistKey={rec.specialistKey}
                    size="xl"
                    audioId={recAudioId}
                  />
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[#2E6F67]">
                      Profissional automático pelo comportamento atual · {rec.area}
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#182422]">
                      {rec.label} entrou para atender {activeProfile.name}
                    </h3>
                    <p className="text-sm sm:text-base text-[#394A47] leading-relaxed max-w-2xl">
                      {rec.reason}
                    </p>
                    <div className="pt-1">
                      <AudioExplainButton
                        id={recAudioId}
                        text={`Oi${greetingName}, aqui é ${rec.label}. ${rec.reason} Quando quiser conversar comigo ou tirar dúvidas, toque no botão ao lado.`}
                        specialistKey={rec.specialistKey}
                        idleLabel={`Ouvir ${rec.label.split(' · ')[0]}`}
                        compact
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAttendant(rec.specialistKey)}
                    className="min-h-[52px] px-5 rounded-2xl bg-[#0F2925] hover:bg-[#193E38] text-white font-bold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <Headphones className="w-4 h-4 text-[#F4C983]" />
                    <span>Consultar {rec.label.split(' · ')[0]} (Câmera + TV)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAttendant('auto')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#EAF3F1] hover:bg-[#D8EAE5] text-[#183F3A] font-semibold text-xs whitespace-nowrap cursor-pointer"
                  >
                    Abrir triagem automática
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTutorialVideo('atendente')}
                    className="min-h-[42px] px-4 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] font-semibold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5 text-[#2E6F67]" />
                    <span>Ver vídeo: Falar por Voz</span>
                  </button>
                </div>
              </section>
            );
          })()}

          {/* Guia Inicial Gerado pela IA */}
          {isLoadingGuide ? (
            <div className="bg-white rounded-3xl border border-[#DCE4E1] p-8 sm:p-12 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-[#2E6F67] animate-spin mx-auto" />
              <h3 className="text-lg font-bold text-[#182422]">
                Montando o Guia Inicial de {activeProfile.name}...
              </h3>
              <p className="text-sm text-[#546662] max-w-md mx-auto">
                Os 4 especialistas estão organizando os passos na ordem da pirâmide: primeiro acalmar o corpo, depois criar vínculo, estimular comunicação e cuidar da rotina.
              </p>
            </div>
          ) : activeProfile.initialGuide ? (
            <div className="space-y-8">
              <section className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-3.5">
                  <SpecialistAvatar
                    specialistKey="atendente"
                    size="sm"
                    audioId={`guide_understanding_${activeProfile.id}`}
                  />
                  <span className="text-sm font-bold text-[#2E6F67]">
                    1. Entendendo o comportamento de {activeProfile.name} hoje
                  </span>
                </div>
                <AudioExplainButton
                  id={`guide_understanding_${activeProfile.id}`}
                  text={`Oi${caregiverName ? `, ${caregiverName}` : ''}, vamos entender o comportamento de ${activeProfile.name} hoje com muito carinho. ${activeProfile.initialGuide.understandingToday}`}
                  specialistKey="atendente"
                  idleLabel="Ouvir explicação acolhedora"
                />
                <p className="text-base sm:text-lg text-[#22312E] leading-relaxed">
                  {activeProfile.initialGuide.understandingToday}
                </p>
              </section>

              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#182422]">
                      2. O que fazer hoje mesmo em casa (nesta ordem)
                    </h3>
                    <p className="text-sm text-[#4B5D59] mt-1">
                      Toque em ouvir em cada especialista para escutar com calma e pausar quando precisar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTutorialVideo('guia')}
                    className="min-h-[44px] px-4 rounded-xl border border-[#BFD9D2] bg-[#EAF3F1] hover:bg-[#D8EAE5] text-[#183F3A] text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    <PlayCircle className="w-4 h-4 text-[#2E6F67]" />
                    <span>Ver vídeo desta instrução</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[...activeProfile.initialGuide.whatToDoToday]
                    .sort((a, b) => a.stepNumber - b.stepNumber)
                    .map((step) => {
                      const meta = getPyramidPhase(step.stepNumber);
                      const specKey = stepNumberToSpecialist(step.stepNumber);
                      const speechText = `${meta.shortName}. ${step.title}. ${step.practicalAction}. Por que fazer nesta ordem: ${step.whyFirst}`;
                      return (
                        <article
                          key={step.stepNumber}
                          className="bg-white rounded-2xl border border-[#DCE4E1] p-6 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <SpecialistAvatar
                                  specialistKey={specKey}
                                  size="sm"
                                  audioId={`guide_step_${activeProfile.id}_${step.stepNumber}`}
                                />
                                <div>
                                  <div className={`text-xs font-bold ${meta.accentText}`}>
                                    {meta.shortName}
                                  </div>
                                  <div className="text-xs text-[#546662]">{meta.focusLabel}</div>
                                </div>
                              </div>
                              <span className="font-mono-num text-2xl font-bold text-[#0F2925]/25">
                                0{step.stepNumber}
                              </span>
                            </div>

                            <h4 className="text-lg font-bold text-[#182422]">{step.title}</h4>

                            <AudioExplainButton
                              id={`guide_step_${activeProfile.id}_${step.stepNumber}`}
                              text={speechText}
                              specialistKey={specKey}
                              idleLabel={`Ouvir ${meta.shortName.replace(/^\dº\s/, '')}`}
                              compact
                            />

                            <p className="text-sm sm:text-base text-[#2E3D3A] leading-relaxed">
                              {step.practicalAction}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[#EBF0EE] text-xs sm:text-sm text-[#546662]">
                            <strong className="text-[#182422]">Por que nesta hora:</strong>{' '}
                            {step.whyFirst}
                          </div>
                        </article>
                      );
                    })}
                </div>
              </section>

              <section className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-[#8E2A2A]">
                    <Ban className="w-5 h-5 shrink-0" />
                    <h3 className="text-xl font-bold text-[#182422]">
                      3. O que evitar fazer (erros comuns que pioram crises)
                    </h3>
                  </div>
                </div>
                <AudioExplainButton
                  id={`guide_avoid_${activeProfile.id}`}
                  text={`Atenção ao que evitar fazer hoje com ${activeProfile.name}. ${activeProfile.initialGuide.whatToAvoid
                    .map((i) => `${i.mistake}. Porque: ${i.reason}`)
                    .join('. ')}`}
                  specialistKey="psico"
                  idleLabel="Ouvir o que evitar"
                />
                <div className="divide-y divide-[#EBF0EE]">
                  {activeProfile.initialGuide.whatToAvoid.map((item, idx) => (
                    <div key={idx} className="py-3.5 first:pt-1 last:pb-0">
                      <p className="text-base font-semibold text-[#182422]">{item.mistake}</p>
                      <p className="text-sm text-[#4B5D59] mt-1 leading-relaxed">{item.reason}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-[#DCE4E1] p-8 text-center space-y-4">
              <p className="text-base text-[#4B5D59]">
                Clique abaixo para gerar o Guia Inicial de Como Proceder para {activeProfile.name}.
              </p>
              <button
                type="button"
                onClick={() => requestInitialGuide(activeProfile)}
                className="min-h-[48px] px-6 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white font-semibold text-sm cursor-pointer"
              >
                Gerar Guia Inicial Agora
              </button>
            </div>
          )}

          {/* Histórico Unificado de Acompanhamento da Criança */}
          <HistorySection
            activeProfile={activeProfile}
            trails={trails}
            analyses={analyses}
            crisisLogs={crisisLogs}
            onDeleteTrail={onDeleteTrail}
            onDeleteAnalysis={onDeleteAnalysis}
            onDeleteCrisisLog={onDeleteCrisisLog}
          />
        </div>
      ) : null}
    </div>
  );
};
