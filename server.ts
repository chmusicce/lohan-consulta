import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';
import { GoogleGenAI, Modality, ThinkingLevel, Type } from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';
import { renderCompatTVAppHtml } from './server-tv-app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '50mb' }));

app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'apoio-tea', ts: Date.now() });
});

const FAST_TEXT_MODEL = 'gemini-3.5-flash-lite';
const MULTIMODAL_MODEL = 'gemini-4-hydrogen';

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// speechMetadata and speechConfig require v1beta on SDK 3.x
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const SPECIALIST_VOICE_PROFILES: Record<
  string,
  {
    voiceName: string;
    style: string;
    label: string;
    humanName: string;
    roleDescription: string;
  }
> = {
  atendente: {
    voiceName: 'pt-br-csagent-1',
    style: 'Warm, gentle, natural Brazilian Portuguese female voice.',
    label: 'Marina · Atendente Acolhedora',
    humanName: 'Marina',
    roleDescription:
      'Marina, atendente acolhedora e coordenadora de triagem que recebe a família pelo nome e chama a equipe (Dra. Helena, Dr. Lucas, Dra. Luara Silva, Dr. Paulo, Profa. Clara e Dra. Camila Silva).',
  },
  to: {
    voiceName: 'pt-br-assistant-10',
    style: 'Approachable, calm, soothing Brazilian Portuguese female voice.',
    label: 'Dra. Helena · Terapeuta Ocupacional',
    humanName: 'Dra. Helena',
    roleDescription:
      'Dra. Helena, Terapeuta Ocupacional especialista em regulação sensorial, ambiente, texturas, barulhos, rotina visual e autonomia no dia a dia.',
  },
  psico: {
    voiceName: 'pt-br-advisor-10',
    style: 'Comforting, patient, warm Brazilian Portuguese male voice.',
    label: 'Dr. Lucas · Psicólogo ABA',
    humanName: 'Dr. Lucas',
    roleDescription:
      'Dr. Lucas, Psicólogo especialista em análise do comportamento (ABA), vínculo afetivo, contato visual, manejo de birras/crises e uso dos hiperfocos.',
  },
  fono: {
    voiceName: 'pt-br-advisor-7',
    style: 'Clear, gentle, warm Brazilian Portuguese female voice.',
    label: 'Dra. Luara Silva · Fonoaudióloga',
    humanName: 'Dra. Luara Silva',
    roleDescription:
      'Dra. Luara Silva, Fonoaudióloga especialista em fala, intenção comunicativa, ecolalia, gestos, comunicação alternativa (CAA/PECS) e mastigação/deglutição.',
  },
  psiquiatra: {
    voiceName: 'pt-br-assistant-11',
    style: 'Deep, calm, unhurried, reassuring Brazilian Portuguese male voice.',
    label: 'Dr. Paulo · Psiquiatra Infantil',
    humanName: 'Dr. Paulo',
    roleDescription:
      'Dr. Paulo, Psiquiatra Infantil e Neuropediatra que orienta sobre sono, humor, crises intensas, medicações, sinais físicos e consultas no SUS ou particular.',
  },
  pedagoga: {
    voiceName: 'pt-br-assistant-6',
    style: 'Warm, encouraging, patient Brazilian Portuguese female voice.',
    label: 'Profa. Clara · Psicopedagoga',
    humanName: 'Profa. Clara',
    roleDescription:
      'Profa. Clara, Psicopedagoga especialista em inclusão escolar, adaptação de atividades, alfabetização lúdica e parceria com a escola.',
  },
  nutri: {
    voiceName: 'pt-br-advisor-12',
    style: 'Warm, calm, clear Brazilian Portuguese female voice.',
    label: 'Dra. Camila Silva · Nutricionista',
    humanName: 'Dra. Camila Silva',
    roleDescription:
      'Dra. Camila Silva, Nutricionista especialista em seletividade alimentar no autismo, introdução gradual de texturas e saúde intestinal.',
  },
};

const CLINICAL_SYSTEM_INSTRUCTION = `Você é uma junta multidisciplinar acolhedora de 4 especialistas em Transtorno do Espectro Autista (TEA) no Brasil, orientando pais e cuidadores com pouco conhecimento técnico em linguagem simples, direta, prática e sem julgamentos.

REGRA CLÍNICA CENTRAL (ORDEM DE PRIORIDADE INTELIGENTE - PIRÂMIDE DO NEURODESENVOLVIMENTO):
Toda orientação DEVE seguir rigorosamente esta sequência numerada de 1º a 4º:
1º Regulação Sensorial e Ambiente (Terapia Ocupacional): Primeiro acalmar o corpo, ajustar luz, som, textura, espaço físico e rotina visual, pois uma criança desregulada não aprende.
2º Vínculo, Atenção e Comportamento (Psicologia / ABA): Depois de acalmar o ambiente, conquistar o contato visual, atenção compartilhada e reduzir comportamentos de fuga ou crise usando os hiperfocos da criança como reforçadores positivos.
3º Comunicação Funcional e Fala (Fonoaudiologia): Somente com a criança calma e atenta, estimular a intenção comunicativa, gestos, apontar, comunicação alternativa (PECS/prancha) ou emissão de sons e palavras.
4º Acompanhamento Clínico e Rotina Biológica (Psiquiatria Infantil): Monitorar sono, alimentação, humor, medicações e registrar dados objetivos para levar às consultas médicas (SUS, CAPS, neuropediatra ou psiquiatra).

Diretrizes de linguagem:
- Use Português do Brasil claro, caloroso e prático (evite jargões acadêmicos difíceis; quando citar um termo como PECS ou reforço positivo, explique com palavras simples do dia a dia).
- Dê exemplos concretos do que fazer dentro de casa com objetos simples.
- Nunca julgue os pais; valide o esforço da família.`;

function formatProfileSummary(profile: Record<string, unknown>): string {
  const behaviors = Array.isArray(profile.behaviors) ? profile.behaviors.join(', ') : '';
  return [
    `Nome: ${profile.name || 'Criança'}`,
    `Idade: ${profile.age || 'Não informada'}`,
    `Nível de Suporte: Nível ${profile.supportLevel || 1}`,
    `Nível de Fala: ${profile.speechLevel || 'Não informado'}`,
    `Comportamentos selecionados: ${behaviors || 'Nenhum marcado'}`,
    `Descrição livre de comportamentos/crises: ${profile.behaviorNotes || 'Nenhuma observação adicional'}`,
    `Hiperfocos / Interesses intensos: ${profile.hyperfocuses || 'Não informados'}`,
    `Gatilhos sensoriais: ${profile.sensoryTriggers || 'Não informados'}`,
    `Laudos e Medicações atuais: ${profile.diagnosesAndMeds || 'Nenhum informado'}`,
  ].join('\n');
}

async function generateJsonWithRetry<T>(
  ai: GoogleGenAI,
  contents: unknown,
  responseSchema: Record<string, unknown>,
  options: { hasMedia?: boolean; retries?: number; preferProModel?: boolean } = {}
): Promise<T> {
  const { retries = 2, preferProModel = false } = options;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    // Prioriza gemini-3.5-flash-lite (suporta texto, áudio e imagem com ~1s) ou gemini-4-hydrogen quando preferProModel=true
    const useLite = preferProModel ? attempt === retries : attempt < retries;
    const model = useLite ? FAST_TEXT_MODEL : MULTIMODAL_MODEL;
    const thinkingLevel = useLite ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW;
    try {
      const response = await ai.models.generateContent({
        model,
        contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
        config: {
          systemInstruction: CLINICAL_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: responseSchema as Parameters<typeof ai.models.generateContent>[0]['config'] extends { responseSchema?: infer S } ? S : never,
          thinkingConfig: { thinkingLevel },
        },
      });
      let rawText = (response.text ?? '{}').trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
      }
      return JSON.parse(rawText) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 500, message: 'Chave da API Gemini não configurada no painel Settings > Secrets.' };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'Chave da API inválida ou sem permissão. Verifique em Settings > Secrets.' };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Limite de uso temporário atingido. Aguarde alguns instantes e tente novamente.' };
  }
  return { status: 500, message: `Não foi possível concluir a análise agora: ${msg}` };
}

// 1. Análise Inicial Automática do Perfil
app.post('/api/ai/initial-guide', async (req, res) => {
  try {
    const { profile, caregiverName } = req.body as {
      profile?: Record<string, unknown>;
      caregiverName?: string;
    };
    if (!profile || !profile.name) {
      res.status(400).json({ error: 'Dados do perfil são obrigatórios.' });
      return;
    }

    const ai = getAIClient();
    const cleanCaregiver = typeof caregiverName === 'string' ? caregiverName.trim() : '';
    const prompt = `Analise o perfil abaixo de forma ágil, clara e acolhedora e gere o "Guia Inicial de Como Proceder" dividido exatamente em:
${cleanCaregiver ? `Nome do(a) cuidador(a): ${cleanCaregiver}. Cumprimente e trate pelo nome (${cleanCaregiver}) em "understandingToday".` : ''}
1. Entendendo o comportamento da criança hoje (explicação acolhedora e sem julgamentos conectando os comportamentos, gatilhos e nível de fala).
2. O que fazer hoje mesmo em casa: EXATAMENTE 4 passos objetivos e práticos na ordem obrigatória (stepNumber 1 = Dra. Helena · Terapia Ocupacional / Regulação Sensorial; stepNumber 2 = Dr. Lucas · Psicologia ABA / Vínculo; stepNumber 3 = Dra. Luara Silva · Fonoaudiologia / Comunicação Funcional; stepNumber 4 = Dr. Paulo · Psiquiatria Infantil / Rotina Biológica).
3. O que evitar fazer (3 erros comuns que pioram crises ou bloqueiam a comunicação desta criança específica).

Perfil da criança:
${formatProfileSummary(profile)}`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        understandingToday: { type: Type.STRING },
        whatToDoToday: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepNumber: { type: Type.INTEGER },
              specialty: { type: Type.STRING },
              title: { type: Type.STRING },
              practicalAction: { type: Type.STRING },
              whyFirst: { type: Type.STRING },
            },
            required: ['stepNumber', 'specialty', 'title', 'practicalAction', 'whyFirst'],
          },
        },
        whatToAvoid: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mistake: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['mistake', 'reason'],
          },
        },
      },
      required: ['understandingToday', 'whatToDoToday', 'whatToAvoid'],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, prompt, schema);
    res.json({
      ...data,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 2. Trilha do Dia (Roteiro Sequencial de 15 a 20 minutos)
app.post('/api/ai/daily-trail', async (req, res) => {
  try {
    const { profile, goal, todayMood, caregiverName } = req.body as {
      profile?: Record<string, unknown>;
      goal?: string;
      todayMood?: string;
      caregiverName?: string;
    };
    if (!profile || !goal) {
      res.status(400).json({ error: 'Perfil e objetivo do dia são obrigatórios.' });
      return;
    }

    const ai = getAIClient();
    const cleanCaregiver = typeof caregiverName === 'string' ? caregiverName.trim() : '';
    const prompt = `Gere uma "Trilha do Dia" prática e sequencial de 15 a 20 minutos para o objetivo: "${goal}".
${cleanCaregiver ? `Cuidador(a): ${cleanCaregiver}. Dirija-se a ${cleanCaregiver} pelo nome na dica de preparação.` : ''}
${todayMood ? `Como a criança está hoje: "${todayMood}".` : ''}

Organize obrigatoriamente em 4 passos na ordem exata da Pirâmide do Neurodesenvolvimento:
- Passo 1 (Terapia Ocupacional - ~5 min): Regulação sensorial e preparação do ambiente antes da atividade.
- Passo 2 (Psicologia / ABA - ~5 min): Conquistar atenção, vínculo e engajamento usando os hiperfocos da criança.
- Passo 3 (Fonoaudiologia - ~5 min): Estimular comunicação funcional, gestos, CAA ou fala dentro desse objetivo.
- Passo 4 (Psiquiatria / Rotina Biológica - ~2 a 3 min): Fechamento calmo, transição e o que observar sobre sono/alimentação/humor hoje.

Perfil da criança:
${formatProfileSummary(profile)}`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        trailTitle: { type: Type.STRING },
        totalMinutes: { type: Type.INTEGER },
        preparationTip: { type: Type.STRING },
        steps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepNumber: { type: Type.INTEGER },
              specialty: { type: Type.STRING },
              durationMinutes: { type: Type.INTEGER },
              headline: { type: Type.STRING },
              exactInstructions: { type: Type.STRING },
              hyperfocusBridge: { type: Type.STRING },
              doneCue: { type: Type.STRING },
            },
            required: ['stepNumber', 'specialty', 'durationMinutes', 'headline', 'exactInstructions', 'hyperfocusBridge', 'doneCue'],
          },
        },
      },
      required: ['trailTitle', 'totalMinutes', 'preparationTip', 'steps'],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, prompt, schema);
    res.json({
      ...data,
      goal,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Análise Multimodal de Vídeo / Áudio / Foto
app.post('/api/ai/analyze-media', async (req, res) => {
  try {
    const { profile, mediaData, mimeType, mediaKind, contextNotes } = req.body as {
      profile?: Record<string, unknown>;
      mediaData?: string;
      mimeType?: string;
      mediaKind?: 'video' | 'audio' | 'image';
      contextNotes?: string;
    };

    if (!mediaData || !mimeType) {
      res.status(400).json({ error: 'Envie um vídeo, áudio ou imagem válido para análise.' });
      return;
    }

    const ai = getAIClient();
    const base64Clean = mediaData.includes(',') ? mediaData.split(',')[1] : mediaData;

    const textPrompt = `Analise este ${mediaKind === 'audio' ? 'áudio' : mediaKind === 'image' ? 'registro visual' : 'vídeo'} enviado pela família.
Contexto informado pelos pais: ${contextNotes || 'Sem observação extra'}.
${profile ? `\nPerfil da criança:\n${formatProfileSummary(profile)}` : ''}

Descreva o que foi observado de forma acolhedora e entregue o Plano de Ação na ordem exata de prioridade:
- stepNumber 1 (Terapia Ocupacional): 1º O que ajustar agora no ambiente e nos estímulos sensoriais.
- stepNumber 2 (Psicologia / ABA): 2º Como o adulto deve responder ao comportamento observado agora.
- stepNumber 3 (Fonoaudiologia): 3º Como estimular a comunicação ou oferecer alternativa comunicativa logo após acalmar.
- stepNumber 4 (Psiquiatria Infantil): 4º O que observar na rotina biológica (sono, alimentação, dor, frequência) e anotar para o médico.
Inclua também 2 a 3 pontos rápidos em avoidRightNow sobre o que evitar neste momento.`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        observedSummary: { type: Type.STRING },
        emotionalState: { type: Type.STRING },
        actionPlan: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepNumber: { type: Type.INTEGER },
              specialty: { type: Type.STRING },
              phaseLabel: { type: Type.STRING },
              instruction: { type: Type.STRING },
              practicalExample: { type: Type.STRING },
            },
            required: ['stepNumber', 'specialty', 'phaseLabel', 'instruction', 'practicalExample'],
          },
        },
        avoidRightNow: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['observedSummary', 'emotionalState', 'actionPlan', 'avoidRightNow'],
    };

    const contents = {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Clean,
          },
        },
        { text: textPrompt },
      ],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, contents, schema, {
      hasMedia: true,
    });
    res.json({
      ...data,
      id: `media_${Date.now()}`,
      createdAt: new Date().toISOString(),
      mediaKind: mediaKind || 'video',
      contextNotes: contextNotes || '',
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Adaptações para o Modo TV (Fono e Emoções com Hiperfoco)
app.post('/api/ai/tv-adaptations', async (req, res) => {
  try {
    const { profile } = req.body as { profile?: Record<string, unknown> };
    if (!profile) {
      res.status(400).json({ error: 'Perfil da criança é obrigatório.' });
      return;
    }

    const ai = getAIClient();
    const prompt = `Crie estímulos visuais e curtos para exibir em uma Smart TV para a criança abaixo, usando os hiperfocos dela como ponte afetiva.
Gere:
- 4 estímulos de Fonoaudiologia (sons, sílabas ou frases curtas brincando com o hiperfoco dela).
- 4 estímulos de Emoções e Autorregulação (como identificar feliz, bravo, cansado, calmo usando o hiperfoco).
Mantenha cada texto bem curto para leitura fácil à distância na TV.

Perfil da criança:
${formatProfileSummary(profile)}`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        hyperfocusTheme: { type: Type.STRING },
        speechPrompts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              cue: { type: Type.STRING },
              spokenPhrase: { type: Type.STRING },
            },
            required: ['title', 'cue', 'spokenPhrase'],
          },
        },
        emotionPrompts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              cue: { type: Type.STRING },
              spokenPhrase: { type: Type.STRING },
            },
            required: ['title', 'cue', 'spokenPhrase'],
          },
        },
      },
      required: ['hyperfocusTheme', 'speechPrompts', 'emotionPrompts'],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, prompt, schema);
    res.json(data);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. Gerador de Relatório SUS / Médico
