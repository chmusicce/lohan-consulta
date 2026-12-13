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
  <title>Lohan Consulta TV · App Compatível Smart TV</title>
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
      max-width: 1440px;
      margin: 0 auto;
      padding: 20px 28px 36px 28px;
    }
    .tv-header {
      background-color: #153530;
      border: 2px solid #2B5E55;
      border-radius: 20px;
      padding: 16px 22px;
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: space-between;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 18px;
    }
    .tv-brand-wrap {
      display: -webkit-flex;
      display: flex;
      -webkit-align-items: center;
      align-items: center;
      gap: 14px;
    }
    .tv-logo {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background-color: #F4C983;
      color: #182422;
      font-weight: bold;
      font-size: 20px;
      line-height: 52px;
      text-align: center;
      flex-shrink: 0;
    }
    .tv-title {
      font-size: 22px;
      font-weight: bold;
      color: #FFFFFF;
      margin: 0 0 4px 0;
    }
    .tv-status {
      font-size: 15px;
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
      gap: 10px;
    }
    .tv-btn {
      min-height: 46px;
      padding: 10px 18px;
      margin: 4px;
      border-radius: 12px;
      border: 2px solid #3B766C;
      background-color: #1C4740;
      color: #FFFFFF;
      font-size: 15px;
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
      padding: 20px 24px;
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      -webkit-align-items: center;
      align-items: center;
      -webkit-justify-content: space-between;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 20px;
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
      font-size: 34px;
      font-weight: bold;
      letter-spacing: 4px;
      color: #FFFFFF;
      font-family: monospace;
    }
    .tv-qr-card {
      background-color: #FFFFFF;
      color: #0F2925;
      padding: 12px;
      border-radius: 18px;
      text-align: center;
      flex-shrink: 0;
    }
    .tv-qr-card img {
      display: block;
      width: 170px;
      height: 170px;
    }
    .tv-qr-caption {
      font-size: 13px;
      font-weight: bold;
      margin-top: 6px;
    }
    .tv-help-box {
      background-color: #163B35;
      border: 2px solid #8EE0C7;
      border-radius: 18px;
      padding: 16px 22px;
      margin-bottom: 18px;
      font-size: 16px;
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
      padding: 16px 24px;
      font-size: 28px;
      font-weight: bold;
      text-align: center;
      margin-bottom: 18px;
      display: none;
    }
    .tv-banner.show {
      display: block;
    }
    .tv-grid {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 16px;
    }
    .caa-card {
      width: 23%;
      min-width: 180px;
      min-height: 155px;
      margin: 6px;
      border-radius: 20px;
      border: 3px solid #9AC7BD;
      background-color: #EAF3F1;
      color: #182422;
      padding: 20px 14px;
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
    .caa-card:focus {
      outline: 5px solid #F4C983;
    }
    .caa-card.active {
      background-color: #F4C983;
      border-color: #FFFFFF;
      transform: scale(1.03);
    }
    .caa-emoji {
      font-size: 40px;
      margin-bottom: 10px;
    }
    .caa-title {
      font-size: 24px;
      font-weight: bold;
    }
    .routine-row {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      gap: 20px;
      margin-bottom: 20px;
    }
    .routine-box {
      flex: 1;
      min-width: 280px;
      margin: 8px;
      background-color: #FFFFFF;
      color: #182422;
      border-radius: 22px;
      padding: 28px;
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
    .consult-card {
      background-color: #13332E;
      border: 3px solid #F4C983;
      border-radius: 24px;
      padding: 24px;
    }
    .consult-layout {
      display: -webkit-flex;
      display: flex;
      -webkit-flex-wrap: wrap;
      flex-wrap: wrap;
      -webkit-align-items: flex-start;
      align-items: flex-start;
      gap: 24px;
    }
    .consult-visual-col {
      width: 310px;
      flex-shrink: 0;
      margin-right: 16px;
      margin-bottom: 12px;
    }
    .consult-avatar-frame {
      position: relative;
      width: 300px;
      height: 340px;
      border-radius: 22px;
      overflow: hidden;
      border: 4px solid #F4C983;
      background-color: #0B1F1C;
      margin-bottom: 14px;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
    }
    .consult-avatar-frame.speaking {
      border-color: #8EE0C7;
      box-shadow: 0 0 0 4px rgba(142, 224, 199, 0.45), 0 0 32px rgba(244, 201, 131, 0.45);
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
      background-color: rgba(13, 33, 30, 0.88);
      border: 1px solid #8EE0C7;
      color: #8EE0C7;
      border-radius: 999px;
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
    .consult-cam-frame {
      width: 300px;
      border-radius: 16px;
      overflow: hidden;
      border: 2px solid #8EE0C7;
      background-color: #091815;
    }
    .consult-cam-label {
      background-color: #16443C;
      color: #8EE0C7;
      font-size: 12px;
      font-weight: bold;
      letter-spacing: 0.6px;
      padding: 6px 10px;
      text-transform: uppercase;
    }
    .consult-cam-img {
      display: block;
      width: 100%;
      height: 168px;
      object-fit: cover;
      background-color: #000000;
    }
    .consult-text-col {
      flex: 1;
      min-width: 320px;
    }
    .consult-spec {
      font-size: 28px;
      font-weight: bold;
      color: #F4C983;
      margin-bottom: 8px;
    }
    .consult-badge {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 10px;
      background-color: #1E544C;
      color: #8EE0C7;
      font-size: 15px;
      font-weight: bold;
      margin-bottom: 12px;
    }
    .consult-cue {
      background-color: #F4C983;
      color: #182422;
      border-radius: 14px;
      padding: 12px 18px;
      font-size: 22px;
      font-weight: bold;
      margin-bottom: 14px;
    }
    .consult-speech {
      background-color: #FFFFFF;
      color: #0F2925;
      border-radius: 18px;
      padding: 22px;
      font-size: 28px;
      font-weight: bold;
      line-height: 1.35;
      margin-bottom: 14px;
    }
    .consult-identity {
      border-radius: 14px;
      padding: 10px 16px;
      font-size: 16px;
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
    .consult-obs {
      background-color: #112D28;
      border: 1px solid #8EE0C7;
      border-radius: 14px;
      padding: 12px 18px;
      font-size: 17px;
      color: #B9F2E0;
      line-height: 1.4;
      margin-bottom: 12px;
    }
    .consult-guide {
      background-color: #0B1F1C;
      border: 1px solid #2E6F67;
      border-radius: 16px;
      padding: 16px 20px;
      font-size: 19px;
      color: #D9ECE8;
      line-height: 1.45;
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
    @media (max-width: 780px) {
      .caa-card { width: 47%; }
      .tv-title { font-size: 18px; }
      .consult-visual-col { width: 100%; margin-right: 0; }
      .consult-avatar-frame, .consult-cam-frame { width: 100%; max-width: 320px; }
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
          <p id="connStatus" class="tv-status">Conectando canal da TV...</p>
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
      3. Na aba <strong>Modo TV</strong> do seu celular (Motorola J34), digite o c&oacute;digo <strong id="helpRoomCode">${safeRoom}</strong> e toque em <strong>Conectar neste C&oacute;digo</strong> (ou leia o QR Code).
    </div>

    <div id="pairPanel" class="tv-pair-panel">
      <div style="max-width: 740px;">
        <div style="font-size: 14px; font-weight: bold; color: #F4C983; margin-bottom: 6px;">
          PAREAMENTO AO VIVO COM O CELULAR (MODO COMPAT&Iacute;VEL SMART TV)
        </div>
        <div style="font-size: 24px; font-weight: bold; margin-bottom: 10px;">
          Digite este c&oacute;digo no celular ou aponte a c&acirc;mera para o QR Code
        </div>
        <div>
          <div class="tv-code-box">
            <div class="tv-code-label">C&oacute;digo desta TV</div>
            <div id="roomCodeDisplay" class="tv-code-value">${safeRoom}</div>
          </div>
          <span style="font-size: 16px; color: #CBE2DD;">
            No celular: aba <strong>Modo TV &rarr; Conectar neste C&oacute;digo</strong>
          </span>
        </div>
      </div>

      <div class="tv-qr-card">
        <img id="tvQrImg" alt="QR Code para parear celular" width="180" height="180" src="${initialQrSrc}" />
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
      var showQr = true;
      var manualQrOverride = null;
      var lastSpeakNonce = 0;
      var activeCardId = "";
      var bannerText = "";
      var wsConn = null;
      var currentState = {
        roomCode: roomCode,
        childName: "",
        tvSection: "caa",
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
        }, 4000);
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

      function renderMain() {
        var st = currentState;
        var isLiveConsultation = (st.tvSection === "consulta" && st.consultation && st.consultation.active);
        if (elStatus) {
          if (st.phoneCount > 0 || isLiveConsultation) {
            var pName = (st.phoneDevice && st.phoneDevice.modelLabel) ? st.phoneDevice.modelLabel : "Celular";
            elStatus.textContent = "Conectado ao vivo com: " + pName + " (C\u00f3digo: " + roomCode + ")";
            elStatus.className = "tv-status connected";
          } else {
            elStatus.textContent = "TV pronta e aguardando celular no c\u00f3digo: " + roomCode;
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
        var sec = st.tvSection || "caa";

        if (sec === "consulta" && st.consultation) {
          var c = st.consultation;
          var specKey = c.specialistKey || "atendente";
          var portraitUrl = "/api/tv-app/specialist-portrait/" + encodeURIComponent(specKey);
          var calmText = c.calmStatus === "calmo" ? "Totalmente calmo" : (c.calmStatus === "agitado" ? "Ainda agitado - repetir se necess\u00e1rio" : "Acalmando aos poucos");
          var hasCamPreview = Boolean(c.cameraActive && c.cameraPreviewDataUrl);
          var hasIdentityText = Boolean(c.visualIdentitySummary);
          var isIdentityWarn = (
            c.patientVisualMatch === "adult_detected" ||
            c.patientVisualMatch === "static_photo_detected" ||
            c.patientVisualMatch === "other_registered_child" ||
            c.patientVisualMatch === "unrecognized_child" ||
            c.patientVisualMatch === "no_person_visible"
          );

          var existingCard = document.getElementById("tvConsultCardRoot");
          if (existingCard) {
            var imgSpec = document.getElementById("tvConsultPortraitImg");
            if (imgSpec && lastRenderedConsultKey !== specKey) {
              imgSpec.src = portraitUrl;
              lastRenderedConsultKey = specKey;
            }
            var camWrap = document.getElementById("tvConsultCamWrap");
            var camImg = document.getElementById("tvConsultCamImg");
            if (camWrap && camImg) {
              if (hasCamPreview) {
                camWrap.style.display = "block";
                if (camImg.src !== c.cameraPreviewDataUrl) {
                  camImg.src = c.cameraPreviewDataUrl;
                }
              } else if (!c.cameraActive) {
                camWrap.style.display = "none";
              }
            }
            var elSpec = document.getElementById("tvConsultSpec");
            var elBadge = document.getElementById("tvConsultBadge");
            var elIdentity = document.getElementById("tvConsultIdentity");
            var elCue = document.getElementById("tvConsultCue");
            var elSpeech = document.getElementById("tvConsultSpeech");
            var elObs = document.getElementById("tvConsultObs");
            var elGuide = document.getElementById("tvConsultGuide");
            if (elSpec) elSpec.textContent = c.specialistLabel || "Especialista";
            if (elBadge) elBadge.textContent = calmText;
            if (elIdentity) {
              if (hasIdentityText) {
                elIdentity.style.display = "block";
                elIdentity.className = isIdentityWarn ? "consult-identity warn" : "consult-identity";
                elIdentity.textContent = c.visualIdentitySummary;
              } else {
                elIdentity.style.display = "none";
              }
            }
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
              elGuide.innerHTML = "<strong>Orienta\u00e7\u00e3o ao acompanhante:</strong> " + escapeText(c.caregiverGuidance || "");
            }
            syncAvatarSpeakingUI();
            return;
          }

          lastRenderedConsultKey = specKey;
          elMain.innerHTML =
            '<div id="tvConsultCardRoot" class="consult-card">' +
              '<div class="consult-layout">' +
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
                  '<div id="tvConsultCamWrap" class="consult-cam-frame" style="display:' + (hasCamPreview ? 'block' : 'none') + ';">' +
                    '<div class="consult-cam-label">V\u00eddeo da C\u00e2mera ao Vivo</div>' +
                    '<img id="tvConsultCamImg" class="consult-cam-img" src="' + (hasCamPreview ? escapeText(c.cameraPreviewDataUrl) : '') + '" alt="V\u00eddeo da c\u00e2mera ao vivo" />' +
                  '</div>' +
                '</div>' +
                '<div class="consult-text-col">' +
                  '<div id="tvConsultSpec" class="consult-spec">' + escapeText(c.specialistLabel || "Especialista") + '</div>' +
                  '<div id="tvConsultBadge" class="consult-badge">' + escapeText(calmText) + '</div>' +
                  '<div id="tvConsultIdentity" class="' + (isIdentityWarn ? 'consult-identity warn' : 'consult-identity') + '" style="display:' + (hasIdentityText ? 'block' : 'none') + ';">' + escapeText(c.visualIdentitySummary || "") + '</div>' +
                  '<div id="tvConsultCue" class="consult-cue" style="display:' + (c.interactionCue ? 'block' : 'none') + ';">' + escapeText(c.interactionCue || "") + '</div>' +
                  '<div id="tvConsultSpeech" class="consult-speech">' + escapeText(c.patientSpeech || "Ol\u00e1! Estou aqui com voc\u00ea.") + '</div>' +
                  '<div id="tvConsultObs" class="consult-obs" style="display:' + (c.evaluationSummary ? 'block' : 'none') + ';"><strong>Observa\u00e7\u00e3o ao vivo:</strong> ' + escapeText(c.evaluationSummary || "") + '</div>' +
                  '<div id="tvConsultGuide" class="consult-guide"><strong>Orienta\u00e7\u00e3o ao acompanhante:</strong> ' + escapeText(c.caregiverGuidance || "") + '</div>' +
                '</div>' +
              '</div>' +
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
              '<div class="routine-box"><div class="routine-tag">AGORA</div><div class="routine-name">' + escapeText(r.nowTitle) + '</div></div>' +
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
            html += '<button type="button" class="caa-card" data-card-id="sp_' + i + '" data-speak="' + escapeText(spList[i].spokenPhrase) + '" style="background:#F8F0E4;border-color:#E7D4BA;"><div class="caa-title">' + escapeText(spList[i].title) + '</div><div style="font-size:16px;margin-top:8px;">&ldquo;' + escapeText(spList[i].spokenPhrase) + '&rdquo;</div></button>';
          }
          for (var j = 0; j < emList.length; j++) {
            html += '<button type="button" class="caa-card" data-card-id="em_' + j + '" data-speak="' + escapeText(emList[j].spokenPhrase) + '" style="background:#EAF0F6;border-color:#C6D5E4;"><div class="caa-title">' + escapeText(emList[j].title) + '</div><div style="font-size:16px;margin-top:8px;">&ldquo;' + escapeText(emList[j].spokenPhrase) + '&rdquo;</div></button>';
          }
          html += '</div>';
          elMain.innerHTML = html;
          return;
        }

        var cards = [
          { id: "agua", label: "\u00c1gua", spoken: "Quero \u00e1gua, por favor", emoji: "\ud83d\udca7" },
          { id: "comida", label: "Comida", spoken: "Quero comer", emoji: "\ud83c\udf7d\ufe0f" },
          { id: "banheiro", label: "Banheiro", spoken: "Preciso ir ao banheiro", emoji: "\ud83d\udebf" },
          { id: "dor", label: "Dor", spoken: "Estou sentindo dor", emoji: "\u2764\ufe0f" },
          { id: "brincar", label: "Brincar", spoken: "Quero brincar", emoji: "\ud83c\udfae" },
          { id: "mais", label: "Mais", spoken: "Quero mais", emoji: "\u2795" },
          { id: "acabou", label: "Acabou", spoken: "Acabou", emoji: "\u2705" },
          { id: "ajuda", label: "Ajuda", spoken: "Preciso de ajuda", emoji: "\ud83c\udd98" }
        ];
        var gridHtml = '<div class="tv-grid">';
        for (var k = 0; k < cards.length; k++) {
          var item = cards[k];
          var cls = "caa-card" + (activeCardId === item.id ? " active" : "");
          gridHtml += '<button type="button" class="' + cls + '" data-card-id="' + item.id + '" data-speak="' + escapeText(item.spoken) + '" tabindex="0"><div class="caa-emoji">' + item.emoji + '</div><div class="caa-title">' + item.label + '</div></button>';
        }
        gridHtml += '</div>';
        elMain.innerHTML = gridHtml;
      }

      if (elMain) {
        elMain.onclick = function (e) {
          var target = e.target;
          while (target && target !== elMain) {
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
                if (currentState && currentState.consultation) {
                  currentState.consultation.cameraActive = true;
                  currentState.consultation.cameraPreviewDataUrl = liveFrame;
                }
                var fastWrap = document.getElementById("tvConsultCamWrap");
                var fastImg = document.getElementById("tvConsultCamImg");
                if (fastWrap && fastImg) {
                  fastWrap.style.display = "block";
                  fastImg.src = liveFrame;
                }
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
            speakOnTV("Som da Smart TV ativado! Pronto para conectar com o celular.", "atendente");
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
          showBanner("Teste de som e tela da TV funcionando!");
          speakOnTV("Teste da Smart TV funcionando perfeitamente!", "atendente");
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
    })();
  </script>
</body>
</html>`;
}
