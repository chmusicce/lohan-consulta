export interface TVDeviceInfo {
  brand: string;
  modelLabel: string;
  systemName: string;
  screenSize: string;
  detectedAutomatically: boolean;
  confirmedByUser: boolean;
  confirmedAt?: string;
}

export interface TVBrandOption {
  brand: string;
  systemName: string;
  defaultModelLabel: string;
  quickHint: string;
}

export const TV_BRAND_OPTIONS: TVBrandOption[] = [
  {
    brand: 'Samsung',
    systemName: 'Tizen (Smart TV Samsung)',
    defaultModelLabel: 'Samsung Smart TV',
    quickHint:
      'Na TV Samsung, abra o aplicativo Internet ou use o Smart View no celular para abrir o link direto.',
  },
  {
    brand: 'LG',
    systemName: 'webOS (Smart TV LG)',
    defaultModelLabel: 'LG Smart TV',
    quickHint:
      'Na TV LG, abra o Navegador Web no menu inicial ou leia o QR Code exibido na TV.',
  },
  {
    brand: 'Google TV / Android TV',
    systemName: 'Android TV / Chromecast',
    defaultModelLabel: 'TV Android / Chromecast (TCL, Philips, Sony, AOC)',
    quickHint:
      'Em TVs com Google TV ou Chromecast, tocar em "Ligar para a TV" assume a tela automaticamente mesmo durante outra programação.',
  },
  {
    brand: 'TCL',
    systemName: 'TCL Smart TV (Google TV / Roku)',
    defaultModelLabel: 'TCL Smart TV',
    quickHint:
      'Na TCL com Google TV use "Ligar para a TV"; na TCL Roku abra o navegador/espelhamento e confirme o modelo.',
  },
  {
    brand: 'Philips',
    systemName: 'Philips Smart TV',
    defaultModelLabel: 'Philips Smart TV',
    quickHint:
      'Na TV Philips (Android/Google TV ou Titan OS), abra o link ou conecte via Chromecast e leia o QR Code.',
  },
  {
    brand: 'Roku',
    systemName: 'Roku TV (Philco, Semp, AOC, Multilaser)',
    defaultModelLabel: 'Roku TV',
    quickHint:
      'Na Roku TV, ative o espelhamento de tela ou abra o endereço na TV para vincular com o celular.',
  },
  {
    brand: 'Hisense',
    systemName: 'VIDAA (Hisense Smart TV)',
    defaultModelLabel: 'Hisense Smart TV (VIDAA)',
    quickHint:
      'Na Hisense, abra o navegador da TV com o link do Lohan Consulta para exibir o QR Code na tela.',
  },
  {
    brand: 'Outro dispositivo na TV (Wi‑Fi)',
    systemName: 'Navegador ou espelhamento sem cabo na TV',
    defaultModelLabel: 'TV conectada sem cabo via Wi‑Fi',
    quickHint:
      'Abra o navegador da TV ou use o espelhamento sem cabo no mesmo Wi‑Fi do seu celular.',
  },
];

export interface PhoneSenderConfig {
  brand: string;
  modelLabel: string;
  preferredMethod: 'smartthings_mirror' | 'tv_browser_sync' | 'chromecast_cast';
  savedAt?: string;
}

export interface PhoneBrandOption {
  brand: string;
  defaultModelLabel: string;
  castCapabilityNote: string;
}

export const PHONE_BRAND_OPTIONS: PhoneBrandOption[] = [
  {
    brand: 'Motorola',
    defaultModelLabel: 'Motorola J34 / Moto G34',
    castCapabilityNote:
      'Celulares Motorola só transmitem direto pelo padrão Google Cast (Chromecast / Google TV). Eles não espelham tela nativamente para Smart TV Samsung (nem pelo SmartThings, pois o Smart View só funciona em celulares Samsung).',
  },
  {
    brand: 'Samsung Galaxy',
    defaultModelLabel: 'Samsung Galaxy',
    castCapabilityNote:
      'No Samsung Galaxy, deslize a barra superior e toque em "Smart View" para transmitir direto para a Smart TV Samsung sem cabo.',
  },
  {
    brand: 'Xiaomi / Redmi / Poco',
    defaultModelLabel: 'Xiaomi / Redmi',
    castCapabilityNote:
      'Vá em Configurações → Conexão e compartilhamento → Transmitir (compatível com TVs Miracast/Google Cast) ou abra o link no navegador da TV.',
  },
  {
    brand: 'iPhone (iOS)',
    defaultModelLabel: 'iPhone',
    castCapabilityNote:
      'Abra a Central de Controle e toque em "Espelhar Tela" (AirPlay) selecionando sua Smart TV compatível.',
  },
  {
    brand: 'Outro Android',
    defaultModelLabel: 'Celular Android',
    castCapabilityNote:
      'Use o botão "Transmitir" (se tiver Chromecast/Google TV) ou abra o link direto no navegador da Smart TV no mesmo Wi‑Fi.',
  },
];

