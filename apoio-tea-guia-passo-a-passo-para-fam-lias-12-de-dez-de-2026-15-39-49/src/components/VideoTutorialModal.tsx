import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  X,
  CheckCircle2,
  RefreshCw,
  Share2,
  Copy,
  Check,
  ListVideo,
} from 'lucide-react';
import type { SpecialistVoiceKey } from '../types';
import {
  SPECIALIST_LABELS,
  useSpeechEnergy,
  useVoicePlayer,
} from '../contexts/VoicePlayerContext';
import {
  SPECIALIST_PORTRAIT_URLS,
  SpecialistAvatar,
} from './SpecialistAvatar';
import { buildPublicAppUrl } from '../utils/shareUrl';

export type TutorialChapterId =
  | 'perfis'
  | 'guia'
  | 'atendente'
  | 'trilha'
  | 'camera'
  | 'tv'
  | 'prancha'
  | 'sos'
  | 'sus';

export interface TutorialVideoSpec {
  id: TutorialChapterId;
  shortTitle: string;
  title: string;
  subtitle: string;
  narrationText: string;
  specialistKey: SpecialistVoiceKey;
  fallbackDurationSec: number;
  accentColor: string;
  tabHint: 'perfis' | 'trilha' | 'camera' | 'tv' | 'sos';
}

