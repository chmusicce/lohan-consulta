import React, { useState, useRef, useEffect } from 'react';
import {
  Video,
  Mic,
  Upload,
  Square,
  Send,
  AlertCircle,
  RefreshCw,
  Ban,
  Camera,
  Trash2,
  History,
  Image as ImageIcon,
  PlayCircle,
  Columns2,
  BookmarkCheck,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import type {
  ChildProfile,
  MediaAnalysisResult,
  MediaComparisonResult,
} from '../types';
import { getPyramidPhase } from './PyramidMeta';
import { AudioExplainButton } from './AudioExplainButton';
import { stepNumberToSpecialist } from '../contexts/VoicePlayerContext';
import { SpecialistAvatar } from './SpecialistAvatar';
import { saveMediaBlob } from '../utils/mediaStorage';
import { StoredMediaViewer } from './StoredMediaViewer';
import type { TutorialChapterId } from './VideoTutorialModal';

interface MediaAnalysisTabProps {
  activeProfile: ChildProfile | null;
  analyses: MediaAnalysisResult[];
  onSaveAnalysis: (result: MediaAnalysisResult) => void;
  onDeleteAnalysis: (id: string) => void;
  onOpenTutorialVideo?: (chapter?: TutorialChapterId) => void;
}

const MAX_BYTES = 28 * 1024 * 1024; // 28MB safe inline limit

export const MediaAnalysisTab: React.FC<MediaAnalysisTabProps> = ({
  activeProfile,
  analyses,
  onSaveAnalysis,
  onDeleteAnalysis,
  onOpenTutorialVideo,
}) => {
  const [mode, setMode] = useState<'idle' | 'recording-video' | 'recording-audio'>('idle');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'video' | 'audio' | 'image'>('video');
  const [mediaBlob, setMediaBlob] = useState<Blob | null>(null);
  const [contextNotes, setContextNotes] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(null);
  const [isSavingOnly, setIsSavingOnly] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Comparação lado a lado (Antes x Depois)
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [compareBeforeId, setCompareBeforeId] = useState<string>('');
  const [compareAfterId, setCompareAfterId] = useState<string>('');
  const [isComparing, setIsComparing] = useState(false);
  const [comparisonResult, setComparisonResult] =
    useState<MediaComparisonResult | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (mode === 'idle') return;
    const id = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode]);

  useEffect(() => {
    return () => {
      stopMediaTracks();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopMediaTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const clearSelectedMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setMediaBlob(null);
    setError(null);
  };

  const startVideoRecording = async () => {
    setError(null);
    clearSelectedMedia();
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Seu navegador não permite acesso direto à câmera. Use "Enviar da Galeria".');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      streamRef.current = stream;
      setMode('recording-video');
      setRecordingSeconds(0);

      requestAnimationFrame(() => {
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          liveVideoRef.current.play().catch(() => {});
        }
      });

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : MediaRecorder.isTypeSupported('video/mp4')
        ? 'video/mp4'
        : 'video/webm';

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'video/webm' });
        setMediaBlob(blob);
        setMediaKind('video');
        setPreviewUrl(URL.createObjectURL(blob));
        stopMediaTracks();
        setMode('idle');
      };
      recorderRef.current = recorder;
      recorder.start();
    } catch {
      setError(
        'Não foi possível abrir a câmera ou microfone. Verifique a permissão ou envie um vídeo da galeria.'
      );
      stopMediaTracks();
      setMode('idle');
    }
  };

  const startAudioRecording = async () => {
    setError(null);
    clearSelectedMedia();
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Seu navegador não permite acesso ao microfone. Use "Enviar da Galeria".');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMode('recording-audio');
      setRecordingSeconds(0);

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4';

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setMediaBlob(blob);
        setMediaKind('audio');
        setPreviewUrl(URL.createObjectURL(blob));
        stopMediaTracks();
        setMode('idle');
      };
      recorderRef.current = recorder;
      recorder.start();
    } catch {
      setError('Não foi possível acessar o microfone. Verifique a permissão no navegador.');
      stopMediaTracks();
      setMode('idle');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_BYTES) {
      setError(
        'O arquivo é muito grande (acima de 28 MB). Envie um trecho mais curto de até 45 segundos para análise rápida.'
      );
      return;
    }

    clearSelectedMedia();
    setMediaBlob(file);
    if (file.type.startsWith('audio/')) {
      setMediaKind('audio');
    } else if (file.type.startsWith('image/')) {
      setMediaKind('image');
    } else {
      setMediaKind('video');
    }
    setPreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
      reader.readAsDataURL(blob);
    });

  const handleSaveOnly = async () => {
    if (!mediaBlob) return;
    setIsSavingOnly(true);
    setError(null);
    setSavedNotice(null);
    try {
      const cleanMime = (mediaBlob.type || 'video/webm').split(';')[0];
      const newId = `media_${Date.now()}`;
      await saveMediaBlob(newId, mediaBlob, activeProfile?.id ?? 'default');
      const kindLabel =
        mediaKind === 'image' ? 'Foto' : mediaKind === 'audio' ? 'Áudio' : 'Vídeo';
      const saved: MediaAnalysisResult = {
        id: newId,
        createdAt: new Date().toISOString(),
        mediaKind,
        contextNotes: contextNotes.trim(),
        observedSummary:
          contextNotes.trim() ||
          `${kindLabel} guardado no aplicativo para acompanhar e comparar a evolução.`,
        emotionalState: 'Registro salvo na galeria',
        actionPlan: [],
        avoidRightNow: [],
        hasStoredMedia: true,
        mediaMimeType: cleanMime,
      };
      onSaveAnalysis(saved);
      setSelectedAnalysisId(saved.id);
      setSavedNotice(`${kindLabel} guardado no aplicativo! Você já pode comparar com outros momentos.`);
      clearSelectedMedia();
      setContextNotes('');
    } catch {
      setError('Não foi possível guardar este arquivo no navegador.');
    } finally {
      setIsSavingOnly(false);
    }
  };

  const handleAnalyze = async () => {
    if (!mediaBlob) return;
    if (mediaBlob.size > MAX_BYTES) {
      setError('Arquivo excede 28 MB. Grave um vídeo mais curto para enviar.');
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setSavedNotice(null);
    try {
      const base64Data = await blobToBase64(mediaBlob);
      const cleanMime = (mediaBlob.type || 'video/webm').split(';')[0];

      const response = await fetch('/api/ai/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: activeProfile,
          mediaData: base64Data,
          mimeType: cleanMime,
          mediaKind,
          contextNotes: contextNotes.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao analisar mídia.');
      }
      const rawResult = data as MediaAnalysisResult;
      await saveMediaBlob(rawResult.id, mediaBlob, activeProfile?.id ?? 'default');
      const saved: MediaAnalysisResult = {
        ...rawResult,
        hasStoredMedia: true,
        mediaMimeType: cleanMime,
      };
      onSaveAnalysis(saved);
      setSelectedAnalysisId(saved.id);
      setSavedNotice('Análise concluída e arquivo guardado no aplicativo para comparar!');
      clearSelectedMedia();
      setContextNotes('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível concluir a análise.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const openComparisonWithDefaults = (customBefore?: string, customAfter?: string) => {
    if (analyses.length < 2) return;
    const afterDefault = customAfter || analyses[0].id;
    const beforeDefault =
      customBefore ||
      analyses.find((a) => a.id !== afterDefault)?.id ||
      analyses[1].id;
    setCompareBeforeId(beforeDefault);
    setCompareAfterId(afterDefault);
    setComparisonResult(null);
    setShowComparePanel(true);
  };

  const runAIComparison = async () => {
    const beforeItem = analyses.find((a) => a.id === compareBeforeId);
    const afterItem = analyses.find((a) => a.id === compareAfterId);
    if (!beforeItem || !afterItem) return;

    setIsComparing(true);
    setError(null);
    try {
      const response = await fetch('/api/ai/compare-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: activeProfile,
          beforeItem,
          afterItem,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao comparar os registros.');
      }
      setComparisonResult(data as MediaComparisonResult);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível comparar os registros agora.'
      );
    } finally {
      setIsComparing(false);
    }
  };

  const latestAnalysis =
    analyses.find((a) => a.id === selectedAnalysisId) ?? analyses[0] ?? null;
  const beforeItem = analyses.find((a) => a.id === compareBeforeId) ?? analyses[1] ?? null;
  const afterItem = analyses.find((a) => a.id === compareAfterId) ?? analyses[0] ?? null;

  return (
    <div className="space-y-8">
      <header className="rounded-3xl bg-[#0F2925] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs sm:text-sm font-semibold text-[#9ED0C7]">
            {activeProfile ? `Análise multimodal para ${activeProfile.name}` : 'Análise Comportamental'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-balance">
            Câmera e Análise de Vídeo ou Áudio
          </h1>
          <p className="text-sm sm:text-base text-[#D2E4E0] mt-1.5 max-w-2xl">
            Mostre um momento da rotina, brincadeira, vocalização ou crise. A IA entrega o plano de ação na ordem exata e guarda no histórico para você comparar a evolução.
          </p>
        </div>
        {onOpenTutorialVideo && (
          <button
            type="button"
            onClick={() => onOpenTutorialVideo('camera')}
            className="min-h-[48px] px-5 rounded-2xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
          >
            <PlayCircle className="w-5 h-5 shrink-0" />
            <span>Ver vídeo: Câmera e Fotos</span>
          </button>
        )}
      </header>

      {/* Controles de captura */}
      <section className="bg-white rounded-3xl border border-[#DCE4E1] p-5 sm:p-8 space-y-6">
        {mode === 'idle' && !previewUrl && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={startVideoRecording}
              className="min-h-[126px] p-5 rounded-2xl bg-[#0F2925] hover:bg-[#193E38] text-white flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer"
            >
              <Video className="w-8 h-8 text-[#F4C983]" />
              <div>
                <div className="text-base font-bold">Gravar Vídeo</div>
                <div className="text-xs text-[#D2E4E0] mt-1">
                  Filmar comportamento na hora
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="min-h-[126px] p-5 rounded-2xl bg-[#EAF3F1] hover:bg-[#D8EAE5] border border-[#C7DED8] text-[#183F3A] flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer"
            >
              <ImageIcon className="w-8 h-8 text-[#2E6F67]" />
              <div>
                <div className="text-base font-bold">Tirar Foto</div>
                <div className="text-xs text-[#4B5D59] mt-1">
                  Fotografar ambiente, prato ou rotina
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={startAudioRecording}
              className="min-h-[126px] p-5 rounded-2xl bg-[#FDF6EA] hover:bg-[#F7EBD5] border border-[#E7D4B3] text-[#4C3414] flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer"
            >
              <Mic className="w-8 h-8 text-[#9B6523]" />
              <div>
                <div className="text-base font-bold">Gravar Áudio</div>
                <div className="text-xs text-[#6B4D25] mt-1">
                  Registrar sons, fala ou ecolalia
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[126px] p-5 rounded-2xl bg-[#FAFCFB] hover:bg-[#EFF4F2] border border-[#CBD8D3] text-[#182422] flex flex-col items-center justify-center gap-3 text-center transition-colors cursor-pointer"
            >
              <Upload className="w-8 h-8 text-[#325A7D]" />
              <div>
                <div className="text-base font-bold">Enviar da Galeria</div>
                <div className="text-xs text-[#4B5D59] mt-1">
                  Vídeo, foto ou áudio já salvo
                </div>
              </div>
            </button>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleGalleryUpload}
              className="hidden"
            />

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,audio/*,image/*"
              onChange={handleGalleryUpload}
              className="hidden"
            />
          </div>
        )}

        {mode === 'recording-video' && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-[420px] mx-auto">
              <video
                ref={liveVideoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-mono-num flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#F28B82]" />
                <span>Gravando · {recordingSeconds}s</span>
              </div>
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={stopRecording}
                className="min-h-[52px] px-8 rounded-xl bg-[#B83B3B] hover:bg-[#9C2F2F] text-white font-bold text-base inline-flex items-center gap-2.5 cursor-pointer"
              >
                <Square className="w-5 h-5 fill-current" />
                <span>Parar Gravação</span>
              </button>
            </div>
          </div>
        )}

        {mode === 'recording-audio' && (
          <div className="py-10 text-center space-y-5">
            <div className="w-20 h-20 rounded-full bg-[#FDF2F2] border border-[#ECCACA] flex items-center justify-center mx-auto">
              <Mic className="w-9 h-9 text-[#B83B3B]" />
            </div>
            <div>
              <div className="text-lg font-bold text-[#182422]">Gravando áudio...</div>
              <div className="font-mono-num text-2xl font-bold text-[#B83B3B] mt-1">
                {recordingSeconds}s
              </div>
            </div>
            <button
              type="button"
              onClick={stopRecording}
              className="min-h-[52px] px-8 rounded-xl bg-[#B83B3B] hover:bg-[#9C2F2F] text-white font-bold text-base inline-flex items-center gap-2.5 cursor-pointer"
            >
              <Square className="w-5 h-5 fill-current" />
              <span>Parar e Ouvir</span>
            </button>
          </div>
        )}

        {mode === 'idle' && previewUrl && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-[#182422]">
                Arquivo pronto para análise
              </h2>
              <button
                type="button"
                onClick={clearSelectedMedia}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] text-sm font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Trocar</span>
              </button>
            </div>

            {mediaKind === 'video' && (
              <video
                src={previewUrl}
                controls
                playsInline
                className="w-full max-h-[380px] rounded-2xl bg-black"
              />
            )}
            {mediaKind === 'audio' && (
              <div className="p-5 rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1]">
                <audio src={previewUrl} controls className="w-full" />
              </div>
            )}
            {mediaKind === 'image' && (
              <img
                src={previewUrl}
                alt="Registro selecionado pela família"
                className="max-h-[380px] rounded-2xl mx-auto object-contain bg-[#F4F6F5]"
              />
            )}

            <div>
              <label htmlFor="media-context" className="block text-sm font-semibold text-[#182422] mb-2">
                O que aconteceu logo antes desse momento? (opcional)
              </label>
              <input
                id="media-context"
                type="text"
                value={contextNotes}
                onChange={(e) => setContextNotes(e.target.value)}
                placeholder="Ex: Eu pedi para desligar a TV e ir tomar banho..."
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#CBD8D3] bg-[#FAFCFB] text-[#182422] text-base focus:outline-none focus:ring-2 focus:ring-[#2E6F67]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isAnalyzing || isSavingOnly}
                className="w-full sm:w-auto min-h-[52px] px-7 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-60 text-white font-bold text-base inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>Analisando e guardando...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    <span>Guardar e Analisar com a Equipe</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveOnly}
                disabled={isAnalyzing || isSavingOnly}
                className="w-full sm:w-auto min-h-[52px] px-6 rounded-xl bg-[#EAF3F1] hover:bg-[#D8EAE5] border border-[#BFD9D2] disabled:opacity-60 text-[#183F3A] font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookmarkCheck className="w-5 h-5 text-[#2E6F67]" />
                <span>{isSavingOnly ? 'Guardando...' : 'Só Guardar para Comparar'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {savedNotice && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#EAF3F1] border border-[#BFD9D2] text-[#183F3A] text-sm font-semibold">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#2E6F67] shrink-0" />
            <span>{savedNotice}</span>
          </div>
          {analyses.length >= 2 && (
            <button
              type="button"
              onClick={() => openComparisonWithDefaults()}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#0F2925] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Comparar Agora
            </button>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-2xl bg-[#FDF2F2] border border-[#ECCACA] text-[#8E2A2A]"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Comparação Lado a Lado (Antes x Depois) */}
      {analyses.length >= 2 && showComparePanel && beforeItem && afterItem && (
        <section className="bg-white rounded-3xl border-2 border-[#2E6F67] p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E7EEEB]">
            <div className="flex items-center gap-2.5">
              <Columns2 className="w-6 h-6 text-[#2E6F67] shrink-0" />
              <div>
                <h2 className="text-xl font-bold text-[#182422]">
                  Comparar Fotos e Vídeos Guardados (Antes × Depois)
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5D59]">
                  Veja dois momentos lado a lado para enxergar avanços reais na fala, calma ou rotina.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowComparePanel(false)}
              className="min-h-[40px] px-4 rounded-xl border border-[#CBD8D3] text-xs font-bold text-[#182422] hover:bg-[#F4F6F5] cursor-pointer self-start sm:self-auto"
            >
              Fechar comparação
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Lado A: Antes */}
            <div className="rounded-2xl bg-[#FAFCFB] border border-[#DCE4E1] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#9B6523]">
                  Registro A · Antes
                </span>
                <select
                  aria-label="Selecionar registro Antes"
                  value={beforeItem.id}
                  onChange={(e) => {
                    setCompareBeforeId(e.target.value);
                    setComparisonResult(null);
                  }}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#CBD8D3] bg-white text-[#182422] max-w-[210px]"
                >
                  {analyses.map((item) => (
                    <option key={item.id} value={item.id}>
                      {new Date(item.createdAt).toLocaleDateString('pt-BR')} ·{' '}
                      {item.mediaKind === 'image' ? 'Foto' : item.mediaKind === 'audio' ? 'Áudio' : 'Vídeo'} ·{' '}
                      {(item.contextNotes || item.emotionalState).slice(0, 26)}
                    </option>
                  ))}
                </select>
              </div>

              <StoredMediaViewer
                id={beforeItem.id}
                mediaKind={beforeItem.mediaKind}
                compact
              />

              <div className="text-xs text-[#4B5D59] space-y-1">
                <div className="font-bold text-[#182422]">{beforeItem.emotionalState}</div>
                <p className="leading-relaxed">{beforeItem.observedSummary}</p>
              </div>
            </div>

            {/* Lado B: Depois */}
            <div className="rounded-2xl bg-[#EAF3F1]/60 border border-[#BFD9D2] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#2E6F67]">
                  Registro B · Depois / Mais recente
                </span>
                <select
                  aria-label="Selecionar registro Depois"
                  value={afterItem.id}
                  onChange={(e) => {
                    setCompareAfterId(e.target.value);
                    setComparisonResult(null);
                  }}
                  className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#BFD9D2] bg-white text-[#182422] max-w-[210px]"
                >
                  {analyses.map((item) => (
                    <option key={item.id} value={item.id}>
                      {new Date(item.createdAt).toLocaleDateString('pt-BR')} ·{' '}
                      {item.mediaKind === 'image' ? 'Foto' : item.mediaKind === 'audio' ? 'Áudio' : 'Vídeo'} ·{' '}
                      {(item.contextNotes || item.emotionalState).slice(0, 26)}
                    </option>
                  ))}
                </select>
              </div>

              <StoredMediaViewer
                id={afterItem.id}
                mediaKind={afterItem.mediaKind}
                compact
              />

              <div className="text-xs text-[#394A47] space-y-1">
                <div className="font-bold text-[#182422]">{afterItem.emotionalState}</div>
                <p className="leading-relaxed">{afterItem.observedSummary}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runAIComparison}
              disabled={isComparing || beforeItem.id === afterItem.id}
              className="min-h-[48px] px-6 rounded-xl bg-[#0F2925] hover:bg-[#193E38] disabled:opacity-55 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {isComparing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Comparando evolução...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#F4C983]" />
                  <span>Comparar Evolução com a Equipe</span>
                </>
              )}
            </button>
            {beforeItem.id === afterItem.id && (
              <span className="text-xs font-semibold text-[#9B6523]">
                Escolha dois registros diferentes para comparar.
              </span>
            )}
          </div>

          {comparisonResult && (
            <div className="rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] p-5 space-y-4">
              <AudioExplainButton
                id={`compare_${comparisonResult.beforeId}_${comparisonResult.afterId}`}
                text={comparisonResult.spokenComparison}
                specialistKey="psico"
                idleLabel="Ouvir comparação da equipe em áudio"
                compact
              />
              <p className="text-sm sm:text-base text-[#182422] leading-relaxed font-medium">
                {comparisonResult.evolutionSummary}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl p-4 border border-[#DCE4E1] space-y-2">
                  <div className="text-xs font-bold text-[#2E6F67]">
                    Avanços percebidos
                  </div>
                  <ul className="list-disc pl-5 text-sm text-[#22312E] space-y-1">
                    {comparisonResult.improvementsObserved.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-white rounded-xl p-4 border border-[#DCE4E1] space-y-2">
                  <div className="text-xs font-bold text-[#9B6523]">
                    Pontos para observar e próximo passo
                  </div>
                  <ul className="list-disc pl-5 text-sm text-[#22312E] space-y-1">
                    {comparisonResult.attentionPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                  <p className="text-xs font-bold text-[#0F2925] pt-1">
                    Próximo passo: {comparisonResult.nextRecommendedStep}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Resultado selecionado */}
      {latestAnalysis && (
        <section className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#4B5D59]">
              <span className="font-bold text-[#2E6F67]">Leitura da cena</span>
              <span aria-hidden="true">·</span>
              <span>Estado percebido: {latestAnalysis.emotionalState}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {new Date(latestAnalysis.createdAt).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <AudioExplainButton
              id={`media_summary_${latestAnalysis.id}`}
              text={`Estado percebido: ${latestAnalysis.emotionalState}. ${latestAnalysis.observedSummary}`}
              specialistKey="atendente"
              idleLabel="Ouvir o que observamos"
              compact
            />
            <p className="text-base sm:text-lg text-[#182422] leading-relaxed">
              {latestAnalysis.observedSummary}
            </p>
            <StoredMediaViewer
              id={latestAnalysis.id}
              mediaKind={latestAnalysis.mediaKind}
            />
          </div>

          {latestAnalysis.actionPlan.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#182422]">
                Plano de Ação na Ordem Certa
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...latestAnalysis.actionPlan]
                  .sort((a, b) => a.stepNumber - b.stepNumber)
                  .map((step) => {
                    const meta = getPyramidPhase(step.stepNumber);
                    return (
                      <article
                        key={step.stepNumber}
                        className="bg-white rounded-2xl border border-[#DCE4E1] p-6 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <SpecialistAvatar
                              specialistKey={stepNumberToSpecialist(step.stepNumber)}
                              size="sm"
                              audioId={`media_step_${latestAnalysis.id}_${step.stepNumber}`}
                            />
                            <div>
                              <div className={`text-xs font-bold ${meta.accentText}`}>
                                {meta.shortName}
                              </div>
                              <div className="text-sm font-bold text-[#182422]">
                                {step.phaseLabel}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-num text-2xl font-bold text-[#0F2925]/25">
                            0{step.stepNumber}
                          </span>
                        </div>

                        <AudioExplainButton
                          id={`media_step_${latestAnalysis.id}_${step.stepNumber}`}
                          text={`${meta.shortName}. ${step.phaseLabel}. ${step.instruction}. Exemplo prático em casa: ${step.practicalExample}`}
                          specialistKey={stepNumberToSpecialist(step.stepNumber)}
                          idleLabel={`Ouvir ${meta.shortName.replace(/^\dº\s/, '')}`}
                          compact
                        />

                        <p className="text-sm sm:text-base text-[#22312E] leading-relaxed">
                          {step.instruction}
                        </p>

                        <div className="pt-3 border-t border-[#EBF0EE] text-xs sm:text-sm text-[#4B5D59]">
                          <strong className="text-[#182422]">Exemplo prático:</strong>{' '}
                          {step.practicalExample}
                        </div>
                      </article>
                    );
                  })}
              </div>
            </div>
          )}

          {latestAnalysis.avoidRightNow.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#DCE4E1] p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#8E2A2A]">
                <Ban className="w-5 h-5 shrink-0" />
                <h3 className="text-base font-bold text-[#182422]">O que evitar agora</h3>
              </div>
              <ul className="space-y-2 text-sm sm:text-base text-[#394A47] list-disc pl-5">
                {latestAnalysis.avoidRightNow.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Galeria Guardada no App + Comparação Rápida */}
      {analyses.length > 0 && (
        <section className="bg-white rounded-3xl border border-[#DCE4E1] p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="w-5 h-5 text-[#2E6F67]" />
              <div>
                <h2 className="text-lg font-bold text-[#182422]">
                  Galeria Guardada no App ({analyses.length})
                </h2>
                <p className="text-xs text-[#546662]">
                  Todos os vídeos, fotos e áudios ficam salvos neste aparelho para rever e comparar.
                </p>
              </div>
            </div>

            {analyses.length >= 2 && (
              <button
                type="button"
                onClick={() =>
                  showComparePanel
                    ? setShowComparePanel(false)
                    : openComparisonWithDefaults()
                }
                className="min-h-[44px] px-4 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
              >
                <Columns2 className="w-4 h-4 text-[#F4C983]" />
                <span>
                  {showComparePanel
                    ? 'Ocultar Comparação'
                    : 'Comparar Antes × Depois'}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analyses.map((a) => {
              const isSelected = latestAnalysis?.id === a.id;
              return (
                <article
                  key={a.id}
                  className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                    isSelected
                      ? 'border-[#2E6F67] bg-[#F6FAF9]'
                      : 'border-[#DCE4E1] bg-[#FAFCFB]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#546662]">
                        <span className="font-mono-num">
                          {new Date(a.createdAt).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#2E6F67]">
                          {a.mediaKind === 'audio' ? 'Áudio' : a.mediaKind === 'image' ? 'Foto' : 'Vídeo'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{a.emotionalState}</span>
                      </div>
                      <div className="text-sm font-bold text-[#182422] mt-1 line-clamp-2">
                        {a.contextNotes || a.observedSummary}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteAnalysis(a.id)}
                      aria-label="Excluir registro guardado"
                      className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5D3D3] text-[#9E3535] hover:bg-[#FDF2F2] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <StoredMediaViewer id={a.id} mediaKind={a.mediaKind} compact />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedAnalysisId(a.id)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-[#0F2925] text-white'
                          : 'bg-white border border-[#CBD8D3] hover:bg-[#EAF3F1] text-[#182422]'
                      }`}
                    >
                      {isSelected ? 'Exibindo acima' : 'Abrir detalhes'}
                    </button>

                    {analyses.length >= 2 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const other = analyses.find((x) => x.id !== a.id)?.id || a.id;
                            openComparisonWithDefaults(a.id, compareAfterId && compareAfterId !== a.id ? compareAfterId : other);
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-[#FDF6EA] border border-[#E7D4B3] text-[#6B4D25] hover:bg-[#F7EBD5] text-xs font-bold cursor-pointer"
                        >
                          Usar como Antes (A)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const other = analyses.find((x) => x.id !== a.id)?.id || a.id;
                            openComparisonWithDefaults(compareBeforeId && compareBeforeId !== a.id ? compareBeforeId : other, a.id);
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-[#EAF3F1] border border-[#BFD9D2] text-[#183F3A] hover:bg-[#D8EAE5] text-xs font-bold cursor-pointer"
                        >
                          Usar como Depois (B)
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
