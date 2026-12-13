import type {
  CaregiverExerciseGuide,
  ChildProfile,
  InteractiveObjectShowcase,
} from '../types';

interface VisualMatcher {
  iconKey: string;
  category: string;
  keywords: string[];
  accentColor: string;
  bgColor: string;
  defaultPrompt: (name: string, childName?: string) => string;
  svg: string;
}

const VISUAL_MATCHERS: VisualMatcher[] = [
  {
    iconKey: 'car',
    category: 'Veículo favorito',
    keywords: ['carr', 'carro', 'veicul', 'caminh', 'onib', 'ônib', 'moto', 'roda', 'trator', 'hot wheels'],
    accentColor: '#1E6B9B',
    bgColor: '#E6F4FC',
    defaultPrompt: (name, child) =>
      `Olha o ${name}${child ? `, ${child}` : ''}! Aponta com o dedinho onde está a roda! Vruuum!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#E6F4FC"/><rect x="18" y="106" width="184" height="10" rx="5" fill="#BBD9EA"/><path d="M36 92 L46 62 C50 50 60 44 74 44 L134 44 C150 44 162 52 170 66 L186 72 C194 75 198 82 198 92 Z" fill="#2374AB"/><path d="M62 64 L72 52 L112 52 L112 64 Z" fill="#D7F0FF"/><path d="M120 64 L120 52 L144 52 C152 52 158 58 162 64 Z" fill="#D7F0FF"/><rect x="184" y="76" width="12" height="8" rx="4" fill="#F4C983"/><circle cx="70" cy="96" r="18" fill="#182422"/><circle cx="70" cy="96" r="8" fill="#DCE4E1"/><circle cx="158" cy="96" r="18" fill="#182422"/><circle cx="158" cy="96" r="8" fill="#DCE4E1"/></svg>`,
  },
  {
    iconKey: 'train',
    category: 'Transporte favorito',
    keywords: ['trem', 'locomotiv', 'metrô', 'metro', 'trilho'],
    accentColor: '#9A4716',
    bgColor: '#FFF1E6',
    defaultPrompt: (name, child) =>
      `Piuííí! Olha o ${name}${child ? `, ${child}` : ''}! Vamos imitar o som dele juntos: piuííí!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#FFF1E6"/><circle cx="62" cy="28" r="10" fill="#FFFFFF"/><circle cx="78" cy="22" r="13" fill="#FFFFFF"/><rect x="52" y="38" width="16" height="24" rx="4" fill="#22312E"/><rect x="40" y="58" width="136" height="40" rx="10" fill="#C75B24"/><rect x="116" y="34" width="54" height="32" rx="8" fill="#2E6F67"/><rect x="126" y="42" width="34" height="18" rx="4" fill="#E8F6F3"/><circle cx="64" cy="102" r="14" fill="#182422"/><circle cx="106" cy="102" r="14" fill="#182422"/><circle cx="152" cy="102" r="14" fill="#182422"/><circle cx="64" cy="102" r="5" fill="#F4C983"/><circle cx="106" cy="102" r="5" fill="#F4C983"/><circle cx="152" cy="102" r="5" fill="#F4C983"/></svg>`,
  },
  {
    iconKey: 'dino',
    category: 'Animal favorito',
    keywords: ['dino', 'dinossaur', 't-rex', 'drag'],
    accentColor: '#2E6F67',
    bgColor: '#E8F6F1',
    defaultPrompt: (name, child) =>
      `Uau! Olha o ${name}${child ? `, ${child}` : ''}! Que som o dinossauro faz? Roooar!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#E8F6F1"/><path d="M52 108 C42 96 42 74 56 64 C66 56 82 54 96 58 L112 34 C118 24 134 22 146 28 C156 32 162 42 156 50 C150 58 134 56 128 60 L122 86 C130 92 134 102 134 112 L114 112 L114 96 L88 96 L88 112 L68 112 C62 112 56 111 52 108 Z" fill="#2E8B6E"/><circle cx="138" cy="36" r="4" fill="#182422"/><path d="M138 46 Q146 50 154 46" stroke="#182422" stroke-width="3" fill="none" stroke-linecap="round"/><polygon points="88,52 96,42 102,54" fill="#F4C983"/><polygon points="72,56 78,46 86,56" fill="#F4C983"/><polygon points="56,64 60,54 68,62" fill="#F4C983"/></svg>`,
  },
  {
    iconKey: 'ball',
    category: 'Brincadeira ativa',
    keywords: ['bola', 'futebol', 'basquete', 'chute', 'gol'],
    accentColor: '#B84A24',
    bgColor: '#FDF2EA',
    defaultPrompt: (name, child) =>
      `Olha a ${name}${child ? `, ${child}` : ''}! Vamos jogar e contar até três juntos: um, dois, três!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#FDF2EA"/><circle cx="110" cy="70" r="46" fill="#FFFFFF" stroke="#182422" stroke-width="4"/><polygon points="110,48 128,61 121,82 99,82 92,61" fill="#182422"/><line x1="110" y1="48" x2="110" y2="25" stroke="#182422" stroke-width="3"/><line x1="128" y1="61" x2="152" y2="54" stroke="#182422" stroke-width="3"/><line x1="121" y1="82" x2="138" y2="104" stroke="#182422" stroke-width="3"/><line x1="99" y1="82" x2="82" y2="104" stroke="#182422" stroke-width="3"/><line x1="92" y1="61" x2="68" y2="54" stroke="#182422" stroke-width="3"/></svg>`,
  },
  {
    iconKey: 'music',
    category: 'Estímulo musical',
    keywords: ['music', 'músic', 'canta', 'som', 'viol', 'piano', 'galinha', 'bita', 'cantiga', 'danç'],
    accentColor: '#6D3FA3',
    bgColor: '#F3ECFA',
    defaultPrompt: (name, child) =>
      `Que legal, ${name}${child ? `, ${child}` : ''}! Vamos bater palmas bem devagar no ritmo da música!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#F3ECFA"/><path d="M84 96 L84 40 L152 28 L152 84" stroke="#6D3FA3" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="72" cy="98" r="16" fill="#6D3FA3"/><circle cx="140" cy="86" r="16" fill="#2E6F67"/><circle cx="48" cy="44" r="6" fill="#F4C983"/><circle cx="176" cy="48" r="8" fill="#F4C983"/><circle cx="172" cy="104" r="5" fill="#B592DE"/></svg>`,
  },
  {
    iconKey: 'blocks',
    category: 'Construção & encaixe',
    keywords: ['bloco', 'lego', 'montar', 'encaix', 'torre', 'pecin', 'peç', 'quebra', 'puzzle'],
    accentColor: '#C57B1A',
    bgColor: '#FDF6E6',
    defaultPrompt: (name, child) =>
      `Olha os ${name}${child ? `, ${child}` : ''}! Vamos empilhar uma peça em cima da outra juntos?`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#FDF6E6"/><rect x="44" y="80" width="60" height="36" rx="8" fill="#2374AB"/><rect x="54" y="72" width="14" height="10" rx="3" fill="#2374AB"/><rect x="80" y="72" width="14" height="10" rx="3" fill="#2374AB"/><rect x="114" y="80" width="60" height="36" rx="8" fill="#2E8B6E"/><rect x="124" y="72" width="14" height="10" rx="3" fill="#2E8B6E"/><rect x="150" y="72" width="14" height="10" rx="3" fill="#2E8B6E"/><rect x="78" y="40" width="64" height="36" rx="8" fill="#E07A3D"/><rect x="88" y="32" width="14" height="10" rx="3" fill="#E07A3D"/><rect x="118" y="32" width="14" height="10" rx="3" fill="#E07A3D"/></svg>`,
  },
  {
    iconKey: 'water',
    category: 'Estímulo sensorial',
    keywords: ['água', 'agua', 'bolha', 'sabão', 'sabao', 'banho', 'piscin', 'peix', 'mar', 'tubar'],
    accentColor: '#157299',
    bgColor: '#E7F6FC',
    defaultPrompt: (name, child) =>
      `Olha que lindo, ${name}${child ? `, ${child}` : ''}! Vamos soprar bem devagarinho como se fosse uma bolha!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#E7F6FC"/><circle cx="78" cy="74" r="30" fill="#B8E7FA" stroke="#157299" stroke-width="4"/><circle cx="68" cy="64" r="7" fill="#FFFFFF"/><circle cx="140" cy="54" r="22" fill="#CBEFFC" stroke="#2E6F67" stroke-width="4"/><circle cx="133" cy="46" r="5" fill="#FFFFFF"/><circle cx="152" cy="96" r="14" fill="#D8F3FE" stroke="#157299" stroke-width="3"/></svg>`,
  },
  {
    iconKey: 'animal',
    category: 'Bichinho amigo',
    keywords: ['cachorr', 'cão', 'cao', 'gato', 'gatinh', 'bich', 'animal', 'urso', 'ursinh', 'peluc', 'pelúc', 'pássar', 'passar', 'borbolet'],
    accentColor: '#9C5E22',
    bgColor: '#FBF3E8',
    defaultPrompt: (name, child) =>
      `Olha o ${name}${child ? `, ${child}` : ''}! Vamos fazer um carinho bem suave e olhar nos olhinhos dele!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#FBF3E8"/><circle cx="76" cy="44" r="18" fill="#B97B3F"/><circle cx="144" cy="44" r="18" fill="#B97B3F"/><circle cx="76" cy="44" r="9" fill="#E7BE96"/><circle cx="144" cy="44" r="9" fill="#E7BE96"/><circle cx="110" cy="76" r="42" fill="#C98A4B"/><ellipse cx="110" cy="88" rx="20" ry="15" fill="#F6DFC3"/><circle cx="94" cy="68" r="5" fill="#182422"/><circle cx="126" cy="68" r="5" fill="#182422"/><ellipse cx="110" cy="83" rx="7" ry="5" fill="#182422"/><path d="M102 93 Q110 100 118 93" stroke="#182422" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    iconKey: 'letters',
    category: 'Letras, números & livros',
    keywords: ['letra', 'alfabet', 'númer', 'numer', 'contar', 'livro', 'histór', 'histor', 'desenh', 'pint', 'cor', 'cores', 'forma'],
    accentColor: '#2E6F67',
    bgColor: '#EAF4F2',
    defaultPrompt: (name, child) =>
      `Olha que legal, ${name}${child ? `, ${child}` : ''}! Qual cor ou símbolo você quer apontar primeiro?`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#EAF4F2"/><rect x="34" y="34" width="66" height="72" rx="14" fill="#2E6F67"/><text x="67" y="84" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="bold" fill="#FFFFFF">A</text><rect x="120" y="34" width="66" height="72" rx="14" fill="#F4C983"/><text x="153" y="84" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="bold" fill="#182422">1</text></svg>`,
  },
  {
    iconKey: 'plane',
    category: 'Céu & aventura',
    keywords: ['avião', 'aviao', 'foguet', 'estrel', 'lua', 'planet', 'sol', 'espaç'],
    accentColor: '#29568F',
    bgColor: '#EAF0FA',
    defaultPrompt: (name, child) =>
      `Olha o ${name} voando alto${child ? `, ${child}` : ''}! Vamos abrir os braços bem devagar como um avião!`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#EAF0FA"/><path d="M40 76 L154 58 C172 56 184 62 186 70 C188 78 176 84 156 84 L40 84 Z" fill="#29568F"/><polygon points="94,64 134,26 146,28 124,62" fill="#F4C983"/><polygon points="96,82 132,114 144,112 122,82" fill="#F4C983"/><polygon points="44,74 32,48 48,48 60,72" fill="#2E6F67"/></svg>`,
  },
  {
    iconKey: 'swing',
    category: 'Movimento & calma',
    keywords: ['rede', 'balanç', 'balanc', 'pular', 'parque', 'escorreg', 'cama el'],
    accentColor: '#2A725E',
    bgColor: '#E9F5F0',
    defaultPrompt: (name, child) =>
      `Que gostoso o ${name}${child ? `, ${child}` : ''}! Vamos balançar bem calminho para frente e para trás.`,
    svg: `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#E9F5F0"/><line x1="66" y1="18" x2="66" y2="88" stroke="#7A5A3A" stroke-width="5"/><line x1="154" y1="18" x2="154" y2="88" stroke="#7A5A3A" stroke-width="5"/><rect x="52" y="86" width="116" height="18" rx="9" fill="#2A725E"/><circle cx="110" cy="54" r="18" fill="#F4C983"/></svg>`,
  },
];