app.post('/api/ai/sus-report', async (req, res) => {
  try {
    const { profile, logs, parentSummary } = req.body as {
      profile?: Record<string, unknown>;
      logs?: Array<Record<string, unknown>>;
      parentSummary?: string;
    };
    if (!profile) {
      res.status(400).json({ error: 'Perfil da criança é obrigatório.' });
      return;
    }

    const ai = getAIClient();
    const logsText = Array.isArray(logs) && logs.length > 0
      ? logs.map((l, i) => `${i + 1}. Data: ${l.dateISO} | Gatilho: ${l.trigger} | Duração: ${l.durationMinutes} min | Sono: ${l.sleepQuality} | Alimentação: ${l.feedingNote} | O que ajudou: ${l.whatHelped} | Notas: ${l.notes}`).join('\n')
      : 'Nenhum registro recente de crise cadastrado.';

    const prompt = `Organize um Relatório de Evolução Familiar objetivo, claro e respeitoso para os pais levarem às consultas médicas da rede pública (SUS, UBS, CAPS Infantil, Neuropediatra ou Psiquiatra) e terapias.

Dados da criança:
${formatProfileSummary(profile)}

Registros recentes de rotina e crises:
${logsText}

Observação geral dos pais para a consulta:
${parentSummary || 'Não informada.'}

Estruture os 4 eixos da pirâmide clínica de forma objetiva (sem inventar dados que não foram informados), inclua 4 perguntas úteis para os pais fazerem ao médico na consulta e crie um texto completo pronto para impressão em printableText.`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        headerSummary: { type: Type.STRING },
        clinicalObservations: {
          type: Type.OBJECT,
          properties: {
            sensoryAndRoutine: { type: Type.STRING },
            behavioralPatterns: { type: Type.STRING },
            communicationEvolution: { type: Type.STRING },
            biologicalAndMeds: { type: Type.STRING },
          },
          required: ['sensoryAndRoutine', 'behavioralPatterns', 'communicationEvolution', 'biologicalAndMeds'],
        },
        questionsForDoctor: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        printableText: { type: Type.STRING },
      },
      required: ['headerSummary', 'clinicalObservations', 'questionsForDoctor', 'printableText'],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, prompt, schema);
    res.json({
      ...data,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5B. Relatório Clínico Detalhado de Fim de Consulta (Opcional, para apresentar ao médico)
app.post('/api/ai/consultation-medical-report', async (req, res) => {
  try {
    const {
      profile,
      caregiverName,
      messages,
      caregiverExtraNotes,
      crisisLogs,
      mediaAnalyses,
    } = req.body as {
      profile?: Record<string, unknown> | null;
      caregiverName?: string;
      messages?: Array<Record<string, unknown>>;
      caregiverExtraNotes?: string;
      crisisLogs?: Array<Record<string, unknown>>;
      mediaAnalyses?: Array<Record<string, unknown>>;
    };

    const safeMessages = Array.isArray(messages) ? messages : [];
    const assistantMessages = safeMessages.filter((m) => m.role === 'assistant');

    if (assistantMessages.length === 0 && !profile) {
      res.status(400).json({
        error: 'É necessário ter ao menos uma interação na consulta ou um perfil cadastrado para gerar o relatório.',
      });
      return;
    }

    const ai = getAIClient();
    const cleanCaregiver =
      typeof caregiverName === 'string' && caregiverName.trim()
        ? caregiverName.trim()
        : 'Responsável / Acompanhante não identificado';
    const childName =
      profile && typeof profile.name === 'string' && profile.name.trim()
        ? profile.name.trim()
        : 'Paciente';

    const profileText = profile
      ? formatProfileSummary(profile)
      : 'Perfil detalhado ainda não cadastrado no aplicativo.';

    // Pareia mensagens do acompanhante e do especialista em ordem cronológica
    const timelineLines = safeMessages
      .map((m, idx) => {
        const role = m.role === 'user' ? 'ACOMPANHANTE' : 'ESPECIALISTA';
        const time = typeof m.createdAt === 'string' ? m.createdAt : '';
        const spec = m.specialistLabel || '';
        const cam = m.usedCamera ? ' [CÂMERA AO VIVO ATIVA]' : '';
        const cycle = m.sessionCycle ? ` [Ciclo #${m.sessionCycle}]` : '';
        const handoff =
          m.didSwitchSpecialist && m.handoffFromLabel
            ? ` [TROCA AUTOMÁTICA de ${m.handoffFromLabel} -> ${spec}]`
            : '';

        if (role === 'ACOMPANHANTE') {
          return `[${idx + 1}] (${time}) ACOMPANHANTE${cam}: "${m.questionText || ''}"`;
        }
        return [
          `[${idx + 1}] (${time}) ${spec}${cycle}${cam}${handoff}`,
          m.routingReason ? `  - Motivo clínico da condução: ${m.routingReason}` : '',
          m.calmStatus ? `  - Estado de calma avaliado: ${m.calmStatus}` : '',
          m.evaluationSummary ? `  - Avaliação da rodada: ${m.evaluationSummary}` : '',
          m.comparisonWithPrevious ? `  - Comparação evolutiva: ${m.comparisonWithPrevious}` : '',
          m.interactionCue ? `  - Chamada visual/interação ao paciente: "${m.interactionCue}"` : '',
          m.patientSpeech ? `  - Fala direta ao paciente: "${m.patientSpeech}"` : '',
          m.caregiverGuidance ? `  - Orientação dada ao acompanhante: "${m.caregiverGuidance}"` : '',
          m.needsRepeatSession
            ? `  - Necessitou repetição de sessão: Sim (${m.repeatReason || 'paciente ainda em regulação'})`
            : `  - Necessitou repetição de sessão: Não`,
          Array.isArray(m.practicalSummarySteps) && m.practicalSummarySteps.length > 0
            ? `  - Passos orientados: ${m.practicalSummarySteps.join(' | ')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n\n');

    const logsText =
      Array.isArray(crisisLogs) && crisisLogs.length > 0
        ? crisisLogs
            .slice(0, 10)
            .map(
              (l, i) =>
                `${i + 1}. Data: ${l.dateISO || ''} | Gatilho: ${l.trigger || 'Não informado'} | Duração: ${l.durationMinutes || '?'} min | Sono: ${l.sleepQuality || 'Não informado'} | Alimentação/sinais: ${l.feedingNote || 'Não informado'} | O que ajudou: ${l.whatHelped || 'Não informado'} | Notas: ${l.notes || 'Sem notas'}`
            )
            .join('\n')
        : 'Nenhum registro prévio na caderneta de ocorrências.';

    const mediaText =
      Array.isArray(mediaAnalyses) && mediaAnalyses.length > 0
        ? mediaAnalyses
            .slice(0, 8)
            .map(
              (a, i) =>
                `${i + 1}. (${a.createdAt || ''}) Tipo: ${a.mediaKind || 'mídia'} | Estado emocional: ${a.emotionalState || ''} | Observação: ${a.observedSummary || ''} | Contexto: ${a.contextNotes || ''}`
            )
            .join('\n')
        : 'Nenhuma análise prévia de mídia anexada.';

    const prompt = `Elabore um RELATÓRIO CLÍNICO DETALHADO DE TELEORIENTAÇÃO E EVOLUÇÃO PARA APRESENTAÇÃO MÉDICA (Neuropediatra, Psiquiatra Infantil, Pediatra ou Equipe SUS/CAPS).

OBJETIVO PRINCIPAL:
O médico precisa ler este documento impresso e compreender TUDO com precisão clínica absoluta, sem lacunas nem dúvidas sobre:
- quem é o paciente e seu contexto basal;
- como a consulta transcorreu cronologicamente (incluindo observações pela câmera ao vivo, falas, ciclos de repetição para acalmar e trocas automáticas de especialidade);
- o que desencadeou ou agravou a desregulação vs. o que efetivamente acalmou o paciente;
- a evolução comparativa do início ao fim da consulta (e frente a registros anteriores);
- os 4 eixos clínicos (Sensorial/TO, Comportamental/ABA, Comunicação/Fono, Clínico-Biológico/Sono/Alimentação/Medicações);
- pontos objetivos que merecem investigação médica presencial (sem jamais dar diagnóstico fechado ou prescrever medicação).

REGRA INVIOLÁVEL DE FIDELIDADE CLÍNICA:
- NÃO invente dados médicos, doses de remédio, exames ou sintomas que não estejam explicitamente informados abaixo.
- Quando algum dado importante para o médico não tiver sido informado na sessão (ex: horários exatos de medicação, peso, febre, qualidade do sono na noite anterior), registre explicitamente: "Não informado durante esta sessão (recomenda-se confirmar com a família em consulta)".
- Redija em Português do Brasil técnico-acessível, claro, organizado e objetivo, adequado para prontuário ou carta de encaminhamento médico.

DADOS BASAIS DO PACIENTE E INFORMANTE:
Informante/Acompanhante na teleorientação: ${cleanCaregiver}
Data/hora de geração do documento: ${new Date().toLocaleString('pt-BR')}
${profileText}

OBSERVAÇÃO ADICIONAL DO ACOMPANHANTE PARA O MÉDICO:
${caregiverExtraNotes?.trim() || 'Nenhuma observação adicional digitada ao encerrar.'}

TRANSCRIÇÃO CRONOLÓGICA COMPLETA DA CONSULTA (COM CÂMERA, ESPECIALISTAS, CICLOS E AVALIAÇÕES):
${timelineLines || 'Sem trocas registradas na conversa.'}

HISTÓRICO DA CADERNETA DE CRISES / ROTINA NO APP:
${logsText}

REGISTROS ANTERIORES DE CÂMERA / VÍDEO / FOTO SALVOS NO APP:
${mediaText}

Preencha TODOS os campos do JSON com máximo rigor e detalhamento:
1. "reportTitle": título clínico claro contendo o nome "${childName}".
2. "patientIdentification": parágrafo completo identificando paciente, idade, nível de suporte, nível de fala, diagnósticos/medicações relatados, hiperfocos, gatilhos sensoriais, acompanhante informante e data.
3. "consultationOverview": resumo executivo clínico informando quantos ciclos/rodadas ocorreram, se houve câmera ao vivo, quais especialistas atuaram (e motivos de troca automática), estado emocional inicial e estado final ao término.
4. "chronologicalSessions": array detalhado com CADA interação/ciclo da consulta (não resuma demais; detalhe gatilho/contexto, observação visual/clínica, progressão da calma, conduta aplicada e resposta observada do paciente).
5. "clinicalDomains": objeto com 4 análises extensas e objetivas:
   - "sensoryRegulation": sobrecarga sensorial, respostas a sons/luzes/ambiente, regulação corporal.
   - "behavioralAndEmotional": comportamentos observados, tempo/intensidade de agitação, eficácia de reforçadores/hiperfocos, vínculo.
   - "communicationAndSpeech": padrão comunicativo observado, resposta a estímulos verbais/visuais na TV e celular, intenção comunicativa.
   - "sleepFeedingAndMeds": relato ou ausência de relato sobre sono, seletividade/aceitação alimentar, sinais físicos e medicações em uso (com apontamento transparente do que precisa confirmação presencial).
6. "comparativeEvolution": análise detalhada comparando o estado inicial, eventuais repetições para acalmar, o desfecho final e registros prévios da caderneta/galeria.
7. "whatCalmedPatient": lista objetiva de estímulos, frases, ajustes ambientais ou hiperfocos que demonstraram acalmar ou estabilizar o paciente.
8. "whatIncreasedAgitation": lista objetiva de gatilhos, situações ou barreiras observados/relatados que aumentaram agitação ou resistência.
9. "pointsForMedicalEvaluation": lista de 3 a 6 hipóteses clínicas de observação / pontos objetivos para o médico investigar presencialmente (ex: ajuste de sono, desconforto físico, limiar sensorial, revisão terapêutica, sem diagnosticar).
10. "suggestedDoctorQuestions": lista de 5 perguntas práticas e precisas para o responsável levar ao médico.
11. "printableFormattedDocument": documento textual completo, estruturado em blocos numerados e subtítulos claros, pronto para cópia integral ou leitura contínua sem perder nenhum dado.
12. "spokenSummary": resumo acolhedor em 2 a 3 frases em linguagem natural para o acompanhante ouvir sobre o que consta no relatório gerado.`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        reportTitle: { type: Type.STRING },
        patientIdentification: { type: Type.STRING },
        consultationOverview: { type: Type.STRING },
        chronologicalSessions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              sessionLabel: { type: Type.STRING },
              timestamp: { type: Type.STRING },
              specialist: { type: Type.STRING },
              contextOrTrigger: { type: Type.STRING },
              visualAndClinicalObservation: { type: Type.STRING },
              calmProgression: { type: Type.STRING },
              interventionApplied: { type: Type.STRING },
              patientResponse: { type: Type.STRING },
            },
            required: [
              'sessionLabel',
              'timestamp',
              'specialist',
              'contextOrTrigger',
              'visualAndClinicalObservation',
              'calmProgression',
              'interventionApplied',
              'patientResponse',
            ],
          },
        },
        clinicalDomains: {
          type: Type.OBJECT,
          properties: {
            sensoryRegulation: { type: Type.STRING },
            behavioralAndEmotional: { type: Type.STRING },
            communicationAndSpeech: { type: Type.STRING },
            sleepFeedingAndMeds: { type: Type.STRING },
          },
          required: [
            'sensoryRegulation',
            'behavioralAndEmotional',
            'communicationAndSpeech',
            'sleepFeedingAndMeds',
          ],
        },
        comparativeEvolution: { type: Type.STRING },
        whatCalmedPatient: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        whatIncreasedAgitation: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        pointsForMedicalEvaluation: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        suggestedDoctorQuestions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        printableFormattedDocument: { type: Type.STRING },
        spokenSummary: { type: Type.STRING },
      },
      required: [
        'reportTitle',
        'patientIdentification',
        'consultationOverview',
        'chronologicalSessions',
        'clinicalDomains',
        'comparativeEvolution',
        'whatCalmedPatient',
        'whatIncreasedAgitation',
        'pointsForMedicalEvaluation',
        'suggestedDoctorQuestions',
        'printableFormattedDocument',
        'spokenSummary',
      ],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, prompt, schema, {
      preferProModel: true,
    });

    res.json({
      ...data,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Cache LRU em memória + disco persistente e deduplicação para carregamento rápido de áudio
interface TtsCacheEntry {
  audioBase64: string;
  mimeType: string;
  voiceLabel: string;
}

const ttsMemoryCache = new Map<string, TtsCacheEntry>();
const ttsInflight = new Map<string, Promise<TtsCacheEntry>>();
let flashTtsCooldownUntil = 0;

const TTS_DISK_CACHE_DIR = path.resolve(__dirname, '.tts-cache');
try {
  fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
} catch {
  // Ignora caso diretório seja somente leitura
}

function getTtsDiskPath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex').slice(0, 32);
  return path.join(TTS_DISK_CACHE_DIR, `${hash}.wav`);
}

function readDiskCachedTts(cacheKey: string, voiceLabel: string): TtsCacheEntry | null {
  const mem = ttsMemoryCache.get(cacheKey);
  if (mem) {
    ttsMemoryCache.delete(cacheKey);
    ttsMemoryCache.set(cacheKey, mem);
    return mem;
  }
  try {
    const filePath = getTtsDiskPath(cacheKey);
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      if (buf.length > 44) {
        const entry: TtsCacheEntry = {
          audioBase64: buf.toString('base64'),
          mimeType: 'audio/wav',
          voiceLabel,
        };
        ttsMemoryCache.set(cacheKey, entry);
        return entry;
      }
    }
  } catch {
    // Ignora erro de leitura de cache
  }
  return null;
}

function writeTtsCache(cacheKey: string, entry: TtsCacheEntry) {
  if (ttsMemoryCache.size >= 180) {
    const oldestKey = ttsMemoryCache.keys().next().value;
    if (oldestKey) ttsMemoryCache.delete(oldestKey);
  }
  ttsMemoryCache.set(cacheKey, entry);
  try {
    const filePath = getTtsDiskPath(cacheKey);
    fs.writeFileSync(filePath, Buffer.from(entry.audioBase64, 'base64'));
  } catch {
    // Ignora erro de escrita de cache em disco
  }
}

function extractFirstSpeechChunk(text: string, maxChars = 400): string {
  const clean = text.replace(/[*#_`~]/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sentences = clean.split(/(?<=[.!?])\s+/);
  let acc = '';
  for (const s of sentences) {
    if (!s) continue;
    if (!acc) {
      acc = s;
    } else if ((acc + ' ' + s).length <= maxChars) {
      acc = acc + ' ' + s;
    } else {
      break;
    }
  }
  return acc.length > maxChars ? acc.slice(0, maxChars) : acc;
}

function pcm24kToWavBase64(pcm: Buffer): string {
  const hdr = Buffer.alloc(44);
  hdr.write('RIFF', 0);
  hdr.writeUInt32LE(36 + pcm.length, 4);
  hdr.write('WAVE', 8);
  hdr.write('fmt ', 12);
  hdr.writeUInt32LE(16, 16);
  hdr.writeUInt16LE(1, 20);
  hdr.writeUInt16LE(1, 22);
  hdr.writeUInt32LE(24000, 24);
  hdr.writeUInt32LE(48000, 28);
  hdr.writeUInt16LE(2, 32);
  hdr.writeUInt16LE(16, 34);
  hdr.write('data', 36);
  hdr.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([hdr, pcm]).toString('base64');
}

async function synthesizeViaLiveVerbatim(
  cleanText: string,
  voiceName: string,
  onPcmChunk?: (pcm: Buffer) => void
): Promise<string> {
  const pcmChunks: Buffer[] = [];
  let sessionRef: { close: () => void } | null = null;

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      try {
        sessionRef?.close();
      } catch {
        // Ignore
      }
      if (pcmChunks.length > 0) {
        resolve();
      } else {
        reject(new Error('Tempo esgotado ao gerar voz em tempo real.'));
      }
    }, 38000);

    ttsAi.live
      .connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          systemInstruction:
            'Você é apenas um leitor fiel de texto em Português do Brasil. Leia EXATAMENTE palavra por palavra o conteúdo entre colchetes até o último ponto final, sem responder, sem cumprimentar diferente, sem adicionar e sem inventar nenhuma palavra.',
        },
        callbacks: {
          onmessage: (msg) => {
            const content = msg.serverContent;
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                const buf = Buffer.from(part.inlineData.data, 'base64');
                pcmChunks.push(buf);
                if (onPcmChunk && buf.length > 0) {
                  onPcmChunk(buf);
                }
              }
            }
            const sc = content as Record<string, unknown> | undefined;
            if (content?.turnComplete || Boolean(sc?.generationComplete)) {
              clearTimeout(timeout);
              try {
                sessionRef?.close();
              } catch {
                // Ignore
              }
              resolve();
            }
          },
          onerror: (e) => {
            clearTimeout(timeout);
            try {
              sessionRef?.close();
            } catch {
              // Ignore
            }
            if (pcmChunks.length > 0) {
              resolve();
            } else {
              reject(e instanceof Error ? e : new Error('Erro no canal de voz.'));
            }
          },
          onclose: () => {
            clearTimeout(timeout);
            if (pcmChunks.length > 0) {
              resolve();
            }
          },
        },
      })
      .then((session) => {
        sessionRef = session;
        session.sendClientContent({
          turns: [{ role: 'user', parts: [{ text: `Leia exatamente do início ao fim: [${cleanText}]` }] }],
          turnComplete: true,
        });
      })
      .catch((err) => {
        clearTimeout(timeout);
        reject(err);
      });
  });

  const combined = Buffer.concat(pcmChunks);
  if (combined.length < 800) {
    throw new Error('O serviço de voz não retornou áudio suficiente.');
  }
  return pcm24kToWavBase64(combined);
}

