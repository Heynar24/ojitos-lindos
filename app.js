// ==========================================
// 1. PEGA AQUÍ TUS CREDENCIALES DE SUPABASE
// ==========================================
const SUPABASE_URL = 'https://jprmykajmhrmfopyrhml.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_3rF1kzYY48AI3Fa5f3NSYA_9ZBjWNup';
const ADMIN_PASSWORD = 'amor2026';

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let daysData = [];
let isAdmin = false;
let currentEditingDay = null;
let titleTapCount = 0;
let giftTapsRemaining = 3;
let pendingGiftItem = null;

const themes = ['theme-red', 'theme-beige', 'theme-green', 'theme-gold'];

document.addEventListener('DOMContentLoaded', async () => {
  checkUrlAdmin();
  setupSecretTrigger();
  setupInteractions();
  await loadCalendarData();
});

function checkUrlAdmin() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('admin') === 'true') {
    openModal('auth-modal');
  }
}

function setupSecretTrigger() {
  const titleEl = document.getElementById('main-title');
  if (!titleEl) return;
  titleEl.addEventListener('click', () => {
    if (isAdmin) return;
    titleTapCount++;
    if (titleTapCount >= 5) {
      titleTapCount = 0;
      openModal('auth-modal');
    }
    setTimeout(() => { titleTapCount = 0; }, 2500);
  });
}

async function loadCalendarData() {
  const { data, error } = await supabaseClient
    .from('calendario_adviento')
    .select('*')
    .order('dia', { ascending: true });

  if (error) {
    console.error('Error cargando datos:', error);
    alert('Error conectando con la base de datos. Revisa tus credenciales de Supabase.');
    return;
  }

  daysData = data || [];
  renderCalendar();
}

function isDayUnlocked(dayItem) {
  if (dayItem.desbloqueo_forzado) return true;

  const now = new Date();
  const month = now.getMonth(); // Diciembre es 11
  const currentDay = now.getDate();

  return month === 11 && currentDay >= dayItem.dia;
}

function renderCalendar() {
  const grid = document.getElementById('calendar-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const now = new Date();
  const isDecember = now.getMonth() === 11;
  const todayNum = now.getDate();

  daysData.forEach((item, index) => {
    const unlocked = isDayUnlocked(item);
    const isToday = isDecember && todayNum === item.dia;
    const themeClass = themes[index % themes.length];

    const card = document.createElement('div');
    card.className = `day-card ${themeClass} ${unlocked ? 'unlocked' : 'locked'} ${isToday ? 'today' : ''}`;

    let statusIcon = unlocked ? '✨ Abrir' : '🔒';
    if (isAdmin) statusIcon = '✏️ Editar';

    card.innerHTML = `
      <div class="day-number">${item.dia}</div>
      <div class="day-status">
        <span>${isToday ? '¡Hoy!' : 'Dic ' + item.dia}</span>
        <span>${statusIcon}</span>
      </div>
    `;

    card.addEventListener('click', () => handleCardClick(item, unlocked));
    grid.appendChild(card);
  });
}

function launchConfetti() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 85,
      spread: 75,
      origin: { y: 0.6 }
    });
  }
}

function handleCardClick(item, unlocked) {
  if (isAdmin) {
    openEditor(item);
    return;
  }

  if (!unlocked) {
    const lockedMsg = document.getElementById('locked-message');
    if (lockedMsg) {
      lockedMsg.textContent =
        `Esta sorpresa se abrirá el ${item.dia} de diciembre. ¡Un poquito más de paciencia, AMOOOOOR! ❤️`;
    }
    openModal('locked-modal');
    return;
  }

  pendingGiftItem = item;
  const mode = item.interaccion || 'normal';

  const giftBoxStage = document.getElementById('gift-box-stage');
  const scratchStage = document.getElementById('scratch-stage');
  const contentStage = document.getElementById('gift-content-stage');

  giftBoxStage.classList.add('hidden');
  scratchStage.classList.add('hidden');
  contentStage.classList.add('hidden');

  if (mode === 'regalo') {
    giftTapsRemaining = 3;
    document.getElementById('giftbox-day-tag').textContent = `Día ${item.dia} de Diciembre`;
    document.getElementById('gift-taps-left').textContent = `${giftTapsRemaining} toques más`;
    giftBoxStage.classList.remove('hidden');
    openModal('gift-modal');
    return;
  }

  if (mode === 'raspadita') {
    document.getElementById('scratch-day-tag').textContent = `Día ${item.dia} de Diciembre`;
    document.getElementById('scratch-preview-title').textContent = item.titulo || `Sorpresa #${item.dia}`;
    scratchStage.classList.remove('hidden');
    openModal('gift-modal');
    initScratchCanvas();
    return;
  }

  revealGiftContent(item);
}

