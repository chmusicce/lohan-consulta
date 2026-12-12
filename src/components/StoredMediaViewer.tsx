import React, { useEffect, useState } from 'react';
import { Download, Film, Image as ImageIcon, Volume2 } from 'lucide-react';
import { loadMediaBlobUrl } from '../utils/mediaStorage';

interface StoredMediaViewerProps {
  id: string;
  mediaKind: 'video' | 'audio' | 'image';
  compact?: boolean;
}

export const StoredMediaViewer: React.FC<StoredMediaViewerProps> = ({
  id,
  mediaKind,
  compact = false,
}) => {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setChecked(false);
    setMediaUrl(null);

    loadMediaBlobUrl(id).then((res) => {
      if (!active) {
        if (res?.url) URL.revokeObjectURL(res.url);
        return;
      }
      if (res?.url) {
        createdUrl = res.url;
        setMediaUrl(res.url);
      }
      setChecked(true);
    });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [id]);

  if (!checked || !mediaUrl) return null;

  return (
    <div className="rounded-2xl bg-[#F4F6F5] border border-[#DCE4E1] p-3 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#2E6F67]">
        <span className="inline-flex items-center gap-1.5">
          {mediaKind === 'video' ? (
            <Film className="w-4 h-4" />
          ) : mediaKind === 'image' ? (
            <ImageIcon className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
          <span>
            {mediaKind === 'video'
              ? 'Vídeo salvo no app'
              : mediaKind === 'image'
              ? 'Foto salva no app'
              : 'Áudio salvo no app'}
          </span>
        </span>

        <a
          href={mediaUrl}
          download={`apoio_tea_${id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2925] hover:underline"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Baixar</span>
        </a>
      </div>

      {mediaKind === 'video' && (
        <video
          src={mediaUrl}
          controls
          playsInline
          className={`w-full rounded-xl bg-black ${
            compact ? 'max-h-[240px]' : 'max-h-[360px]'
          }`}
        />
      )}

      {mediaKind === 'image' && (
        <img
          src={mediaUrl}
          alt="Foto salva na análise da família"
          className={`w-full rounded-xl object-contain bg-white ${
            compact ? 'max-h-[240px]' : 'max-h-[360px]'
          }`}
        />
      )}

      {mediaKind === 'audio' && (
        <audio src={mediaUrl} controls className="w-full" />
      )}
    </div>
  );
};