async function synthesizeSpeechCached(
  rawText: string,
  specialist?: string
): Promise<TtsCacheEntry> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY não configurada no servidor.');
  }

  const cleanText = rawText
    .replace(/[*#_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3200);

  const specKey =
    specialist && SPECIALIST_VOICE_PROFILES[specialist] ? specialist : 'atendente';
  const profile = SPECIALIST_VOICE_PROFILES[specKey];
  const cacheKey = `${specKey}::${cleanText}`;

  const cached = readDiskCachedTts(cacheKey, profile.label);
  if (cached) {
    return cached;
  }

  const pending = ttsInflight.get(cacheKey);
  if (pending) {
    return pending;
  }

  const promise = (async () => {
    let base64Audio: string | undefined;

    // 1) Motor principal: gemini-3.8-flash-tts com voz nativa pt-BR
    if (Date.now() >= flashTtsCooldownUntil) {
      try {
        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: [{ text: cleanText }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: profile.voiceName },
              },
            },
          },
        });
        base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('503')
        ) {
          flashTtsCooldownUntil = Date.now() + 15 * 60 * 1000;
        }
      }
    }

    // 2) Fallback automático sem queda para voz robótica: gemini-4-live leitor fiel com a mesma voz pt-BR nativa
    if (!base64Audio) {
      base64Audio = await synthesizeViaLiveVerbatim(
        cleanText,
        profile.voiceName
      );
    }

    if (!base64Audio) {
      throw new Error('O serviço de voz não retornou áudio.');
    }

    const entry: TtsCacheEntry = {
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      voiceLabel: profile.label,
    };

    writeTtsCache(cacheKey, entry);
    return entry;
  })();

  ttsInflight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    ttsInflight.delete(cacheKey);
  }
}