function revealGiftContent(item) {
  document.getElementById('gift-box-stage').classList.add('hidden');
  document.getElementById('scratch-stage').classList.add('hidden');
  document.getElementById('gift-content-stage').classList.remove('hidden');

  document.getElementById('modal-day-tag').textContent = `Día ${item.dia} de Diciembre`;
  document.getElementById('modal-title').textContent = item.titulo || `Sorpresa #${item.dia}`;
  document.getElementById('modal-message').textContent = item.mensaje || '';

  const imgContainer = document.getElementById('modal-image-container');
  const imgEl = document.getElementById('modal-image');
  const videoContainer = document.getElementById('modal-video-container');
  const videoEl = document.getElementById('modal-video');
  const pdfContainer = document.getElementById('modal-pdf-container');
  const pdfLink = document.getElementById('modal-pdf-link');

  const url = item.imagen_url || '';
  const lower = url.toLowerCase();
  const isPdf = lower.includes('.pdf');
  const isVideo = lower.includes('.mp4') || lower.includes('.webm') || lower.includes('.mov');

  imgContainer.classList.add('hidden');
  videoContainer.classList.add('hidden');
  pdfContainer.classList.add('hidden');
  videoEl.pause();
  videoEl.src = '';

  if (url && isPdf) {
    pdfLink.href = url;
    pdfContainer.classList.remove('hidden');
  } else if (url && isVideo) {
    videoEl.src = url;
    videoContainer.classList.remove('hidden');
  } else if (url) {
    imgEl.src = url;
    imgContainer.classList.remove('hidden');
  }

  const linkEl = document.getElementById('modal-link');
  if (linkEl) {
    if (item.enlace_url) {
      linkEl.href = item.enlace_url;
      linkEl.textContent = item.enlace_texto || 'Ver sorpresa extra ✨';
      linkEl.classList.remove('hidden');
    } else {
      linkEl.classList.add('hidden');
    }
  }

  openModal('gift-modal');
  launchConfetti();
}

function setupInteractions() {
  const tapBtn = document.getElementById('tap-gift-btn');
  if (tapBtn) {
    tapBtn.addEventListener('click', () => {
      giftTapsRemaining--;
      if (giftTapsRemaining > 0) {
        document.getElementById('gift-taps-left').textContent =
          `${giftTapsRemaining} ${giftTapsRemaining === 1 ? 'toque más' : 'toques más'}`;
        if (typeof confetti === 'function') {
          confetti({ particleCount: 20, spread: 45, origin: { y: 0.6 } });
        }
      } else if (pendingGiftItem) {
        revealGiftContent(pendingGiftItem);
      }
    });
  }

  const revealBtn = document.getElementById('reveal-scratch-btn');
  if (revealBtn) {
    revealBtn.addEventListener('click', () => {
      if (pendingGiftItem) revealGiftContent(pendingGiftItem);
    });
  }
}

function initScratchCanvas() {
  const canvas = document.getElementById('scratch-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#d99b43';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#fffdf9';
  ctx.font = 'bold 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✨ Raspa aquí para ver tu sorpresa ✨', canvas.width / 2, canvas.height / 2 + 6);

  let drawing = false;
  let scratchedPixels = 0;

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  function scratchAt(e) {
    if (!drawing) return;
    e.preventDefault();
    const pos = getPos(e);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 26, 0, Math.PI * 2);
    ctx.fill();
    scratchedPixels++;

    if (scratchedPixels > 45 && pendingGiftItem) {
      drawing = false;
      setTimeout(() => revealGiftContent(pendingGiftItem), 350);
    }
  }

  canvas.onmousedown = () => { drawing = true; };
  canvas.onmousemove = scratchAt;
  window.addEventListener('mouseup', () => { drawing = false; });

  canvas.ontouchstart = (e) => { drawing = true; scratchAt(e); };
  canvas.ontouchmove = scratchAt;
  canvas.ontouchend = () => { drawing = false; };
}

