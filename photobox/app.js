// ===== STATE =====
const state = {
  photoCount: 4,
  template: 'strip-v',
  filter: 'none',
  frame: 'none',
  photos: [],          // Array of ImageData URLs
  overlays: [],        // { type:'sticker'|'text', content, x, y, id }
  currentPhoto: 0,
  isCountingDown: false,
  stream: null,
};

// ===== STICKERS LIST =====
const STICKERS = [
  '😄','🥰','😎','🤪','😂','🥳',
  '💕','🌟','🎉','🌈','🔥','✨',
  '🎀','🌸','🍭','🦋','💖','🤩',
  '😜','🥴','😍','🤗','😇','🙈',
  '🍀','⭐','🎈','🎵','👑','💎',
];

// ===== FILTER CSS VALUES =====
const FILTER_CSS = {
  none:      '',
  grayscale: 'grayscale(100%)',
  sepia:     'sepia(80%)',
  warm:      'sepia(30%) saturate(150%) hue-rotate(-10deg) brightness(1.05)',
  cool:      'saturate(120%) hue-rotate(30deg) brightness(1.05)',
  vivid:     'saturate(200%) contrast(110%)',
  vintage:   'sepia(50%) contrast(90%) brightness(0.9) saturate(80%)',
};

// ===== NAVIGATION =====
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}
function goToWelcome() { showScreen('screen-welcome'); }
function goToSetup()   { showScreen('screen-setup'); }

// ===== SETUP SELECTION =====
function selectOption(btn, key) {
  const group = btn.closest('.option-group') || btn.closest('#frame-options') || btn.parentElement;
  group.querySelectorAll('.opt-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state[key] = btn.dataset.value;
  if (key === 'photoCount') state.photoCount = parseInt(btn.dataset.value);
}

function selectTemplate(card) {
  document.querySelectorAll('.template-card').forEach(c => c.classList.remove('active'));
  card.classList.add('active');
  state.template = card.dataset.value;
}

function selectFilter(card) {
  document.querySelectorAll('.filter-card').forEach(c => c.classList.remove('active'));
  card.classList.add('active');
  state.filter = card.dataset.value;
}

// ===== START SESSION =====
async function startSession() {
  state.photos = [];
  state.currentPhoto = 0;
  state.overlays = [];

  showScreen('screen-camera');
  await initCamera();
  applyVideoFilter();
  buildProgressDots();
  updateProgressUI();
  buildThumbnailStrip();
}

async function initCamera() {
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    const video = document.getElementById('camera-video');
    video.srcObject = state.stream;
    await video.play();
  } catch (err) {
    alert('Tidak bisa mengakses kamera. Pastikan izin kamera sudah diberikan.\n\n' + err.message);
    showScreen('screen-setup');
  }
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach(t => t.stop());
    state.stream = null;
  }
}

function stopSession() {
  stopCamera();
  state.photos = [];
  state.currentPhoto = 0;
  showScreen('screen-setup');
}

function applyVideoFilter() {
  const video = document.getElementById('camera-video');
  video.style.filter = FILTER_CSS[state.filter] || '';
}

// ===== PROGRESS UI =====
function buildProgressDots() {
  const container = document.getElementById('progress-dots');
  container.innerHTML = '';
  for (let i = 0; i < state.photoCount; i++) {
    const dot = document.createElement('div');
    dot.className = 'dot';
    dot.id = `dot-${i}`;
    container.appendChild(dot);
  }
}

function updateProgressUI() {
  const i = state.currentPhoto;
  document.getElementById('photo-progress').textContent =
    `Foto ${Math.min(i + 1, state.photoCount)} dari ${state.photoCount}`;

  for (let j = 0; j < state.photoCount; j++) {
    const dot = document.getElementById(`dot-${j}`);
    if (!dot) continue;
    dot.classList.remove('done', 'current');
    if (j < i) dot.classList.add('done');
    else if (j === i) dot.classList.add('current');
  }
}

// ===== THUMBNAIL STRIP =====
function buildThumbnailStrip() {
  document.getElementById('thumbnail-strip').innerHTML = '';
}

function addThumbnail(dataUrl) {
  const strip = document.getElementById('thumbnail-strip');
  const img = document.createElement('img');
  img.src = dataUrl;
  strip.appendChild(img);
}

// ===== COUNTDOWN & CAPTURE =====
function startCountdown() {
  if (state.isCountingDown) return;
  if (state.currentPhoto >= state.photoCount) return;

  state.isCountingDown = true;
  document.getElementById('btn-capture').disabled = true;
  document.getElementById('camera-hint').textContent = 'Bersiap... 😊';

  let count = 3;
  const display = document.getElementById('countdown-display');
  const numEl   = document.getElementById('countdown-number');

  display.style.display = 'flex';
  numEl.textContent = count;

  const interval = setInterval(() => {
    count--;
    if (count <= 0) {
      clearInterval(interval);
      display.style.display = 'none';
      capturePhoto();
    } else {
      numEl.textContent = count;
    }
  }, 1000);
}