export interface WirelessCastGuide {
  headline: string;
  compatibilityNote: string;
  steps: string[];
  recommendedMethodLabel: string;
}

export function getWirelessCastGuide(
  phoneBrand: string,
  phoneModel: string,
  tvBrand: string
): WirelessCastGuide {
  const cleanPhone = phoneModel.trim() || phoneBrand;
  const isMotorola = phoneBrand.toLowerCase().includes('motorola');
  const isSamsungTV = tvBrand.toLowerCase().includes('samsung');

  if (isMotorola && isSamsungTV) {
    return {
      headline: `Por que ${cleanPhone} e Smart TV Samsung não pareiam sozinhos — e como conectar de verdade`,
      recommendedMethodLabel: 'Navegador "Internet" da TV Samsung (ou Chromecast)',
      compatibilityNote:
        'Verdade técnica: celulares Motorola só têm Google Cast (Chromecast) e não possuem Miracast/Smart View. Já a Smart TV Samsung usa Tizen e não tem Chromecast embutido (e o app SmartThings no Motorola funciona apenas como controle remoto, sem espelhar a tela). Por isso salvar o modelo aqui NÃO conecta a TV sozinho — a TV precisa abrir o app ou receber via Chromecast.',
      steps: [
        'Jeito direto na Smart TV Samsung (sem nenhum aparelho extra): na TV Samsung, abra o aplicativo "Internet" (o navegador da TV) e entre no link do Lohan Consulta gerado abaixo. Obs.: enquanto o app não for publicado (Publish), o link público dá erro 404 — se usar o link "Gerar QR da minha conta", a TV pedirá login da sua conta Google.',
        'Só quando a tela do Lohan Consulta abrir dentro da TV Samsung é que o celular vai mostrar "Smart TV conectada ao vivo (1)" — antes disso, nada aparece na TV.',
        'Se quiser usar o botão "Transmitir" direto do Motorola: é preciso ter um Chromecast, Google TV Stick ou TV Box Android ligado na entrada da TV Samsung (aí o Motorola encontra e transmite na hora).',
        'Se nada disso funcionar agora para teste gratuito: você pode abrir o app em um notebook/computador com sua conta Google na TV, ou usar primeiro apenas na tela do celular com "Deitar app" ativado.',
      ],
    };
  }

  if (isSamsungTV) {
    return {
      headline: `Transmissão sem cabo: ${cleanPhone} → Smart TV Samsung`,
      recommendedMethodLabel:
        phoneBrand.includes('Samsung') ? 'Smart View ou Navegador da TV' : 'Navegador "Internet" da TV Samsung',
      compatibilityNote:
        phoneBrand.includes('Samsung')
          ? 'Celulares Samsung Galaxy possuem Smart View nativo para espelhar na Smart TV Samsung pelo mesmo Wi‑Fi.'
          : 'Smart TVs Samsung não têm Google Cast embutido. A conexão real sem cabos acontece abrindo o link no navegador "Internet" da própria TV (ou via Chromecast conectado na TV).',
      steps: [
        phoneBrand.includes('Samsung')
          ? 'No celular Samsung, puxe a barra superior de atalhos e toque em "Smart View", escolhendo sua Smart TV Samsung.'
          : 'Na Smart TV Samsung, abra o aplicativo "Internet" (navegador da TV) e acesse o link gerado abaixo (após publicar o app, ele abre sem pedir senha).',
        'Aguarde o status aqui no celular mudar para "Smart TV conectada ao vivo (1)".',
        'Toque em "Deitar app" no topo se quiser usar o celular na horizontal.',
      ],
    };
  }

  if (tvBrand.includes('Google TV') || tvBrand.includes('Android TV') || tvBrand.includes('TCL') || tvBrand.includes('Philips')) {
    return {
      headline: `Transmissão sem cabo: ${cleanPhone} → ${tvBrand}`,
      recommendedMethodLabel: 'Google Cast (Chromecast) ou Navegador da TV',
      compatibilityNote:
        `TVs com Google TV / Android TV aceitam transmissão pelo botão "Transmitir" do ${cleanPhone} no mesmo Wi‑Fi (após o app estar publicado para carregar o link público).`,
      steps: [
        `Conecte o ${cleanPhone} e a TV ${tvBrand} no mesmo Wi‑Fi.`,
        'Puxe a barra superior do celular e toque em "Transmitir" (ou clique em "Ligar para a TV / Enviar Agora" se o app já estiver publicado) e escolha sua TV.',
        'Ou abra o endereço do app direto no navegador da TV para conectar ao vivo.',
      ],
    };
  }

  return {
    headline: `Transmissão sem cabo: ${cleanPhone} → ${tvBrand}`,
    recommendedMethodLabel: 'Navegador da TV no mesmo Wi‑Fi',
    compatibilityNote:
      'Salvar o modelo aqui apenas guarda a preferência; a conexão só acontece de verdade quando a TV abre o link do aplicativo ou recebe via espelhamento compatível.',
    steps: [
      `Verifique se ${cleanPhone} e a TV ${tvBrand} estão no mesmo Wi‑Fi.`,
      'Abra o navegador da TV com o link abaixo (quando o app estiver publicado) até aparecer aqui "Smart TV conectada ao vivo".',
      'Toque em "Deitar app" no topo se quiser usar na horizontal.',
    ],
  };
}