export const TUTORIAL_VIDEOS: TutorialVideoSpec[] = [
  {
    id: 'perfis',
    shortTitle: '1. Cadastrar Criança',
    title: 'Como cadastrar a criança e começar do jeito certo',
    subtitle: 'Informe nome, idade, nível de suporte, fala, hiperfocos e o que incomoda nos sentidos.',
    narrationText:
      'Passo um: na aba Perfis, toque em Nova Criança. Coloque o nome, a idade, o nível de fala, os hiperfocos que ela mais gosta e os barulhos ou luzes que incomodam. Ao salvar, nossa equipe já prepara todo o acompanhamento na hora.',
    specialistKey: 'atendente',
    fallbackDurationSec: 17,
    accentColor: '#2E6F67',
    tabHint: 'perfis',
  },
  {
    id: 'guia',
    shortTitle: '2. Guia Inicial',
    title: 'Como seguir o Guia Inicial na ordem dos 4 especialistas',
    subtitle: '1º Acalmar corpo e ambiente (TO), 2º Vínculo (Psico), 3º Fala (Fono), 4º Rotina (Psiquiatria).',
    narrationText:
      'No Guia Inicial, siga sempre os quatro cartões nesta ordem exata. Primeiro a Terapeuta Ocupacional acalma o corpo e o ambiente. Depois o Psicólogo cria vínculo com os hiperfocos. Só então a Fonoaudióloga estimula a fala e o Psiquiatra orienta sono e rotina.',
    specialistKey: 'to',
    fallbackDurationSec: 19,
    accentColor: '#2E6F67',
    tabHint: 'perfis',
  },
  {
    id: 'atendente',
    shortTitle: '3. Voz e Equipe',
    title: 'Como conversar por voz ou microfone com a equipe',
    subtitle: 'Toque no microfone, fale o que está acontecendo e o doutor ideal responde na hora.',
    narrationText:
      'Quando precisar tirar uma dúvida rápida, toque em Tirar Dúvidas por Voz. Fale seu nome para ser chamado com carinho e conte o que está acontecendo no microfone. A Marina chama automaticamente o especialista certo para responder em voz natural.',
    specialistKey: 'atendente',
    fallbackDurationSec: 18,
    accentColor: '#325A7D',
    tabHint: 'perfis',
  },
  {
    id: 'trilha',
    shortTitle: '4. Trilha do Dia',
    title: 'Como usar a Trilha do Dia de 15 minutos em casa',
    subtitle: 'Escolha o objetivo de hoje, ouça cada passo pausado e use o timer de 5 minutos.',
    narrationText:
      'Na aba Trilha do Dia, escolha o objetivo que quer treinar hoje, como melhorar a fala ou reduzir crises, e diga como a criança está agora. Você recebe um roteiro curtinho de quinze minutos com áudio para pausar e um timer pronto para cada passo.',
    specialistKey: 'psico',
    fallbackDurationSec: 19,
    accentColor: '#325A7D',
    tabHint: 'trilha',
  },
  {
    id: 'camera',
    shortTitle: '5. Câmera e Fotos',
    title: 'Como gravar vídeo, tirar foto e guardar tudo no histórico',
    subtitle: 'Mostre um momento real da rotina para receber plano prático e rever seus vídeos salvos.',
    narrationText:
      'Na aba Câmera, você pode gravar um vídeo na hora, tirar uma foto do ambiente ou enviar da galeria. A equipe analisa o comportamento mostrado e explica o que fazer primeiro. Todos os vídeos e fotos ficam guardados no histórico do aplicativo.',
    specialistKey: 'fono',
    fallbackDurationSec: 18,
    accentColor: '#9B6523',
    tabHint: 'camera',
  },
  {
    id: 'tv',
    shortTitle: '6. Ligar na TV (QR)',
    title: 'Como ligar na Smart TV com QR Code e confirmar o modelo',
    subtitle: 'Abra na Smart TV, leia o QR Code com o celular sem código e confirme o modelo da TV.',
    narrationText:
      'No Modo TV, toque em Abrir Tela da TV para exibir o QR Code na televisão, ou envie o link direto para a Smart TV. Aponte a câmera do celular para o QR Code na tela da TV e confirme a marca e o modelo vinculado para controlar tudo sem precisar digitar código.',
    specialistKey: 'atendente',
    fallbackDurationSec: 20,
    accentColor: '#0F2925',
    tabHint: 'tv',
  },
  {
    id: 'prancha',
    shortTitle: '7. Prancha na TV',
    title: 'Como usar a Prancha de Voz (CAA), Agora/Depois e Timer na TV',
    subtitle: 'Toque nos botões gigantes no celular para aparecer grande e falar na hora na Smart TV.',
    narrationText:
      'Com a TV ligada ao celular, toque nos cartões grandes como Água, Comida ou Ajuda para falar e mostrar na tela da televisão. Use também o painel Agora e Depois com o timer colorido para preparar a criança antes de trocar de atividade sem choro.',
    specialistKey: 'fono',
    fallbackDurationSec: 19,
    accentColor: '#185F82',
    tabHint: 'tv',
  },
  {
    id: 'sos',
    shortTitle: '8. Botão SOS',
    title: 'Como agir nas crises com o Botão Vermelho SOS',
    subtitle: 'Guia imediato de respiração, silêncio de estímulos e acolhimento seguro durante a crise.',
    narrationText:
      'Se começar uma crise forte agora, abra a aba SOS e toque no botão vermelho grande. Primeiro reduza luzes e barulhos fortes, respire devagar seguindo a tela e fique por perto em silêncio até o corpo acalmar, sem exigir fala ou contato visual na hora do pico.',
    specialistKey: 'to',
    fallbackDurationSec: 20,
    accentColor: '#B83B3B',
    tabHint: 'sos',
  },
  {
    id: 'sus',
    shortTitle: '9. Relatório SUS',
    title: 'Como anotar ocorrências e gerar o Relatório para Médico / SUS',
    subtitle: 'Registre sono, gatilhos e o que ajudou para imprimir o resumo pronto para levar na consulta.',
    narrationText:
      'Depois que tudo acalmar, anote na aba SOS como foi o sono, a alimentação e o que ajudou a criança. Antes da consulta no posto de saúde, CAPS ou médico, toque em Gerar Relatório para imprimir ou copiar um resumo organizado com toda a evolução.',
    specialistKey: 'psiquiatra',
    fallbackDurationSec: 19,
    accentColor: '#684F7A',
    tabHint: 'sos',
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let y = startY;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth) {
      ctx.fillText(line, x, y);
      line = w;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

function drawSceneFrame(
  ctx: CanvasRenderingContext2D,
  video: TutorialVideoSpec,
  currentSec: number,
  totalSec: number,
  width = 960,
  height = 540,
  portraitImg?: HTMLImageElement | null,
  speechEnergy = 0
) {
  const safeTotal = Math.max(1, totalSec);
  const progress = Math.min(1, Math.max(0, currentSec / safeTotal));
  const pulse = 0.5 + 0.5 * Math.sin(currentSec * 3.5);
  const voicePulse = Math.max(speechEnergy, 0.25 + 0.35 * pulse);

  // Fundo principal limpo e contrastado
  ctx.fillStyle = '#0D211E';
  ctx.fillRect(0, 0, width, height);

  // Faixa de topo
  ctx.fillStyle = '#14312C';
  ctx.fillRect(0, 0, width, 64);

  ctx.fillStyle = '#F4C983';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Lohan Consulta · Vídeo da Instrução', 32, 40);

  ctx.fillStyle = '#9ED0C7';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(video.shortTitle, width - 32, 40);
  ctx.textAlign = 'left';

  // Retrato real do profissional virtual explicando este vídeo
  const cardX = 36;
  const cardY = 80;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  drawRoundedRect(ctx, cardX, cardY, 378, 76, 18);
  ctx.fill();

  const imgBoxSize = 58;
  const imgX = cardX + 10;
  const imgY = cardY + 9;

  ctx.save();
  drawRoundedRect(ctx, imgX, imgY, imgBoxSize, imgBoxSize, 14);
  ctx.clip();
  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, imgX, imgY, imgBoxSize, imgBoxSize);
  } else {
    ctx.fillStyle = '#2E6F67';
    ctx.fillRect(imgX, imgY, imgBoxSize, imgBoxSize);
  }
  ctx.restore();

  ctx.strokeStyle = voicePulse > 0.45 ? '#F4C983' : '#6EE7B7';
  ctx.lineWidth = 2.5 + voicePulse * 1.5;
  drawRoundedRect(ctx, imgX, imgY, imgBoxSize, imgBoxSize, 14);
  ctx.stroke();

  const specLabel = SPECIALIST_LABELS[video.specialistKey] || 'Marina · Atendente';
  const [specName, specRole] = specLabel.split(' · ');
  ctx.fillStyle = '#F4C983';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('PROFISSIONAL EXPLICANDO', imgX + imgBoxSize + 14, cardY + 23);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(specName, imgX + imgBoxSize + 14, cardY + 45);
  if (specRole) {
    ctx.fillStyle = '#CBE2DD';
    ctx.font = '13px sans-serif';
    ctx.fillText(specRole, imgX + imgBoxSize + 14, cardY + 64);
  }

  // Título e subtítulo à esquerda abaixo do profissional
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  const afterTitleY = drawWrappedText(ctx, video.title, 36, 188, 382, 29);

  ctx.fillStyle = '#CBE2DD';
  ctx.font = '15px sans-serif';
  drawWrappedText(ctx, video.subtitle, 36, afterTitleY + 6, 382, 22);

  // Indicador de ritmo da explicação à esquerda
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  drawRoundedRect(ctx, 36, 382, 378, 78, 16);
  ctx.fill();
  ctx.fillStyle = '#F4C983';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('Explicação em vídeo passo a passo', 54, 407);
  ctx.fillStyle = '#D2E4E0';
  ctx.font = '14px sans-serif';
  ctx.fillText(
    progress < 0.35
      ? 'Etapa 1 de 3 · Onde encontrar no app'
      : progress < 0.72
      ? 'Etapa 2 de 3 · Como fazer passo a passo'
      : 'Etapa 3 de 3 · Tudo salvo e pronto para usar',
    54,
    430
  );
  // Barra de etapa interna
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  drawRoundedRect(ctx, 54, 444, 342, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#8EE0C7';
  drawRoundedRect(ctx, 54, 444, Math.max(16, 342 * progress), 8, 4);
  ctx.fill();

  // Palco ilustrativo animado à direita
  ctx.fillStyle = '#F4F6F5';
  drawRoundedRect(ctx, 448, 86, 476, 372, 24);
  ctx.fill();

  if (video.id === 'perfis') {
    ctx.fillStyle = '#0F2925';
    drawRoundedRect(ctx, 474, 110, 424, 54, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Aba Perfis → + Nova Criança', 494, 143);

    const fields = [
      { l: 'Nome e Idade', v: 'Ex: Cesare · 5 anos' },
      { l: 'Suporte e Fala', v: 'Nível 2 · Sons e Sílabas' },
      { l: 'Hiperfocos', v: 'Dinossauros, trens e água' },
      { l: 'Gatilhos Sensoriais', v: 'Barulho alto e luz forte' },
    ];
    fields.forEach((f, i) => {
      const active = progress > i * 0.2;
      ctx.globalAlpha = active ? 1 : 0.28;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 474, 180 + i * 54, 424, 44, 12);
      ctx.fill();
      ctx.strokeStyle = active ? '#2E6F67' : '#CBD8D3';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#2E6F67';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(f.l, 492, 200 + i * 54);
      ctx.fillStyle = '#182422';
      ctx.font = '14px sans-serif';
      ctx.fillText(f.v, 492, 217 + i * 54);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = progress > 0.78 ? '#2E6F67' : '#F4C983';
    drawRoundedRect(ctx, 474, 404, 424, 38, 12);
    ctx.fill();
    ctx.fillStyle = progress > 0.78 ? '#FFFFFF' : '#182422';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('Salvar Perfil e Gerar Orientação ✓', 550, 428);
  } else if (video.id === 'guia') {
    const tiers = [
      { n: '1º', t: 'TO (Dra. Helena) · Acalmar corpo e luz/som', c: '#2E6F67' },
      { n: '2º', t: 'Psicologia (Dr. Lucas) · Vínculo com hiperfoco', c: '#325A7D' },
      { n: '3º', t: 'Fono (Dra. Luara) · Estimular fala e gestos', c: '#9B6523' },
      { n: '4º', t: 'Psiquiatria (Dr. Paulo) · Sono e rotina', c: '#684F7A' },
    ];
    tiers.forEach((tier, i) => {
      const reached = progress >= i * 0.22;
      ctx.globalAlpha = reached ? 1 : 0.25;
      ctx.fillStyle = tier.c;
      drawRoundedRect(ctx, 474, 114 + i * 74, 424, 60, 14);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`${tier.n}  ${tier.t}`, 494, 150 + i * 74);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#FDF2F2';
    drawRoundedRect(ctx, 474, 408, 424, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#9E2B2B';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('🔊 Toque em "Ouvir" em cada card e pause quando quiser', 494, 431);
  } else if (video.id === 'atendente') {
    ctx.fillStyle = '#0F2925';
    drawRoundedRect(ctx, 474, 110, 424, 168, 18);
    ctx.fill();

    // Avatar simbólico vivo
    ctx.fillStyle = '#2E6F67';
    ctx.beginPath();
    ctx.arc(544, 194, 42 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F4C983';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('M', 533, 203);

    ctx.fillStyle = '#F4C983';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Marina + Especialista Automático', 606, 154);
    ctx.fillStyle = '#CBE2DD';
    ctx.font = '14px sans-serif';
    ctx.fillText('Chama você pelo nome e responde', 606, 180);
    ctx.fillText('em voz natural brasileira!', 606, 202);

    // Ondas de voz animadas
    for (let b = 0; b < 16; b++) {
      const barH = 10 + Math.abs(Math.sin(currentSec * 6.5 + b * 0.7)) * 28;
      ctx.fillStyle = b % 2 === 0 ? '#8EE0C7' : '#F4C983';
      drawRoundedRect(ctx, 606 + b * 16, 250 - barH, 9, barH, 4);
      ctx.fill();
    }

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 474, 296, 424, 68, 14);
    ctx.fill();
    ctx.strokeStyle = '#BFD9D2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#183F3A';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('1. Diga seu nome  →  2. Fale sua dúvida no mic', 494, 336);

    ctx.fillStyle = '#B83B3B';
    drawRoundedRect(ctx, 474, 382, 424, 54, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('🎤 Falar sua dúvida (com barra de volume real)', 512, 415);
  } else if (video.id === 'trilha') {
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 474, 110, 424, 88, 16);
    ctx.fill();
    ctx.strokeStyle = '#CBD8D3';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#2E6F67';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('1. Escolha o objetivo de hoje', 494, 138);
    ctx.fillStyle = '#182422';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Melhorar a fala · Reduzir crises · Comer', 494, 172);

    const steps = ['1º TO (5 min)', '2º Psico (5 min)', '3º Fono (5 min)'];
    steps.forEach((st, i) => {
      const done = progress > 0.25 + i * 0.22;
      ctx.fillStyle = done ? '#EAF3F1' : '#FFFFFF';
      drawRoundedRect(ctx, 474, 214 + i * 52, 424, 42, 12);
      ctx.fill();
      ctx.strokeStyle = done ? '#2E6F67' : '#DCE4E1';
      ctx.stroke();
      ctx.fillStyle = '#182422';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${done ? '✓' : '○'}  ${st}  · Ouvir com pausa`, 494, 240 + i * 52);
    });

    ctx.fillStyle = '#0F2925';
    drawRoundedRect(ctx, 474, 382, 424, 56, 14);
    ctx.fill();
    ctx.fillStyle = '#F4C983';
    ctx.font = 'bold 18px sans-serif';
    const rem = Math.max(0, 300 - Math.floor(progress * 300));
    const m = Math.floor(rem / 60);
    const s = rem % 60;
    ctx.fillText(`⏱ Timer do Passo: 0${m}:${String(s).padStart(2, '0')}`, 560, 417);
  } else if (video.id === 'camera') {
    ctx.fillStyle = '#182422';
    drawRoundedRect(ctx, 474, 110, 424, 224, 18);
    ctx.fill();

    ctx.fillStyle = '#2E6F67';
    drawRoundedRect(ctx, 500, 140, 180, 164, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Vídeo / Foto', 538, 225);

    ctx.fillStyle = pulse > 0.5 ? '#B83B3B' : '#7D2626';
    ctx.beginPath();
    ctx.arc(854, 138, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SALVO NO APP', 728, 143);

    ctx.fillStyle = '#CBE2DD';
    ctx.font = '15px sans-serif';
    ctx.fillText('✓ Fica guardado no histórico', 698, 192);
    ctx.fillText('✓ Pode rever quando quiser', 698, 224);
    ctx.fillText('✓ Plano imediato dos 4 passos', 698, 256);

    const btns = ['Gravar Vídeo', 'Tirar Foto', 'Ver Histórico'];
    btns.forEach((label, i) => {
      ctx.fillStyle = i === 2 ? '#0F2925' : '#FFFFFF';
      drawRoundedRect(ctx, 474 + i * 145, 356, 134, 72, 14);
      ctx.fill();
      ctx.strokeStyle = '#BFD9D2';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = i === 2 ? '#F4C983' : '#182422';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(label, 490 + i * 145, 397);
    });
  } else if (video.id === 'tv') {
    ctx.fillStyle = '#0D211E';
    drawRoundedRect(ctx, 470, 112, 260, 184, 16);
    ctx.fill();
    ctx.strokeStyle = '#182422';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#182422';
    ctx.fillRect(574, 296, 52, 16);
    ctx.fillRect(540, 310, 120, 8);

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 488, 132, 92, 92, 10);
    ctx.fill();
    ctx.fillStyle = '#0F2925';
    ctx.fillRect(498, 142, 24, 24);
    ctx.fillRect(546, 142, 24, 24);
    ctx.fillRect(498, 190, 24, 24);
    ctx.fillRect(532, 174, 34, 34);

    ctx.fillStyle = '#E8F4FA';
    drawRoundedRect(ctx, 594, 132, 120, 92, 12);
    ctx.fill();
    ctx.fillStyle = '#185F82';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('TV Pronta', 610, 184);

    ctx.fillStyle = '#8EE0C7';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Sem código! Leia o QR', 488, 268);

    ctx.fillStyle = '#182422';
    drawRoundedRect(ctx, 756, 116, 142, 248, 20);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 764, 130, 126, 220, 14);
    ctx.fill();

    ctx.fillStyle = '#0F2925';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Modelo da TV:', 774, 158);
    ctx.fillStyle = '#2E6F67';
    ctx.fillText('Samsung / LG / TCL', 774, 178);

    ctx.fillStyle = progress > 0.5 ? '#2E6F67' : '#F4C983';
    drawRoundedRect(ctx, 772, 208, 110, 44, 10);
    ctx.fill();
    ctx.fillStyle = progress > 0.5 ? '#FFFFFF' : '#182422';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Confirmar TV ✓', 782, 234);

    ctx.fillStyle = '#EAF3F1';
    drawRoundedRect(ctx, 474, 356, 264, 72, 14);
    ctx.fill();
    ctx.fillStyle = '#183F3A';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('1. Abra na TV → 2. Leia o QR', 488, 386);
    ctx.font = '13px sans-serif';
    ctx.fillText('3. Confirme o modelo vinculado', 488, 408);
  } else if (video.id === 'prancha') {
    const cards = [
      { t: 'Água', bg: '#E8F4FA', fg: '#185F82' },
      { t: 'Comida', bg: '#FDF3E3', fg: '#8C5611' },
      { t: 'Banheiro', bg: '#EAF3F1', fg: '#1E5C54' },
      { t: 'Ajuda', bg: '#FFF0E6', fg: '#9A4716' },
    ];
    const activeIdx = Math.floor(progress * 4) % 4;
    cards.forEach((c, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 474 + col * 218;
      const y = 112 + row * 106;
      ctx.fillStyle = c.bg;
      drawRoundedRect(ctx, x, y, 204, 92, 16);
      ctx.fill();
      ctx.strokeStyle = activeIdx === i ? '#0F2925' : '#CBD8D3';
      ctx.lineWidth = activeIdx === i ? 4 : 2;
      ctx.stroke();
      ctx.fillStyle = c.fg;
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`${c.t} 🔊`, x + 52, y + 54);
    });

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 474, 332, 424, 102, 16);
    ctx.fill();
    ctx.strokeStyle = '#2E6F67';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#2E6F67';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('ROTINA VISUAL NA TV', 494, 360);
    ctx.fillStyle = '#182422';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('AGORA: Brincar  →  DEPOIS: Banho', 494, 394);
    ctx.fillStyle = '#4B5D59';
    ctx.font = '13px sans-serif';
    ctx.fillText('Toque no celular para aparecer grande e falar na TV', 494, 418);
  } else if (video.id === 'sos') {
    ctx.fillStyle = '#B83B3B';
    drawRoundedRect(ctx, 474, 110, 424, 72, 16);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('🚨 SOS CRISE AGORA — Passo a Passo', 498, 152);

    ctx.fillStyle = '#FDF6F6';
    drawRoundedRect(ctx, 474, 196, 424, 72, 14);
    ctx.fill();
    ctx.strokeStyle = '#E6B2B2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#9C2F2F';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(
      pulse > 0.5 ? '🌬️ Respire devagar: Inspirar (4s)' : '🌬️ Respire devagar: Soltar (4s)',
      498,
      238
    );

    const sosSteps = [
      '1º Apague luz forte e desligue barulhos',
      '2º Fique perto sem gritar ou segurar à força',
      '3º Só peça fala quando o choro diminuir',
    ];
    sosSteps.forEach((st, i) => {
      const show = progress > i * 0.25;
      ctx.globalAlpha = show ? 1 : 0.28;
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 474, 282 + i * 50, 424, 40, 10);
      ctx.fill();
      ctx.strokeStyle = '#DCE4E1';
      ctx.stroke();
      ctx.fillStyle = '#182422';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(st, 494, 307 + i * 50);
    });
    ctx.globalAlpha = 1;
  } else {
    // 'sus'
    ctx.fillStyle = '#0F2925';
    drawRoundedRect(ctx, 474, 110, 424, 64, 14);
    ctx.fill();
    ctx.fillStyle = '#F4C983';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Caderneta + Relatório Médico / SUS', 494, 148);

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, 474, 190, 424, 174, 16);
    ctx.fill();
    ctx.strokeStyle = '#BFD9D2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#182422';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Resumo Pronto da Criança:', 494, 224);
    ctx.fillStyle = '#394A47';
    ctx.font = '14px sans-serif';
    ctx.fillText('✓ Gatilhos e o que ajudou a acalmar', 494, 258);
    ctx.fillText('✓ Como foi o sono e a alimentação', 494, 288);
    ctx.fillText('✓ Perguntas prontas para levar ao médico', 494, 318);
    ctx.fillText('🔊 Pode ouvir tudo lido em voz calma', 494, 348);

    ctx.fillStyle = '#2E6F67';
    drawRoundedRect(ctx, 474, 382, 206, 54, 14);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('Gerar Relatório', 518, 414);

    ctx.fillStyle = '#182422';
    drawRoundedRect(ctx, 692, 382, 206, 54, 14);
    ctx.fill();
    ctx.fillStyle = '#F4C983';
    ctx.fillText('🖨️ Imprimir / PDF', 726, 414);
  }

  // Barra inferior dentro do vídeo
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.fillRect(0, height - 62, width, 62);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(32, height - 48, width - 64, 6);
  ctx.fillStyle = '#F4C983';
  ctx.fillRect(32, height - 48, (width - 64) * progress, 6);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(video.subtitle.slice(0, 92), 32, height - 18);
}

interface VideoTutorialModalProps {
  open: boolean;
  initialChapter?: TutorialChapterId;
  onClose: () => void;
}

export const VideoTutorialModal: React.FC<VideoTutorialModalProps> = ({
  open,
  initialChapter = 'perfis',
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedVideoId, setSelectedVideoId] = useState<TutorialChapterId>(initialChapter);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentSec, setCurrentSec] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [playAllInSequence, setPlayAllInSequence] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [copiedVideoLink, setCopiedVideoLink] = useState(false);

  const currentSecRef = useRef<number>(0);
  const startedAudioKeyRef = useRef<string | null>(null);
  const audioActuallyStartedRef = useRef<boolean>(false);
  const portraitCacheRef = useRef<Partial<Record<SpecialistVoiceKey, HTMLImageElement>>>({});
  const [, setPortraitReadyTick] = useState(0);

  const {
    activeId: voiceActiveId,
    status: voiceStatus,
    currentTime: voiceCurrentTime,
    duration: voiceDuration,
    errorMessage: voiceErrorMessage,
    playExplanation,
    togglePauseResume,
    stop: stopVoice,
  } = useVoicePlayer();

  const currentVideo =
    TUTORIAL_VIDEOS.find((v) => v.id === selectedVideoId) || TUTORIAL_VIDEOS[0];
  const expectedAudioId = `tutorial_video_${currentVideo.id}`;
  const isThisVoiceActive = voiceActiveId === expectedAudioId;
  const speechEnergy = useSpeechEnergy(
    open && isPlaying && soundEnabled && isThisVoiceActive && voiceStatus === 'playing'
  );

  const totalDurationSec =
    soundEnabled && isThisVoiceActive && voiceDuration > 1
      ? voiceDuration + 0.15
      : currentVideo.fallbackDurationSec;

  // Pré-carrega os retratos reais dos profissionais para desenhar no vídeo
  useEffect(() => {
    if (!open) return;
    (Object.keys(SPECIALIST_PORTRAIT_URLS) as SpecialistVoiceKey[]).forEach((key) => {
      if (portraitCacheRef.current[key]) return;
      const img = new Image();
      img.onload = () => setPortraitReadyTick((t) => t + 1);
      img.src = SPECIALIST_PORTRAIT_URLS[key];
      portraitCacheRef.current[key] = img;
    });
  }, [open]);

  // Ao abrir ou trocar o capítulo inicial externamente, seleciona o vídeo correspondente
  useEffect(() => {
    if (!open) {
      startedAudioKeyRef.current = null;
      audioActuallyStartedRef.current = false;
      stopVoice();
      setIsPlaying(false);
      setExportNotice(null);
      return;
    }
    setSelectedVideoId(initialChapter);
    currentSecRef.current = 0;
    setCurrentSec(0);
    startedAudioKeyRef.current = null;
    audioActuallyStartedRef.current = false;
    setIsPlaying(true);
  }, [open, initialChapter, stopVoice]);

  // Desenha o quadro atual no canvas com a imagem do profissional virtual
  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const portraitImg = portraitCacheRef.current[currentVideo.specialistKey] || null;
    drawSceneFrame(
      ctx,
      currentVideo,
      currentSec,
      totalDurationSec,
      960,
      540,
      portraitImg,
      speechEnergy
    );
  }, [open, currentVideo, currentSec, totalDurationSec, speechEnergy]);

  // Dispara a narração completa pré-gravada (/tutorial-audio/{id}.wav -> instantâneo e sem cortes!)
  useEffect(() => {
    if (!open || !isPlaying || !soundEnabled || isExporting) return;
    if (startedAudioKeyRef.current === expectedAudioId) return;

    startedAudioKeyRef.current = expectedAudioId;
    audioActuallyStartedRef.current = false;
    void playExplanation({
      id: expectedAudioId,
      text: currentVideo.narrationText,
      specialistKey: currentVideo.specialistKey,
      label: `Vídeo · ${currentVideo.shortTitle}`,
      audioUrl: `/tutorial-audio/${currentVideo.id}.wav`,
    });
  }, [
    open,
    isPlaying,
    soundEnabled,
    isExporting,
    expectedAudioId,
    currentVideo,
    playExplanation,
  ]);

  // Marca quando a voz realmente começou a tocar e detecta quando terminou por completo
  useEffect(() => {
    if (!open || !isPlaying || !soundEnabled) return;

    if (isThisVoiceActive && voiceStatus === 'playing') {
      audioActuallyStartedRef.current = true;
    }

    // Se o navegador bloqueou autoplay ao abrir link direto, mostra o botão Play para iniciar com 1 toque
    if (
      isThisVoiceActive &&
      voiceStatus === 'idle' &&
      !audioActuallyStartedRef.current &&
      voiceErrorMessage
    ) {
      startedAudioKeyRef.current = null;
      setIsPlaying(false);
      return;
    }

    // Só finaliza o vídeo com som depois que a voz realmente terminou por inteiro!
    if (
      audioActuallyStartedRef.current &&
      (!isThisVoiceActive || voiceStatus === 'idle')
    ) {
      audioActuallyStartedRef.current = false;
      if (playAllInSequence) {
        const idx = TUTORIAL_VIDEOS.findIndex((v) => v.id === currentVideo.id);
        const nextVideo = TUTORIAL_VIDEOS[idx + 1];
        if (nextVideo) {
          startedAudioKeyRef.current = null;
          currentSecRef.current = 0;
          setCurrentSec(0);
          setSelectedVideoId(nextVideo.id);
          return;
        }
      }
      currentSecRef.current = totalDurationSec;
      setCurrentSec(totalDurationSec);
      setIsPlaying(false);
    }
  }, [
    open,
    isPlaying,
    soundEnabled,
    isThisVoiceActive,
    voiceStatus,
    voiceErrorMessage,
    playAllInSequence,
    currentVideo.id,
    totalDurationSec,
  ]);

  // Loop de animação sincronizado ao áudio real (nunca termina antes da fala!)
  useEffect(() => {
    if (!open || !isPlaying || isExporting) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      if (soundEnabled) {
        if (isThisVoiceActive && voiceStatus === 'loading') {
          // Enquanto o áudio está carregando, não consome tempo do vídeo
          rafId = window.requestAnimationFrame(tick);
          return;
        }
        if (isThisVoiceActive && voiceStatus === 'paused') {
          rafId = window.requestAnimationFrame(tick);
          return;
        }
        if (isThisVoiceActive && voiceStatus === 'playing') {
          // Sincroniza exatamente com o tempo real do áudio + interpolação suave a 60fps
          const target = Math.min(totalDurationSec, voiceCurrentTime + dt);
          const next =
            Math.abs(target - currentSecRef.current) > 0.6
              ? voiceCurrentTime
              : Math.min(totalDurationSec, currentSecRef.current + dt);
          currentSecRef.current = next;
          setCurrentSec(next);
          rafId = window.requestAnimationFrame(tick);
          return;
        }
        if (voiceStatus !== 'error' && !audioActuallyStartedRef.current) {
          // Aguardando início do áudio sem correr na frente
          rafId = window.requestAnimationFrame(tick);
          return;
        }
      }

      // Modo mudo (ou fallback caso áudio falhe offline)
      const next = currentSecRef.current + dt;
      if (next >= totalDurationSec) {
        if (playAllInSequence) {
          const idx = TUTORIAL_VIDEOS.findIndex((v) => v.id === currentVideo.id);
          const nextVideo = TUTORIAL_VIDEOS[idx + 1];
          if (nextVideo) {
            startedAudioKeyRef.current = null;
            audioActuallyStartedRef.current = false;
            currentSecRef.current = 0;
            setCurrentSec(0);
            setSelectedVideoId(nextVideo.id);
            return;
          }
        }
        currentSecRef.current = totalDurationSec;
        setCurrentSec(totalDurationSec);
        setIsPlaying(false);
        return;
      }
      currentSecRef.current = next;
      setCurrentSec(next);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    open,
    isPlaying,
    isExporting,
    soundEnabled,
    isThisVoiceActive,
    voiceStatus,
    voiceCurrentTime,
    totalDurationSec,
    playAllInSequence,
    currentVideo.id,
  ]);

  const selectVideo = useCallback(
    (id: TutorialChapterId) => {
      stopVoice();
      startedAudioKeyRef.current = null;
      audioActuallyStartedRef.current = false;
      currentSecRef.current = 0;
      setCurrentSec(0);
      setSelectedVideoId(id);
      setIsPlaying(true);
    },
    [stopVoice]
  );

  const togglePlayPause = () => {
    if (isPlaying) {
      setIsPlaying(false);
      if (
        soundEnabled &&
        isThisVoiceActive &&
        (voiceStatus === 'playing' || voiceStatus === 'loading')
      ) {
        if (voiceStatus === 'playing') {
          togglePauseResume();
        } else {
          stopVoice();
          startedAudioKeyRef.current = null;
        }
      }
      return;
    }

    // Se já terminou, reinicia do 0:00
    if (currentSecRef.current >= totalDurationSec - 0.5) {
      currentSecRef.current = 0;
      setCurrentSec(0);
      startedAudioKeyRef.current = null;
      audioActuallyStartedRef.current = false;
      setIsPlaying(true);
      return;
    }

    // Retoma do ponto pausado se o áudio já estava carregado em pausa
    if (soundEnabled && isThisVoiceActive && voiceStatus === 'paused') {
      togglePauseResume();
      setIsPlaying(true);
      return;
    }

    startedAudioKeyRef.current = null;
    audioActuallyStartedRef.current = false;
    setIsPlaying(true);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (!next) {
      stopVoice();
      startedAudioKeyRef.current = null;
      audioActuallyStartedRef.current = false;
    } else {
      startedAudioKeyRef.current = null;
      audioActuallyStartedRef.current = false;
    }
  };

  const shareCurrentVideoUrl = buildPublicAppUrl({
    tab: currentVideo.tabHint,
    video: currentVideo.id,
  });

  const handleCopyVideoLink = async () => {
    try {
      await navigator.clipboard.writeText(shareCurrentVideoUrl);
      setCopiedVideoLink(true);
      setExportNotice(
        'Link público deste vídeo copiado! Qualquer pessoa com quem você compartilhar consegue abrir direto.'
      );
      window.setTimeout(() => setCopiedVideoLink(false), 2500);
    } catch {
      setExportNotice(`Link deste vídeo: ${shareCurrentVideoUrl}`);
    }
  };

  const handleShareVideo = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Lohan Consulta · ${currentVideo.title}`,
          text: `Veja este vídeo curto explicando passo a passo: ${currentVideo.title}`,
          url: shareCurrentVideoUrl,
        });
        return;
      } catch {
        // Fallback para copiar
      }
    }
    await handleCopyVideoLink();
  };

  const handleDownloadVideo = async () => {
    setExportNotice(null);
    const canvas = canvasRef.current as
      | (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream })
      | null;
    if (
      !canvas ||
      typeof canvas.captureStream !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setExportNotice(
        'Este aparelho não permite exportar arquivo de vídeo pelo navegador, mas você pode assistir aqui ou compartilhar o link acima.'
      );
      return;
    }

    setIsExporting(true);
    setExportProgress(0);
    setIsPlaying(false);
    stopVoice();

    let audioCtx: AudioContext | null = null;
    let sourceNode: AudioBufferSourceNode | null = null;

    try {
      const offscreen = document.createElement('canvas') as HTMLCanvasElement & {
        captureStream?: (fps?: number) => MediaStream;
      };
      offscreen.width = 960;
      offscreen.height = 540;
      const ctx = offscreen.getContext('2d');
      if (!ctx || !offscreen.captureStream) {
        throw new Error('Canvas indisponível');
      }

      // Carrega o áudio completo pré-gravado deste vídeo em milissegundos (com fallback para API)
      let decodedAudio: AudioBuffer | null = null;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          audioCtx = new Ctx();
          const staticRes = await fetch(`/tutorial-audio/${currentVideo.id}.wav`);
          if (staticRes.ok) {
            const wavBuf = await staticRes.arrayBuffer();
            decodedAudio = await audioCtx.decodeAudioData(wavBuf);
          } else {
            const ttsRes = await fetch('/api/ai/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: currentVideo.narrationText,
                specialist: currentVideo.specialistKey,
              }),
            });
            if (ttsRes.ok) {
              const ttsData = (await ttsRes.json()) as { audioBase64?: string };
              if (ttsData.audioBase64) {
                const binary = atob(ttsData.audioBase64);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) {
                  bytes[i] = binary.charCodeAt(i);
                }
                decodedAudio = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
              }
            }
          }
        }
      } catch {
        // Continua sem faixa de áudio se offline
      }

      const exportSec = decodedAudio
        ? decodedAudio.duration + 0.5
        : currentVideo.fallbackDurationSec;
      const totalRealMs = exportSec * 1000;

      const videoStream = offscreen.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      if (decodedAudio && audioCtx) {
        const dest = audioCtx.createMediaStreamDestination();
        sourceNode = audioCtx.createBufferSource();
        sourceNode.buffer = decodedAudio;
        sourceNode.connect(dest);
        tracks.push(...dest.stream.getAudioTracks());
      }

      const combinedStream = new MediaStream(tracks);
      const preferredMimes = decodedAudio
        ? [
            'video/webm;codecs=vp8,opus',
            'video/webm;codecs=vp9,opus',
            'video/webm',
          ]
        : ['video/webm;codecs=vp9', 'video/webm'];
      const mimeType =
        preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || '';

      const recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType })
        : new MediaRecorder(combinedStream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const exportDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
        };
      });

      recorder.start();
      if (sourceNode) {
        sourceNode.start(0);
      }

      const portraitImg = portraitCacheRef.current[currentVideo.specialistKey] || null;
      const startTs = performance.now();
      await new Promise<void>((resolve) => {
        const renderLoop = (now: number) => {
          const elapsed = now - startTs;
          const pct = Math.min(1, elapsed / totalRealMs);
          setExportProgress(Math.round(pct * 100));
          drawSceneFrame(
            ctx,
            currentVideo,
            pct * exportSec,
            exportSec,
            960,
            540,
            portraitImg,
            0.5
          );
          if (pct >= 1) {
            resolve();
            return;
          }
          window.requestAnimationFrame(renderLoop);
        };
        window.requestAnimationFrame(renderLoop);
      });

      recorder.stop();
      const videoBlob = await exportDone;
      const url = URL.createObjectURL(videoBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `apoio-tea-${currentVideo.id}.webm`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setExportNotice(
        decodedAudio
          ? 'Vídeo completo com voz baixado no seu aparelho!'
          : 'Vídeo explicativo baixado no seu aparelho!'
      );
    } catch {
      setExportNotice(
        'Não foi possível gravar o arquivo de vídeo neste navegador. Assista normalmente pelo player acima ou compartilhe o link.'
      );
    } finally {
      if (sourceNode) {
        try {
          sourceNode.stop();
        } catch {
          // Ignore
        }
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  if (!open) return null;

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  const isLoadingNarration =
    isPlaying && soundEnabled && isThisVoiceActive && voiceStatus === 'loading';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl bg-[#F4F6F5] border border-[#DCE4E1] shadow-2xl overflow-hidden my-auto">
        {/* Cabeçalho com o retrato vivo do profissional */}
        <div className="bg-[#0F2925] text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SpecialistAvatar
              specialistKey={currentVideo.specialistKey}
              size="sm"
              audioId={expectedAudioId}
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#F4C983]">
                Vídeo Explicativo Individual · {currentVideo.shortTitle}
              </div>
              <h2 className="text-base sm:text-xl font-bold truncate">
                {currentVideo.title}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleShareVideo()}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] text-[#182422] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">Compartilhar Vídeo</span>
              <span className="sm:hidden">Enviar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar vídeo explicativo"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tela do Vídeo 16:9 */}
        <div className="bg-[#081614] p-2 sm:p-4">
          <div className="relative rounded-2xl overflow-hidden aspect-video bg-[#0D211E] border border-white/10">
            <canvas
              ref={canvasRef}
              width={960}
              height={540}
              onClick={togglePlayPause}
              className="w-full h-full block cursor-pointer"
            />

            {isLoadingNarration && (
              <div className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-black/75 text-[#F4C983] text-xs font-bold flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Carregando voz completa...</span>
              </div>
            )}

            {!isPlaying && !isExporting && (
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label="Reproduzir vídeo explicativo"
                className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/20 transition-colors cursor-pointer"
              >
                <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#F4C983] text-[#182422] flex items-center justify-center shadow-2xl">
                  <Play className="w-8 h-8 fill-current ml-1" />
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Controles do Player */}
        <div className="p-4 sm:p-6 space-y-4 bg-white">
          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={totalDurationSec}
              step={0.1}
              value={Math.min(currentSec, totalDurationSec)}
              onChange={(e) => {
                const val = Number(e.target.value);
                currentSecRef.current = val;
                setCurrentSec(val);
              }}
              aria-label="Progresso do vídeo explicativo"
              className="w-full accent-[#2E6F67] cursor-pointer"
            />
            <div className="flex items-center justify-between text-xs font-mono-num text-[#4B5D59]">
              <span>{formatTime(currentSec)}</span>
              <span className="font-sans font-bold text-[#182422] truncate px-2">
                {currentVideo.shortTitle}
              </span>
              <span>{formatTime(totalDurationSec)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePlayPause}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F2925] hover:bg-[#193E38] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {currentSec >= totalDurationSec - 0.5
                        ? 'Assistir de Novo'
                        : 'Continuar'}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectVideo(currentVideo.id)}
                className="min-h-[44px] px-4 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Recomeçar</span>
              </button>

              <button
                type="button"
                onClick={toggleSound}
                className={`min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#EAF3F1] text-[#183F3A] border border-[#BFD9D2]'
                    : 'bg-[#F4F6F5] text-[#4B5D59] border border-[#DCE4E1]'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#2E6F67]" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                <span>{soundEnabled ? 'Voz Ligada' : 'Sem Som'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPlayAllInSequence((v) => !v)}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  playAllInSequence
                    ? 'bg-[#0F2925] text-white'
                    : 'bg-[#F4F6F5] text-[#4B5D59] border border-[#DCE4E1]'
                }`}
              >
                <ListVideo className="w-4 h-4" />
                <span>
                  {playAllInSequence ? 'Sequência: Ligada' : 'Só esta instrução'}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyVideoLink()}
                className="min-h-[44px] px-4 rounded-xl border border-[#CBD8D3] bg-white hover:bg-[#F4F6F5] text-[#182422] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {copiedVideoLink ? (
                  <Check className="w-4 h-4 text-[#2E6F67]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#2E6F67]" />
                )}
                <span>{copiedVideoLink ? 'Link Copiado!' : 'Copiar Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadVideo()}
                disabled={isExporting}
                className="min-h-[44px] px-4 rounded-xl bg-[#F4C983] hover:bg-[#ECC074] disabled:opacity-60 text-[#182422] text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span className="font-mono-num">
                      Gravando vídeo ({exportProgress}%)...
                    </span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Baixar Vídeo (.webm)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {exportNotice && (
            <div className="p-3 rounded-xl bg-[#EAF3F1] border border-[#BFD9D2] text-xs sm:text-sm text-[#183F3A] font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2E6F67] shrink-0" />
              <span>{exportNotice}</span>
            </div>
          )}

          {/* Lista de vídeos individuais por instrução */}
          <div className="pt-3 border-t border-[#E6ECE9] space-y-2">
            <div className="text-xs font-bold text-[#4B5D59]">
              Cada instrução tem seu próprio vídeo — toque para assistir:
            </div>
            <div className="flex flex-wrap gap-2">
              {TUTORIAL_VIDEOS.map((vid) => {
                const active = vid.id === currentVideo.id;
                return (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => selectVideo(vid.id)}
                    className={`min-h-[42px] px-3.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2E6F67] border-[#2E6F67] text-white'
                        : 'bg-[#F4F6F5] border-[#DCE4E1] text-[#182422] hover:bg-[#EAF3F1]'
                    }`}
                  >
                    {vid.shortTitle}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