function buildFallbackSvg(name: string): string {
  const safeInitial = (name.trim().charAt(0) || '★').toUpperCase().replace(/[<>&"]/g, '');
  return `<svg viewBox="0 0 220 140" xmlns="http://www.w3.org/2000/svg"><rect width="220" height="140" rx="22" fill="#EAF3F1"/><circle cx="110" cy="70" r="46" fill="#2E6F67"/><circle cx="110" cy="70" r="36" fill="#F4C983"/><text x="110" y="84" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="bold" fill="#0F2925">${safeInitial}</text></svg>`;
}

export function buildObjectShowcaseCard(
  rawName: string,
  customPrompt?: string,
  childName?: string
): InteractiveObjectShowcase {
  const cleanName = rawName.trim() || 'Brinquedo favorito';
  const lower = cleanName.toLowerCase();
  const matched = VISUAL_MATCHERS.find((m) =>
    m.keywords.some((kw) => lower.includes(kw))
  );

  const id = `obj_${lower.replace(/[^a-z0-9]/g, '').slice(0, 18) || 'fav'}`;

  if (matched) {
    const prompt = customPrompt?.trim() || matched.defaultPrompt(cleanName, childName);
    return {
      id,
      name: cleanName,
      category: matched.category,
      iconKey: matched.iconKey,
      accentColor: matched.accentColor,
      bgColor: matched.bgColor,
      interactionPrompt: prompt,
      spokenPhrase: prompt,
      svgMarkup: matched.svg,
    };
  }

  const prompt =
    customPrompt?.trim() ||
    `Olha só o que apareceu na tela${childName ? `, ${childName}` : ''}: ${cleanName}! Vamos olhar juntos e apontar com o dedinho!`;

  return {
    id,
    name: cleanName,
    category: 'Interesse do cadastro',
    iconKey: 'star',
    accentColor: '#2E6F67',
    bgColor: '#EAF3F1',
    interactionPrompt: prompt,
    spokenPhrase: prompt,
    svgMarkup: buildFallbackSvg(cleanName),
  };
}

export function extractChildFavoriteObjects(
  profile: ChildProfile | null
): InteractiveObjectShowcase[] {
  const childName = profile?.name;
  const raw = profile?.hyperfocuses?.trim() || '';
  const items = raw
    ? raw
        .split(/[,;\n/|]+|\s+e\s+/i)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
    : [];

  const unique: string[] = [];
  for (const item of items) {
    const clean = item.charAt(0).toUpperCase() + item.slice(1);
    if (!unique.some((u) => u.toLowerCase() === clean.toLowerCase())) {
      unique.push(clean);
    }
    if (unique.length >= 8) break;
  }

  // Se o cadastro ainda estiver vazio, oferece 4 objetos clínicos universais de vínculo
  const finalNames =
    unique.length > 0
      ? unique
      : ['Carrinho', 'Bola', 'Bolhas de sabão', 'Música calma'];

  return finalNames.map((name) => buildObjectShowcaseCard(name, undefined, childName));
}

export const SENSORY_THERMOMETER_LEVELS: Array<{
  level: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortLabel: string;
  clinicalAction: string;
  color: string;
  bg: string;
}> = [
  {
    level: 1,
    title: '1 · Calmo e disponível',
    shortLabel: 'Calmo',
    clinicalAction: 'Ótimo momento para brincar junto, estimular fala e fazer exercícios curtos.',
    color: '#185B46',
    bg: '#ECF7F2',
  },
  {
    level: 2,
    title: '2 · Atento / Curioso',
    shortLabel: 'Atento',
    clinicalAction: 'Aproveite o interesse favorito para treinar olhar nos olhos e imitação.',
    color: '#1E5F82',
    bg: '#E8F4FA',
  },
  {
    level: 3,
    title: '3 · Incomodado / Inquieto',
    shortLabel: 'Inquieto',
    clinicalAction: 'Reduza barulhos e perguntas; use o quadro Primeiro -> Depois.',
    color: '#8C5611',
    bg: '#FDF5E6',
  },
  {
    level: 4,
    title: '4 · Agitado',
    shortLabel: 'Agitado',
    clinicalAction: 'Pause exigências, fale bem baixo e ative o Guia de Respiração na TV.',
    color: '#9A4716',
    bg: '#FFF0E6',
  },
  {
    level: 5,
    title: '5 · Sobrecarga sensorial',
    shortLabel: 'Sobrecarga',
    clinicalAction: 'Apenas acolhimento seguro, luz baixa e silêncio até o corpo baixar o ritmo.',
    color: '#8E2A2A',
    bg: '#FDF2F2',
  },
];

export const CLINICAL_FONO_CUES: Array<{
  id: string;
  title: string;
  gesture: string;
  instruction: string;
  spokenPhrase: string;
}> = [
  {
    id: 'olhar',
    title: 'Contato Visual',
    gesture: 'Olhar nos olhos',
    instruction: 'Segure o objeto favorito perto dos seus olhos e espere 2 segundos pelo olhar.',
    spokenPhrase: 'Olha aqui nos meus olhos! Muito bem!',
  },
  {
    id: 'apontar',
    title: 'Apontar com o Dedo',
    gesture: 'Atenção compartilhada',
    instruction: 'Mostre o objeto na TV e incentive a apontar antes de entregar.',
    spokenPhrase: 'Mostra com o dedinho onde está! Isso mesmo!',
  },
  {
    id: 'soprar',
    title: 'Sopro e Respiração',
    gesture: 'Controle oral (Fono)',
    instruction: 'Sopre bem devagar como quem faz bolha de sabão para relaxar e preparar a fala.',
    spokenPhrase: 'Vamos soprar bem devagarinho... fuuuu!',
  },
  {
    id: 'palmas',
    title: 'Imitação Motora',
    gesture: 'Bater palmas juntos',
    instruction: 'Faça 2 palmas pausadas e celebre qualquer tentativa de imitação.',
    spokenPhrase: 'Bate palminha comigo! Um, dois! Parabéns!',
  },
  {
    id: 'vogais',
    title: 'Sons das Vogais',
    gesture: 'A · E · I · O · U',
    instruction: 'Fale cada vogal bem devagar e cantada, olhando para a boca.',
    spokenPhrase: 'Vamos falar bem bonito: Aaa... Eee... Ooo!',
  },
  {
    id: 'beijo',
    title: 'Gesto Social',
    gesture: 'Mandar tchau / beijo',
    instruction: 'Acene sorrindo e comemore com carinho cada sorriso ou aceno.',
    spokenPhrase: 'Dá um tchau bem bonito! Muito bem!',
  },
];

export const CLINICAL_HOME_EXERCISES: CaregiverExerciseGuide[] = [
  {
    title: 'Atenção Compartilhada com o Objeto Favorito (Psicologia / ABA)',
    goal: 'Aumentar o olhar nos olhos e a interação social sem forçar.',
    durationMinutes: 5,
    stepByStep: [
      'Sente na altura dos olhos da criança com um objeto que ela gosta (do cadastro) na mão.',
      'Leve o objeto devagar até a altura do seu rosto e diga uma palavra curta (ex: "Carrinho!").',
      'Assim que a criança olhar por 1 segundo para o objeto ou para você, sorria e entregue na hora.',
    ],
    howToPraise: 'Sorria, fale o nome dela com voz alegre e dê o objeto imediatamente.',
    avoidMistake: 'Não segure o rosto da criança nem repita "olha para mim" várias vezes seguidas.',
  },
  {
    title: 'Pausa Sensorial e Respiração Guiada (Terapia Ocupacional)',
    goal: 'Ajudar o corpo a sair da agitação e evitar crises fortes.',
    durationMinutes: 4,
    stepByStep: [
      'Diminua luzes fortes e sons paralelos na sala.',
      'Abra o Guia de Respiração na TV ou faça pressão suave e firme nos ombros/braços se ela aceitar.',
      'Conte devagar até 4 puxando o ar e até 4 soltando, fazendo junto com ela.',
    ],
    howToPraise: 'Fale bem baixinho: "Seu corpo está ficando calminho, estou aqui com você."',
    avoidMistake: 'Não dê várias ordens ao mesmo tempo enquanto a criança ainda estiver agitada.',
  },
  {
    title: 'Estímulo de Fala por Escolha Visual (Fonoaudiologia)',
    goal: 'Incentivar apontar, sons, sílabas ou palavras funcionais no dia a dia.',
    durationMinutes: 5,
    stepByStep: [
      'Mostre duas opções concretas (ou dois objetos favoritos na TV) na altura dos olhos.',
      'Nomeie devagar cada opção com frases de 1 ou 2 palavras (ex: "Bola ou carrinho?").',
      'Espere 5 segundos em silêncio para dar tempo de resposta (olhar, apontar ou som) e repita a palavra corretamente ao entregar.',
    ],
    howToPraise: 'Repita o som ou gesto dela com entusiasmo: "Isso! Bola! Você pediu bola!"',
    avoidMistake: 'Não exija pronúncia perfeita nem retenha o objeto até gerar choro.',
  },
];
