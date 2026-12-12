import { Ear, HeartHandshake, MessageCircle, Stethoscope } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface PyramidPhaseInfo {
  stepNumber: 1 | 2 | 3 | 4;
  shortName: string;
  roleTitle: string;
  focusLabel: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  Icon: LucideIcon;
}

export const PYRAMID_PHASES: Record<1 | 2 | 3 | 4, PyramidPhaseInfo> = {
  1: {
    stepNumber: 1,
    shortName: '1º Terapia Ocupacional',
    roleTitle: 'Regulação Sensorial e Ambiente',
    focusLabel: 'Acalmar o corpo primeiro',
    accentBg: 'bg-[#EAF3F1]',
    accentText: 'text-[#1F534C]',
    accentBorder: 'border-[#C7DED8]',
    Icon: Ear,
  },
  2: {
    stepNumber: 2,
    shortName: '2º Psicologia / ABA',
    roleTitle: 'Vínculo, Atenção e Comportamento',
    focusLabel: 'Conectar usando hiperfocos',
    accentBg: 'bg-[#EAF0F6]',
    accentText: 'text-[#244664]',
    accentBorder: 'border-[#C6D5E4]',
    Icon: HeartHandshake,
  },
  3: {
    stepNumber: 3,
    shortName: '3º Fonoaudiologia',
    roleTitle: 'Comunicação Funcional e Fala',
    focusLabel: 'Gestos, PECS ou palavras',
    accentBg: 'bg-[#F8F0E4]',
    accentText: 'text-[#7C4E18]',
    accentBorder: 'border-[#E7D4BA]',
    Icon: MessageCircle,
  },
  4: {
    stepNumber: 4,
    shortName: '4º Psiquiatria Infantil',
    roleTitle: 'Rotina Biológica e Clínica',
    focusLabel: 'Sono, alimentação e registro',
    accentBg: 'bg-[#F1ECF5]',
    accentText: 'text-[#553D66]',
    accentBorder: 'border-[#D9CCE3]',
    Icon: Stethoscope,
  },
};

export function getPyramidPhase(stepNumber: number): PyramidPhaseInfo {
  if (stepNumber === 1) return PYRAMID_PHASES[1];
  if (stepNumber === 2) return PYRAMID_PHASES[2];
  if (stepNumber === 3) return PYRAMID_PHASES[3];
  return PYRAMID_PHASES[4];
}