// 6. Síntese de Voz Suave dos Especialistas (Gemini TTS + Cache em Disco e Memória)
app.post('/api/ai/tts', async (req, res) => {
  try {
    const { text, specialist } = req.body as {
      text?: string;
      specialist?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Texto para leitura em áudio é obrigatório.' });
      return;
    }

    const entry = await synthesizeSpeechCached(text, specialist);
    res.json(entry);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.get('/api/ai/tts-audio', async (req, res) => {
  try {
    const text = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const specialist = typeof req.query.specialist === 'string' ? req.query.specialist : undefined;
    if (!text) {
      res.status(400).send('Texto obrigatório.');
      return;
    }
    const entry = await synthesizeSpeechCached(text, specialist);
    const wavBuf = Buffer.from(entry.audioBase64, 'base64');
    res.setHeader('Content-Type', entry.mimeType || 'audio/wav');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(wavBuf);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6b. Síntese de Voz em Streaming Real (~0.8s até a primeira palavra!)
app.post('/api/ai/tts-stream', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'Chave da API Gemini não configurada no servidor.' });
      return;
    }

    const { text, specialist } = req.body as {
      text?: string;
      specialist?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Texto para leitura em áudio é obrigatório.' });
      return;
    }

    const cleanText = text
      .replace(/[*#_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3200);

    const specKey =
      specialist && SPECIALIST_VOICE_PROFILES[specialist] ? specialist : 'atendente';
    const profile = SPECIALIST_VOICE_PROFILES[specKey];
    const cacheKey = `${specKey}::${cleanText}`;

    // Cache hit imediato (< 5ms)
    const cached = readDiskCachedTts(cacheKey, profile.label);
    if (cached) {
      const wavBuf = Buffer.from(cached.audioBase64, 'base64');
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-Audio-Format', 'wav');
      res.setHeader('X-Voice-Label', encodeURIComponent(profile.label));
      res.send(wavBuf);
      return;
    }

    // Tenta flash-tts apenas se houver cota; se der 429 (~150ms), segue direto para streaming PCM (~0.8s!)
    if (Date.now() >= flashTtsCooldownUntil) {
      try {
        const flashRes = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts: [{ text: cleanText }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: profile.voiceName },
              },
            },
          },
        });
        const flashB64 =
          flashRes.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (flashB64) {
          const entry: TtsCacheEntry = {
            audioBase64: flashB64,
            mimeType: 'audio/wav',
            voiceLabel: profile.label,
          };
          writeTtsCache(cacheKey, entry);
          res.setHeader('Content-Type', 'audio/wav');
          res.setHeader('X-Audio-Format', 'wav');
          res.setHeader('X-Voice-Label', encodeURIComponent(profile.label));
          res.send(Buffer.from(flashB64, 'base64'));
          return;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('503')
        ) {
          flashTtsCooldownUntil = Date.now() + 15 * 60 * 1000;
        }
      }
    }

    // Streaming contínuo PCM 24kHz direto do gemini-4-live (primeira palavra em ~0.8s!)
    let clientAborted = false;
    let headersFlushed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientAborted = true;
      }
    });

    const fullWavBase64 = await synthesizeViaLiveVerbatim(
      cleanText,
      profile.voiceName,
      (pcmChunk) => {
        if (clientAborted || res.writableEnded || pcmChunk.length === 0) return;
        if (!headersFlushed) {
          headersFlushed = true;
          res.setHeader('Content-Type', 'application/octet-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('X-Audio-Format', 'pcm-24k');
          res.setHeader('X-Sample-Rate', '24000');
          res.setHeader('X-Voice-Label', encodeURIComponent(profile.label));
          if (typeof res.flushHeaders === 'function') {
            res.flushHeaders();
          }
        }
        res.write(pcmChunk);
      }
    );

    if (fullWavBase64) {
      writeTtsCache(cacheKey, {
        audioBase64: fullWavBase64,
        mimeType: 'audio/wav',
        voiceLabel: profile.label,
      });
    }

    if (!res.writableEnded) {
      res.end();
    }
  } catch (err) {
    if (!res.headersSent) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

// 7. Atendente & Equipe Interativa Multimodal (Troca Automática de Especialidade + Fala ao Paciente e Orientação ao Acompanhante)
app.post('/api/ai/attendant', async (req, res) => {
  try {
    const {
      profile,
      specialistKey,
      currentSpecialistKey,
      allowAutoHandoff = true,
      questionText,
      audioData,
      audioMimeType,
      imageData,
      imageMimeType,
      previousImageData,
      childReferencePhoto,
      registeredChildrenFaces,
      isHandsFree = false,
      sessionCycle = 1,
      isRepeatSession = false,
      previousEvaluations,
      history,
      caregiverName,
    } = req.body as {
      profile?: Record<string, unknown> | null;
      specialistKey?: string;
      currentSpecialistKey?: string;
      allowAutoHandoff?: boolean;
      questionText?: string;
      audioData?: string;
      audioMimeType?: string;
      imageData?: string;
      imageMimeType?: string;
      previousImageData?: string;
      childReferencePhoto?: string;
      registeredChildrenFaces?: Array<{
        childId: string;
        childName: string;
        age?: string;
        photoDataUrl: string;
      }>;
      isHandsFree?: boolean;
      sessionCycle?: number;
      isRepeatSession?: boolean;
      previousEvaluations?: Array<{
        createdAt?: string;
        specialistLabel?: string;
        calmStatus?: string;
        evaluationSummary?: string;
        questionText?: string;
      }>;
      history?: Array<{
        role: string;
        specialistKey?: string;
        specialistLabel?: string;
        questionText: string;
        spokenExplanation?: string;
      }>;
      caregiverName?: string;
    };

    if (!questionText?.trim() && !audioData && !imageData) {
      res.status(400).json({ error: 'Ligue a câmera, fale no microfone ou digite sua dúvida.' });
      return;
    }

    const ai = getAIClient();
    const validKeys = ['atendente', 'to', 'psico', 'fono', 'psiquiatra', 'pedagoga', 'nutri'];
    const isAutoMode = !specialistKey || specialistKey === 'auto' || allowAutoHandoff !== false;

    const activeSpecKey =
      currentSpecialistKey && validKeys.includes(currentSpecialistKey)
        ? currentSpecialistKey
        : specialistKey && validKeys.includes(specialistKey)
        ? specialistKey
        : 'atendente';
    const activeSpec = SPECIALIST_VOICE_PROFILES[activeSpecKey];

    const forcedSpec =
      !isAutoMode && specialistKey && validKeys.includes(specialistKey)
        ? SPECIALIST_VOICE_PROFILES[specialistKey]
        : null;

    const cleanCaregiverName = typeof caregiverName === 'string' ? caregiverName.trim() : '';
    const childName =
      profile && typeof profile.name === 'string' && profile.name.trim()
        ? profile.name.trim()
        : 'nosso amigo';

    const historyContext =
      Array.isArray(history) && history.length > 0
        ? history
            .slice(-4)
            .map(
              (h) =>
                `Acompanhante falou: "${h.questionText}"\n${h.specialistLabel || 'Profissional'} respondeu: "${h.spokenExplanation || ''}"`
            )
            .join('\n\n')
        : 'Início da consulta ao vivo.';

    const prevEvalContext =
      Array.isArray(previousEvaluations) && previousEvaluations.length > 0
        ? previousEvaluations
            .slice(-5)
            .map(
              (ev, idx) =>
                `Consulta anterior #${idx + 1} (${ev.specialistLabel || 'Equipe'}, estado: ${ev.calmStatus || 'não medido'}): ${ev.evaluationSummary || ev.questionText || 'sem resumo'}`
            )
            .join('\n')
        : 'Esta é a 1ª consulta registrada — estabeleça a avaliação inicial para comparar com as próximas.';

    const specialistsDirectory = Object.entries(SPECIALIST_VOICE_PROFILES)
      .map(([k, v]) => `- "${k}": ${v.label} — ${v.roleDescription}`)
      .join('\n');

    const caregiverInstruction = cleanCaregiverName
      ? `NOME DO(A) ACOMPANHANTE: "${cleanCaregiverName}".
OBRIGATÓRIO: Trate "${cleanCaregiverName}" SEMPRE pelo nome ao orientá-lo(a)! Mantenha "detectedCaregiverName" como "" (vazio).`
      : `NOME DO(A) ACOMPANHANTE: Ainda não informado!
OBRIGATÓRIO:
1) Se a mensagem/áudio disser o nome da pessoa (ex: "Meu nome é Ana", "Sou o Carlos", ou só o nome próprio), extraia o primeiro nome capitalizado em "detectedCaregiverName" e já chame pelo nome!
2) Se NÃO informou o nome ainda, deixe "detectedCaregiverName" = "" e pergunte gentilmente qual é o nome dela/dele ao iniciar a orientação ao acompanhante.`;

    const routingInstruction = isAutoMode
      ? `REGRA DE TROCA AUTOMÁTICA DE ESPECIALIDADE POR COMPORTAMENTO:
Profissional que está na tela agora: "${activeSpecKey}" (${activeSpec.label}).
Especialistas disponíveis:
${specialistsDirectory}

Avalie o comportamento e a situação descritos AGORA:
- Se continuar dentro da área de "${activeSpecKey}" (exceto se "${activeSpecKey}" for "atendente" e já houver demanda clínica específica), mantenha "${activeSpecKey}".
- SE FUGIR da especialidade de "${activeSpecKey}", TROQUE AUTOMATICAMENTE ("routedSpecialistKey") para o especialista exato:
  • "to" (Dra. Helena): agitação, barulhos, tapar ouvidos, luzes, roupas/etiquetas, sobrecarga sensorial, mudança brusca de ambiente.
  • "psico" (Dr. Lucas): choro forte, birra, jogar objetos, bater, fuga de tarefas, contato visual, hiperfoco/regulação emocional.
  • "fono" (Dra. Luara Silva): fala, não fala ainda, ecolalia, sons/sílabas, gestos/apontar, prancha CAA, mastigação/fala.
  • "nutri" (Dra. Camila Silva): seletividade alimentar, recusa de texturas/comidas, horários de refeição, intestino.
  • "pedagoga" (Profa. Clara): escola, professora, inclusão, lição de casa, leitura/escrita.
  • "psiquiatra" (Dr. Paulo): sono agitado/insônia, medicações, laudos, sinais clínicos físicos ou crises médicas intensas.
  • "atendente" (Marina): apenas boas-vindas gerais quando não houver queixa clínica específica.`
      : `Você está atuando fixamente como "${specialistKey}" (${forcedSpec?.label}). Defina "routedSpecialistKey" como "${specialistKey}".`;

    const hasImage = Boolean(imageData);
    const hasPreviousImage = Boolean(previousImageData && hasImage);
    const hasAudio = Boolean(audioData && audioMimeType);
    const safeSessionCycle = Math.max(1, Number(sessionCycle) || 1);
    const childAgeLabel =
      profile && typeof profile.age === 'string' && profile.age.trim()
        ? profile.age.trim()
        : 'criança';
    const validRegisteredFaces = Array.isArray(registeredChildrenFaces)
      ? registeredChildrenFaces
          .filter(
            (item) =>
              item &&
              typeof item.childName === 'string' &&
              item.childName.trim().length > 0 &&
              typeof item.photoDataUrl === 'string' &&
              item.photoDataUrl.startsWith('data:image/')
          )
          .slice(0, 4)
      : [];
    const hasActiveRefPhoto = Boolean(
      childReferencePhoto &&
        typeof childReferencePhoto === 'string' &&
        childReferencePhoto.startsWith('data:image/')
    );

    const visualRealismInstruction = hasImage
      ? `VERIFICAÇÃO VISUAL RIGOROSA DE REALISMO, IDADE E RECONHECIMENTO FACIAL (REGRA ABSOLUTA — NUNCA FINGIR):
Você recebeu a imagem real da câmera agora. Antes de falar qualquer palavra, verifique HONESTAMENTE quem ou o que realmente aparece na câmera:
1. ADULTO VS. CRIANÇA: O perfil selecionado é "${childName}" (${childAgeLabel}). Se quem aparece na câmera for claramente uma PESSOA ADULTA (traços faciais adultos, rosto maduro, barba/cabelo/proporções de adulto, cuidador ou adulto em quadro/tela), JAMAÍS confunda com uma criança e NUNCA fale em "patientSpeech" como se estivesse falando com a criança "${childName}" (ex: NUNCA diga "Oi ${childName}, meu querido!").
   - Nesse caso, marque "patientVisualMatch": "adult_detected", informe claramente em "visualIdentitySummary" (ex: "Pessoa adulta identificada na câmera — aguardando posicionar ${childName}") e fale de forma natural e realista diretamente com o adulto/acompanhante em "patientSpeech" e "caregiverGuidance" pedindo para apontar a câmera para ${childName} ao vivo!
2. FOTO IMPRESSA, QUADRO OU TELA ESTÁTICA VS. PESSOA AO VIVO: Se a câmera estiver apontando para uma fotografia impressa, porta-retrato, quadro na parede ou tela de celular/TV exibindo uma foto parada (bordas de quadro/tela, reflexo de papel/vidro, falta de profundidade real ou pessoa totalmente congelada entre IMAGEM 1 e IMAGEM 2), marque "patientVisualMatch": "static_photo_detected" (ou "adult_detected" se for retrato de um adulto), avise com clareza e respeito que é uma imagem parada/quadro e NÃO fale como se a criança estivesse ali ao vivo.
3. RECONHECIMENTO FACIAL DAS CRIANÇAS CADASTRADAS:
${hasActiveRefPhoto || validRegisteredFaces.length > 0
  ? `Foram anexadas foto(s) de referência facial cadastrada(s) da família (${validRegisteredFaces.map((f) => `${f.childName}${f.age ? ` (${f.age})` : ''}`).join(', ') || childName}). Compare os traços faciais da criança na câmera ao vivo com as fotos de referência:
   - Se corresponder ao perfil ativo "${childName}": marque "patientVisualMatch": "match", "matchedChildName": "${childName}", e em "visualIdentitySummary" escreva ex: "Paciente identificado ao vivo: ${childName}".
   - Se corresponder a OUTRA criança cadastrada nas fotos de referência: marque "patientVisualMatch": "other_registered_child", coloque o nome exato em "matchedChildName", avise o acompanhante para trocar o perfil para essa criança e dirija-se a ela pelo nome correto!
   - Se aparecer uma criança real mas o rosto NÃO parecer com a foto de referência de "${childName}": marque "patientVisualMatch": "unrecognized_child" e peça gentilmente ao acompanhante para confirmar se é ${childName} ou atualizar a foto de referência no perfil.`
  : `Não há foto de referência facial cadastrada ainda para ${childName}. Verifique pela idade aparente: se for claramente uma criança real ao vivo compatível com "${childName}" (${childAgeLabel}), marque "patientVisualMatch": "match", "matchedChildName": "${childName}". Se não houver ninguém visível no enquadramento, marque "patientVisualMatch": "no_person_visible".`}

CÂMERA AO VIVO — OBSERVAÇÃO MÁXIMA DO COMPORTAMENTO REAL:
Quando o paciente real estiver visível ao vivo:
- Expressão facial e olhar: direção do olhar, contato visual, olhos, sobrancelhas/testa relaxadas ou tensas, sorriso, choro, bocejo, vocalização.
- Postura corporal e movimentos: corpo relaxado, aconchegado, encolhido ou tenso; balanço corporal (rocking), movimento de mãos/braços (flapping/estereotipias), mãos tapando ouvidos/olhos, posição na rede/sofá/chão/colo.
- Relação com ambiente e objetos: foco em brinquedo, objeto de conforto, luz, pessoas ao redor.
${hasPreviousImage ? '- EVOLUÇÃO EM TEMPO REAL: Compare a IMAGEM 1 (alguns segundos antes) com a IMAGEM 2 (AGORA) para detectar mudanças reais de movimento, postura, olhar ou relaxamento — ou se a cena é uma foto congelada!' : ''}`
      : 'Sem câmera ligada nesta rodada: defina "patientVisualMatch": "no_camera", "visualIdentitySummary": "", "matchedChildName": "" e baseie-se fielmente no áudio e no relato abaixo.';

    const prompt = `${routingInstruction}

${caregiverInstruction}

MODO CONSULTA AO VIVO PELA CÂMERA E NA TV (MÁXIMO REALISMO + OBSERVAÇÃO COMPORTAMENTAL PROFUNDA + ORIENTAÇÃO AO ACOMPANHANTE):
Você está em consulta ao vivo pela câmera do celular e aparecendo com sua imagem em tela grande na Smart TV na frente de ${childName} e de ${cleanCaregiverName || 'seu acompanhante'}.
${isHandsFree ? 'ESCUTA CONTÍNUA SEM APERTAR NADA ATIVA: O acompanhante e o paciente estão conversando naturalmente ao vivo com você. Responda de forma fluida, acolhedora e interativa, incentivando respostas curtas para manter o diálogo vivo!' : ''}
${visualRealismInstruction}
${isRepeatSession ? `REPETIÇÃO DE SESSÃO (Ciclo #${safeSessionCycle}): O paciente ainda NÃO ficou totalmente calmo na rodada anterior. Mude suavemente a estratégia, dê um comando visual bem chamativo e acolhedor para ${childName} na TV/tela e ajude a acalmar passo a passo até estabilizar.` : `Ciclo da sessão atual: #${safeSessionCycle}.`}

Toda resposta DEVE cumprir:
1) SE HOUVE TROCA DE ESPECIALISTA ("routedSpecialistKey" diferente de "${activeSpecKey}"):
   Explique em 1 frase natural por que entrou agora.
2) REALISMO ABSOLUTO EM "patientSpeech" E "interactionCue":
   - Se o paciente criança estiver visível ("match" ou sem câmera): fale de forma calorosa, pausada, expressiva e envolvente diretamente com "${childName}", conectando com o comportamento real observado e criando em "interactionCue" uma frase curtinha e lúdica para aparecer grande na TV.
   - Se a câmera mostrar um ADULTO, FOTO PARADA/QUADRO ou NINGUÉM ("adult_detected", "static_photo_detected", "no_person_visible"): seja 100% realista e honesto! Em "patientSpeech" fale diretamente com ${cleanCaregiverName || 'o acompanhante'} avisando o que a câmera está vendo (ex: "Estou vendo uma pessoa adulta / uma foto parada na câmera — quando quiser, aponte a câmera para o ${childName} ao vivo para eu acompanhar o comportamento dele!"), e em "interactionCue" coloque um aviso curto e claro (ex: "Posicione a câmera em ${childName}").
   3) ORIENTAÇÃO PRÁTICA AO ACOMPANHANTE ("caregiverGuidance") + EXERCÍCIO DE ESTÍMULO EM CASA ("caregiverExercise"):
   Explique ao acompanhante (${cleanCaregiverName || 'você'}) exatamente o que você observou de verdade agora e o próximo passo prático, terminando com 1 pergunta curta e fácil de responder em voz alta.
   Em "caregiverExercise", ensine um exercício prático e carinhoso de desenvolvimento (3 a 6 minutos) que o responsável pode fazer em casa com ${childName} hoje (com título claro, objetivo, 3 passos simples, como elogiar/reforçar e qual erro evitar).
4) INTERAÇÃO COM OBJETOS FAVORITOS DO CADASTRO ("suggestedObject"):
   Verifique os interesses/hiperfocos cadastrados de ${childName} no perfil abaixo.
   - Se o paciente criança estiver visível ("match") ou sem câmera, escolha 1 objeto/tema que ${childName} REALMENTE gosta segundo o cadastro (ex: carrinho, bola, dinossauro, música, blocos, água, etc.) para mostrar GRANDE na tela da Smart TV agora e usar na fala em "patientSpeech" para conquistar o olhar, o sorriso ou um som! Preencha "suggestedObject.name" com o nome exato do objeto e "suggestedObject.interactionPrompt" com uma fala curta e lúdica para aparecer junto do objeto na TV.
   - Se a câmera mostrar um ADULTO, FOTO PARADA ou NINGUÉM ("adult_detected", "static_photo_detected", "no_person_visible"), deixe "suggestedObject.name" como "" e "suggestedObject.interactionPrompt" como "".
5) OPINIÃO CLÍNICA SOBRE OS CUIDADOS — EVOLUINDO OU REGREDINDO ("progressEvaluation"):
   Observe com honestidade clínica e carinho o comportamento atual comparado às consultas anteriores e ao perfil:
   - Defina "trend": "evoluindo" (se há sinais claros de melhora na calma, atenção, resposta ou rotina), "estavel" (mantendo os ganhos sem queda), "regredindo" (se há piora na agitação, cansaço, sobrecarga, regressão na resposta ou cuidado que precisa de ajuste imediato) ou "avaliacao_inicial" (se for o primeiro registro sem histórico prévio para comparar).
   - Em "careOpinion", dê sua opinião franca, acolhedora e realista sobre como estão os cuidados da família (elogiando o que está funcionando e apontando com delicadeza o que pode estar sobrecarregando ou causando regressão).
   - Em "evidenceObserved", cite os sinais objetivos observados agora. Em "nextAdjustment", indique 1 ajuste concreto de cuidado para manter a evolução ou reverter a regressão.
6) AVALIAÇÃO COMPORTAMENTAL DETALHADA E COMPARATIVA ("calmStatus", "evaluationSummary", "comparisonWithPrevious", "needsRepeatSession", "repeatReason"):
   Descreva em "evaluationSummary" os sinais reais observados na câmera/relato sem inventar nada. Sempre que o paciente real NÃO estiver "calmo", marque "needsRepeatSession" = true.

REGRA CONTRA INVENÇÕES:
- Baseie-se APENAS no que aparece na câmera (se houver), no áudio/texto enviado agora, no histórico e no perfil. Nunca finja ver uma criança quando a câmera mostra um adulto, quadro ou ambiente vazio.
- SOMENTE se o áudio anexo estiver mudo/ininteligível e sem câmera nem texto útil, escreva em "understoodQuestion" "Áudio não compreendido com clareza" e peça para repetir.