function capturePhoto() {
  const video  = document.getElementById('camera-video');
  const canvas = document.getElementById('camera-canvas');
  const ctx    = canvas.getContext('2d');

  canvas.width  = video.videoWidth  || 640;
  canvas.height = video.videoHeight || 480;

  // Mirror (karena video sudah di-mirror via CSS, kita mirror lagi di canvas supaya benar)
  ctx.save();
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.filter = FILTER_CSS[state.filter] || 'none';
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.restore();

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  state.photos.push(dataUrl);
  state.currentPhoto++;

  // Flash effect
  const flash = document.getElementById('flash-overlay');
  flash.classList.add('flash');
  setTimeout(() => flash.classList.remove('flash'), 400);

  // Shot indicator
  const ind = document.getElementById('shot-indicator');
  ind.style.display = 'block';
  setTimeout(() => { ind.style.display = 'none'; }, 1200);

  // Thumbnail
  addThumbnail(dataUrl);
  updateProgressUI();

  state.isCountingDown = false;

  if (state.currentPhoto >= state.photoCount) {
    // All photos taken
    document.getElementById('btn-capture').disabled = true;
    document.getElementById('camera-hint').textContent = '🎉 Semua foto selesai!';
    setTimeout(() => {
      stopCamera();
      goToPreview();
    }, 1000);
  } else {
    document.getElementById('btn-capture').disabled = false;
    document.getElementById('camera-hint').textContent = 'Klik tombol untuk foto berikutnya';
  }
}

// ===== PREVIEW SCREEN =====
function goToPreview() {
  state.overlays = [];
  showScreen('screen-preview');
  buildStickerGrid();
  renderResult();
}

function retakePhotos() {
  stopCamera();
  state.photos = [];
  state.currentPhoto = 0;
  state.overlays = [];
  startSession();
}

// ===== STICKER GRID =====
function buildStickerGrid() {
  const grid = document.getElementById('sticker-grid');
  grid.innerHTML = '';
  STICKERS.forEach(emoji => {
    const span = document.createElement('span');
    span.textContent = emoji;
    span.title = 'Tambah stiker';
    span.onclick = () => addStickerOverlay(emoji);
    grid.appendChild(span);
  });
}

// ===== OVERLAYS =====
let overlayIdCounter = 0;

function addStickerOverlay(emoji) {
  const id = ++overlayIdCounter;
  // Default position: center
  state.overlays.push({ type: 'sticker', content: emoji, x: 0.5, y: 0.5, id });
  updateOverlayList();
  renderResult();
}

function addTextOverlay() {
  const text  = document.getElementById('text-input').value.trim();
  const color = document.getElementById('text-color').value;
  if (!text) return;

  const id = ++overlayIdCounter;
  state.overlays.push({ type: 'text', content: text, color, x: 0.5, y: 0.85, id });
  document.getElementById('text-input').value = '';
  updateOverlayList();
  renderResult();
}

function removeOverlay(id) {
  state.overlays = state.overlays.filter(o => o.id !== id);
  updateOverlayList();
  renderResult();
}