const CONFIRMED_TV_KEY = 'apoio_tea_confirmed_tv_v1';
const PHONE_SENDER_KEY = 'lohan_consulta_phone_sender_v1';
const PHONE_ROOM_KEY = 'lohan_consulta_phone_tv_room_v1';
const TV_ROOM_KEY = 'lohan_consulta_tv_receiver_room_v1';

export interface PhoneDeviceInfo {
  brand: string;
  modelLabel: string;
  connectedAt?: string;
}

export function normalizeTVRoomCode(raw: string | null | undefined): string {
  const cleaned = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (!cleaned || cleaned === '1' || cleaned === 'TRUE' || cleaned === 'AUTO' || cleaned === '0000') {
    return 'DIRETO';
  }
  return cleaned;
}

export function generateFourDigitTVCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function loadSavedPhoneRoomCode(): string {
  try {
    const raw = localStorage.getItem(PHONE_ROOM_KEY);
    return normalizeTVRoomCode(raw);
  } catch {
    return 'DIRETO';
  }
}

export function savePhoneRoomCode(code: string): string {
  const normalized = normalizeTVRoomCode(code);
  try {
    localStorage.setItem(PHONE_ROOM_KEY, normalized);
  } catch {
    // Ignore storage error
  }
  return normalized;
}

export function loadSavedTVRoomCode(): string {
  try {
    const raw = localStorage.getItem(TV_ROOM_KEY);
    if (!raw) return 'DIRETO';
    return normalizeTVRoomCode(raw);
  } catch {
    return 'DIRETO';
  }
}

export function saveTVRoomCode(code: string): string {
  const normalized = normalizeTVRoomCode(code);
  try {
    localStorage.setItem(TV_ROOM_KEY, normalized);
  } catch {
    // Ignore storage error
  }
  return normalized;
}