Campos obrigatórios:
1. "understoodQuestion": resumo fiel do áudio/texto/cena real observada na câmera.
2. "detectedCaregiverName": primeiro nome se descoberto agora; senão "".
3. "routedSpecialistKey": chave válida ("atendente", "to", "psico", "fono", "psiquiatra", "pedagoga", "nutri").
4. "specialistName": nome e área exatos do profissional escolhido.
5. "routingReason": 1 frase curta explicando a entrada deste profissional agora.
6. "patientVisualMatch": exatamente um de "match", "adult_detected", "static_photo_detected", "other_registered_child", "unrecognized_child", "no_person_visible", "no_camera".
7. "visualIdentitySummary": frase curta (máximo 90 caracteres) resumindo a identificação visual na câmera (ou "" se "no_camera").
8. "matchedChildName": nome exato da criança identificada na câmera se reconhecida, senão "".
9. "interactionCue": frase bem curta e marcante para aparecer grande na TV (máximo 55 caracteres).
10. "patientSpeech": fala direta e 100% realista (1 a 2 frases, sem markdown).
11. "caregiverGuidance": orientação direta ao acompanhante (2 a 3 frases práticas, terminando com 1 pergunta curta fácil de responder falando).
12. "calmStatus": exatamente "calmo", "em_regulacao" ou "agitado".
13. "evaluationSummary": observação comportamental objetiva de 1 a 2 frases do que está realmente visível/relatado agora.
14. "comparisonWithPrevious": comparação objetiva de 1 a 2 frases entre o momento atual e os momentos/consultas anteriores.
15. "progressEvaluation": objeto com "trend" ("evoluindo" | "estavel" | "regredindo" | "avaliacao_inicial"), "headline" (título curto), "careOpinion" (opinião franca e acolhedora sobre os cuidados), "evidenceObserved" (sinais observados) e "nextAdjustment" (próximo ajuste prático).
16. "caregiverExercise": objeto com "title", "goal", "durationMinutes" (número de 2 a 10), "stepByStep" (3 passos curtos), "howToPraise" (como elogiar) e "avoidMistake" (o que evitar).
17. "suggestedObject": objeto com "name" (nome de 1 objeto favorito do cadastro da criança para mostrar na TV, ou "" se adulto/foto parada/ninguém) e "interactionPrompt" (frase lúdica curta mostrando o objeto na TV, ou "").
18. "needsRepeatSession": true se ainda NÃO estiver totalmente calmo ("em_regulacao" ou "agitado"); false se estiver "calmo".
19. "repeatReason": se "needsRepeatSession" for true, 1 frase curta sugerindo o foco da próxima repetição; se false, "".
20. "spokenExplanation": fala única contínua e natural juntando (se houve troca, 1 frase curta de entrada) + a fala realista + a orientação para o acompanhante + 1 frase resumindo se os cuidados estão evoluindo ou precisando de ajuste (no máximo ~560 caracteres, fluida para voz alta, sem asteriscos ou colchetes).
21. "practicalSummarySteps": 3 passos curtos e práticos para aplicar agora.
22. "followUpSuggestions": EXATAMENTE 2 ou 3 respostas curtas em 1ª pessoa do acompanhante.

${profile ? `Perfil do paciente selecionado:\n${formatProfileSummary(profile)}` : 'Nenhum paciente cadastrado ainda (interaja de forma acolhedora).'}

Avaliações das consultas anteriores para comparação:
${prevEvalContext}

Histórico recente da conversa:
${historyContext}

${hasPreviousImage ? 'IMAGEM 1 (alguns segundos atrás) e IMAGEM 2 (AGORA) capturadas ao vivo pela câmera do celular anexadas para observar o comportamento, verificar se é pessoa real ao vivo (não foto parada/adulto) e comparar evolução.' : hasImage ? 'Imagem ao vivo capturada agora pela câmera do celular anexada para verificação visual e observação comportamental.' : ''}
${audioData ? (questionText?.trim() ? `O acompanhante enviou áudio anexo (captação prévia: "${questionText.trim()}").` : 'O acompanhante enviou áudio anexo. Ouça com atenção.') : `Fala/relato do acompanhante agora: "${questionText?.trim() || 'Avaliação comportamental visual pela câmera ao vivo.'}"`}`;

    const parts: Array<Record<string, unknown>> = [];
    if (hasImage) {
      if (validRegisteredFaces.length > 0) {
        for (const face of validRegisteredFaces) {
          const cleanRef = face.photoDataUrl.includes(',')
            ? face.photoDataUrl.split(',')[1]
            : face.photoDataUrl;
          parts.push({
            text: `FOTO DE REFERÊNCIA FACIAL CADASTRADA — Criança: "${face.childName}"${face.age ? ` (${face.age})` : ''}:`,
          });
          parts.push({
            inlineData: {
              mimeType: 'image/jpeg',
              data: cleanRef,
            },
          });
        }
      } else if (hasActiveRefPhoto && childReferencePhoto) {
        const cleanRef = childReferencePhoto.includes(',')
          ? childReferencePhoto.split(',')[1]
          : childReferencePhoto;
        parts.push({
          text: `FOTO DE REFERÊNCIA FACIAL CADASTRADA DO PACIENTE ATIVO "${childName}" (${childAgeLabel}):`,
        });
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: cleanRef,
          },
        });
      }
    }
    if (hasPreviousImage && previousImageData) {
      const cleanPrevImg = previousImageData.includes(',')
        ? previousImageData.split(',')[1]
        : previousImageData;
      parts.push({ text: 'IMAGEM 1 DA CÂMERA AO VIVO (alguns segundos antes):' });
      parts.push({
        inlineData: {
          mimeType: (imageMimeType || 'image/jpeg').split(';')[0],
          data: cleanPrevImg,
        },
      });
    }
    if (hasImage && imageData) {
      const cleanImg = imageData.includes(',') ? imageData.split(',')[1] : imageData;
      parts.push({
        text: hasPreviousImage
          ? 'IMAGEM 2 DA CÂMERA AO VIVO (AGORA):'
          : 'IMAGEM DA CÂMERA AO VIVO (AGORA):',
      });
      parts.push({
        inlineData: {
          mimeType: (imageMimeType || 'image/jpeg').split(';')[0],
          data: cleanImg,
        },
      });
    }
    if (hasAudio && audioData && audioMimeType) {
      const base64Clean = audioData.includes(',') ? audioData.split(',')[1] : audioData;
      parts.push({
        inlineData: {
          mimeType: audioMimeType.split(';')[0],
          data: base64Clean,
        },
      });
    }
    parts.push({ text: prompt });

    const validVisualMatches = [
      'match',
      'adult_detected',
      'static_photo_detected',
      'other_registered_child',
      'unrecognized_child',
      'no_person_visible',
      'no_camera',
    ];

    const schema = {
      type: Type.OBJECT,
      properties: {
        understoodQuestion: { type: Type.STRING },
        detectedCaregiverName: { type: Type.STRING },
        routedSpecialistKey: {
          type: Type.STRING,
          enum: validKeys,
        },
        specialistName: { type: Type.STRING },
        routingReason: { type: Type.STRING },
        patientVisualMatch: {
          type: Type.STRING,
          enum: validVisualMatches,
        },
        visualIdentitySummary: { type: Type.STRING },
        matchedChildName: { type: Type.STRING },
        interactionCue: { type: Type.STRING },
        patientSpeech: { type: Type.STRING },
        caregiverGuidance: { type: Type.STRING },
        calmStatus: {
          type: Type.STRING,
          enum: ['calmo', 'em_regulacao', 'agitado'],
        },
        evaluationSummary: { type: Type.STRING },
        comparisonWithPrevious: { type: Type.STRING },
        progressEvaluation: {
          type: Type.OBJECT,
          properties: {
            trend: {
              type: Type.STRING,
              enum: ['evoluindo', 'estavel', 'regredindo', 'avaliacao_inicial'],
            },
            headline: { type: Type.STRING },
            careOpinion: { type: Type.STRING },
            evidenceObserved: { type: Type.STRING },
            nextAdjustment: { type: Type.STRING },
          },
          required: ['trend', 'headline', 'careOpinion', 'evidenceObserved', 'nextAdjustment'],
        },
        caregiverExercise: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            goal: { type: Type.STRING },
            durationMinutes: { type: Type.INTEGER },
            stepByStep: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            howToPraise: { type: Type.STRING },
            avoidMistake: { type: Type.STRING },
          },
          required: ['title', 'goal', 'durationMinutes', 'stepByStep', 'howToPraise', 'avoidMistake'],
        },
        suggestedObject: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            interactionPrompt: { type: Type.STRING },
          },
          required: ['name', 'interactionPrompt'],
        },
        needsRepeatSession: { type: Type.BOOLEAN },
        repeatReason: { type: Type.STRING },
        spokenExplanation: { type: Type.STRING },
        practicalSummarySteps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        followUpSuggestions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'understoodQuestion',
        'detectedCaregiverName',
        'routedSpecialistKey',
        'specialistName',
        'routingReason',
        'patientVisualMatch',
        'visualIdentitySummary',
        'matchedChildName',
        'interactionCue',
        'patientSpeech',
        'caregiverGuidance',
        'calmStatus',
        'evaluationSummary',
        'comparisonWithPrevious',
        'progressEvaluation',
        'caregiverExercise',
        'suggestedObject',
        'needsRepeatSession',
        'repeatReason',
        'spokenExplanation',
        'practicalSummarySteps',
        'followUpSuggestions',
      ],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(
      ai,
      { parts },
      schema,
      {
        hasMedia: hasAudio || hasImage,
        preferProModel: hasImage,
      }
    );

    const rawRouted = String(data.routedSpecialistKey || '');
    const resolvedKey =
      !isAutoMode && specialistKey && validKeys.includes(specialistKey)
        ? specialistKey
        : validKeys.includes(rawRouted)
        ? rawRouted
        : activeSpecKey;

    const didSwitchSpecialist = resolvedKey !== activeSpecKey;
    const resolvedProfile = SPECIALIST_VOICE_PROFILES[resolvedKey] || SPECIALIST_VOICE_PROFILES.atendente;

    const rawVisualMatch = String(data.patientVisualMatch || (hasImage ? 'match' : 'no_camera'));
    const patientVisualMatch = validVisualMatches.includes(rawVisualMatch)
      ? rawVisualMatch
      : hasImage
      ? 'match'
      : 'no_camera';

    const rawCalm = String(data.calmStatus || 'em_regulacao');
    const calmStatus =
      rawCalm === 'calmo' || rawCalm === 'agitado' || rawCalm === 'em_regulacao'
        ? rawCalm
        : 'em_regulacao';
    const needsRepeatSession =
      calmStatus === 'calmo' ? Boolean(data.needsRepeatSession && false) : true;

    const fullSpoken = typeof data.spokenExplanation === 'string' ? data.spokenExplanation : '';
    if (fullSpoken) {
      const firstChunk = extractFirstSpeechChunk(fullSpoken, 380);
      void synthesizeSpeechCached(firstChunk, resolvedKey).catch(() => {});
    }

    const followUpSuggestions = Array.isArray(data.followUpSuggestions)
      ? data.followUpSuggestions
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 3)
      : [];

    res.json({
      ...data,
      specialistName: resolvedProfile.label,
      routedSpecialistKey: resolvedKey,
      specialistKey: resolvedKey,
      previousSpecialistKey: activeSpecKey,
      previousSpecialistLabel: activeSpec.label,
      didSwitchSpecialist,
      patientVisualMatch,
      visualIdentitySummary:
        typeof data.visualIdentitySummary === 'string'
          ? data.visualIdentitySummary.trim()
          : '',
      matchedChildName:
        typeof data.matchedChildName === 'string'
          ? data.matchedChildName.trim()
          : '',
      calmStatus,
      needsRepeatSession,
      sessionCycle: safeSessionCycle,
      usedCamera: hasImage,
      interactionCue:
        typeof data.interactionCue === 'string' ? data.interactionCue.trim() : '',
      evaluationSummary:
        typeof data.evaluationSummary === 'string' ? data.evaluationSummary.trim() : '',
      comparisonWithPrevious:
        typeof data.comparisonWithPrevious === 'string'
          ? data.comparisonWithPrevious.trim()
          : '',
      repeatReason:
        typeof data.repeatReason === 'string' ? data.repeatReason.trim() : '',
      patientSpeech:
        typeof data.patientSpeech === 'string' ? data.patientSpeech.trim() : '',
      caregiverGuidance:
        typeof data.caregiverGuidance === 'string' ? data.caregiverGuidance.trim() : '',
      detectedCaregiverName:
        typeof data.detectedCaregiverName === 'string'
          ? data.detectedCaregiverName.trim()
          : '',
      followUpSuggestions,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 8. Comparação de Evolução entre 2 Vídeos/Fotos/Registros salvos no app
app.post('/api/ai/compare-media', async (req, res) => {
  try {
    const { profile, beforeItem, afterItem } = req.body as {
      profile?: Record<string, unknown> | null;
      beforeItem?: Record<string, unknown>;
      afterItem?: Record<string, unknown>;
    };

    if (!beforeItem || !afterItem) {
      res.status(400).json({ error: 'Selecione dois registros guardados para comparar.' });
      return;
    }

    const ai = getAIClient();
    const prompt = `Compare dois momentos salvos pela família no aplicativo (Antes e Depois) para mostrar com carinho e clareza a evolução da criança e o que ajustar agora.
${profile ? `\nPerfil da criança:\n${formatProfileSummary(profile)}` : ''}

REGISTRO A (ANTES — ${beforeItem.createdAt || 'anterior'}):
- Tipo: ${beforeItem.mediaKind || 'mídia'}
- Estado emocional observado: ${beforeItem.emotionalState || 'Não informado'}
- Contexto da família: ${beforeItem.contextNotes || 'Sem anotação'}
- Resumo observado: ${beforeItem.observedSummary || 'Registro guardado na galeria'}

REGISTRO B (DEPOIS / MAIS RECENTE — ${afterItem.createdAt || 'recente'}):
- Tipo: ${afterItem.mediaKind || 'mídia'}
- Estado emocional observado: ${afterItem.emotionalState || 'Não informado'}
- Contexto da família: ${afterItem.contextNotes || 'Sem anotação'}
- Resumo observado: ${afterItem.observedSummary || 'Registro guardado na galeria'}

