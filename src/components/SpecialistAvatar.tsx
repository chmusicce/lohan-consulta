import React, { useState } from 'react';
import type { SpecialistVoiceKey } from '../types';
import { SPECIALIST_CATALOG } from '../utils/specialistRouting';
import { useSpeechEnergy, useVoicePlayer } from '../contexts/VoicePlayerContext';

import attendantPortrait from '../assets/images/attendant_virtual_portrait_1796940159054.jpg';
import toPortrait from '../assets/images/therapist_to_portrait_1796940159208.jpg';
import psicoPortrait from '../assets/images/psychologist_aba_portrait_1796940161644.jpg';
import fonoPortrait from '../assets/images/speech_therapist_portrait_1796940160437.jpg';
import psiquiatraPortrait from '../assets/images/child_psychiatrist_portrait_1796940161828.jpg';
import pedagogaPortrait from '../assets/images/pedagoga_clara_portrait_1797005683990.jpg';
import nutriPortrait from '../assets/images/nutritionist_support_portrait_1796940161896.jpg';

export const SPECIALIST_PORTRAIT_URLS: Record<SpecialistVoiceKey, string> = {
  atendente: attendantPortrait,
  to: toPortrait,
  psico: psicoPortrait,
  fono: fonoPortrait,
  psiquiatra: psiquiatraPortrait,
  pedagoga: pedagogaPortrait,
  nutri: nutriPortrait,
};

interface SpecialistAvatarProps {
  specialistKey: SpecialistVoiceKey;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'stage' | 'hero';
  isSpeaking?: boolean;
  audioId?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SpecialistAvatarProps['size']>, string> = {
  xs: 'w-9 h-9',
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  xl: 'w-24 h-24 sm:w-28 sm:h-28',
  stage: 'w-28 h-32 sm:w-36 sm:h-40',
  hero: 'w-44 h-52 sm:w-56 sm:h-64 lg:w-64 lg:h-72',
};

export const SpecialistAvatar: React.FC<SpecialistAvatarProps> = ({
  specialistKey,
  size = 'md',
  isSpeaking = false,
  audioId,
  className = '',
}) => {
  const { activeId, status } = useVoicePlayer();
  const [imgFailed, setImgFailed] = useState(false);

  const effectiveSpeaking =
    isSpeaking || (Boolean(audioId) && activeId === audioId && status === 'playing');

  const energy = useSpeechEnergy(effectiveSpeaking);
  const src = SPECIALIST_PORTRAIT_URLS[specialistKey] ?? attendantPortrait;
  const info = SPECIALIST_CATALOG[specialistKey] ?? SPECIALIST_CATALOG.atendente;

  const isMini = size === 'xs' || size === 'sm';
  // Transformação sutil de cabeça e respiração sincronizada com a fala real
  const headScale = effectiveSpeaking ? 1.025 + energy * 0.032 : 1;
  const headY = effectiveSpeaking ? -(energy * 2.2) : 0;
  const headTilt = effectiveSpeaking ? (energy - 0.35) * 1.4 : 0;

  // Movimento sutil na região labial/queixo acoplado à amplitude da voz
  const jawShiftY = effectiveSpeaking ? energy * 2.8 : 0;
  const jawStretchY = effectiveSpeaking ? 1 + energy * 0.065 : 1;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} rounded-2xl overflow-hidden bg-[#EAF3F1] relative transition-shadow duration-200 ${
          effectiveSpeaking
            ? 'ring-2 ring-[#F4C983] animate-avatar-live-ring'
            : 'border border-[#CFE0DA]'
        }`}
      >
        {!imgFailed ? (
          <div className="relative w-full h-full overflow-hidden">
            {/* Camada base com respiração natural contínua + inclinação reativa à voz */}
            <div
              className={`w-full h-full ${
                !effectiveSpeaking && !isMini ? 'animate-avatar-alive' : ''
              }`}
              style={
                effectiveSpeaking
                  ? {
                      transform: `translate3d(0, ${headY.toFixed(2)}px, 0) scale(${headScale.toFixed(
                        3
                      )}) rotate(${headTilt.toFixed(2)}deg)`,
                      transition: 'transform 75ms ease-out',
                    }
                  : undefined
              }
            >
              <img
                src={src}
                alt={`Retrato de ${info.label}`}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="async"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-top select-none"
              />

              {/* Camada de articulação sutil da região inferior do rosto durante a fala */}
              {effectiveSpeaking && !isMini && (
                <img
                  src={src}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none select-none"
                  style={{
                    maskImage:
                      'radial-gradient(ellipse 36% 18% at 50% 45%, rgba(0,0,0,0.92) 35%, rgba(0,0,0,0) 100%)',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 36% 18% at 50% 45%, rgba(0,0,0,0.92) 35%, rgba(0,0,0,0) 100%)',
                    transformOrigin: '50% 44%',
                    transform: `translate3d(0, ${jawShiftY.toFixed(
                      2
                    )}px, 0) scaleY(${jawStretchY.toFixed(3)})`,
                    transition: 'transform 55ms ease-out',
                  }}
                />
              )}
            </div>

            {/* Piscar natural sutil na região dos olhos */}
            {!isMini && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[24%] right-[24%] top-[27%] h-[8%] rounded-full bg-gradient-to-b from-[#2A1D18]/45 via-[#3B2A22]/35 to-transparent blur-[1.5px] animate-avatar-blink"
              />
            )}

            {/* Luz de estúdio orgânica dando profundidade de vídeo */}
            {!isMini && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-[#F4C983]/15 animate-avatar-sheen"
              />
            )}
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#2E6F67] text-white font-bold text-lg">
            {info.humanName.charAt(0)}
          </div>
        )}

        {/* Barra inferior discreta de onda sonora real quando em fala no palco */}
        {effectiveSpeaking &&
          (size === 'hero' || size === 'stage' || size === 'xl' || size === 'lg') && (
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 bottom-0 ${
                size === 'hero' ? 'h-11 pb-2.5 gap-1.5' : 'h-7 pb-1.5 gap-1'
              } bg-gradient-to-t from-[#0F2925]/95 via-[#0F2925]/60 to-transparent flex items-end justify-center`}
            >
              {[0.55, 0.95, 0.72, 1, 0.65].map((mult, idx) => (
                <span
                  key={idx}
                  className={`${size === 'hero' ? 'w-1.5' : 'w-1'} rounded-full bg-[#F4C983]`}
                  style={{
                    height: `${Math.max(
                      4,
                      Math.min(size === 'hero' ? 26 : 16, 4 + energy * (size === 'hero' ? 22 : 13) * mult)
                    )}px`,
                    transition: 'height 65ms ease-out',
                  }}
                />
              ))}
            </div>
          )}
      </div>

      {/* Mini indicador de fala nos tamanhos menores */}
      {effectiveSpeaking &&
        size !== 'hero' &&
        size !== 'stage' &&
        size !== 'xl' &&
        size !== 'lg' && (
        <span
          aria-label="Falando agora"
          className="absolute -bottom-1 -right-1 px-1.5 py-1 rounded-lg bg-[#0F2925] border border-[#F4C983] flex items-end gap-0.5 shadow"
        >
          {[0.6, 1, 0.75].map((mult, i) => (
            <span
              key={i}
              className="w-1 bg-[#F4C983] rounded-full"
              style={{
                height: `${Math.max(5, Math.min(14, 5 + energy * 9 * mult))}px`,
                transition: 'height 65ms ease-out',
              }}
            />
          ))}
        </span>
      )}
    </div>
  );
};
