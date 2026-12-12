import type { ChildProfile, SpecialistVoiceKey } from '../types';

export interface SpecialistInfo {
  key: SpecialistVoiceKey;
  humanName: string;
  label: string;
  area: string;
  shortTitle: string;
  whenCalled: string;
}

export const SPECIALIST_CATALOG: Record<SpecialistVoiceKey, SpecialistInfo> = {
  atendente: {
    key: 'atendente',
    humanName: 'Marina',
    label: 'Marina · Atendente Acolhedora',
    area: 'Triagem e Acolhimento',
    shortTitle: 'Marina',
    whenCalled: 'Recebe você pelo nome, entende o momento e chama o doutor certo.',
  },
  to: {
    key: 'to',
    humanName: 'Dra. Helena',
    label: 'Dra. Helena · Terapeuta Ocupacional',
    area: 'Sensorial e Rotina',
    shortTitle: 'Dra. Helena',
    whenCalled: 'Quando há agitação, sensibilidade a barulhos, luzes, texturas ou mudança de rotina.',
  },
  psico: {
    key: 'psico',
    humanName: 'Dr. Lucas',
    label: 'Dr. Lucas · Psicólogo ABA',
    area: 'Comportamento e Vínculo',
    shortTitle: 'Dr. Lucas',
    whenCalled: 'Em crises de choro/birra, isolamento, fuga de tarefas ou para criar vínculo.',
  },
  fono: {
    key: 'fono',
    humanName: 'Dra. Luara Silva',
    label: 'Dra. Luara Silva · Fonoaudióloga',
    area: 'Fala e Comunicação',
    shortTitle: 'Dra. Luara',
    whenCalled: 'Quando a criança ainda não fala, usa sílabas, ecolalia ou precisa de prancha (CAA).',
  },
  psiquiatra: {
    key: 'psiquiatra',
    humanName: 'Dr. Paulo',
    label: 'Dr. Paulo · Psiquiatra Infantil',
    area: 'Sono, Saúde e Remédios',
    shortTitle: 'Dr. Paulo',
    whenCalled: 'Para sono agitado, humor intenso, crises graves ou dúvidas médicas e laudos.',
  },
  pedagoga: {
    key: 'pedagoga',
    humanName: 'Profa. Clara',
    label: 'Profa. Clara · Psicopedagoga',
    area: 'Escola e Aprendizado',
    shortTitle: 'Profa. Clara',
    whenCalled: 'Para adaptação de tarefas, leitura, escrita e rotina na escola.',
  },
  nutri: {
    key: 'nutri',
    humanName: 'Dra. Camila Silva',
    label: 'Dra. Camila Silva · Nutricionista',
    area: 'Seletividade Alimentar',
    shortTitle: 'Dra. Camila',
    whenCalled: 'Quando a criança recusa comidas, texturas, cheiros ou tem intestino preso.',
  },
};

export interface SpecialistRecommendation {
  specialistKey: SpecialistVoiceKey;
  label: string;
  area: string;
  reason: string;
  matchedBehavior: string;
}