export function loadSavedConfirmedTV(): TVDeviceInfo | null {
  try {
    const raw = localStorage.getItem(CONFIRMED_TV_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as TVDeviceInfo;
  } catch {
    return null;
  }
}

export function saveConfirmedTV(device: TVDeviceInfo | null): void {
  try {
    if (!device) {
      localStorage.removeItem(CONFIRMED_TV_KEY);
      return;
    }
    localStorage.setItem(CONFIRMED_TV_KEY, JSON.stringify(device));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedPhoneSender(): PhoneSenderConfig | null {
  try {
    const raw = localStorage.getItem(PHONE_SENDER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PhoneSenderConfig;
  } catch {
    return null;
  }
}

export function savePhoneSender(config: PhoneSenderConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(PHONE_SENDER_KEY);
      return;
    }
    localStorage.setItem(PHONE_SENDER_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function detectTVDeviceFromBrowser(): TVDeviceInfo {
  if (typeof window === 'undefined') {
    return {
      brand: 'Smart TV',
      modelLabel: 'Smart TV conectada',
      systemName: 'Navegador da TV',
      screenSize: '1920x1080',
      detectedAutomatically: false,
      confirmedByUser: false,
    };
  }

  const ua = navigator.userAgent || '';
  const lower = ua.toLowerCase();
  const screenSize = `${window.screen?.width || window.innerWidth}x${
    window.screen?.height || window.innerHeight
  }`;

  // Tenta extrair modelo específico quando informado pelo User-Agent (ex: SM-..., BRAVIA..., CrKey...)
  let brand = 'Outra Smart TV';
  let systemName = 'Navegador da TV';
  let modelLabel = 'Smart TV conectada';
  let detectedAutomatically = true;

  if (lower.includes('tizen') || lower.includes('samsung') || lower.includes('smart-tv')) {
    brand = 'Samsung';
    systemName = 'Tizen (Smart TV Samsung)';
    const modelMatch = ua.match(/\b(UN\d+[A-Z0-9]+|QN\d+[A-Z0-9]+|LH\d+[A-Z0-9]+|SMART-TV)\b/i);
    modelLabel = modelMatch ? `Samsung Smart TV (${modelMatch[1]})` : 'Samsung Smart TV (Tizen)';
  } else if (lower.includes('web0s') || lower.includes('webos') || lower.includes('netcast') || lower.includes('lge')) {
    brand = 'LG';
    systemName = 'webOS (Smart TV LG)';
    modelLabel = 'LG Smart TV (webOS)';
  } else if (lower.includes('crkey')) {
    brand = 'Google TV / Android TV';
    systemName = 'Google Chromecast';
    modelLabel = 'Google Chromecast conectado na TV';
  } else if (lower.includes('bravia')) {
    brand = 'Google TV / Android TV';
    systemName = 'Sony Bravia Android TV';
    modelLabel = 'Sony Bravia Smart TV';
  } else if (lower.includes('tcl')) {
    brand = 'TCL';
    systemName = 'TCL Smart TV';
    modelLabel = 'TCL Smart TV';
  } else if (lower.includes('philips')) {
    brand = 'Philips';
    systemName = 'Philips Smart TV';
    modelLabel = 'Philips Smart TV';
  } else if (lower.includes('roku')) {
    brand = 'Roku';
    systemName = 'Roku OS';
    modelLabel = 'Roku TV';
  } else if (lower.includes('vidaa') || lower.includes('hisense')) {
    brand = 'Hisense';
    systemName = 'VIDAA Smart TV';
    modelLabel = 'Hisense Smart TV (VIDAA)';
  } else if (lower.includes('aft') || lower.includes('silk')) {
    brand = 'Amazon Fire TV';
    systemName = 'Fire OS';
    modelLabel = 'Amazon Fire TV Stick';
  } else if (lower.includes('android') && (lower.includes('tv') || lower.includes('mibox') || lower.includes('shield'))) {
    brand = 'Google TV / Android TV';
    systemName = 'Android TV';
    modelLabel = 'Android TV / TV Box';
  } else if (lower.includes('macintosh') || lower.includes('windows') || lower.includes('cros') || lower.includes('linux')) {
    brand = 'Outro dispositivo na TV (Wi‑Fi)';
    systemName = lower.includes('windows')
      ? 'Windows (Espelhado / Wi‑Fi)'
      : lower.includes('macintosh')
      ? 'Mac / AirPlay (Wi‑Fi)'
      : 'Navegador na TV (Wi‑Fi)';
    modelLabel = 'Tela conectada sem cabo via Wi‑Fi';
    detectedAutomatically = false;
  } else {
    detectedAutomatically = false;
  }

  return {
    brand,
    modelLabel,
    systemName,
    screenSize,
    detectedAutomatically,
    confirmedByUser: false,
  };
}
