/**
 * Shared Smartphone QR Pickup Page HTML (VAS Center Neumorphic Mobile UI)
 * Served in <20ms from Cloudflare Edge (/p/:id) and Local Preview Server.
 * Auto-polls /api/session/:id if the guest scans within 1s while Google Drive upload is still completing.
 */

export function renderPickupHtml(sessionId) {
  const safeId = String(sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '');

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover" />
  <title>VAS CENTER™ — รับรูป Photo Booth</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Noto+Sans+Thai:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #E6E9EF;
      --dark: #C3C9D4;
      --light: #FFFFFF;
      --vas: #04786C;
      --vas-bright: #05887B;
      --gold: #D4B14A;
      --ink: #183234;
      --muted: #4E6366;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    body {
      min-height: 100dvh;
      background: var(--bg);
      color: var(--ink);
      font-family: 'Noto Sans Thai', 'Montserrat', sans-serif;
      padding: 20px 18px 36px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 11px;
    }
    .logo-box {
      width: 42px; height: 42px; border-radius: 13px;
      background: var(--bg);
      box-shadow: 4px 4px 9px var(--dark), -4px -4px 9px var(--light);
      display: grid; place-items: center;
    }
    .brand { font-family: 'Montserrat', sans-serif; font-weight: 800; font-size: 1.08rem; letter-spacing: 0.08em; }
    .sub { font-family: 'Montserrat', sans-serif; font-size: 0.68rem; color: var(--muted); letter-spacing: 0.12em; text-transform: uppercase; }
    .card {
      width: min(440px, 100%);
      border-radius: 26px;
      background: var(--bg);
      box-shadow: 11px 11px 24px var(--dark), -11px -11px 24px var(--light);
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      padding: 5px;
      border-radius: 999px;
      box-shadow: inset 4px 4px 8px var(--dark), inset -4px -4px 8px var(--light);
      gap: 6px;
    }
    .tab-btn {
      height: 40px;
      border: none;
      border-radius: 999px;
      background: transparent;
      font-family: inherit;
      font-weight: 700;
      font-size: 0.9rem;
      color: var(--muted);
      cursor: pointer;
    }
    .tab-btn.active {
      background: var(--vas);
      color: #FFFFFF;
      box-shadow: 3px 3px 7px #B5BCC9, -2px -2px 5px #FFFFFF;
    }
    .media-well {
      width: 100%;
      aspect-ratio: 2 / 3;
      border-radius: 18px;
      box-shadow: inset 5px 5px 12px var(--dark), inset -5px -5px 12px var(--light);
      overflow: hidden;
      display: grid;
      place-items: center;
      position: relative;
      background: #DCE1E9;
    }
    .media-well img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      display: block;
    }
    .hidden { display: none !important; }
    .waiting-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      padding: 24px;
      text-align: center;
    }
    .spinner {
      width: 44px; height: 44px;
      border-radius: 50%;
      border: 4px solid rgba(5, 136, 123, 0.2);
      border-top-color: var(--vas-bright);
      animation: spin 0.85s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .btn-main {
      width: 100%;
      min-height: 56px;
      border: none;
      border-radius: 18px;
      background: linear-gradient(145deg, #058578, #03695E);
      color: #FFFFFF;
      font-family: inherit;
      font-size: 1.02rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      text-decoration: none;
      cursor: pointer;
      box-shadow: 7px 7px 16px #B9C0CE, -7px -7px 16px #FFFFFF;
    }
    .btn-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .btn-sec {
      width: 100%;
      min-height: 50px;
      border: none;
      border-radius: 16px;
      background: var(--bg);
      color: var(--ink);
      font-family: inherit;
      font-size: 0.92rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-decoration: none;
      cursor: pointer;
      box-shadow: 5px 5px 12px var(--dark), -5px -5px 12px var(--light);
    }
  </style>
</head>
<body>
  <header class="header">
    <div class="logo-box">
      <svg viewBox="0 0 120 120" width="28" height="28">
        <g transform="translate(60,60)" fill="none" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">
          <g transform="rotate(-126)"><path d="M -16 37 L 0 12 L 16 37" stroke="#05887B"/></g>
          <g transform="rotate(-54)"><path d="M -16 37 L 0 12 L 16 37" stroke="#05887B"/></g>
          <g transform="rotate(18)"><path d="M -16 37 L 0 12 L 16 37" stroke="#05887B"/></g>
          <g transform="rotate(162)"><path d="M -16 37 L 0 12 L 16 37" stroke="#05887B"/></g>
          <g transform="rotate(90)"><path d="M -16 37 L 0 12 L 16 37" stroke="#D4B554"/></g>
        </g>
      </svg>
    </div>
    <div>
      <div class="brand">VAS CENTER™</div>
      <div class="sub">Precision for Perfection</div>
    </div>
  </header>

  <main class="card">
    <div class="tabs">
      <button type="button" id="tab-gif" class="tab-btn active">Live GIF</button>
      <button type="button" id="tab-jpg" class="tab-btn">ภาพนิ่ง JPG</button>
    </div>

    <div class="media-well">
      <div id="waiting-state" class="waiting-box">
        <div class="spinner"></div>
        <div id="waiting-text" style="font-weight:600;color:var(--muted);">กำลังซิงก์รูปจาก Google Drive...</div>
      </div>
      <img id="img-gif" class="hidden" alt="VAS Live Motion GIF" />
      <img id="img-jpg" class="hidden" alt="VAS 4-Cut Photo JPG" />
    </div>

    <div id="ready-actions" class="hidden" style="display:flex;flex-direction:column;gap:12px;">
      <div class="btn-row">
        <button type="button" id="btn-dl-jpg" class="btn-main">บันทึก JPG</button>
        <button type="button" id="btn-dl-gif" class="btn-main">บันทึก GIF</button>
      </div>
      <a id="btn-open-drive" href="#" target="_blank" rel="noopener" class="btn-sec">เปิดโฟลเดอร์ Google Drive</a>
    </div>
  </main>

  <script>
    const SESSION_ID = ${JSON.stringify(safeId)};
    let currentTab = 'gif';
    let mediaState = null;

    const tabGif = document.getElementById('tab-gif');
    const tabJpg = document.getElementById('tab-jpg');
    const imgGif = document.getElementById('img-gif');
    const imgJpg = document.getElementById('img-jpg');
    const waitingState = document.getElementById('waiting-state');
    const waitingText = document.getElementById('waiting-text');
    const readyActions = document.getElementById('ready-actions');
    const btnOpenDrive = document.getElementById('btn-open-drive');

    function updateTab(tab) {
      currentTab = tab;
      tabGif.classList.toggle('active', tab === 'gif');
      tabJpg.classList.toggle('active', tab === 'jpg');
      if (mediaState && mediaState.status === 'ready') {
        imgGif.classList.toggle('hidden', tab !== 'gif');
        imgJpg.classList.toggle('hidden', tab !== 'jpg');
      }
    }

    tabGif.addEventListener('click', () => updateTab('gif'));
    tabJpg.addEventListener('click', () => updateTab('jpg'));

    async function saveOrShareFile(url, filename, mimeType) {
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        const file = new File([blob], filename, { type: mimeType });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
          await navigator.share({ files: [file], title: filename });
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
      } catch {
        window.location.href = url;
      }
    }

    document.getElementById('btn-dl-jpg').addEventListener('click', () => {
      saveOrShareFile('/api/media/' + SESSION_ID + '/jpg', SESSION_ID + '.jpg', 'image/jpeg');
    });

    document.getElementById('btn-dl-gif').addEventListener('click', () => {
      saveOrShareFile('/api/media/' + SESSION_ID + '/gif', SESSION_ID + '.gif', 'image/gif');
    });

    async function pollStatus() {
      try {
        const res = await fetch('/api/session/' + SESSION_ID + '?t=' + Date.now());
        const data = await res.json();
        if (data && data.status === 'ready') {
          mediaState = data;
          imgGif.src = '/api/media/' + SESSION_ID + '/gif';
          imgJpg.src = '/api/media/' + SESSION_ID + '/jpg';
          if (data.folderUrl) {
            btnOpenDrive.href = data.folderUrl;
          } else {
            btnOpenDrive.classList.add('hidden');
          }
          waitingState.classList.add('hidden');
          readyActions.classList.remove('hidden');
          updateTab(currentTab);
          return;
        }
      } catch {
        // Keep polling while upload completes
      }
      setTimeout(pollStatus, 950);
    }

    pollStatus();
  </script>
</body>
</html>`;
}