export function getRecommendedSpecialistForProfile(
  profile: ChildProfile
): SpecialistRecommendation {
  const joinedText = [
    ...(profile.behaviors || []),
    profile.behaviorNotes || '',
    profile.sensoryTriggers || '',
    profile.diagnosesAndMeds || '',
  ]
    .join(' ')
    .toLowerCase();

  // Ordem da Pirâmide Clínica: 1º Sensorial/TO -> Nutricionista se foco alimentar -> Psico -> Fono -> Pedagoga -> Psiquiatra
  if (
    joinedText.includes('barulho') ||
    joinedText.includes('agitação') ||
    joinedText.includes('agitacao') ||
    joinedText.includes('luz') ||
    joinedText.includes('etiqueta') ||
    joinedText.includes('rotina') ||
    joinedText.includes('sensorial') ||
    joinedText.includes('tapa os ouvidos')
  ) {
    return {
      specialistKey: 'to',
      label: SPECIALIST_CATALOG.to.label,
      area: SPECIALIST_CATALOG.to.area,
      matchedBehavior: 'Sensibilidade sensorial, agitação ou mudança de rotina',
      reason: `Pelo comportamento atual de ${profile.name}, o primeiro passo é acalmar o corpo e organizar o ambiente com a Terapeuta Ocupacional antes de qualquer outra exigência.`,
    };
  }

  if (
    joinedText.includes('seletividade alimentar') ||
    joinedText.includes('comer') ||
    joinedText.includes('aliment') ||
    joinedText.includes('pastoso') ||
    joinedText.includes('recusa comida')
  ) {
    return {
      specialistKey: 'nutri',
      label: SPECIALIST_CATALOG.nutri.label,
      area: SPECIALIST_CATALOG.nutri.area,
      matchedBehavior: 'Seletividade ou recusa alimentar',
      reason: `${profile.name} apresenta sinais de seletividade alimentar. Nossa Nutricionista entra para ajudar na aceitação gradual dos alimentos sem brigas à mesa.`,
    };
  }

  if (
    joinedText.includes('crise') ||
    joinedText.includes('birra') ||
    joinedText.includes('choro') ||
    joinedText.includes('fuga') ||
    joinedText.includes('contato visual') ||
    joinedText.includes('isolamento') ||
    joinedText.includes('estereotipia') ||
    joinedText.includes('joga objetos')
  ) {
    return {
      specialistKey: 'psico',
      label: SPECIALIST_CATALOG.psico.label,
      area: SPECIALIST_CATALOG.psico.area,
      matchedBehavior: 'Crises, frustração, fuga de demandas ou pouco contato visual',
      reason: `Para lidar com crises, frustrações ou isolamento de ${profile.name}, o Psicólogo ABA entra usando os hiperfocos como ponte de vínculo e calma.`,
    };
  }

  if (
    joinedText.includes('sono') ||
    joinedText.includes('dorme') ||
    joinedText.includes('remédio') ||
    joinedText.includes('remedio') ||
    joinedText.includes('medicação') ||
    joinedText.includes('medicacao') ||
    joinedText.includes('autoagress')
  ) {
    return {
      specialistKey: 'psiquiatra',
      label: SPECIALIST_CATALOG.psiquiatra.label,
      area: SPECIALIST_CATALOG.psiquiatra.area,
      matchedBehavior: 'Sono, humor ou acompanhamento clínico/medicação',
      reason: `Para cuidar do sono, humor e acompanhar questões médicas ou medicações de ${profile.name}, o Psiquiatra Infantil entra com orientações claras.`,
    };
  }

  if (
    joinedText.includes('escola') ||
    joinedText.includes('tarefa') ||
    joinedText.includes('alfabet') ||
    joinedText.includes('professora')
  ) {
    return {
      specialistKey: 'pedagoga',
      label: SPECIALIST_CATALOG.pedagoga.label,
      area: SPECIALIST_CATALOG.pedagoga.area,
      matchedBehavior: 'Atividades escolares e aprendizado',
      reason: `Para adaptar as tarefas e ajudar ${profile.name} a aprender no ritmo dele, a Psicopedagoga assume o atendimento.`,
    };
  }

  if (
    profile.speechLevel === 'Não-verbal' ||
    profile.speechLevel === 'Sons/Sílabas' ||
    profile.speechLevel === 'Ecolalia'
  ) {
    return {
      specialistKey: 'fono',
      label: SPECIALIST_CATALOG.fono.label,
      area: SPECIALIST_CATALOG.fono.area,
      matchedBehavior: `Nível de fala atual: ${profile.speechLevel}`,
      reason: `Como ${profile.name} está na fase de ${profile.speechLevel}, a Fonoaudióloga é essencial agora para transformar gestos, sons e prancha visual em comunicação feliz.`,
    };
  }

  return {
    specialistKey: 'to',
    label: SPECIALIST_CATALOG.to.label,
    area: SPECIALIST_CATALOG.to.area,
    matchedBehavior: 'Base sensorial e rotina estruturada',
    reason: `Seguindo a pirâmide do neurodesenvolvimento, a Terapeuta Ocupacional começa preparando o ambiente e a rotina de ${profile.name}.`,
  };
}