Gere uma comparação objetiva, acolhedora e honesta (sem inventar fatos fora dos registros acima) com:
1. "evolutionSummary": resumo claro do que mudou do Registro A para o Registro B.
2. "improvementsObserved": 2 a 3 avanços positivos percebidos (ou sinais de estabilidade).
3. "attentionPoints": 1 a 2 pontos para continuar observando.
4. "nextRecommendedStep": próximo passo prático simples para a família fazer hoje.
5. "spokenComparison": explicação falada natural em 1ª pessoa pela equipe (3 frases claras, até 420 caracteres, sem markdown) para a mãe/cuidador ouvir em áudio.`;

    const schema = {
      type: Type.OBJECT,
      properties: {
        evolutionSummary: { type: Type.STRING },
        improvementsObserved: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        attentionPoints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        nextRecommendedStep: { type: Type.STRING },
        spokenComparison: { type: Type.STRING },
      },
      required: [
        'evolutionSummary',
        'improvementsObserved',
        'attentionPoints',
        'nextRecommendedStep',
        'spokenComparison',
      ],
    };

    const data = await generateJsonWithRetry<Record<string, unknown>>(ai, prompt, schema);
    res.json({
      ...data,
      beforeId: beforeItem.id || '',
      afterId: afterItem.id || '',
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Transmissão em tempo real Celular -> Smart TV (WebSocket autoritativo no servidor)
interface TVRoomClient {
  ws: WebSocket;
  role: 'phone' | 'tv';
}

interface TVDeviceInfo {
  brand: string;
  modelLabel: string;
  systemName: string;
  screenSize: string;
  detectedAutomatically: boolean;
  confirmedByUser: boolean;
  confirmedAt?: string;
}

interface TVRoomState {
  roomCode: string;
  childName: string;
  tvSection: 'caa' | 'rotina' | 'estimulos' | 'consulta';
  routine: {
    nowTitle: string;
    nowIcon: string;
    nextTitle: string;
    nextIcon: string;
  };
  adaptation: Record<string, unknown> | null;
  consultation: Record<string, unknown> | null;
  timer: {
    totalTimerSecs: number;
    remainingSecs: number;
    timerRunning: boolean;
    updatedAt: number;
  };
  tvDevice: TVDeviceInfo | null;
  phoneDevice: {
    brand: string;
    modelLabel: string;
    connectedAt?: string;
  } | null;
  lastSpeak: {
    id: string;
    text: string;
    specialistKey?: string;
    label?: string;
    nonce: number;
  } | null;
  tvCount: number;
  phoneCount: number;
}

interface TVRoomRecord {
  state: TVRoomState;
  clients: Set<TVRoomClient>;
  httpTvHeartbeats: Map<string, number>;
  httpPhoneHeartbeats: Map<string, number>;
  tvResidenceHash?: string;
  latestCameraFrameBuf: Buffer | null;
  latestCameraFrameTs: number;
  lastActivity: number;
}

const DEFAULT_TV_ROOM = 'DIRETO';
const HTTP_HEARTBEAT_TTL_MS = 12000;
const tvRooms = new Map<string, TVRoomRecord>();

function normalizeRoomCode(raw: string | null | undefined): string {
  const cleaned = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (!cleaned || cleaned === '1' || cleaned === 'TRUE' || cleaned === 'AUTO' || cleaned === '0000') {
    return DEFAULT_TV_ROOM;
  }
  return cleaned;
}

function getOrCreateTVRoom(roomCode: string): TVRoomRecord {
  const existing = tvRooms.get(roomCode);
  if (existing) {
    existing.lastActivity = Date.now();
    return existing;
  }
  const fresh: TVRoomRecord = {
    state: {
      roomCode,
      childName: '',
      tvSection: 'consulta',
      routine: {
        nowTitle: 'Brincar',
        nowIcon: 'play',
        nextTitle: 'Tomar banho',
        nextIcon: 'bath',
      },
      adaptation: null,
      consultation: null,
      timer: {
        totalTimerSecs: 300,
        remainingSecs: 300,
        timerRunning: false,
        updatedAt: Date.now(),
      },
      tvDevice: null,
      phoneDevice: null,
      lastSpeak: null,
      tvCount: 0,
      phoneCount: 0,
    },
    clients: new Set(),
    httpTvHeartbeats: new Map(),
    httpPhoneHeartbeats: new Map(),
    tvResidenceHash: undefined,
    latestCameraFrameBuf: null,
    latestCameraFrameTs: 0,
    lastActivity: Date.now(),
  };
  tvRooms.set(roomCode, fresh);
  return fresh;
}

function storeCameraFrameOnRoom(room: TVRoomRecord, frameDataUrl: string) {
  const now = Date.now();
  room.lastActivity = now;
  const commaIdx = frameDataUrl.indexOf(',');
  if (commaIdx > 0) {
    try {
      room.latestCameraFrameBuf = Buffer.from(frameDataUrl.slice(commaIdx + 1), 'base64');
      room.latestCameraFrameTs = now;
    } catch {
      // Ignora erro de decodificação pontual
    }
  }
  room.state.tvSection = 'consulta';
  if (!room.state.consultation) {
    room.state.consultation = {
      active: true,
      specialistKey: 'atendente',
      specialistLabel: SPECIALIST_VOICE_PROFILES.atendente.label,
      cameraActive: true,
      cameraPreviewDataUrl: frameDataUrl,
      cameraFrameTs: now,
      updatedAt: now,
    };
  } else {
    room.state.consultation.active = true;
    room.state.consultation.cameraActive = true;
    room.state.consultation.cameraPreviewDataUrl = frameDataUrl;
    room.state.consultation.cameraFrameTs = now;
    room.state.consultation.updatedAt = now;
  }
  broadcastTVRoom(room, 'room:camera_frame', { frame: frameDataUrl, ts: now });
}

function findActiveTVRoomInSameResidence(residenceHash: string, excludeRoomCode?: string): TVRoomRecord | null {
  let best: TVRoomRecord | null = null;
  for (const [code, r] of tvRooms.entries()) {
    if (excludeRoomCode && code === excludeRoomCode) continue;
    recalculatePresence(r);
    if (r.tvResidenceHash === residenceHash && r.state.tvCount > 0) {
      if (!best || r.lastActivity > best.lastActivity) {
        best = r;
      }
    }
  }
  return best;
}

function broadcastTVRoom(room: TVRoomRecord, eventName: string, payload: unknown) {
  const msg = JSON.stringify({ event: eventName, payload });
  for (const client of room.clients) {
    if (client.ws.readyState === 1) {
      client.ws.send(msg);
    }
  }
}

function recalculatePresence(room: TVRoomRecord): boolean {
  const now = Date.now();
  const prevTv = room.state.tvCount;
  const prevPhone = room.state.phoneCount;

  for (const [id, ts] of room.httpTvHeartbeats.entries()) {
    if (now - ts > HTTP_HEARTBEAT_TTL_MS) {
      room.httpTvHeartbeats.delete(id);
    }
  }
  for (const [id, ts] of room.httpPhoneHeartbeats.entries()) {
    if (now - ts > HTTP_HEARTBEAT_TTL_MS) {
      room.httpPhoneHeartbeats.delete(id);
    }
  }

  let wsTvCount = 0;
  let wsPhoneCount = 0;
  for (const c of room.clients) {
    if (c.ws.readyState === 1) {
      if (c.role === 'tv') wsTvCount += 1;
      else wsPhoneCount += 1;
    }
  }

  room.state.tvCount = Math.max(wsTvCount, room.httpTvHeartbeats.size);
  room.state.phoneCount = Math.max(wsPhoneCount, room.httpPhoneHeartbeats.size);

  return prevTv !== room.state.tvCount || prevPhone !== room.state.phoneCount;
}

app.get('/api/tv-room/:code', (req, res) => {
  const code = normalizeRoomCode(req.params.code);
  const room = tvRooms.get(code);
  if (room) {
    recalculatePresence(room);
  }
  res.json({
    exists: Boolean(room),
    roomCode: code,
    tvCount: room?.state.tvCount ?? 0,
    phoneCount: room?.state.phoneCount ?? 0,
  });
});

function applyRoomStatePatch(room: TVRoomRecord, p: Record<string, unknown>) {
  room.lastActivity = Date.now();
  if (typeof p.childName === 'string') room.state.childName = p.childName;
  if (
    p.tvSection === 'caa' ||
    p.tvSection === 'rotina' ||
    p.tvSection === 'estimulos' ||
    p.tvSection === 'consulta'
  ) {
    room.state.tvSection = p.tvSection;
  }
  if (p.routine && typeof p.routine === 'object') {
    const r = p.routine as Partial<TVRoomState['routine']>;
    room.state.routine = {
      nowTitle: String(r.nowTitle ?? room.state.routine.nowTitle),
      nowIcon: String(r.nowIcon ?? room.state.routine.nowIcon),
      nextTitle: String(r.nextTitle ?? room.state.routine.nextTitle),
      nextIcon: String(r.nextIcon ?? room.state.routine.nextIcon),
    };
  }
  if ('adaptation' in p) {
    room.state.adaptation = (p.adaptation as Record<string, unknown>) || null;
  }
  if ('consultation' in p) {
    const incoming = (p.consultation as Record<string, unknown>) || null;
    if (incoming && room.state.consultation) {
      const merged: Record<string, unknown> = {
        ...room.state.consultation,
        ...incoming,
      };
      // Nunca apaga o vídeo da câmera ao vivo se um pacote de texto chegar sem thumbnail
      if (
        incoming.cameraActive !== false &&
        !incoming.cameraPreviewDataUrl &&
        typeof room.state.consultation.cameraPreviewDataUrl === 'string' &&
        room.state.consultation.cameraPreviewDataUrl.startsWith('data:image/')
      ) {
        merged.cameraPreviewDataUrl = room.state.consultation.cameraPreviewDataUrl;
        merged.cameraFrameTs = room.state.consultation.cameraFrameTs || room.latestCameraFrameTs || Date.now();
      }
      if (incoming.cameraActive === false) {
        merged.cameraPreviewDataUrl = undefined;
        room.latestCameraFrameBuf = null;
        room.latestCameraFrameTs = 0;
      }
      room.state.consultation = merged;
    } else {
      room.state.consultation = incoming;
      if (!incoming || incoming.cameraActive === false) {
        room.latestCameraFrameBuf = null;
        room.latestCameraFrameTs = 0;
      }
    }
  }
  if (p.timer && typeof p.timer === 'object') {
    const t = p.timer as Partial<TVRoomState['timer']>;
    room.state.timer = {
      totalTimerSecs: Number(t.totalTimerSecs ?? room.state.timer.totalTimerSecs),
      remainingSecs: Number(t.remainingSecs ?? room.state.timer.remainingSecs),
      timerRunning: Boolean(t.timerRunning ?? room.state.timer.timerRunning),
      updatedAt: Date.now(),
    };
  }
}

app.get('/api/tv-cast/nearby-tv', (req, res) => {
  const residenceHash = getResidenceHash(req);
  const found = findActiveTVRoomInSameResidence(residenceHash);
  if (!found) {
    res.json({ found: false, roomCode: null, tvDevice: null });
    return;
  }
  res.json({
    found: true,
    roomCode: found.state.roomCode,
    tvDevice: found.state.tvDevice,
    tvCount: found.state.tvCount,
  });
});

app.get('/api/tv-cast/live-frame.jpg', (req, res) => {
  const code = normalizeRoomCode(typeof req.query.room === 'string' ? req.query.room : DEFAULT_TV_ROOM);
  const room = tvRooms.get(code);
  if (
    !room ||
    !room.latestCameraFrameBuf ||
    Date.now() - room.latestCameraFrameTs > 25_000
  ) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.send(room.latestCameraFrameBuf);
});

app.get('/api/tv-cast/state', (req, res) => {
  const code = normalizeRoomCode(typeof req.query.room === 'string' ? req.query.room : DEFAULT_TV_ROOM);
  const room = getOrCreateTVRoom(code);
  const role = req.query.role;
  const now = Date.now();
  if (role === 'tv') {
    const tvId = typeof req.query.tvId === 'string' && req.query.tvId.trim()
      ? req.query.tvId.trim().slice(0, 64)
      : 'tv-http';
    room.httpTvHeartbeats.set(tvId, now);
    room.tvResidenceHash = getResidenceHash(req);
  } else if (role === 'phone') {
    const phoneId = typeof req.query.phoneId === 'string' && req.query.phoneId.trim()
      ? req.query.phoneId.trim().slice(0, 64)
      : 'phone-http';
    room.httpPhoneHeartbeats.set(phoneId, now);
  }
  const changed = recalculatePresence(room);
  if (changed) {
    broadcastTVRoom(room, 'room:presence', {
      tvCount: room.state.tvCount,
      phoneCount: room.state.phoneCount,
    });
  }
  res.json(room.state);
});

app.post('/api/tv-cast/sync', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const code = normalizeRoomCode(typeof body.roomCode === 'string' ? body.roomCode : DEFAULT_TV_ROOM);
  const room = getOrCreateTVRoom(code);
  const phoneId =
    typeof body.phoneId === 'string' && body.phoneId.trim()
      ? body.phoneId.trim().slice(0, 64)
      : 'phone-http';
  room.httpPhoneHeartbeats.set(phoneId, Date.now());
  recalculatePresence(room);
  applyRoomStatePatch(room, body);
  broadcastTVRoom(room, 'room:state', room.state);

  // Ponte automática na mesma residência: se não há TV nesta sala, espelha também na TV ativa do mesmo Wi-Fi!
  if (room.state.tvCount === 0) {
    const nearby = findActiveTVRoomInSameResidence(getResidenceHash(req), code);
    if (nearby) {
      nearby.httpPhoneHeartbeats.set(phoneId, Date.now());
      recalculatePresence(nearby);
      applyRoomStatePatch(nearby, body);
      broadcastTVRoom(nearby, 'room:state', nearby.state);
    }
  }

  res.json({ ok: true, state: room.state });
});

app.post('/api/tv-cast/speak', (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const code = normalizeRoomCode(typeof body.roomCode === 'string' ? body.roomCode : DEFAULT_TV_ROOM);
  const room = getOrCreateTVRoom(code);
  room.lastActivity = Date.now();
  const phoneId =
    typeof body.phoneId === 'string' && body.phoneId.trim()
      ? body.phoneId.trim().slice(0, 64)
      : 'phone-http';
  room.httpPhoneHeartbeats.set(phoneId, Date.now());
  recalculatePresence(room);
  const speakEvent = {
    id: String(body.id || ''),
    text: String(body.text || ''),
    specialistKey: typeof body.specialistKey === 'string' ? body.specialistKey : undefined,
    label: typeof body.label === 'string' ? body.label : undefined,
    nonce: Date.now(),
  };
  room.state.lastSpeak = speakEvent;
  broadcastTVRoom(room, 'room:speak', speakEvent);

  if (room.state.tvCount === 0) {
    const nearby = findActiveTVRoomInSameResidence(getResidenceHash(req), code);
    if (nearby) {
      nearby.state.lastSpeak = speakEvent;
      broadcastTVRoom(nearby, 'room:speak', speakEvent);
    }
  }

  res.json({ ok: true, speak: speakEvent });
});

app.post('/api/tv-cast/confirm-tv', (req, res) => {
  const body = (req.body || {}) as { roomCode?: string; tvDevice?: TVDeviceInfo };
  const code = normalizeRoomCode(typeof body.roomCode === 'string' ? body.roomCode : DEFAULT_TV_ROOM);
  const room = getOrCreateTVRoom(code);
  room.lastActivity = Date.now();
  room.tvResidenceHash = getResidenceHash(req);
  if (body.tvDevice && typeof body.tvDevice === 'object') {
    room.state.tvDevice = {
      brand: String(body.tvDevice.brand || 'Smart TV'),
      modelLabel: String(body.tvDevice.modelLabel || 'Smart TV vinculada'),
      systemName: String(body.tvDevice.systemName || 'Navegador da TV'),
      screenSize: String(body.tvDevice.screenSize || ''),
      detectedAutomatically: Boolean(body.tvDevice.detectedAutomatically),
      confirmedByUser: Boolean(body.tvDevice.confirmedByUser),
      confirmedAt: body.tvDevice.confirmedAt || (body.tvDevice.confirmedByUser ? new Date().toISOString() : undefined),
    };
    broadcastTVRoom(room, 'room:state', room.state);
  }
  res.json({ ok: true, state: room.state });
});

app.post('/api/tv-cast/frame', (req, res) => {
  const body = (req.body || {}) as {
    roomCode?: string;
    phoneId?: string;
    frame?: string;
  };
  const code = normalizeRoomCode(typeof body.roomCode === 'string' ? body.roomCode : DEFAULT_TV_ROOM);
  const frame = typeof body.frame === 'string' ? body.frame : '';
  if (!frame.startsWith('data:image/') || frame.length > 420_000) {
    res.status(400).json({ ok: false });
    return;
  }
  const room = getOrCreateTVRoom(code);
  const phoneId =
    typeof body.phoneId === 'string' && body.phoneId.trim()
      ? body.phoneId.trim().slice(0, 64)
      : 'phone-http';
  room.httpPhoneHeartbeats.set(phoneId, Date.now());
  recalculatePresence(room);
  storeCameraFrameOnRoom(room, frame);

  // Ponte automática na mesma residência: se a TV abriu com outro código no mesmo Wi-Fi, entrega o vídeo ao vivo nela também!
  if (room.state.tvCount === 0) {
    const nearby = findActiveTVRoomInSameResidence(getResidenceHash(req), code);
    if (nearby) {
      nearby.httpPhoneHeartbeats.set(phoneId, Date.now());
      recalculatePresence(nearby);
      storeCameraFrameOnRoom(nearby, frame);
    }
  }

  res.json({ ok: true, ts: room.latestCameraFrameTs });
});

app.post('/api/tv-cast/register-phone', (req, res) => {
  const body = (req.body || {}) as {
    roomCode?: string;
    phoneDevice?: { brand?: string; modelLabel?: string; connectedAt?: string };
  };
  const code = normalizeRoomCode(typeof body.roomCode === 'string' ? body.roomCode : DEFAULT_TV_ROOM);
  const room = getOrCreateTVRoom(code);
  room.lastActivity = Date.now();
  if (body.phoneDevice && typeof body.phoneDevice === 'object') {
    room.state.phoneDevice = {
      brand: String(body.phoneDevice.brand || 'Celular'),
      modelLabel: String(body.phoneDevice.modelLabel || 'Celular conectado'),
      connectedAt: body.phoneDevice.connectedAt || new Date().toISOString(),
    };
    broadcastTVRoom(room, 'room:state', room.state);
  }
  res.json({ ok: true, state: room.state });
});

// Controle de Conexões ao Vivo (Anti-sobrecarga + Máx. 3 aparelhos por usuário + Máx. 3 por residência)
const OPERATOR_OWNER_EMAIL = 'fgeraldooliveira@gmail.com';
const SESSION_TTL_MS = 38_000;

interface LiveAppSession {
  sessionId: string;
  deviceId: string;
  userKey: string;
  userLabel: string;
  userEmail: string;
  deviceLabel: string;
  residenceHash: string;
  isOwner: boolean;
  connectedAt: number;
  lastSeenAt: number;
}

const activeAppSessions = new Map<string, LiveAppSession>();
const kickedSessions = new Map<string, number>();

const operatorConnectionSettings = {
  maxGlobalOnlineUsers: 60,
  maxDevicesPerUser: 3,
  maxPerResidence: 3,
  pauseNewConnections: false,
};

let cachedFirebaseWebApiKey: string | null = null;
function getFirebaseWebApiKey(): string {
  if (cachedFirebaseWebApiKey !== null) return cachedFirebaseWebApiKey;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      cachedFirebaseWebApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
      return cachedFirebaseWebApiKey;
    }
  } catch {
    // Ignore config read error
  }
  cachedFirebaseWebApiKey = '';
  return '';
}

const verifiedTokenCache = new Map<string, { email: string; verified: boolean; exp: number }>();

async function verifyFirebaseIdTokenEmail(
  idToken: string
): Promise<{ email: string; verified: boolean } | null> {
  if (!idToken || idToken.length < 40) return null;
  const now = Date.now();
  const cached = verifiedTokenCache.get(idToken);
  if (cached && cached.exp > now) {
    return { email: cached.email, verified: cached.verified };
  }
  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.email) return null;
    const result = {
      email: u.email.toLowerCase(),
      verified: Boolean(u.emailVerified),
    };
    verifiedTokenCache.set(idToken, { ...result, exp: now + 5 * 60 * 1000 });
    return result;
  } catch {
    return null;
  }
}

async function verifyOperatorFromRequest(req: express.Request): Promise<boolean> {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const info = await verifyFirebaseIdTokenEmail(token);
  return Boolean(info && info.verified && info.email === OPERATOR_OWNER_EMAIL);
}

function getResidenceHash(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  let ip = '';
  if (typeof fwd === 'string' && fwd.trim()) {
    ip = fwd.split(',')[0].trim();
  } else if (Array.isArray(fwd) && fwd[0]) {
    ip = fwd[0].split(',')[0].trim();
  } else {
    ip = req.socket?.remoteAddress || 'unknown';
  }
  const normalized = ip.replace(/^::ffff:/i, '');
  return `res_${crypto.createHash('sha256').update(`lohan_res::${normalized}`).digest('hex').slice(0, 10)}`;
}

function pruneExpiredAppSessions() {
  const now = Date.now();
  for (const [id, sess] of activeAppSessions.entries()) {
    if (now - sess.lastSeenAt > SESSION_TTL_MS) {
      activeAppSessions.delete(id);
    }
  }
  for (const [id, ts] of kickedSessions.entries()) {
    if (now - ts > 15 * 60 * 1000) {
      kickedSessions.delete(id);
    }
  }
}

app.post('/api/sessions/heartbeat', async (req, res) => {
  pruneExpiredAppSessions();
  const body = (req.body || {}) as {
    sessionId?: string;
    deviceId?: string;
    userId?: string;
    userLabel?: string;
    deviceLabel?: string;
    forceTakeover?: boolean;
  };

  const sessionId = String(body.sessionId || '').trim().slice(0, 80);
  const deviceId = String(body.deviceId || sessionId).trim().slice(0, 80);
  if (!sessionId) {
    res.status(400).json({ allowed: false, reason: 'invalid_session' });
    return;
  }

  // Verifica se o operador desconectou esta sessão
  if (kickedSessions.has(sessionId) && !body.forceTakeover) {
    res.json({
      allowed: false,
      reason: 'operator_disconnected',
      message:
        'Esta sessão foi encerrada pelo operador do aplicativo para manter o servidor estável. Toque em "Reconectar" se precisar voltar.',
    });
    return;
  }

  let verifiedEmail = '';
  let isOwner = false;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    const info = await verifyFirebaseIdTokenEmail(authHeader.slice(7).trim());
    if (info) {
      verifiedEmail = info.email;
      isOwner = info.verified && info.email === OPERATOR_OWNER_EMAIL;
    }
  }

  const residenceHash = getResidenceHash(req);
  const userKey = String(body.userId || verifiedEmail || `guest_${residenceHash}`).slice(0, 100);
  const userLabel = String(body.userLabel || (isOwner ? 'Proprietário' : 'Família')).slice(0, 80);
  const deviceLabel = String(body.deviceLabel || 'Aparelho').slice(0, 80);
  const now = Date.now();

  const existingSelf = activeAppSessions.get(sessionId);
  if (existingSelf) {
    existingSelf.lastSeenAt = now;
    existingSelf.userKey = userKey;
    existingSelf.userLabel = userLabel;
    existingSelf.userEmail = verifiedEmail || existingSelf.userEmail;
    existingSelf.deviceLabel = deviceLabel;
    existingSelf.isOwner = isOwner;
    res.json({
      allowed: true,
      limits: {
        maxDevicesPerUser: operatorConnectionSettings.maxDevicesPerUser,
        maxPerResidence: operatorConnectionSettings.maxPerResidence,
      },
    });
    return;
  }

  // Proprietário nunca fica bloqueado para poder administrar o app
  if (!isOwner) {
    if (operatorConnectionSettings.pauseNewConnections) {
      res.json({
        allowed: false,
        reason: 'paused_by_operator',
        message:
          'O operador pausou temporariamente novas conexões para evitar sobrecarga no servidor. Tente novamente em alguns minutos.',
      });
      return;
    }

    // 1. Limite global de pessoas simultâneas
    const nonOwnerCount = Array.from(activeAppSessions.values()).filter((s) => !s.isOwner).length;
    if (nonOwnerCount >= operatorConnectionSettings.maxGlobalOnlineUsers) {
      res.json({
        allowed: false,
        reason: 'server_capacity',
        message: `O aplicativo atingiu o limite simultâneo configurado pelo operador (${operatorConnectionSettings.maxGlobalOnlineUsers} conexões) para não travar. Aguarde um instante e tente novamente.`,
      });
      return;
    }

    // 2. Regra de mesma residência: até 3 aparelhos conectados na mesma rede/Wi-Fi (incluindo TV)
    const sameResidenceOthers = Array.from(activeAppSessions.values()).filter(
      (s) => !s.isOwner && s.residenceHash === residenceHash && s.sessionId !== sessionId && s.deviceId !== deviceId
    );
    if (sameResidenceOthers.length >= operatorConnectionSettings.maxPerResidence) {
      if (body.forceTakeover) {
        const overflowCount =
          sameResidenceOthers.length - operatorConnectionSettings.maxPerResidence + 1;
        const oldestToEvict = sameResidenceOthers
          .sort((a, b) => a.lastSeenAt - b.lastSeenAt)
          .slice(0, Math.max(1, overflowCount));
        for (const other of oldestToEvict) {
          activeAppSessions.delete(other.sessionId);
          kickedSessions.set(other.sessionId, now);
        }
      } else {
        const currentHolder = sameResidenceOthers[0];
        const maxRes = operatorConnectionSettings.maxPerResidence;
        res.json({
          allowed: false,
          reason: 'residence_limit',
          activeDeviceLabel: sameResidenceOthers.map((s) => s.deviceLabel).join(', ') || currentHolder?.deviceLabel || 'Outros aparelhos na mesma casa',
          message: `Já existem ${sameResidenceOthers.length} aparelho(s) conectado(s) na mesma residência. Para evitar sobrecarga, o limite é de até ${maxRes} aparelho(s) por residência ao mesmo tempo (incluindo Smart TV).`,
        });
        return;
      }
    }

    // 3. Regra de até 3 aparelhos por usuário (em locais diferentes)
    if (body.userId || verifiedEmail) {
      const sameUserOthers = Array.from(activeAppSessions.values()).filter(
        (s) => !s.isOwner && s.userKey === userKey && s.sessionId !== sessionId && s.deviceId !== deviceId
      );
      if (sameUserOthers.length >= operatorConnectionSettings.maxDevicesPerUser) {
        if (body.forceTakeover) {
          const oldest = sameUserOthers.sort((a, b) => a.lastSeenAt - b.lastSeenAt)[0];
          if (oldest) {
            activeAppSessions.delete(oldest.sessionId);
            kickedSessions.set(oldest.sessionId, now);
          }
        } else {
          res.json({
            allowed: false,
            reason: 'user_device_limit',
            message: `Sua conta já atingiu o limite máximo de ${operatorConnectionSettings.maxDevicesPerUser} aparelhos conectados. Desconecte um aparelho ou toque em "Assumir neste aparelho".`,
          });
          return;
        }
      }
    }
  }

  kickedSessions.delete(sessionId);
  activeAppSessions.set(sessionId, {
    sessionId,
    deviceId,
    userKey,
    userLabel,
    userEmail: verifiedEmail,
    deviceLabel,
    residenceHash,
    isOwner,
    connectedAt: now,
    lastSeenAt: now,
  });

  res.json({
    allowed: true,
    limits: {
      maxDevicesPerUser: operatorConnectionSettings.maxDevicesPerUser,
      maxPerResidence: operatorConnectionSettings.maxPerResidence,
    },
  });
});

app.post('/api/sessions/leave', (req, res) => {
  const sessionId = String((req.body as { sessionId?: string })?.sessionId || '').trim();
  if (sessionId) {
    activeAppSessions.delete(sessionId);
  }
  res.json({ ok: true });
});

app.get('/api/operator/connections', async (req, res) => {
  const authorized = await verifyOperatorFromRequest(req);
  if (!authorized) {
    res.status(403).json({ error: 'Acesso restrito ao operador proprietário do aplicativo.' });
    return;
  }
  pruneExpiredAppSessions();
  let connectedTVs = 0;
  for (const room of tvRooms.values()) {
    recalculatePresence(room);
    connectedTVs += room.state.tvCount;
  }
  const sessions = Array.from(activeAppSessions.values())
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .map((s) => ({
      sessionId: s.sessionId,
      userLabel: s.userLabel,
      deviceLabel: s.deviceLabel,
      residenceCode: s.residenceHash.toUpperCase(),
      isOwner: s.isOwner,
      connectedAt: s.connectedAt,
      lastSeenAt: s.lastSeenAt,
    }));
  const uniqueResidences = new Set(sessions.map((s) => s.residenceCode)).size;

  res.json({
    totalOnline: sessions.length,
    uniqueResidences,
    connectedTVs,
    settings: { ...operatorConnectionSettings },
    sessions,
  });
});

app.post('/api/operator/settings', async (req, res) => {
  const authorized = await verifyOperatorFromRequest(req);
  if (!authorized) {
    res.status(403).json({ error: 'Acesso restrito ao operador proprietário do aplicativo.' });
    return;
  }
  const body = (req.body || {}) as {
    maxGlobalOnlineUsers?: number;
    maxDevicesPerUser?: number;
    maxPerResidence?: number;
    pauseNewConnections?: boolean;
  };
  if (typeof body.maxGlobalOnlineUsers === 'number') {
    operatorConnectionSettings.maxGlobalOnlineUsers = Math.max(
      1,
      Math.min(500, Math.round(body.maxGlobalOnlineUsers))
    );
  }
  if (typeof body.maxDevicesPerUser === 'number') {
    operatorConnectionSettings.maxDevicesPerUser = Math.max(
      1,
      Math.min(3, Math.round(body.maxDevicesPerUser))
    );
  }
  if (typeof body.maxPerResidence === 'number') {
    operatorConnectionSettings.maxPerResidence = Math.max(
      1,
      Math.min(3, Math.round(body.maxPerResidence))
    );
  }
  if (typeof body.pauseNewConnections === 'boolean') {
    operatorConnectionSettings.pauseNewConnections = body.pauseNewConnections;
  }
  res.json({ ok: true, settings: { ...operatorConnectionSettings } });
});

app.post('/api/operator/disconnect', async (req, res) => {
  const authorized = await verifyOperatorFromRequest(req);
  if (!authorized) {
    res.status(403).json({ error: 'Acesso restrito ao operador proprietário do aplicativo.' });
    return;
  }
  const body = (req.body || {}) as { sessionId?: string; disconnectAllGuests?: boolean };
  const now = Date.now();
  if (body.disconnectAllGuests) {
    for (const [id, s] of activeAppSessions.entries()) {
      if (!s.isOwner) {
        activeAppSessions.delete(id);
        kickedSessions.set(id, now);
      }
    }
    res.json({ ok: true });
    return;
  }
  const targetId = String(body.sessionId || '').trim();
  if (targetId && activeAppSessions.has(targetId)) {
    activeAppSessions.delete(targetId);
    kickedSessions.set(targetId, now);
  }
  res.json({ ok: true });
});

function crc32Buffer(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildStoreZip(entries: { name: string; data: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const crc = crc32Buffer(entry.data);
    const size = entry.data.length;

    const localHeader = Buffer.alloc(30 + nameBuf.length);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8
    localHeader.writeUInt16LE(0, 8); // store
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(size, 18);
    localHeader.writeUInt32LE(size, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBuf.copy(localHeader, 30);

    localParts.push(localHeader, entry.data);

    const centralHeader = Buffer.alloc(46 + nameBuf.length);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBuf.copy(centralHeader, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

const TV_SPECIALIST_PORTRAIT_FILES: Record<string, string> = {
  atendente: 'attendant_virtual_portrait_1796940159054.jpg',
  to: 'therapist_to_portrait_1796940159208.jpg',
  psico: 'psychologist_aba_portrait_1796940161644.jpg',
  fono: 'speech_therapist_portrait_1796940160437.jpg',
  psiquiatra: 'child_psychiatrist_portrait_1796940161828.jpg',
  pedagoga: 'pedagoga_clara_portrait_1797005683990.jpg',
  nutri: 'nutritionist_support_portrait_1796940161896.jpg',
};

app.get('/api/tv-app/specialist-portrait/:key', (req, res) => {
  const key = String(req.params.key || 'atendente').toLowerCase();
  const filename =
    TV_SPECIALIST_PORTRAIT_FILES[key] || TV_SPECIALIST_PORTRAIT_FILES.atendente;
  const imgPath = path.resolve(__dirname, 'src', 'assets', 'images', filename);
  if (!fs.existsSync(imgPath)) {
    res.status(404).send('Imagem não encontrada.');
    return;
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(imgPath);
});

app.get('/api/tv-app/qr', async (req, res) => {
  const text = typeof req.query.text === 'string' && req.query.text.trim()
    ? req.query.text.trim().slice(0, 500)
    : 'https://lohan-consulta.onrender.com/?tab=tv&controle=DIRETO';
  try {
    const pngBuf = await QRCode.toBuffer(text, {
      width: 220,
      margin: 2,
      color: { dark: '#0F2925', light: '#FFFFFF' },
    });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(pngBuf);
  } catch {
    res.status(500).send('Erro ao gerar QR Code.');
  }
});

function isSmartTVUserAgent(userAgent: string): boolean {
  const ua = (userAgent || '').toLowerCase();
  return (
    ua.includes('tizen') ||
    ua.includes('smart-tv') ||
    ua.includes('smarttv') ||
    ua.includes('web0s') ||
    ua.includes('webos') ||
    ua.includes('netcast') ||
    ua.includes('vidaa') ||
    ua.includes('hbbtv')
  );
}

app.get(['/', '/tv', '/tv/'], (req, res, next) => {
  const ua = req.get('user-agent') || '';
  if (
    isSmartTVUserAgent(ua) &&
    req.query.mobile !== '1' &&
    typeof req.query.controle !== 'string'
  ) {
    const rawRoom =
      typeof req.query.tv === 'string'
        ? req.query.tv
        : typeof req.query.room === 'string'
        ? req.query.room
        : DEFAULT_TV_ROOM;
    const room = normalizeRoomCode(rawRoom);
    res.redirect(302, `/tv-app?tv=${encodeURIComponent(room)}`);
    return;
  }
  next();
});

app.get(['/tv-app', '/tv-app/'], (req, res) => {
  const rawRoom = typeof req.query.tv === 'string'
    ? req.query.tv
    : typeof req.query.room === 'string'
    ? req.query.room
    : DEFAULT_TV_ROOM;
  const initialRoom = normalizeRoomCode(rawRoom);
  const host = req.get('host') || 'lohan-consulta.onrender.com';
  const publicHost =
    host.startsWith('ais-dev-') || host.startsWith('ais-pre-')
      ? 'lohan-consulta.onrender.com'
      : host;
  const proto = req.headers['x-forwarded-proto'] === 'http' ? 'http' : 'https';
  const publicOrigin = `${proto}://${publicHost}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(renderCompatTVAppHtml({ initialRoom, publicOrigin }));
});