document.getElementById('login-btn').addEventListener('click', () => {
  const input = document.getElementById('admin-pass-input').value;
  if (input === ADMIN_PASSWORD) {
    isAdmin = true;
    document.getElementById('auth-error').classList.add('hidden');
    document.getElementById('admin-banner').classList.remove('hidden');
    closeModal('auth-modal');
    renderCalendar();
  } else {
    document.getElementById('auth-error').classList.remove('hidden');
  }
});

document.getElementById('exit-admin-btn').addEventListener('click', () => {
  isAdmin = false;
  document.getElementById('admin-banner').classList.add('hidden');
  renderCalendar();
});

function openEditor(item) {
  currentEditingDay = { ...item };
  document.getElementById('edit-day-num').textContent = item.dia;
  document.getElementById('edit-interaccion').value = item.interaccion || 'normal';
  document.getElementById('edit-titulo').value = item.titulo || '';
  document.getElementById('edit-mensaje').value = item.mensaje || '';
  document.getElementById('edit-enlace-url').value = item.enlace_url || '';
  document.getElementById('edit-enlace-texto').value = item.enlace_texto || 'Abrir regalo extra ✨';
  document.getElementById('edit-forzado').checked = Boolean(item.desbloqueo_forzado);
  document.getElementById('edit-imagen-file').value = '';
  document.getElementById('save-status').textContent = '';

  const previewBox = document.getElementById('current-image-preview');
  const previewImg = document.getElementById('edit-img-preview');
  const previewVideo = document.getElementById('edit-video-preview');
  const previewPdf = document.getElementById('edit-pdf-preview-link');

  previewImg.classList.add('hidden');
  previewVideo.classList.add('hidden');
  previewPdf.classList.add('hidden');
  previewVideo.pause();

  if (item.imagen_url) {
    const lower = item.imagen_url.toLowerCase();
    if (lower.includes('.pdf')) {
      previewPdf.href = item.imagen_url;
      previewPdf.classList.remove('hidden');
    } else if (lower.includes('.mp4') || lower.includes('.webm') || lower.includes('.mov')) {
      previewVideo.src = item.imagen_url;
      previewVideo.classList.remove('hidden');
    } else {
      previewImg.src = item.imagen_url;
      previewImg.classList.remove('hidden');
    }
    previewBox.classList.remove('hidden');
  } else {
    previewBox.classList.add('hidden');
  }

  openModal('edit-modal');
}

document.getElementById('remove-img-btn').addEventListener('click', () => {
  currentEditingDay.imagen_url = '';
  document.getElementById('current-image-preview').classList.add('hidden');
});

document.getElementById('save-day-btn').addEventListener('click', async () => {
  const statusEl = document.getElementById('save-status');
  statusEl.textContent = 'Guardando sorpresa... ⏳';

  let imageUrl = currentEditingDay.imagen_url;
  const fileInput = document.getElementById('edit-imagen-file');

  if (fileInput.files.length > 0) {
    const file = fileInput.files[0];
    const fileExt = file.name.split('.').pop();
    const fileName = `dia_${currentEditingDay.dia}_${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabaseClient.storage
      .from('regalos')
      .upload(fileName, file);

    if (uploadError) {
      statusEl.textContent = 'Error subiendo el archivo ❌';
      console.error(uploadError);
      return;
    }

    const { data: publicUrlData } = supabaseClient.storage
      .from('regalos')
      .getPublicUrl(fileName);

    imageUrl = publicUrlData.publicUrl;
  }

  const updates = {
    titulo: document.getElementById('edit-titulo').value,
    mensaje: document.getElementById('edit-mensaje').value,
    imagen_url: imageUrl,
    enlace_url: document.getElementById('edit-enlace-url').value,
    enlace_texto: document.getElementById('edit-enlace-texto').value,
    desbloqueo_forzado: document.getElementById('edit-forzado').checked
  };

  const interaccionVal = document.getElementById('edit-interaccion').value;
  if ('interaccion' in currentEditingDay || interaccionVal !== 'normal') {
    updates.interaccion = interaccionVal;
  }

  const { error } = await supabaseClient
    .from('calendario_adviento')
    .update(updates)
    .eq('dia', currentEditingDay.dia);

  if (error) {
    statusEl.textContent = 'Error al guardar ❌';
    console.error(error);
    return;
  }

  statusEl.textContent = '¡Guardado con éxito! ✅';
  await loadCalendarData();
  setTimeout(() => closeModal('edit-modal'), 800);
});

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
  const videoEl = document.getElementById('modal-video');
  if (videoEl) {
    videoEl.pause();
    videoEl.currentTime = 0;
  }
}