function updateOverlayList() {
  const section = document.getElementById('overlay-list-section');
  const list    = document.getElementById('overlay-list');

  if (state.overlays.length === 0) {
    section.style.display = 'none';
    return;
  }
  section.style.display = 'block';
  list.innerHTML = '';
  state.overlays.forEach(o => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${o.content}</span><button onclick="removeOverlay(${o.id})">✕</button>`;
    list.appendChild(li);
  });
}

// ===== RENDER RESULT =====
function renderResult() {
  const canvas = document.getElementById('result-canvas');
  const ctx    = canvas.getContext('2d');
  const photos = state.photos;
  const n      = photos.length;

  if (n === 0) return;

  // Determine canvas size & layout
  const layout = getLayout(state.template, n);
  canvas.width  = layout.canvasW;
  canvas.height = layout.canvasH;

  // Background
  drawBackground(ctx, layout);

  // Draw frame decorations (bottom layer)
  drawFrame(ctx, layout, 'bottom');

  // Load all images then draw
  Promise.all(photos.map(loadImage)).then(imgs => {
    imgs.forEach((img, i) => {
      const slot = layout.slots[i];
      if (!slot) return;
      ctx.save();
      ctx.beginPath();
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, layout.photoRadius || 8);
      ctx.clip();
      drawImageCover(ctx, img, slot.x, slot.y, slot.w, slot.h);
      ctx.restore();
    });

    // Frame decorations (top layer)
    drawFrame(ctx, layout, 'top');

    // Branding
    drawBranding(ctx, layout);

    // Overlays
    drawOverlays(ctx, layout);
  });
}

// ===== LAYOUT ENGINE =====
function getLayout(template, n) {
  const PAD  = 20;
  const GAP  = 10;
  const PHOTO_W = 300;
  const PHOTO_H = 225;

  switch (template) {
    case 'strip-v': {
      const cols = 1;
      const rows = n;
      const cW = PAD * 2 + PHOTO_W;
      const cH = PAD * 2 + rows * PHOTO_H + (rows - 1) * GAP + 60; // 60 for branding
      const slots = [];
      for (let i = 0; i < n; i++) {
        slots.push({ x: PAD, y: PAD + i * (PHOTO_H + GAP), w: PHOTO_W, h: PHOTO_H });
      }
      return { canvasW: cW, canvasH: cH, slots, pad: PAD, brandingY: cH - 46, photoRadius: 8 };
    }

    case 'grid-2x2': {
      const cols = 2;
      const rows = Math.ceil(n / 2);
      const cW = PAD * 2 + cols * PHOTO_W + (cols - 1) * GAP;
      const cH = PAD * 2 + rows * PHOTO_H + (rows - 1) * GAP + 60;
      const slots = [];
      for (let i = 0; i < n; i++) {
        const c = i % 2;
        const r = Math.floor(i / 2);
        slots.push({ x: PAD + c * (PHOTO_W + GAP), y: PAD + r * (PHOTO_H + GAP), w: PHOTO_W, h: PHOTO_H });
      }
      return { canvasW: cW, canvasH: cH, slots, pad: PAD, brandingY: cH - 46, photoRadius: 8 };
    }

    case 'strip-h': {
      const cols = n;
      const cW = PAD * 2 + cols * PHOTO_W + (cols - 1) * GAP;
      const cH = PAD * 2 + PHOTO_H + 60;
      const slots = [];
      for (let i = 0; i < n; i++) {
        slots.push({ x: PAD + i * (PHOTO_W + GAP), y: PAD, w: PHOTO_W, h: PHOTO_H });
      }
      return { canvasW: cW, canvasH: cH, slots, pad: PAD, brandingY: cH - 46, photoRadius: 8 };
    }

    case 'polaroid': {
      const cW = 360;
      const pW = cW - PAD * 2;
      const pH = Math.round(pW * 0.75);
      const pBottom = 36; // white bottom of polaroid
      const totalH = PAD + n * (pH + pBottom + GAP) + 60;
      const slots = [];
      for (let i = 0; i < n; i++) {
        slots.push({ x: PAD, y: PAD + i * (pH + pBottom + GAP), w: pW, h: pH, polaroidBottom: pBottom });
      }
      return { canvasW: cW, canvasH: totalH, slots, pad: PAD, brandingY: totalH - 46, photoRadius: 0, polaroid: true };
    }

    default:
      return getLayout('strip-v', n);
  }
}

// ===== BACKGROUND =====
function drawBackground(ctx, layout) {
  const { canvasW, canvasH } = layout;

  switch (state.frame) {
    case 'pink': {
      const g = ctx.createLinearGradient(0, 0, canvasW, canvasH);
      g.addColorStop(0, '#fce4ec');
      g.addColorStop(1, '#f8bbd0');
      ctx.fillStyle = g;
      break;
    }
    case 'black': {
      ctx.fillStyle = '#111';
      break;
    }
    case 'white':
    case 'floral':
    case 'stars':
      ctx.fillStyle = '#fff';
      break;
    case 'rainbow': {
      const g = ctx.createLinearGradient(0, 0, canvasW, 0);
      g.addColorStop(0,    '#ff9999');
      g.addColorStop(0.17, '#ffcc99');
      g.addColorStop(0.33, '#ffff99');
      g.addColorStop(0.5,  '#99ff99');
      g.addColorStop(0.67, '#99ccff');
      g.addColorStop(0.83, '#cc99ff');
      g.addColorStop(1,    '#ff99cc');
      ctx.fillStyle = g;
      break;
    }
    default: {
      const g = ctx.createLinearGradient(0, 0, canvasW, canvasH);
      g.addColorStop(0, '#1a1a2e');
      g.addColorStop(1, '#16213e');
      ctx.fillStyle = g;
    }
  }
  ctx.fillRect(0, 0, canvasW, canvasH);
}

// ===== FRAME DECORATIONS =====
function drawFrame(ctx, layout, layer) {
  const { canvasW, canvasH, pad, slots } = layout;
  const f = state.frame;

  if (f === 'floral' && layer === 'top') {
    const florals = ['🌸','🌺','🌻','🌹','💐','🌷'];
    const corners = [
      [0, 0], [canvasW, 0], [0, canvasH], [canvasW, canvasH]
    ];
    ctx.font = '28px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    corners.forEach(([cx, cy], i) => {
      ctx.save();
      ctx.translate(cx, cy);
      const angles = [0.8, -0.8, 2.3, -2.3];
      ctx.rotate(angles[i]);
      ctx.fillText(florals[i % florals.length], 0, 0);
      ctx.restore();
    });

    // Side flowers
    const sideCount = Math.floor(canvasH / 80);
    for (let i = 1; i < sideCount; i++) {
      const y = (canvasH / sideCount) * i;
      ctx.font = '18px serif';
      ctx.fillText('🌸', 14, y);
      ctx.fillText('🌸', canvasW - 14, y);
    }
    const topCount = Math.floor(canvasW / 80);
    for (let i = 1; i < topCount; i++) {
      const x = (canvasW / topCount) * i;
      ctx.fillText('🌸', x, 14);
      ctx.fillText('🌸', x, canvasH - 14);
    }
  }

  if (f === 'stars' && layer === 'top') {
    const starEmojis = ['⭐','🌟','✨','💫'];
    ctx.font = '20px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const totalItems = 20;
    for (let i = 0; i < totalItems; i++) {
      const angle = (i / totalItems) * Math.PI * 2;
      const rx = canvasW / 2 - 20;
      const ry = canvasH / 2 - 20;
      const x = canvasW / 2 + Math.cos(angle) * rx;
      const y = canvasH / 2 + Math.sin(angle) * ry;
      ctx.fillText(starEmojis[i % starEmojis.length], x, y);
    }

    // Corners
    ctx.font = '26px serif';
    ctx.fillText('⭐', 18, 18);
    ctx.fillText('⭐', canvasW - 18, 18);
    ctx.fillText('⭐', 18, canvasH - 18);
    ctx.fillText('⭐', canvasW - 18, canvasH - 18);
  }

  if ((f === 'white' || f === 'pink' || f === 'black' || f === 'rainbow') && layer === 'bottom') {
    // Border stroke
    const borderColors = { white: '#e0e0e0', pink: '#e91e8c', black: '#555', rainbow: 'transparent' };
    const col = borderColors[f] || 'transparent';
    if (col !== 'transparent') {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, canvasW - 8, canvasH - 8);
    }
  }

  // Polaroid white bottom
  if (layout.polaroid && layer === 'bottom') {
    slots.forEach(slot => {
      if (slot.polaroidBottom) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(slot.x, slot.y + slot.h, slot.w, slot.polaroidBottom);
        // Polaroid shadow
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur  = 10;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 3;
        ctx.fillRect(slot.x - 2, slot.y - 2, slot.w + 4, slot.h + slot.polaroidBottom + 4);
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }
    });
  }
}

// ===== BRANDING =====
function drawBranding(ctx, layout) {
  const { canvasW, brandingY } = layout;
  const isDark = (state.frame === 'none' || state.frame === 'black');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Brand icon + name
  ctx.font = 'bold 18px Segoe UI, sans-serif';
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)';
  ctx.fillText('📸 PhotoBox Studio', canvasW / 2, brandingY + 8);

  // Date
  const now = new Date();
  const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  ctx.font = '11px Segoe UI, sans-serif';
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
  ctx.fillText(dateStr, canvasW / 2, brandingY + 26);
}

// ===== OVERLAYS ON CANVAS =====
function drawOverlays(ctx, layout) {
  const { canvasW, canvasH } = layout;

  state.overlays.forEach(o => {
    const x = o.x * canvasW;
    const y = o.y * canvasH;

    if (o.type === 'sticker') {
      ctx.font = '48px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.content, x, y);
    } else if (o.type === 'text') {
      ctx.font = 'bold 24px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Shadow
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur  = 4;
      ctx.fillStyle   = o.color || '#fff';
      ctx.fillText(o.content, x, y);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur  = 0;
    }
  });
}

// ===== HELPERS =====
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload  = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawImageCover(ctx, img, x, y, w, h) {
  const imgAR   = img.width / img.height;
  const slotAR  = w / h;
  let sx, sy, sw, sh;

  if (imgAR > slotAR) {
    sh = img.height;
    sw = sh * slotAR;
    sx = (img.width - sw) / 2;
    sy = 0;
  } else {
    sw = img.width;
    sh = sw / slotAR;
    sx = 0;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ===== DOWNLOAD =====
function downloadResult() {
  const canvas = document.getElementById('result-canvas');
  const link   = document.createElement('a');
  const now    = new Date();
  const ts     = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
  link.download = `photobox_${ts}.png`;
  link.href     = canvas.toDataURL('image/png');
  link.click();
}