app.get('/api/tv-app/samsung-tizen-zip', (req, res) => {
  const rawOrigin = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';
  const reqHost = req.get('host') || 'lohan-consulta.onrender.com';
  const fallbackHost =
    reqHost.startsWith('ais-dev-') || reqHost.startsWith('ais-pre-')
      ? 'lohan-consulta.onrender.com'
      : reqHost;
  let targetOrigin = `https://${fallbackHost}`;
  if (rawOrigin.startsWith('https://') || rawOrigin.startsWith('http://')) {
    try {
      targetOrigin = new URL(rawOrigin).origin;
    } catch {
      // Fallback to host
    }
  }
  const tvUrl = `${targetOrigin}/tv-app`;

  const configXml = `<?xml version="1.0" encoding="UTF-8"?>
<widget xmlns:tizen="http://tizen.org/ns/widgets" xmlns="http://www.w3.org/ns/widgets" id="http://lohanconsulta.app/tv" version="1.0.0" viewmodes="maximized">
  <tizen:application id="lohanTV001.LohanConsultaTV" package="lohanTV001" required_version="5.0"/>
  <content src="index.html"/>
  <feature name="http://tizen.org/feature/screen.size.all"/>
  <icon src="icon.png"/>
  <name>Lohan Consulta TV</name>
  <tizen:privilege name="http://tizen.org/privilege/internet"/>
  <tizen:privilege name="http://tizen.org/privilege/tv.inputdevice"/>
  <access origin="*" subdomains="true"/>
  <tizen:profile name="tv-samsung"/>
  <tizen:setting screen-orientation="landscape" context-menu="disable" background-support="disable" encryption="disable" install-location="auto" hwkey-event="enable"/>
</widget>
`;

  const tizenIndexHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1920, height=1080, initial-scale=1.0" />
  <title>Lohan Consulta TV</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #0D211E; color: #fff; font-family: sans-serif; overflow: hidden; }
    iframe { border: 0; width: 100vw; height: 100vh; display: block; }
    .loading { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; background: #0D211E; z-index: 10; }
    .loading.hidden { display: none; }
  </style>
</head>
<body>
  <div id="loading" class="loading">
    <strong style="font-size: 28px; color: #F4C983;">Lohan Consulta TV</strong>
    <span style="font-size: 18px; color: #CBE2DD;">Conectando ao painel do celular...</span>
  </div>
  <iframe id="tvFrame" src="${tvUrl}" allow="autoplay; fullscreen"></iframe>
  <script>
    var frame = document.getElementById('tvFrame');
    var loading = document.getElementById('loading');
    frame.addEventListener('load', function() { loading.classList.add('hidden'); });
    document.addEventListener('keydown', function(e) {
      if (e.keyCode === 10009 && window.tizen && window.tizen.application) {
        try { window.tizen.application.getCurrentApplication().exit(); } catch (err) {}
      }
    });
  </script>
</body>
</html>
`;

  const readmeTxt = `LOHAN CONSULTA TV - PACOTE PARA SMART TV SAMSUNG (TIZEN)

Este pacote ZIP contem o projeto Tizen Web App (config.xml + index.html + icon.png)
que abre o Lohan Consulta TV (${tvUrl}) em tela cheia na Smart TV Samsung.

PASSO A PASSO PARA INSTALAR VIA COMPUTADOR (MODO DESENVOLVEDOR):
1. Instale o Samsung Tizen Studio no computador (com extensao TV Extensions).
2. Na Smart TV Samsung, va em Apps -> digite 12345 no controle remoto -> ative o "Developer Mode" e informe o IP do seu computador.
3. No Tizen Studio, importe este projeto (ou crie um projeto Web TV vazio e substitua config.xml, index.html e icon.png pelos arquivos deste ZIP).
4. Conecte pelo Device Manager ao IP da sua TV Samsung e clique em "Run As -> Tizen Web Application" para instalar o icone "Lohan Consulta TV" direto na TV.

ALTERNATIVA SEM COMPUTADOR:
Se o seu aplicativo ja estiver publicado (Publish), basta abrir o navegador "Internet" na propria Smart TV Samsung, acessar ${tvUrl} e tocar no menu do navegador em "Adicionar a Tela Inicial / Favoritos".
`;

  const iconPath = path.resolve(__dirname, 'public', 'pwa-192x192.png');
  const iconBuf = fs.existsSync(iconPath) ? fs.readFileSync(iconPath) : Buffer.alloc(0);

  const zipBuf = buildStoreZip([
    { name: 'config.xml', data: Buffer.from(configXml, 'utf8') },
    { name: 'index.html', data: Buffer.from(tizenIndexHtml, 'utf8') },
    ...(iconBuf.length > 0 ? [{ name: 'icon.png', data: iconBuf }] : []),
    { name: 'LEIA-ME-TV-SAMSUNG.txt', data: Buffer.from(readmeTxt, 'utf8') },
  ]);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="LohanConsultaTV-Tizen.zip"');
  res.send(zipBuf);
});

setInterval(() => {
  const cutoff = Date.now() - 4 * 60 * 60 * 1000;
  for (const [code, room] of tvRooms.entries()) {
    if (room.clients.size === 0 && room.lastActivity < cutoff) {
      tvRooms.delete(code);
    }
  }
}, 15 * 60 * 1000).unref();

async function startServer() {
  const httpServer = http.createServer(app);
  const tvWss = new WebSocketServer({ noServer: true });

  tvWss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws/tv-cast', 'http://localhost');
    const roomCode = normalizeRoomCode(url.searchParams.get('room'));
    const roleParam = url.searchParams.get('role') === 'tv' ? 'tv' : 'phone';

    const room = getOrCreateTVRoom(roomCode);
    const clientResidenceHash = getResidenceHash(req as unknown as express.Request);
    if (roleParam === 'tv') {
      room.tvResidenceHash = clientResidenceHash;
    }
    const client: TVRoomClient = { ws, role: roleParam };
    room.clients.add(client);
    recalculatePresence(room);

    // Sincronização inicial imediata ao conectar
    ws.send(JSON.stringify({ event: 'room:state', payload: room.state }));
    broadcastTVRoom(room, 'room:presence', {
      tvCount: room.state.tvCount,
      phoneCount: room.state.phoneCount,
    });

    ws.on('message', (rawData) => {
      try {
        const parsed = JSON.parse(String(rawData)) as {
          event?: string;
          payload?: Record<string, unknown>;
        };
        room.lastActivity = Date.now();

        if (parsed.event === 'phone:sync_state' && parsed.payload) {
          applyRoomStatePatch(room, parsed.payload);
          broadcastTVRoom(room, 'room:state', room.state);
          if (room.state.tvCount === 0) {
            const nearby = findActiveTVRoomInSameResidence(clientResidenceHash, roomCode);
            if (nearby) {
              applyRoomStatePatch(nearby, parsed.payload);
              broadcastTVRoom(nearby, 'room:state', nearby.state);
            }
          }
        } else if (
          parsed.event === 'phone:camera_frame' &&
          typeof parsed.payload?.frame === 'string' &&
          parsed.payload.frame.startsWith('data:image/') &&
          parsed.payload.frame.length <= 420_000
        ) {
          const frame = parsed.payload.frame;
          storeCameraFrameOnRoom(room, frame);
          if (room.state.tvCount === 0) {
            const nearby = findActiveTVRoomInSameResidence(clientResidenceHash, roomCode);
            if (nearby) {
              storeCameraFrameOnRoom(nearby, frame);
            }
          }
        } else if (parsed.event === 'phone:speak' && parsed.payload) {
          const speakEvent = {
            id: String(parsed.payload.id || ''),
            text: String(parsed.payload.text || ''),
            specialistKey:
              typeof parsed.payload.specialistKey === 'string'
                ? parsed.payload.specialistKey
                : undefined,
            label:
              typeof parsed.payload.label === 'string'
                ? parsed.payload.label
                : undefined,
            nonce: Date.now(),
          };
          room.state.lastSpeak = speakEvent;
          broadcastTVRoom(room, 'room:speak', speakEvent);
          if (room.state.tvCount === 0) {
            const nearby = findActiveTVRoomInSameResidence(clientResidenceHash, roomCode);
            if (nearby) {
              nearby.state.lastSpeak = speakEvent;
              broadcastTVRoom(nearby, 'room:speak', speakEvent);
            }
          }
        } else if (
          (parsed.event === 'tv:register_device' || parsed.event === 'phone:confirm_tv') &&
          parsed.payload?.tvDevice
        ) {
          const dev = parsed.payload.tvDevice as Partial<TVDeviceInfo>;
          room.state.tvDevice = {
            brand: String(dev.brand || 'Smart TV'),
            modelLabel: String(dev.modelLabel || 'Smart TV vinculada'),
            systemName: String(dev.systemName || 'Navegador da TV'),
            screenSize: String(dev.screenSize || ''),
            detectedAutomatically: Boolean(dev.detectedAutomatically),
            confirmedByUser: Boolean(dev.confirmedByUser),
            confirmedAt: dev.confirmedAt || (dev.confirmedByUser ? new Date().toISOString() : undefined),
          };
          broadcastTVRoom(room, 'room:state', room.state);
        } else if (parsed.event === 'phone:register_device' && parsed.payload?.phoneDevice) {
          const pDev = parsed.payload.phoneDevice as {
            brand?: string;
            modelLabel?: string;
            connectedAt?: string;
          };
          room.state.phoneDevice = {
            brand: String(pDev.brand || 'Celular'),
            modelLabel: String(pDev.modelLabel || 'Celular conectado'),
            connectedAt: pDev.connectedAt || new Date().toISOString(),
          };
          broadcastTVRoom(room, 'room:state', room.state);
        } else if (parsed.event === 'tv:request_sync') {
          ws.send(JSON.stringify({ event: 'room:state', payload: room.state }));
        }
      } catch {
        // Ignora mensagens malformadas sem derrubar o servidor
      }
    });

    ws.on('close', () => {
      room.clients.delete(client);
      recalculatePresence(room);
      broadcastTVRoom(room, 'room:presence', {
        tvCount: room.state.tvCount,
        phoneCount: room.state.phoneCount,
      });
    });
  });

  httpServer.on('upgrade', (req, socket, head) => {
    if (req.url && req.url.startsWith('/ws/tv-cast')) {
      tvWss.handleUpgrade(req, socket, head, (ws) => {
        tvWss.emit('connection', ws, req);
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Lohan Consulta server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
