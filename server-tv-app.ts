export interface CompatTVAppOptions {
  initialRoom: string;
  publicOrigin: string;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderCompatTVAppHtml(options: CompatTVAppOptions): string {
  const rawRoom = options.initialRoom || 'DIRETO';
  const rawOrigin = options.publicOrigin || 'https://lohan-consulta.onrender.com';
  const safeRoom = escapeHtmlAttr(rawRoom);
  const safeOrigin = escapeHtmlAttr(rawOrigin);
  const initialControllerUrl = `${rawOrigin}/?tab=tv&controle=${encodeURIComponent(rawRoom)}`;
  const initialQrSrc = escapeHtmlAttr(
    `/api/tv-app/qr?text=${encodeURIComponent(initialControllerUrl)}`
  );

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <meta name="theme-color" content="#0D211E" />
  <title>Lohan Consulta TV · Sala Clínica Smart TV</title>
  <link rel="manifest" href="/tv-manifest.webmanifest" />
  <link rel="icon" type="image/png" href="/pwa-192x192.png" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background-color: #0D211E;
      color: #FFFFFF;
      font-family: Arial, Helvetica, sans-serif;
    }
    .tv-shell {
      max-width: 1480px;
      margin: 0 auto;
      padding: 18px 26px 34px 26px;
    }
    .tv-header {
      background-color: #153530;
      border: 2px solid #2B5E55;
      border-radius: 20px;
      padding: 14px 20px;
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: space-between;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .tv-brand-wrap {
      display: -webkit-flex;
      display: flex;
      -webkit-align-items: center;
      align-items: center;
      gap: 14px;
    }
    .tv-logo {
      width: 50px;
      height: 50px;
      border-radius: 14px;
      background-color: #F4C983;
      color: #182422;
      font-weight: bold;
      font-size: 20px;
      line-height: 50px;
      text-align: center;
      flex-shrink: 0;
    }
    .tv-title {
      font-size: 21px;
      font-weight: bold;
      color: #FFFFFF;
      margin: 0 0 3px 0;
    }
    .tv-status {
      font-size: 14px;
      font-weight: bold;
      color: #F4C983;
      margin: 0;
    }
    .tv-status.connected {
      color: #8EE0C7;
    }
    .tv-actions {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 8px;
    }
    .tv-btn {
      min-height: 44px;
      padding: 9px 16px;
      margin: 2px;
      border-radius: 12px;
      border: 2px solid #3B766C;
      background-color: #1C4740;
      color: #FFFFFF;
      font-size: 14px;
      font-weight: bold;
      cursor: pointer;
    }
    .tv-btn:focus, .tv-btn:hover {
      outline: 4px solid #F4C983;
      outline-offset: 2px;
      background-color: #265E55;
    }
    .tv-btn.primary {
      background-color: #F4C983;
      border-color: #F4C983;
      color: #182422;
    }
    .tv-btn.primary:focus, .tv-btn.primary:hover {
      background-color: #FFD99B;
      outline: 4px solid #FFFFFF;
    }
    .tv-btn.sound-on {
      background-color: #2E6F67;
      border-color: #8EE0C7;
      color: #FFFFFF;
    }
    .tv-pair-panel {
      background-color: #13332E;
      border: 2px solid #F4C983;
      border-radius: 22px;
      padding: 18px 22px;
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: space-between;
      justify-content: space-between;
      gap: 18px;
      margin-bottom: 18px;
    }
    .tv-code-box {
      display: inline-block;
      background-color: #091815;
      border: 2px solid #F4C983;
      border-radius: 14px;
      padding: 10px 20px;
      margin: 8px 12px 8px 0;
      vertical-align: middle;
    }
    .tv-code-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #9ED0C7;
      font-weight: bold;
    }
    .tv-code-value {
      font-size: 32px;
      font-weight: bold;
      letter-spacing: 4px;
      color: #FFFFFF;
      font-family: monospace;
    }
    .tv-qr-card {
      background-color: #FFFFFF;
      color: #0F2925;
      padding: 10px;
      border-radius: 18px;
      text-align: center;
      flex-shrink: 0;
    }
    .tv-qr-card img {
      display: block;
      width: 156px;
      height: 156px;
    }
    .tv-qr-caption {
      font-size: 12px;
      font-weight: bold;
      margin-top: 6px;
    }
    .tv-help-box {
      background-color: #163B35;
      border: 2px solid #8EE0C7;
      border-radius: 18px;
      padding: 16px 22px;
      margin-bottom: 16px;
      font-size: 15px;
      line-height: 1.5;
      display: none;
    }
    .tv-help-box.open {
      display: block;
    }
    .tv-banner {
      background-color: #F4C983;
      color: #182422;
      border-radius: 18px;
      padding: 14px 22px;
      font-size: 25px;
      font-weight: bold;
      text-align: center;
      margin-bottom: 16px;
      display: none;
    }
    .tv-banner.show {
      display: block;
    }

    /* Sala Clínica ao Vivo */
    .consult-card {
      background-color: #13332E;
      border: 3px solid #F4C983;
      border-radius: 24px;
      padding: 22px;
    }
    .consult-stage-top {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      -webkit-align-items: flex-start;
      align-items: flex-start;
      gap: 22px;
    }
    .consult-visual-col {
      width: 390px;
      flex-shrink: 0;
    }
    .consult-avatar-frame {
      position: relative;
      width: 100%;
      height: 290px;
      border-radius: 20px;
      overflow: hidden;
      border: 4px solid #F4C983;
      background-color: #0B1F1C;
      margin-bottom: 14px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
    }
    .consult-avatar-frame.speaking {
      border-color: #8EE0C7;
      box-shadow: 0 0 0 4px rgba(142, 224, 199, 0.45), 0 0 28px rgba(244, 201, 131, 0.45);
    }
    .consult-avatar-img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top center;
      -webkit-animation: tvBreathe 6.5s ease-in-out infinite;
      animation: tvBreathe 6.5s ease-in-out infinite;
    }
    .consult-avatar-frame.speaking .consult-avatar-img {
      -webkit-animation: tvSpeakMotion 1.1s ease-in-out infinite;
      animation: tvSpeakMotion 1.1s ease-in-out infinite;
    }
    .consult-live-pill {
      position: absolute;
      top: 12px;
      left: 12px;
      background-color: rgba(13, 33, 30, 0.9);
      border: 1px solid #8EE0C7;
      color: #8EE0C7;
      border-radius: 10px;
      padding: 5px 12px;
      font-size: 13px;
      font-weight: bold;
    }
    .consult-wave-bar {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 52px;
      background: linear-gradient(to top, rgba(9, 24, 21, 0.94), rgba(9, 24, 21, 0));
      display: none;
      -webkit-align-items: flex-end;
      align-items: flex-end;
      -webkit-justify-content: center;
      justify-content: center;
      padding-bottom: 12px;
    }
    .consult-avatar-frame.speaking .consult-wave-bar {
      display: -webkit-flex;
      display: flex;
    }
    .consult-wave-dot {
      width: 7px;
      height: 12px;
      margin: 0 4px;
      border-radius: 4px;
      background-color: #F4C983;
      -webkit-animation: tvWave 0.7s ease-in-out infinite;
      animation: tvWave 0.7s ease-in-out infinite;
    }
    .consult-wave-dot.d2 { -webkit-animation-delay: 0.14s; animation-delay: 0.14s; }
    .consult-wave-dot.d3 { -webkit-animation-delay: 0.28s; animation-delay: 0.28s; }
    .consult-wave-dot.d4 { -webkit-animation-delay: 0.42s; animation-delay: 0.42s; }
    .consult-wave-dot.d5 { -webkit-animation-delay: 0.56s; animation-delay: 0.56s; }

    /* Vídeo da Câmera do Celular ao Vivo na TV (GRANDE e nítido) */
    .consult-cam-frame {
      width: 100%;
      border-radius: 18px;
      overflow: hidden;
      border: 3px solid #8EE0C7;
      background-color: #071311;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
    }
    .consult-cam-label {
      background-color: #16443C;
      color: #8EE0C7;
      font-size: 13px;
      font-weight: bold;
      letter-spacing: 0.5px;
      padding: 8px 12px;
      display: -webkit-flex;
      display: flex;
      -webkit-justify-content: space-between;
      justify-content: space-between;
      -webkit-align-items: center;
      align-items: center;
    }
    .consult-cam-img {
      display: block;
      width: 100%;
      height: 230px;
      object-fit: cover;
      background-color: #050D0B;
    }
    .consult-cam-placeholder {
      padding: 26px 14px;
      text-align: center;
      color: #9ED0C7;
      font-size: 14px;
      font-weight: bold;
    }

    .consult-text-col {
      flex: 1;
      min-width: 340px;
    }
    .consult-spec {
      font-size: 26px;
      font-weight: bold;
      color: #F4C983;
      margin-bottom: 8px;
    }
    .consult-meta-line {
      font-size: 15px;
      font-weight: bold;
      color: #8EE0C7;
      margin-bottom: 12px;
    }
    .consult-cue {
      background-color: #F4C983;
      color: #182422;
      border-radius: 14px;
      padding: 12px 18px;
      font-size: 21px;
      font-weight: bold;
      margin-bottom: 14px;
    }
    .consult-speech {
      background-color: #FFFFFF;
      color: #0F2925;
      border-radius: 18px;
      padding: 20px 22px;
      font-size: 26px;
      font-weight: bold;
      line-height: 1.35;
      margin-bottom: 14px;
    }
    .consult-identity {
      border-radius: 14px;
      padding: 10px 16px;
      font-size: 15px;
      font-weight: bold;
      margin-bottom: 12px;
      border: 2px solid #8EE0C7;
      background-color: #16443C;
      color: #D9FFF2;
    }
    .consult-identity.warn {
      border-color: #F4C983;
      background-color: #463210;
      color: #FFE4AD;
    }

    /* Vitrine de Objeto Favorito da Criança */
    .object-showcase {
      background-color: #FFFDF7;
      color: #182422;
      border: 4px solid #F4C983;
      border-radius: 22px;
      padding: 18px 20px;
      margin-bottom: 14px;
      display: -webkit-flex;
      display: flex;
      -webkit-align-items: center;
      align-items: center;
      gap: 18px;
    }
    .object-svg-box {
      width: 140px;
      height: 140px;
      border-radius: 18px;
      background-color: #F4F6F5;
      border: 2px solid #DCE4E1;
      padding: 8px;
      flex-shrink: 0;
      display: -webkit-flex;
      display: flex;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: center;
      justify-content: center;
    }
    .object-svg-box svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .object-tag {
      font-size: 13px;
      font-weight: bold;
      text-transform: uppercase;
      color: #2E6F67;
      margin-bottom: 4px;
    }
    .object-name {
      font-size: 28px;
      font-weight: bold;
      color: #0F2925;
      margin-bottom: 6px;
    }
    .object-prompt {
      font-size: 19px;
      color: #2B3D39;
      line-height: 1.35;
    }

    /* Ferramenta Clínica Ativa (Respiração, Termômetro, Fono) */
    .tool-panel {
      background-color: #0F2925;
      border: 2px solid #8EE0C7;
      border-radius: 20px;
      padding: 18px 20px;
      margin-bottom: 14px;
    }
    .tool-title {
      font-size: 15px;
      font-weight: bold;
      color: #F4C983;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    .breath-wrap {
      display: -webkit-flex;
      display: flex;
      -webkit-align-items: center;
      align-items: center;
      gap: 22px;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
    }
    .breath-circle {
      width: 116px;
      height: 116px;
      border-radius: 50%;
      background-color: #2E6F67;
      border: 5px solid #8EE0C7;
      display: -webkit-flex;
      display: flex;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: center;
      justify-content: center;
      font-size: 15px;
      font-weight: bold;
      color: #FFFFFF;
      text-align: center;
      flex-shrink: 0;
      -webkit-animation: tvBreathCircle 8s ease-in-out infinite;
      animation: tvBreathCircle 8s ease-in-out infinite;
    }
    .thermo-row {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 10px;
    }
    .thermo-step {
      flex: 1;
      min-width: 120px;
      border-radius: 14px;
      padding: 12px 10px;
      text-align: center;
      border: 2px solid rgba(255, 255, 255, 0.2);
      background-color: #163B35;
      color: #CBE2DD;
    }
    .thermo-step.active {
      border-width: 4px;
      border-color: #FFFFFF;
      color: #182422;
      font-weight: bold;
      -webkit-transform: scale(1.04);
      transform: scale(1.04);
    }

    /* Opinião Clínica (Evolução / Regressão) e Exercício para Casa */
    .clinical-grid {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 14px;
      margin-top: 14px;
    }
    .clinical-box {
      flex: 1;
      min-width: 300px;
      border-radius: 18px;
      padding: 16px 18px;
      background-color: #0B1F1C;
      border: 2px solid #2E6F67;
    }
    .clinical-box.evoluindo {
      border-color: #6EE7B7;
      background-color: #0F2E26;
    }
    .clinical-box.regredindo {
      border-color: #F59E0B;
      background-color: #36240D;
    }
    .clinical-box-title {
      font-size: 15px;
      font-weight: bold;
      color: #F4C983;
      margin-bottom: 8px;
    }
    .clinical-box-text {
      font-size: 17px;
      color: #E7F3F0;
      line-height: 1.42;
      margin: 0 0 6px 0;
    }
    .exercise-steps {
      margin: 8px 0 0 0;
      padding-left: 20px;
      font-size: 16px;
      color: #FFFFFF;
      line-height: 1.45;
    }
    .exercise-steps li {
      margin-bottom: 4px;
    }

    .consult-obs {
      background-color: #112D28;
      border: 1px solid #8EE0C7;
      border-radius: 14px;
      padding: 12px 16px;
      font-size: 16px;
      color: #B9F2E0;
      line-height: 1.4;
      margin-bottom: 10px;
    }
    .consult-guide {
      background-color: #0B1F1C;
      border: 1px solid #2E6F67;
      border-radius: 14px;
      padding: 14px 18px;
      font-size: 18px;
      color: #D9ECE8;
      line-height: 1.45;
    }

    /* Sala Clínica Pronta (quando celular ainda não iniciou a consulta) */
    .ready-grid {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 18px;
    }
    .ready-card {
      flex: 1;
      min-width: 310px;
      background-color: #13332E;
      border: 2px solid #2E6F67;
      border-radius: 22px;
      padding: 22px;
    }
    .ready-card h2 {
      margin: 0 0 8px 0;
      font-size: 22px;
      color: #F4C983;
    }
    .ready-card p {
      margin: 0 0 12px 0;
      font-size: 16px;
      color: #D9ECE8;
      line-height: 1.45;
    }

    /* Rotina Visual e Timer */
    .routine-row {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 18px;
      margin-bottom: 18px;
    }
    .routine-box {
      flex: 1;
      min-width: 280px;
      background-color: #FFFFFF;
      color: #182422;
      border-radius: 22px;
      padding: 26px;
      text-align: center;
      border: 4px solid #2E6F67;
    }
    .routine-box.next {
      border-color: #F4C983;
    }
    .routine-tag {
      font-size: 16px;
      font-weight: bold;
      color: #2E6F67;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    .routine-name {
      font-size: 36px;
      font-weight: bold;
    }
    .timer-box {
      background-color: #13332E;
      border: 2px solid #2E6F67;
      border-radius: 22px;
      padding: 24px;
      text-align: center;
    }
    .timer-clock {
      font-size: 56px;
      font-weight: bold;
      font-family: monospace;
      color: #F4C983;
      margin-bottom: 14px;
    }
    .timer-track {
      width: 100%;
      height: 26px;
      background-color: #091815;
      border-radius: 14px;
      overflow: hidden;
    }
    .timer-fill {
      height: 100%;
      background-color: #2E6F67;
      width: 100%;
    }

    /* Cartões opcionais (CAA e Fono) */
    .tv-grid {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 14px;
    }
    .caa-card {
      width: 23%;
      min-width: 180px;
      min-height: 145px;
      border-radius: 20px;
      border: 3px solid #9AC7BD;
      background-color: #EAF3F1;
      color: #182422;
      padding: 18px 14px;
      text-align: center;
      display: -webkit-flex;
      display: flex;
      -webkit-flex-direction: column;
      flex-direction: column;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: center;
      justify-content: center;
      cursor: pointer;
    }
    .caa-card.active {
      background-color: #F4C983;
      border-color: #FFFFFF;
    }
    .caa-title {
      font-size: 22px;
      font-weight: bold;
    }

    @-webkit-keyframes tvBreathe {
      0%, 100% { -webkit-transform: scale(1.01); transform: scale(1.01); }
      50% { -webkit-transform: scale(1.04); transform: scale(1.04); }
    }
    @keyframes tvBreathe {
      0%, 100% { transform: scale(1.01); }
      50% { transform: scale(1.04); }
    }
    @-webkit-keyframes tvSpeakMotion {
      0%, 100% { -webkit-transform: scale(1.03) translateY(0px); transform: scale(1.03) translateY(0px); }
      50% { -webkit-transform: scale(1.06) translateY(-3px); transform: scale(1.06) translateY(-3px); }
    }
    @keyframes tvSpeakMotion {
      0%, 100% { transform: scale(1.03) translateY(0px); }
      50% { transform: scale(1.06) translateY(-3px); }
    }
    @-webkit-keyframes tvWave {
      0%, 100% { height: 10px; }
      50% { height: 30px; }
    }
    @keyframes tvWave {
      0%, 100% { height: 10px; }
      50% { height: 30px; }
    }
    @-webkit-keyframes tvBreathCircle {
      0%, 100% { -webkit-transform: scale(0.86); transform: scale(0.86); background-color: #1D4E47; }
      50% { -webkit-transform: scale(1.12); transform: scale(1.12); background-color: #2E6F67; }
    }
    @keyframes tvBreathCircle {
      0%, 100% { transform: scale(0.86); background-color: #1D4E47; }
      50% { transform: scale(1.12); background-color: #2E6F67; }
    }
    @media (max-width: 780px) {
      .caa-card { width: 47%; }
      .tv-title { font-size: 18px; }
      .consult-visual-col { width: 100%; }
    }
  </style>
</head>
<body>
  <div class="tv-shell">
    <div class="tv-header">
      <div class="tv-brand-wrap">
        <div class="tv-logo">LC</div>
        <div>
          <h1 class="tv-title">Lohan Consulta TV &middot; <span id="tvModelText">Smart TV</span></h1>
          <p id="connStatus" class="tv-status">Conectando sala cl&iacute;nica da TV...</p>
        </div>
      </div>

      <div class="tv-actions">
        <button id="btnSound" type="button" class="tv-btn primary" tabindex="0">Ativar Som da TV</button>
        <button id="btnTestSound" type="button" class="tv-btn" tabindex="0">Testar Som</button>
        <button id="btnToggleCode" type="button" class="tv-btn" tabindex="0">Gerar C&oacute;digo 4 N&uacute;meros</button>
        <button id="btnToggleQR" type="button" class="tv-btn" tabindex="0">Ocultar QR</button>
        <button id="btnHelpSave" type="button" class="tv-btn" tabindex="0">Salvar na TV Samsung</button>
      </div>
    </div>

    <div id="helpBox" class="tv-help-box">
      <strong>Como deixar o Lohan Consulta TV fixo na sua Smart TV Samsung:</strong><br />
      1. Com esta tela aberta no navegador <strong>Internet</strong> da TV Samsung, aperte o bot&atilde;o de Menu (<strong>&equiv;</strong>) ou Estrela (<strong>Favoritos</strong>) no controle remoto.<br />
      2. Escolha <strong>Adicionar &agrave; Tela Inicial</strong> ou <strong>Adicionar aos Favoritos</strong>.<br />
      3. No celular, ligue a c&acirc;mera na consulta ao vivo &mdash; a TV conecta automaticamente no mesmo Wi-Fi (c&oacute;digo desta TV: <strong id="helpRoomCode">${safeRoom}</strong>).
    </div>

    <div id="pairPanel" class="tv-pair-panel">
      <div style="max-width: 740px;">
        <div style="font-size: 13px; font-weight: bold; color: #F4C983; margin-bottom: 6px;">
          SALA CL&Iacute;NICA AO VIVO &middot; PAREAMENTO AUTOM&Aacute;TICO PELO WI-FI
        </div>
        <div style="font-size: 22px; font-weight: bold; margin-bottom: 8px;">
          Abra a consulta pela c&acirc;mera no celular ou leia o QR Code abaixo
        </div>
        <div>
          <div class="tv-code-box">
            <div class="tv-code-label">C&oacute;digo desta TV</div>
            <div id="roomCodeDisplay" class="tv-code-value">${safeRoom}</div>
          </div>
          <span style="font-size: 15px; color: #CBE2DD;">
            Mesmo Wi-Fi conecta direto &middot; ou digite <strong>${safeRoom}</strong> no celular
          </span>
        </div>
      </div>

      <div class="tv-qr-card">
        <img id="tvQrImg" alt="QR Code para parear celular" width="156" height="156" src="${initialQrSrc}" />
        <div class="tv-qr-caption">Ler com a c&acirc;mera do celular</div>
      </div>
    </div>

    <div id="liveBanner" class="tv-banner"></div>

    <div id="mainContent"></div>
    <audio id="tvAudioEl" style="display:none;"></audio>
  </div>

  <script>
    (function () {
      var INITIAL_ROOM = "${safeRoom}";
      var PUBLIC_ORIGIN = "${safeOrigin}";
      var TV_ID_KEY = "lohan_compat_tv_id_v1";
      var ROOM_KEY = "lohan_consulta_tv_receiver_room_v1";

      var SENSORY_LEVELS = [
        { level: 1, label: "1 - Calmo", color: "#8EE0C7", action: "Pronto para brincar e aprender" },
        { level: 2, label: "2 - Atento", color: "#B8E994", action: "Manter est\u00edmulos leves" },
        { level: 3, label: "3 - Inquieto", color: "#F4C983", action: "Pausa sensorial e respira\u00e7\u00e3o" },
        { level: 4, label: "4 - Muito Agitado", color: "#F39C6B", action: "Reduzir luz e barulho agora" },
        { level: 5, label: "5 - Sobrecarga", color: "#E87A7A", action: "Acolher em sil\u00eancio com seguran\u00e7a" }
      ];

      function getParam(name) {
        try {
          var q = window.location.search || "";
          if (q.charAt(0) === "?") q = q.slice(1);
          var parts = q.split("&");
          for (var i = 0; i < parts.length; i++) {
            var kv = parts[i].split("=");
            if (decodeURIComponent(kv[0] || "") === name) {
              return decodeURIComponent((kv[1] || "").replace(/\\+/g, " "));
            }
          }
        } catch (e) {}
        return "";
      }

      function normalizeCode(raw) {
        var c = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
        if (!c || c === "1" || c === "TRUE" || c === "AUTO" || c === "0000") return "DIRETO";
        return c;
      }

      function getOrCreateTvId() {
        try {
          var saved = window.localStorage.getItem(TV_ID_KEY);
          if (saved) return saved;
          var fresh = "tv_" + String(Date.now()) + "_" + String(Math.floor(Math.random() * 99999));
          window.localStorage.setItem(TV_ID_KEY, fresh);
          return fresh;
        } catch (e) {
          return "tv_" + String(Date.now());
        }
      }

      function detectTvInfo() {
        var ua = (navigator.userAgent || "").toLowerCase();
        var brand = "Smart TV";
        var modelLabel = "Smart TV Conectada";
        var systemName = "Navegador da TV";
        if (ua.indexOf("tizen") >= 0 || ua.indexOf("samsung") >= 0 || ua.indexOf("smart-tv") >= 0) {
          brand = "Samsung";
          modelLabel = "Smart TV Samsung (Tizen)";
          systemName = "Tizen Samsung Internet";
        } else if (ua.indexOf("web0s") >= 0 || ua.indexOf("webos") >= 0 || ua.indexOf("lge") >= 0) {
          brand = "LG";
          modelLabel = "LG Smart TV (webOS)";
          systemName = "webOS";
        } else if (ua.indexOf("android") >= 0) {
          brand = "Google TV / Android TV";
          modelLabel = "Android TV / Navegador";
          systemName = "Android";
        }
        return {
          brand: brand,
          modelLabel: modelLabel,
          systemName: systemName,
          screenSize: String(window.screen ? window.screen.width : window.innerWidth) + "x" + String(window.screen ? window.screen.height : window.innerHeight),
          detectedAutomatically: true,
          confirmedByUser: true
        };
      }

      var tvId = getOrCreateTvId();
      var tvInfo = detectTvInfo();
      var urlRoom = getParam("tv") || getParam("room");
      var savedRoom = "";
      try { savedRoom = window.localStorage.getItem(ROOM_KEY) || ""; } catch (e) {}
      var roomCode = normalizeCode(urlRoom || savedRoom || INITIAL_ROOM);
      try { window.localStorage.setItem(ROOM_KEY, roomCode); } catch (e) {}

      var soundEnabled = false;
      var manualQrOverride = null;
      var lastSpeakNonce = 0;
      var activeCardId = "";
      var bannerText = "";
      var wsConn = null;
      var lastWsFrameAt = 0;
      var liveCamFrameLoaded = false;
      var camFallbackInFlight = false;
      var localBreathingDemo = false;

      var currentState = {
        roomCode: roomCode,
        childName: "",
        tvSection: "consulta",
        routine: { nowTitle: "Brincar", nextTitle: "Tomar banho" },
        adaptation: null,
        consultation: null,
        timer: { totalTimerSecs: 300, remainingSecs: 300, timerRunning: false },
        phoneDevice: null,
        tvCount: 1,
        phoneCount: 0
      };

      var elModel = document.getElementById("tvModelText");
      var elStatus = document.getElementById("connStatus");
      var elRoomCode = document.getElementById("roomCodeDisplay");
      var elHelpRoom = document.getElementById("helpRoomCode");
      var elQrImg = document.getElementById("tvQrImg");
      var elPairPanel = document.getElementById("pairPanel");
      var elHelpBox = document.getElementById("helpBox");
      var elBanner = document.getElementById("liveBanner");
      var elMain = document.getElementById("mainContent");
      var elAudio = document.getElementById("tvAudioEl");
      var btnSound = document.getElementById("btnSound");
      var btnTestSound = document.getElementById("btnTestSound");
      var btnToggleCode = document.getElementById("btnToggleCode");
      var btnToggleQR = document.getElementById("btnToggleQR");
      var btnHelpSave = document.getElementById("btnHelpSave");

      if (elModel) elModel.textContent = tvInfo.modelLabel;

      function updateQrAndCodeUI() {
        if (elRoomCode) elRoomCode.textContent = roomCode;
        if (elHelpRoom) elHelpRoom.textContent = roomCode;
        if (btnToggleCode) {
          btnToggleCode.textContent = roomCode === "DIRETO" ? "Gerar C\u00f3digo 4 N\u00fameros" : "Usar Canal DIRETO";
        }
        var base = window.location.origin || PUBLIC_ORIGIN;
        var controllerUrl = base + "/?tab=tv&controle=" + encodeURIComponent(roomCode);
        if (elQrImg) {
          elQrImg.src = "/api/tv-app/qr?text=" + encodeURIComponent(controllerUrl);
        }
      }

      function xhrJson(method, url, bodyObj, cb) {
        try {
          var xhr = new XMLHttpRequest();
          xhr.open(method, url, true);
          if (bodyObj) {
            xhr.setRequestHeader("Content-Type", "application/json");
          }
          xhr.onreadystatechange = function () {
            if (xhr.readyState === 4) {
              if (xhr.status >= 200 && xhr.status < 300) {
                try {
                  cb(null, JSON.parse(xhr.responseText));
                } catch (err) {
                  cb(err, null);
                }
              } else {
                cb(new Error("HTTP " + xhr.status), null);
              }
            }
          };
          xhr.send(bodyObj ? JSON.stringify(bodyObj) : null);
        } catch (e) {
          if (cb) cb(e, null);
        }
      }

      function speakOnTV(text, specialistKey) {
        if (!text) return;
        if (!soundEnabled) return;
        if (elAudio) {
          try {
            elAudio.pause();
            elAudio.src = "/api/ai/tts-audio?text=" + encodeURIComponent(text) + "&specialist=" + encodeURIComponent(specialistKey || "atendente") + "&_t=" + String(Date.now());
            var p = elAudio.play();
            if (p && p.catch) {
              p.catch(function () {
                fallbackSpeech(text);
              });
            }
            return;
          } catch (e) {}
        }
        fallbackSpeech(text);
      }

      function fallbackSpeech(text) {
        if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
          try {
            window.speechSynthesis.cancel();
            var u = new window.SpeechSynthesisUtterance(text);
            u.lang = "pt-BR";
            u.rate = 0.92;
            window.speechSynthesis.speak(u);
          } catch (e2) {}
        }
      }

      function showBanner(msg) {
        if (!msg || !elBanner) return;
        bannerText = msg;
        elBanner.textContent = "\\u201c" + msg + "\\u201d";
        elBanner.className = "tv-banner show";
        setTimeout(function () {
          if (bannerText === msg && elBanner) {
            elBanner.className = "tv-banner";
          }
        }, 4200);
      }

      function escapeText(str) {
        var d = document.createElement("div");
        d.textContent = str == null ? "" : String(str);
        return d.innerHTML;
      }

      function formatClock(secs) {
        var s = Math.max(0, Number(secs || 0));
        var m = Math.floor(s / 60);
        var r = s % 60;
        return (m < 10 ? "0" + m : String(m)) + ":" + (r < 10 ? "0" + r : String(r));
      }

      var isTvSpeakingNow = false;
      var lastRenderedConsultKey = "";

      function syncAvatarSpeakingUI() {
        var frame = document.getElementById("tvConsultAvatarFrame");
        var pill = document.getElementById("tvConsultLivePill");
        if (frame) {
          frame.className = isTvSpeakingNow ? "consult-avatar-frame speaking" : "consult-avatar-frame";
        }
        if (pill) {
          pill.textContent = isTvSpeakingNow ? "FALANDO AO VIVO" : "OBSERVANDO AO VIVO";
        }
      }

      if (elAudio) {
        elAudio.onplay = function () {
          isTvSpeakingNow = true;
          syncAvatarSpeakingUI();
        };
        elAudio.onended = function () {
          isTvSpeakingNow = false;
          syncAvatarSpeakingUI();
        };
        elAudio.onerror = function () {
          isTvSpeakingNow = false;
          syncAvatarSpeakingUI();
        };
        elAudio.onpause = function () {
          isTvSpeakingNow = false;
          syncAvatarSpeakingUI();
        };
      }

      function buildObjectShowcaseHtml(obj) {
        if (!obj || !obj.name) return "";
        var svgHtml = obj.svgMarkup ? obj.svgMarkup : "";
        return (
          '<div class="object-showcase">' +
            (svgHtml ? '<div class="object-svg-box">' + svgHtml + '</div>' : '') +
            '<div style="flex:1;min-width:180px;">' +
              '<div class="object-tag">Objeto favorito do cadastro</div>' +
              '<div class="object-name">' + escapeText(obj.name) + '</div>' +
              '<div class="object-prompt">' + escapeText(obj.interactionPrompt || ("Olha o " + obj.name + " aqui com a gente!")) + '</div>' +
            '</div>' +
          '</div>'
        );
      }

      function buildActiveClinicalToolHtml(c, st) {
        var tool = c.activeClinicalTool || "";
        if (c.breathingActive || tool === "respiracao") {
          return (
            '<div class="tool-panel">' +
              '<div class="tool-title">Ferramenta Cl\u00ednica (TO) &middot; Guia de Respira\u00e7\u00e3o Calma</div>' +
              '<div class="breath-wrap">' +
                '<div class="breath-circle">Inspire 4s<br />Solte 4s</div>' +
                '<div style="flex:1;min-width:220px;">' +
                  '<div style="font-size:22px;font-weight:bold;color:#FFFFFF;margin-bottom:6px;">Respire bem devagar acompanhando o c\u00edrculo</div>' +
                  '<div style="font-size:16px;color:#CBE2DD;">Puxe o ar cheirando a florzinha... e solte soprando a velinha bem devagar.</div>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }
        if (tool === "termometro" || typeof c.sensoryLevel === "number") {
          var lvl = Number(c.sensoryLevel || 2);
          var stepsHtml = '<div class="thermo-row">';
          for (var i = 0; i < SENSORY_LEVELS.length; i++) {
            var s = SENSORY_LEVELS[i];
            var isAct = s.level === lvl;
            stepsHtml +=
              '<div class="thermo-step' + (isAct ? ' active' : '') + '"' + (isAct ? ' style="background-color:' + s.color + ';"' : '') + '>' +
                '<div style="font-size:16px;font-weight:bold;">' + escapeText(s.label) + '</div>' +
                '<div style="font-size:13px;margin-top:4px;">' + escapeText(s.action) + '</div>' +
              '</div>';
          }
          stepsHtml += '</div>';
          return (
            '<div class="tool-panel">' +
              '<div class="tool-title">Term\u00f4metro Sensorial e Emocional (1 a 5)</div>' +
              stepsHtml +
            '</div>'
          );
        }
        if (tool === "fono_gestos" && c.fonoCue) {
          return (
            '<div class="tool-panel">' +
              '<div class="tool-title">Fonoaudiologia &middot; Est\u00edmulo Visual e Imita\u00e7\u00e3o</div>' +
              '<div style="font-size:28px;font-weight:bold;color:#FFFFFF;margin-bottom:6px;">' + escapeText(c.fonoCue.title || "") + ' &mdash; <span style="color:#F4C983;">' + escapeText(c.fonoCue.gesture || "") + '</span></div>' +
              '<div style="font-size:18px;color:#D9ECE8;">' + escapeText(c.fonoCue.instruction || "") + '</div>' +
            '</div>'
          );
        }
        if (tool === "primeiro_depois" && st && st.routine) {
          return (
            '<div class="tool-panel">' +
              '<div class="tool-title">Quadro Primeiro &rarr; Depois (ABA / TO)</div>' +
              '<div style="font-size:22px;font-weight:bold;color:#FFFFFF;">' +
                '<span style="color:#8EE0C7;">PRIMEIRO:</span> ' + escapeText(st.routine.nowTitle || "Atividade atual") +
                ' &nbsp;&rarr;&nbsp; ' +
                '<span style="color:#F4C983;">DEPOIS:</span> ' + escapeText(st.routine.nextTitle || "Pr\u00f3xima atividade") +
              '</div>' +
            '</div>'
          );
        }
        return "";
      }

      function buildProgressHtml(pe) {
        if (!pe || (!pe.headline && !pe.careOpinion)) return "";
        var trend = pe.trend || "avaliacao_inicial";
        var boxCls = "clinical-box";
        var trendLabel = "Avalia\u00e7\u00e3o Inicial dos Cuidados";
        if (trend === "evoluindo") {
          boxCls += " evoluindo";
          trendLabel = "Opini\u00e3o Cl\u00ednica: EVOLUINDO";
        } else if (trend === "regredindo") {
          boxCls += " regredindo";
          trendLabel = "Aten\u00e7\u00e3o Cl\u00ednica: SINAIS DE REGRESS\u00c3O";
        } else if (trend === "estavel") {
          trendLabel = "Opini\u00e3o Cl\u00ednica: EST\u00c1VEL";
        }
        return (
          '<div class="' + boxCls + '">' +
            '<div class="clinical-box-title">' + escapeText(trendLabel) + '</div>' +
            (pe.headline ? '<p class="clinical-box-text"><strong>' + escapeText(pe.headline) + '</strong></p>' : '') +
            (pe.careOpinion ? '<p class="clinical-box-text">' + escapeText(pe.careOpinion) + '</p>' : '') +
            (pe.nextAdjustment ? '<p class="clinical-box-text" style="color:#F4C983;font-size:15px;"><strong>Ajuste recomendado:</strong> ' + escapeText(pe.nextAdjustment) + '</p>' : '') +
          '</div>'
        );
      }

      function buildExerciseHtml(ex) {
        if (!ex || !ex.title) return "";
        var steps = ex.stepByStep || [];
        var listHtml = "";
        if (steps.length > 0) {
          listHtml = '<ol class="exercise-steps">';
          for (var i = 0; i < steps.length; i++) {
            listHtml += '<li>' + escapeText(steps[i]) + '</li>';
          }
          listHtml += '</ol>';
        }
        return (
          '<div class="clinical-box">' +
            '<div class="clinical-box-title">Exerc\u00edcio de Est\u00edmulo em Casa' + (ex.durationMinutes ? ' (' + escapeText(String(ex.durationMinutes)) + ' min)' : '') + '</div>' +
            '<p class="clinical-box-text"><strong>' + escapeText(ex.title) + '</strong></p>' +
            (ex.goal ? '<p class="clinical-box-text" style="font-size:15px;color:#9ED0C7;">Objetivo: ' + escapeText(ex.goal) + '</p>' : '') +
            listHtml +
            (ex.howToPraise ? '<p class="clinical-box-text" style="font-size:15px;color:#8EE0C7;margin-top:8px;"><strong>Como elogiar:</strong> ' + escapeText(ex.howToPraise) + '</p>' : '') +
          '</div>'
        );
      }

      function applyLiveCameraSrc(srcUrl) {
        var camWrap = document.getElementById("tvConsultCamWrap");
        var camImg = document.getElementById("tvConsultCamImg");
        var camWait = document.getElementById("tvConsultCamWait");
        if (camWrap && camImg) {
          camWrap.style.display = "block";
          camImg.style.display = "block";
          camImg.src = srcUrl;
          liveCamFrameLoaded = true;
          if (camWait) camWait.style.display = "none";
        }
      }

      function renderMain() {
        var st = currentState;
        var isLiveConsultation = (st.tvSection === "consulta" && st.consultation && st.consultation.active);
        if (elStatus) {
          if (st.phoneCount > 0 || isLiveConsultation) {
            var pName = (st.phoneDevice && st.phoneDevice.modelLabel) ? st.phoneDevice.modelLabel : "Celular";
            elStatus.textContent = "Conectado ao vivo com: " + pName + " (C\u00f3digo: " + roomCode + ")";
            elStatus.className = "tv-status connected";
          } else {
            elStatus.textContent = "Sala cl\u00ednica da TV pronta &middot; aguardando celular (C\u00f3digo: " + roomCode + ")";
            elStatus.className = "tv-status";
          }
        }

        var shouldShowPair = manualQrOverride !== null ? manualQrOverride : (st.phoneCount === 0 && !isLiveConsultation);
        if (elPairPanel) {
          elPairPanel.style.display = shouldShowPair ? "" : "none";
        }
        if (btnToggleQR) {
          btnToggleQR.textContent = shouldShowPair ? "Ocultar C\u00f3digo e QR" : "Mostrar C\u00f3digo e QR";
        }

        if (!elMain) return;
        var sec = st.tvSection || "consulta";

        if (sec === "consulta" && st.consultation && st.consultation.active) {
          var c = st.consultation;
          var specKey = c.specialistKey || "atendente";
          var portraitUrl = "/api/tv-app/specialist-portrait/" + encodeURIComponent(specKey);
          var calmText = c.calmStatus === "calmo" ? "Totalmente calmo e regulado" : (c.calmStatus === "agitado" ? "Agitado &middot; Acompanhamento ativo" : "Acalmando aos poucos");
          var hasCamActive = Boolean(c.cameraActive);
          var hasCamPreview = Boolean(hasCamActive && c.cameraPreviewDataUrl);
          var hasIdentityText = Boolean(c.visualIdentitySummary);
          var isIdentityWarn = (
            c.patientVisualMatch === "adult_detected" ||
            c.patientVisualMatch === "static_photo_detected" ||
            c.patientVisualMatch === "other_registered_child" ||
            c.patientVisualMatch === "unrecognized_child" ||
            c.patientVisualMatch === "no_person_visible"
          );

          var objHtml = buildObjectShowcaseHtml(c.shownObject);
          var toolHtml = buildActiveClinicalToolHtml(c, st);
          var progHtml = buildProgressHtml(c.progressEvaluation);
          var exHtml = buildExerciseHtml(c.caregiverExercise);
          var clinicalGridHtml = (progHtml || exHtml)
            ? '<div class="clinical-grid">' + progHtml + exHtml + '</div>'
            : '';

          var existingCard = document.getElementById("tvConsultCardRoot");
          if (existingCard) {
            var imgSpec = document.getElementById("tvConsultPortraitImg");
            if (imgSpec && lastRenderedConsultKey !== specKey) {
              imgSpec.src = portraitUrl;
              lastRenderedConsultKey = specKey;
            }
            var camWrap = document.getElementById("tvConsultCamWrap");
            var camImg = document.getElementById("tvConsultCamImg");
            var camWait = document.getElementById("tvConsultCamWait");
            if (camWrap && camImg) {
              if (hasCamActive) {
                camWrap.style.display = "block";
                if (hasCamPreview && (Date.now() - lastWsFrameAt > 1200)) {
                  if (camImg.src !== c.cameraPreviewDataUrl) {
                    camImg.src = c.cameraPreviewDataUrl;
                  }
                  camImg.style.display = "block";
                  liveCamFrameLoaded = true;
                  if (camWait) camWait.style.display = "none";
                } else if (!liveCamFrameLoaded) {
                  camImg.style.display = "none";
                  if (camWait) camWait.style.display = "block";
                }
              } else {
                camWrap.style.display = "none";
                liveCamFrameLoaded = false;
              }
            }
            var elSpec = document.getElementById("tvConsultSpec");
            var elMeta = document.getElementById("tvConsultMeta");
            var elIdentity = document.getElementById("tvConsultIdentity");
            var elCue = document.getElementById("tvConsultCue");
            var elSpeech = document.getElementById("tvConsultSpeech");
            var elObs = document.getElementById("tvConsultObs");
            var elGuide = document.getElementById("tvConsultGuide");
            var elObjRoot = document.getElementById("tvConsultObjRoot");
            var elToolRoot = document.getElementById("tvConsultToolRoot");
            var elClinicalRoot = document.getElementById("tvConsultClinicalRoot");

            if (elSpec) elSpec.textContent = c.specialistLabel || "Especialista";
            if (elMeta) elMeta.innerHTML = escapeText(calmText) + (c.childName ? " &middot; Paciente: " + escapeText(c.childName) : "");
            if (elIdentity) {
              if (hasIdentityText) {
                elIdentity.style.display = "block";
                elIdentity.className = isIdentityWarn ? "consult-identity warn" : "consult-identity";
                elIdentity.textContent = c.visualIdentitySummary;
              } else {
                elIdentity.style.display = "none";
              }
            }
            if (elObjRoot) elObjRoot.innerHTML = objHtml;
            if (elToolRoot) elToolRoot.innerHTML = toolHtml;
            if (elCue) {
              if (c.interactionCue) {
                elCue.style.display = "block";
                elCue.textContent = c.interactionCue;
              } else {
                elCue.style.display = "none";
              }
            }
            if (elSpeech) elSpeech.textContent = c.patientSpeech || "Ol\u00e1! Estou aqui com voc\u00ea.";
            if (elObs) {
              if (c.evaluationSummary) {
                elObs.style.display = "block";
                elObs.innerHTML = "<strong>Observa\u00e7\u00e3o ao vivo:</strong> " + escapeText(c.evaluationSummary);
              } else {
                elObs.style.display = "none";
              }
            }
            if (elGuide) {
              elGuide.innerHTML = "<strong>Orienta\u00e7\u00e3o ao respons\u00e1vel:</strong> " + escapeText(c.caregiverGuidance || "");
            }
            if (elClinicalRoot) elClinicalRoot.innerHTML = clinicalGridHtml;
            syncAvatarSpeakingUI();
            return;
          }

          lastRenderedConsultKey = specKey;
          liveCamFrameLoaded = hasCamPreview;
          elMain.innerHTML =
            '<div id="tvConsultCardRoot" class="consult-card">' +
              '<div class="consult-stage-top">' +
                '<div class="consult-visual-col">' +
                  '<div id="tvConsultAvatarFrame" class="' + (isTvSpeakingNow ? 'consult-avatar-frame speaking' : 'consult-avatar-frame') + '">' +
                    '<img id="tvConsultPortraitImg" class="consult-avatar-img" src="' + escapeText(portraitUrl) + '" alt="' + escapeText(c.specialistLabel || "Especialista") + '" />' +
                    '<div id="tvConsultLivePill" class="consult-live-pill">' + (isTvSpeakingNow ? 'FALANDO AO VIVO' : 'OBSERVANDO AO VIVO') + '</div>' +
                    '<div class="consult-wave-bar">' +
                      '<span class="consult-wave-dot"></span>' +
                      '<span class="consult-wave-dot d2"></span>' +
                      '<span class="consult-wave-dot d3"></span>' +
                      '<span class="consult-wave-dot d4"></span>' +
                      '<span class="consult-wave-dot d5"></span>' +
                    '</div>' +
                  '</div>' +
                  '<div id="tvConsultCamWrap" class="consult-cam-frame" style="display:' + (hasCamActive ? 'block' : 'none') + ';">' +
                    '<div class="consult-cam-label"><span>C\u00c2MERA AO VIVO DO CELULAR</span><span>TRANSMITINDO</span></div>' +
                    '<img id="tvConsultCamImg" class="consult-cam-img" style="display:' + (hasCamPreview ? 'block' : 'none') + ';" src="' + (hasCamPreview ? escapeText(c.cameraPreviewDataUrl) : '') + '" alt="V\u00eddeo da c\u00e2mera ao vivo" />' +
                    '<div id="tvConsultCamWait" class="consult-cam-placeholder" style="display:' + (hasCamPreview ? 'none' : 'block') + ';">Recebendo v\u00eddeo ao vivo da c\u00e2mera do celular...</div>' +
                  '</div>' +
                '</div>' +
                '<div class="consult-text-col">' +
                  '<div id="tvConsultSpec" class="consult-spec">' + escapeText(c.specialistLabel || "Especialista") + '</div>' +
                  '<div id="tvConsultMeta" class="consult-meta-line">' + escapeText(calmText) + (c.childName ? ' &middot; Paciente: ' + escapeText(c.childName) : '') + '</div>' +
                  '<div id="tvConsultIdentity" class="' + (isIdentityWarn ? 'consult-identity warn' : 'consult-identity') + '" style="display:' + (hasIdentityText ? 'block' : 'none') + ';">' + escapeText(c.visualIdentitySummary || "") + '</div>' +
                  '<div id="tvConsultObjRoot">' + objHtml + '</div>' +
                  '<div id="tvConsultToolRoot">' + toolHtml + '</div>' +
                  '<div id="tvConsultCue" class="consult-cue" style="display:' + (c.interactionCue ? 'block' : 'none') + ';">' + escapeText(c.interactionCue || "") + '</div>' +
                  '<div id="tvConsultSpeech" class="consult-speech">' + escapeText(c.patientSpeech || "Ol\u00e1! Estou aqui com voc\u00ea.") + '</div>' +
                  '<div id="tvConsultObs" class="consult-obs" style="display:' + (c.evaluationSummary ? 'block' : 'none') + ';"><strong>Observa\u00e7\u00e3o ao vivo:</strong> ' + escapeText(c.evaluationSummary || "") + '</div>' +
                  '<div id="tvConsultGuide" class="consult-guide"><strong>Orienta\u00e7\u00e3o ao respons\u00e1vel:</strong> ' + escapeText(c.caregiverGuidance || "") + '</div>' +
                '</div>' +
              '</div>' +
              '<div id="tvConsultClinicalRoot">' + clinicalGridHtml + '</div>' +
            '</div>';
          return;
        }
        lastRenderedConsultKey = "";

        if (sec === "rotina") {
          var r = st.routine || { nowTitle: "Brincar", nextTitle: "Tomar banho" };
          var tm = st.timer || { totalTimerSecs: 300, remainingSecs: 300 };
          var pct = tm.totalTimerSecs > 0 ? Math.max(0, Math.min(100, Math.round((tm.remainingSecs / tm.totalTimerSecs) * 100))) : 0;
          elMain.innerHTML =
            '<div class="routine-row">' +
              '<div class="routine-box"><div class="routine-tag">PRIMEIRO (AGORA)</div><div class="routine-name">' + escapeText(r.nowTitle) + '</div></div>' +
              '<div class="routine-box next"><div class="routine-tag">DEPOIS</div><div class="routine-name">' + escapeText(r.nextTitle) + '</div></div>' +
            '</div>' +
            '<div class="timer-box">' +
              '<div class="timer-clock">' + formatClock(tm.remainingSecs) + '</div>' +
              '<div class="timer-track"><div class="timer-fill" style="width:' + pct + '%;"></div></div>' +
            '</div>';
          return;
        }

        if (sec === "estimulos" && st.adaptation) {
          var spList = st.adaptation.speechPrompts || [];
          var emList = st.adaptation.emotionPrompts || [];
          var html = '<div class="tv-grid">';
          for (var i = 0; i < spList.length; i++) {
            html += '<button type="button" class="caa-card" data-card-id="sp_' + i + '" data-speak="' + escapeText(spList[i].spokenPhrase) + '" style="background:#F8F0E4;border-color:#E7D4BA;"><div class="caa-title">' + escapeText(spList[i].title) + '</div><div style="font-size:15px;margin-top:8px;">&ldquo;' + escapeText(spList[i].spokenPhrase) + '&rdquo;</div></button>';
          }
          for (var j = 0; j < emList.length; j++) {
            html += '<button type="button" class="caa-card" data-card-id="em_' + j + '" data-speak="' + escapeText(emList[j].spokenPhrase) + '" style="background:#EAF0F6;border-color:#C6D5E4;"><div class="caa-title">' + escapeText(emList[j].title) + '</div><div style="font-size:15px;margin-top:8px;">&ldquo;' + escapeText(emList[j].spokenPhrase) + '&rdquo;</div></button>';
          }
          html += '</div>';
          elMain.innerHTML = html;
          return;
        }

        if (sec === "caa") {
          var cards = [
            { id: "agua", label: "\u00c1gua", spoken: "Quero \u00e1gua, por favor" },
            { id: "comida", label: "Comida", spoken: "Quero comer" },
            { id: "banheiro", label: "Banheiro", spoken: "Preciso ir ao banheiro" },
            { id: "dor", label: "Dor", spoken: "Estou sentindo dor" },
            { id: "brincar", label: "Brincar", spoken: "Quero brincar" },
            { id: "mais", label: "Mais", spoken: "Quero mais" },
            { id: "acabou", label: "Acabou", spoken: "Acabou" },
            { id: "ajuda", label: "Ajuda", spoken: "Preciso de ajuda" }
          ];
          var gridHtml = '<div class="tv-grid">';
          for (var k = 0; k < cards.length; k++) {
            var item = cards[k];
            var cls = "caa-card" + (activeCardId === item.id ? " active" : "");
            gridHtml += '<button type="button" class="' + cls + '" data-card-id="' + item.id + '" data-speak="' + escapeText(item.spoken) + '" tabindex="0"><div class="caa-title">' + item.label + '</div></button>';
          }
          gridHtml += '</div>';
          elMain.innerHTML = gridHtml;
          return;
        }

        // Tela inicial padrão da TV: Sala Clínica Real Pronta (sem cartões que falam)
        var rIdle = st.routine || { nowTitle: "Brincar", nextTitle: "Tomar banho" };
        elMain.innerHTML =
          '<div class="ready-grid">' +
            '<div class="ready-card">' +
              '<h2>Sala Cl\u00ednica Pronta para Consulta ao Vivo</h2>' +
              '<p>Assim que voc\u00ea ligar a c\u00e2mera na consulta do celular, o v\u00eddeo ao vivo, o especialista, os objetos favoritos da crian\u00e7a e os exerc\u00edcios de est\u00edmulo aparecem aqui automaticamente.</p>' +
              '<p style="color:#8EE0C7;font-weight:bold;">Ferramentas cl\u00ednicas ativas nesta sala: V\u00eddeo ao vivo, Vitrine de Objetos Favoritos, Quadro Primeiro &rarr; Depois, Term\u00f4metro Sensorial, Respira\u00e7\u00e3o Guiada e Guia de Exerc\u00edcios em Casa.</p>' +
            '</div>' +
            '<div class="ready-card">' +
              '<h2>Quadro Primeiro &rarr; Depois</h2>' +
              '<p><strong>PRIMEIRO:</strong> ' + escapeText(rIdle.nowTitle) + '<br /><strong>DEPOIS:</strong> ' + escapeText(rIdle.nextTitle) + '</p>' +
              '<div style="margin-top:14px;">' +
                '<button type="button" class="tv-btn primary" data-local-breath="1" tabindex="0">' + (localBreathingDemo ? 'Ocultar Guia de Respira\u00e7\u00e3o' : 'Abrir Guia de Respira\u00e7\u00e3o Calma') + '</button>' +
              '</div>' +
              (localBreathingDemo
                ? '<div class="breath-wrap" style="margin-top:16px;"><div class="breath-circle">Inspire 4s<br />Solte 4s</div><div style="flex:1;min-width:180px;font-size:16px;color:#FFFFFF;">Puxe o ar devagar pelo nariz e solte bem suave pela boca.</div></div>'
                : '') +
            '</div>' +
          '</div>';
      }

      if (elMain) {
        elMain.onclick = function (e) {
          var target = e.target;
          while (target && target !== elMain) {
            if (target.getAttribute && target.getAttribute("data-local-breath")) {
              localBreathingDemo = !localBreathingDemo;
              renderMain();
              return;
            }
            if (target.getAttribute && target.getAttribute("data-speak")) {
              var msg = target.getAttribute("data-speak");
              activeCardId = target.getAttribute("data-card-id") || "";
              soundEnabled = true;
              if (btnSound) {
                btnSound.textContent = "Som da TV Ligado";
                btnSound.className = "tv-btn sound-on";
              }
              showBanner(msg);
              speakOnTV(msg, "atendente");
              renderMain();
              return;
            }
            target = target.parentNode;
          }
        };
      }

      function applyState(st) {
        if (!st) return;
        currentState = st;
        if (st.lastSpeak && st.lastSpeak.nonce && st.lastSpeak.nonce > lastSpeakNonce) {
          var isBoot = lastSpeakNonce === 0;
          var isFresh = (Date.now() - st.lastSpeak.nonce) < 15000;
          lastSpeakNonce = st.lastSpeak.nonce;
          if (!isBoot || isFresh) {
            activeCardId = st.lastSpeak.id || "";
            if (st.lastSpeak.text) {
              showBanner(st.lastSpeak.text);
              speakOnTV(st.lastSpeak.text, st.lastSpeak.specialistKey);
            }
            setTimeout(function () {
              if (activeCardId === (st.lastSpeak && st.lastSpeak.id)) {
                activeCardId = "";
                renderMain();
              }
            }, 2600);
          }
        }
        renderMain();
      }

      function registerTvOnServer() {
        xhrJson("POST", "/api/tv-cast/confirm-tv", { roomCode: roomCode, tvDevice: tvInfo }, function () {});
      }

      function pollState() {
        var url = "/api/tv-cast/state?room=" + encodeURIComponent(roomCode) + "&role=tv&tvId=" + encodeURIComponent(tvId);
        xhrJson("GET", url, null, function (err, st) {
          if (!err && st) applyState(st);
        });
      }

      // Loop dedicado de vídeo JPEG ao vivo para Smart TVs (garante vídeo mesmo se o WebSocket atrasar ou travar no Tizen)
      function pollLiveCameraFrameFallback() {
        if (camFallbackInFlight) return;
        var c = currentState && currentState.consultation;
        if (!c || !c.active || !c.cameraActive) return;
        if (Date.now() - lastWsFrameAt < 1100) return;

        camFallbackInFlight = true;
        var probe = new Image();
        var nextUrl = "/api/tv-cast/live-frame.jpg?room=" + encodeURIComponent(roomCode) + "&t=" + String(Date.now());
        probe.onload = function () {
          camFallbackInFlight = false;
          applyLiveCameraSrc(nextUrl);
        };
        probe.onerror = function () {
          camFallbackInFlight = false;
        };
        probe.src = nextUrl;
      }

      function connectWebSocket() {
        try {
          if (wsConn) {
            try {
              wsConn.onclose = null;
              wsConn.close();
            } catch (e0) {}
            wsConn = null;
          }
          var proto = window.location.protocol === "https:" ? "wss:" : "ws:";
          var wsUrl = proto + "//" + window.location.host + "/ws/tv-cast?room=" + encodeURIComponent(roomCode) + "&role=tv";
          wsConn = new WebSocket(wsUrl);
          wsConn.onopen = function () {
            try {
              wsConn.send(JSON.stringify({ event: "tv:register_device", payload: { tvDevice: tvInfo } }));
              wsConn.send(JSON.stringify({ event: "tv:request_sync" }));
            } catch (e1) {}
          };
          wsConn.onmessage = function (evt) {
            try {
              var msg = JSON.parse(evt.data);
              if (msg.event === "room:state" && msg.payload) {
                applyState(msg.payload);
              } else if (msg.event === "room:presence" && msg.payload) {
                currentState.tvCount = msg.payload.tvCount || 0;
                currentState.phoneCount = msg.payload.phoneCount || 0;
                renderMain();
              } else if (msg.event === "room:camera_frame" && msg.payload && msg.payload.frame) {
                var liveFrame = msg.payload.frame;
                lastWsFrameAt = Date.now();
                currentState.tvSection = "consulta";
                if (!currentState.consultation) {
                  currentState.consultation = {
                    active: true,
                    specialistKey: "atendente",
                    specialistLabel: "Consulta ao Vivo",
                    childName: currentState.childName || "",
                    caregiverName: "",
                    patientSpeech: "Ol\u00e1! Estou vendo voc\u00ea pela c\u00e2mera ao vivo.",
                    caregiverGuidance: "C\u00e2mera conectada ao vivo na Smart TV.",
                    interactionCue: "Olhe para a tela",
                    calmStatus: "em_regulacao",
                    evaluationSummary: "",
                    comparisonWithPrevious: "",
                    sessionCycle: 1,
                    needsRepeatSession: false,
                    cameraActive: true,
                    cameraPreviewDataUrl: liveFrame,
                    updatedAt: Date.now()
                  };
                  renderMain();
                } else {
                  currentState.consultation.active = true;
                  currentState.consultation.cameraActive = true;
                  currentState.consultation.cameraPreviewDataUrl = liveFrame;
                  if (!document.getElementById("tvConsultCardRoot")) {
                    renderMain();
                  }
                }
                applyLiveCameraSrc(liveFrame);
              } else if (msg.event === "room:speak" && msg.payload) {
                var sp = msg.payload;
                if (sp.nonce > lastSpeakNonce) {
                  lastSpeakNonce = sp.nonce;
                  activeCardId = sp.id || "";
                  if (sp.text) {
                    showBanner(sp.text);
                    speakOnTV(sp.text, sp.specialistKey);
                  }
                  renderMain();
                }
              }
            } catch (e2) {}
          };
          wsConn.onclose = function () {
            setTimeout(connectWebSocket, 3000);
          };
        } catch (e) {}
      }

      if (btnSound) {
        btnSound.onclick = function () {
          soundEnabled = !soundEnabled;
          btnSound.textContent = soundEnabled ? "Som da TV Ligado" : "Ativar Som da TV";
          btnSound.className = soundEnabled ? "tv-btn sound-on" : "tv-btn primary";
          if (soundEnabled) {
            speakOnTV("Som da Smart TV ativado! Sala cl\u00ednica pronta para a consulta ao vivo.", "atendente");
          }
        };
      }

      if (btnTestSound) {
        btnTestSound.onclick = function () {
          soundEnabled = true;
          if (btnSound) {
            btnSound.textContent = "Som da TV Ligado";
            btnSound.className = "tv-btn sound-on";
          }
          showBanner("Som e sala cl\u00ednica da TV funcionando!");
          speakOnTV("Som e sala cl\u00ednica da Smart TV funcionando perfeitamente!", "atendente");
        };
      }

      if (btnToggleCode) {
        btnToggleCode.onclick = function () {
          roomCode = roomCode === "DIRETO" ? String(Math.floor(1000 + Math.random() * 9000)) : "DIRETO";
          try { window.localStorage.setItem(ROOM_KEY, roomCode); } catch (e) {}
          updateQrAndCodeUI();
          registerTvOnServer();
          connectWebSocket();
          pollState();
        };
      }

      if (btnToggleQR) {
        btnToggleQR.onclick = function () {
          var currentShown = manualQrOverride !== null ? manualQrOverride : (currentState.phoneCount === 0);
          manualQrOverride = !currentShown;
          renderMain();
        };
      }

      if (btnHelpSave) {
        btnHelpSave.onclick = function () {
          if (!elHelpBox) return;
          elHelpBox.className = elHelpBox.className.indexOf("open") >= 0 ? "tv-help-box" : "tv-help-box open";
        };
      }

      document.addEventListener("keydown", function (e) {
        if (e.keyCode === 10009 && window.tizen && window.tizen.application) {
          try { window.tizen.application.getCurrentApplication().exit(); } catch (err) {}
        }
      });

      updateQrAndCodeUI();
      renderMain();
      registerTvOnServer();
      pollState();
      connectWebSocket();
      setInterval(pollState, 1300);
      setInterval(pollLiveCameraFrameFallback, 550);
    })();
  </script>
</body>
</html>`;
}
