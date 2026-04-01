/* ===================================================
   THE MEME FACTORY — app.js
   API: https://api.imgflip.com/get_memes
   =================================================== */

// ── State ──────────────────────────────────────────
const state = {
  allMemes:        [],   // full dataset
  filteredMemes:   [],   // after search + category filter
  currentCategory: 'all',
  searchQuery:     '',
  selectedMeme:    null, // meme open in detail modal
  creatorMeme:     null, // meme open in creator
  creatorTexts:    [],   // text values for canvas
  fontSize:        32,
  textColor:       '#ffffff',
  isBold:          true,
  hasOutline:      true,
  hasShadow:       false,
};

// ── DOM refs ───────────────────────────────────────
const $  = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

const searchInput    = $('searchInput');
const clearSearch    = $('clearSearch');
const memeGrid       = $('memeGrid');
const loadingGrid    = $('loadingGrid');
const emptyState     = $('emptyState');
const memeCount      = $('memeCount');
const backToTop      = $('backToTop');
const toast          = $('toast');

// Creator modal
const creatorOverlay  = $('creatorOverlay');
const openCreatorBtn  = $('openCreator');
const closeCreatorBtn = $('closeCreator');
const memeCanvas      = $('memeCanvas');
const canvasPlaceholder = $('canvasPlaceholder');
const templateSearch  = $('templateSearch');
const templatePicker  = $('templatePicker');
const textBoxes       = $('textBoxes');
const fontSizeRange   = $('fontSizeRange');
const fontSizeVal     = $('fontSizeVal');
const textColorPicker = $('textColorPicker');
const toggleBold      = $('toggleBold');
const toggleOutline   = $('toggleOutline');
const toggleShadow    = $('toggleShadow');
const downloadMeme    = $('downloadMeme');

// Detail modal
const detailOverlay  = $('detailOverlay');
const closeDetailBtn = $('closeDetail');
const detailImg      = $('detailImg');
const detailName     = $('detailName');
const detailCaptions = $('detailCaptions');
const detailBoxes    = $('detailBoxes');
const detailDimensions = $('detailDimensions');
const detailShareBtn = $('detailShare');
const detailCreateBtn = $('detailCreate');
const detailUrl      = $('detailUrl');

// ── Category keyword maps ──────────────────────────
const CATEGORIES = {
  all:      () => true,
  trending: m => m.captions > 300000,
  classic:  m => m.captions > 150000 && m.captions <= 300000,
  reaction: m => {
    const reactions = ['reaction','surprised','pikachu','fry','roll safe','spongebob','monkey','cat',
      'disappointed','sleeping','evil kermit','hide','shaq','mocking','woman yell','harold'];
    return reactions.some(r => m.name.toLowerCase().includes(r));
  },
  animals:  m => {
    const animals = ['cat','dog','doge','sponge','kermit','bird','seagull','gorilla','monk',
      'shaq','parrot','penguin','bear','pikachu','goat','chicken','rabbit','squid'];
    return animals.some(r => m.name.toLowerCase().includes(r));
  },
  multibox: m => m.box_count >= 4,
};

// ── Utility: format captions ───────────────────────
function formatCaptions(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(0) + 'K';
  return n.toString();
}

// ── Toast helper ───────────────────────────────────
let toastTimer = null;
function showToast(msg, emoji = '✅') {
  toast.textContent = `${emoji} ${msg}`;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

// ── Fetch memes from imgflip ───────────────────────
async function fetchMemes() {
  try {
    const res = await fetch('https://api.imgflip.com/get_memes');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.success) throw new Error('API returned success:false');
    state.allMemes = json.data.memes;
    state.filteredMemes = [...state.allMemes];
    return true;
  } catch (err) {
    console.error('Failed to fetch memes:', err);
    showToast('Failed to load memes. Please refresh.', '❌');
    return false;
  }
}

// ── Apply filters (search + category) ─────────────
function applyFilters() {
  const q = state.searchQuery.toLowerCase().trim();
  const categoryFn = CATEGORIES[state.currentCategory] || CATEGORIES.all;

  state.filteredMemes = state.allMemes.filter(m => {
    const matchesSearch = !q || m.name.toLowerCase().includes(q);
    const matchesCat    = categoryFn(m);
    return matchesSearch && matchesCat;
  });

  renderGrid();
  updateCount();
}

// ── Render masonry grid ────────────────────────────
function renderGrid() {
  memeGrid.innerHTML = '';

  if (state.filteredMemes.length === 0) {
    emptyState.hidden = false;
    memeGrid.hidden   = true;
    return;
  }

  emptyState.hidden = false;
  emptyState.hidden = true;
  memeGrid.hidden   = false;

  state.filteredMemes.forEach((meme, idx) => {
    const card = buildCard(meme, idx);
    memeGrid.appendChild(card);
  });
}

// ── Build a single meme card ───────────────────────
function buildCard(meme, idx) {
  const card = document.createElement('article');
  card.className = 'meme-card';
  card.setAttribute('role', 'listitem');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', meme.name);
  card.style.animationDelay = `${Math.min(idx * 30, 600)}ms`;

  // Compute natural aspect ratio padding trick
  const ratio = meme.height / meme.width;

  // Heat badge logic
  const captionsFormatted = formatCaptions(meme.captions);
  const isHot = meme.captions > 500_000;
  const capLabel = isHot
    ? `<span class="caption-hot">🔥 ${captionsFormatted}</span>`
    : `${captionsFormatted} uses`;

  card.innerHTML = `
    <div class="meme-img-wrap">
      <img
        class="meme-img"
        src="${meme.url}"
        alt="${meme.name}"
        loading="lazy"
        decoding="async"
        width="${meme.width}"
        height="${meme.height}"
      />
      <div class="card-overlay">
        <div class="overlay-actions">
          <button class="overlay-btn btn-share-card" data-id="${meme.id}" data-url="${meme.url}" aria-label="Share ${meme.name}">
            🔗 Share
          </button>
          <button class="overlay-btn btn-create-card" data-id="${meme.id}" aria-label="Create meme with ${meme.name}">
            ✏️ Create
          </button>
        </div>
      </div>
    </div>
    <div class="card-info">
      <p class="card-name">${meme.name}</p>
      <div class="card-meta">
        <span class="card-caption-count">${capLabel}</span>
        <span class="card-boxes-badge">${meme.box_count} text box${meme.box_count !== 1 ? 'es' : ''}</span>
      </div>
    </div>
  `;

  // Click card → open detail
  card.addEventListener('click', e => {
    if (e.target.closest('.overlay-btn')) return; // handled separately
    openDetail(meme);
  });
  card.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(meme); }
  });

  // Share button on card
  card.querySelector('.btn-share-card').addEventListener('click', e => {
    e.stopPropagation();
    shareLink(meme.url, meme.name);
  });

  // Create button on card
  card.querySelector('.btn-create-card').addEventListener('click', e => {
    e.stopPropagation();
    openCreator(meme);
  });

  return card;
}

// ── Update meme count text ─────────────────────────
function updateCount() {
  const total = state.allMemes.length;
  const shown = state.filteredMemes.length;
  if (shown === total) {
    memeCount.textContent = `${total} templates`;
  } else {
    memeCount.textContent = `${shown} of ${total} templates`;
  }
}

// ── Share link (copy to clipboard) ────────────────
async function shareLink(url, name) {
  try {
    await navigator.clipboard.writeText(url);
    showToast(`Link copied for "${name}"`, '🔗');
  } catch {
    // Fallback: prompt
    prompt('Copy this link:', url);
  }
}

// ── Open Detail Modal ──────────────────────────────
function openDetail(meme) {
  state.selectedMeme = meme;
  detailImg.src    = meme.url;
  detailImg.alt    = meme.name;
  detailName.textContent = meme.name;
  detailCaptions.textContent = `🔥 ${formatCaptions(meme.captions)} captions`;
  detailBoxes.textContent    = `📦 ${meme.box_count} text boxes`;
  detailDimensions.textContent = `📐 ${meme.width}×${meme.height}`;
  detailUrl.value  = meme.url;
  detailOverlay.hidden = false;
  document.body.style.overflow = 'hidden';
}

// ── Close Detail Modal ─────────────────────────────
function closeDetail() {
  detailOverlay.hidden = true;
  document.body.style.overflow = '';
  state.selectedMeme = null;
}

// ── Open Creator Modal ─────────────────────────────
function openCreator(meme) {
  // Close detail if open
  if (!detailOverlay.hidden) closeDetail();

  creatorOverlay.hidden = false;
  document.body.style.overflow = 'hidden';

  if (meme) {
    selectCreatorTemplate(meme);
  }
}

// ── Close Creator Modal ────────────────────────────
function closeCreator() {
  creatorOverlay.hidden = true;
  document.body.style.overflow = '';
}

// ── Populate template picker ───────────────────────
function populateTemplatePicker(filter = '') {
  templatePicker.innerHTML = '';
  const list = filter
    ? state.allMemes.filter(m => m.name.toLowerCase().includes(filter.toLowerCase()))
    : state.allMemes;

  list.slice(0, 30).forEach(meme => {
    const thumb = document.createElement('div');
    thumb.className = 'template-thumb' + (state.creatorMeme?.id === meme.id ? ' selected' : '');
    thumb.setAttribute('title', meme.name);
    thumb.setAttribute('role', 'button');
    thumb.setAttribute('tabindex', '0');
    thumb.innerHTML = `<img src="${meme.url}" alt="${meme.name}" loading="lazy" />`;

    thumb.addEventListener('click', () => selectCreatorTemplate(meme));
    thumb.addEventListener('keydown', e => {
      if (e.key === 'Enter') selectCreatorTemplate(meme);
    });
    templatePicker.appendChild(thumb);
  });
}

// ── Select a template in the creator ──────────────
function selectCreatorTemplate(meme) {
  state.creatorMeme = meme;

  // Update selected state in picker
  $$('.template-thumb').forEach(t => t.classList.remove('selected'));
  const thumbs = $$('.template-thumb');
  thumbs.forEach(t => {
    if (t.querySelector('img').alt === meme.name) t.classList.add('selected');
  });

  // Build text inputs dynamically
  buildTextInputs(meme.box_count);

  // Draw canvas
  renderCanvas();
}

// ── Build dynamic text inputs ──────────────────────
function buildTextInputs(count) {
  textBoxes.innerHTML = '';
  state.creatorTexts = Array(count).fill('');

  const labelNames = ['Top text', 'Bottom text', 'Middle text', 'Panel 4', 'Panel 5'];

  for (let i = 0; i < count; i++) {
    const wrap = document.createElement('div');
    wrap.className = 'text-box-wrap';

    const label = document.createElement('label');
    label.className = 'text-box-label';
    label.setAttribute('for', `textBox${i}`);
    label.textContent = labelNames[i] ?? `Text ${i + 1}`;

    const input = document.createElement('input');
    input.type = 'text';
    input.id = `textBox${i}`;
    input.className = 'text-box-input';
    input.placeholder = labelNames[i] ?? `Text ${i + 1}`;
    input.autocomplete = 'off';

    const idx = i;
    input.addEventListener('input', () => {
      state.creatorTexts[idx] = input.value;
      renderCanvas();
    });

    wrap.appendChild(label);
    wrap.appendChild(input);
    textBoxes.appendChild(wrap);
  }
}

// ── Render meme on canvas ──────────────────────────
function renderCanvas() {
  const meme = state.creatorMeme;
  if (!meme) return;

  canvasPlaceholder.style.display = 'none';
  memeCanvas.style.display = 'block';

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    // Size canvas to match image
    const maxW = 600;
    const scale = Math.min(1, maxW / img.width);
    memeCanvas.width  = img.width  * scale;
    memeCanvas.height = img.height * scale;

    const ctx = memeCanvas.getContext('2d');
    ctx.drawImage(img, 0, 0, memeCanvas.width, memeCanvas.height);

    drawTextsOnCanvas(ctx, meme);
  };
  img.onerror = () => {
    // Try without crossOrigin if CORS fails
    const img2 = new Image();
    img2.onload = () => {
      const maxW = 600;
      const scale = Math.min(1, maxW / img2.width);
      memeCanvas.width  = img2.width  * scale;
      memeCanvas.height = img2.height * scale;
      const ctx = memeCanvas.getContext('2d');
      ctx.drawImage(img2, 0, 0, memeCanvas.width, memeCanvas.height);
      drawTextsOnCanvas(ctx, meme);
    };
    img2.src = meme.url;
  };
  img.src = meme.url;
}

// ── Draw text overlays on canvas ───────────────────
function drawTextsOnCanvas(ctx, meme) {
  const w = memeCanvas.width;
  const h = memeCanvas.height;
  const fs = state.fontSize;
  const count = meme.box_count;

  // Font definition
  const fontWeight = state.isBold ? 'bold' : 'normal';
  ctx.font         = `${fontWeight} ${fs}px 'Impact', 'Arial Black', sans-serif`;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  // Y positions: top / bottom / distributed
  const yPositions = computeYPositions(h, count);

  state.creatorTexts.forEach((text, i) => {
    if (!text) return;
    const x = w / 2;
    const y = yPositions[i] ?? h / 2;

    // Clamp font size to fit width
    let drawFs = fs;
    ctx.font = `${fontWeight} ${drawFs}px 'Impact', 'Arial Black', sans-serif`;
    while (ctx.measureText(text).width > w - 20 && drawFs > 12) {
      drawFs -= 2;
      ctx.font = `${fontWeight} ${drawFs}px 'Impact', 'Arial Black', sans-serif`;
    }

    // Shadow
    if (state.hasShadow) {
      ctx.shadowColor   = 'rgba(0,0,0,0.6)';
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;
      ctx.shadowBlur    = 6;
    } else {
      ctx.shadowColor = 'transparent';
    }

    // Outline stroke
    if (state.hasOutline) {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth   = Math.max(2, drawFs / 10);
      ctx.lineJoin    = 'round';
      ctx.strokeText(text, x, y);
    }

    // Fill text
    ctx.fillStyle = state.textColor;
    ctx.fillText(text, x, y);

    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur  = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  });
}

// ── Compute Y positions for multiple text boxes ────
function computeYPositions(h, count) {
  if (count === 1) return [h * 0.08];
  if (count === 2) return [h * 0.07, h * 0.93];
  if (count === 3) return [h * 0.07, h * 0.5, h * 0.93];
  if (count === 4) return [h * 0.1, h * 0.37, h * 0.63, h * 0.9];
  // 5+
  const positions = [];
  for (let i = 0; i < count; i++) {
    positions.push(h * 0.08 + (h * 0.84) * (i / (count - 1)));
  }
  return positions;
}

// ── Download canvas as PNG ─────────────────────────
function downloadCanvas() {
  if (!state.creatorMeme) return;

  // Force re-render with fresh image for download
  const img = new Image();
  img.onload = () => {
    const maxW = 1200; // higher res for download
    const scale = Math.min(2, maxW / img.width);
    const offscreen = document.createElement('canvas');
    offscreen.width  = img.width  * scale;
    offscreen.height = img.height * scale;
    const ctx = offscreen.getContext('2d');

    // Temporarily scale state.fontSize
    const origFs = state.fontSize;
    state.fontSize = state.fontSize * scale;

    ctx.drawImage(img, 0, 0, offscreen.width, offscreen.height);

    // Draw with adjusted canvas
    const tmpCanvas = memeCanvas;
    const tmpW = memeCanvas.width, tmpH = memeCanvas.height;
    memeCanvas.width  = offscreen.width;
    memeCanvas.height = offscreen.height;
    drawTextsOnCanvas(ctx, state.creatorMeme);
    memeCanvas.width  = tmpW;
    memeCanvas.height = tmpH;

    state.fontSize = origFs;

    // Trigger download
    const link = document.createElement('a');
    link.download = `meme-${state.creatorMeme.name.replace(/\s+/g, '-').toLowerCase()}.png`;
    link.href = offscreen.toDataURL('image/png');
    link.click();
    showToast('Meme downloaded!', '⬇️');
  };
  img.src = state.creatorMeme.url;
}

// ── Category tabs ──────────────────────────────────
function initCategoryTabs() {
  $$('.cat-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.cat-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.currentCategory = tab.dataset.category;
      applyFilters();
    });
  });
}

// ── Search logic ───────────────────────────────────
function initSearch() {
  let debounceTimer;

  searchInput.addEventListener('input', () => {
    state.searchQuery = searchInput.value;
    clearSearch.classList.toggle('visible', state.searchQuery.length > 0);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 220);
  });

  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    state.searchQuery = '';
    clearSearch.classList.remove('visible');
    applyFilters();
    searchInput.focus();
  });
}

// ── Back to top button ─────────────────────────────
function initBackToTop() {
  window.addEventListener('scroll', () => {
    backToTop.classList.toggle('visible', window.scrollY > 400);
  }, { passive: true });

  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// ── Detail modal events ────────────────────────────
function initDetailModal() {
  closeDetailBtn.addEventListener('click', closeDetail);
  detailOverlay.addEventListener('click', e => {
    if (e.target === detailOverlay) closeDetail();
  });

  detailShareBtn.addEventListener('click', () => {
    if (state.selectedMeme)
      shareLink(state.selectedMeme.url, state.selectedMeme.name);
  });

  detailCreateBtn.addEventListener('click', () => {
    if (state.selectedMeme) openCreator(state.selectedMeme);
  });

  detailUrl.addEventListener('click', () => detailUrl.select());
}

// ── Creator modal events ───────────────────────────
function initCreatorModal() {
  openCreatorBtn.addEventListener('click', () => openCreator(null));
  closeCreatorBtn.addEventListener('click', closeCreator);
  creatorOverlay.addEventListener('click', e => {
    if (e.target === creatorOverlay) closeCreator();
  });

  // Template search filter
  templateSearch.addEventListener('input', () => {
    populateTemplatePicker(templateSearch.value);
  });

  // Font size slider
  fontSizeRange.addEventListener('input', () => {
    state.fontSize = parseInt(fontSizeRange.value);
    fontSizeVal.textContent = `${state.fontSize}px`;
    renderCanvas();
  });

  // Color picker
  textColorPicker.addEventListener('input', () => {
    state.textColor = textColorPicker.value;
    $$('.preset-color').forEach(b => b.classList.remove('active'));
    renderCanvas();
  });

  // Preset colors
  $$('.preset-color').forEach(btn => {
    btn.addEventListener('click', () => {
      state.textColor = btn.dataset.color;
      textColorPicker.value = state.textColor;
      $$('.preset-color').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderCanvas();
    });
  });

  // Style toggles
  toggleBold.addEventListener('click', () => {
    state.isBold = !state.isBold;
    toggleBold.classList.toggle('active', state.isBold);
    renderCanvas();
  });
  toggleOutline.addEventListener('click', () => {
    state.hasOutline = !state.hasOutline;
    toggleOutline.classList.toggle('active', state.hasOutline);
    renderCanvas();
  });
  toggleShadow.addEventListener('click', () => {
    state.hasShadow = !state.hasShadow;
    toggleShadow.classList.toggle('active', state.hasShadow);
    renderCanvas();
  });

  // Download
  downloadMeme.addEventListener('click', downloadCanvas);
}

// ── Global keyboard shortcuts ──────────────────────
function initKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!detailOverlay.hidden)  closeDetail();
      if (!creatorOverlay.hidden) closeCreator();
    }
    // Cmd/Ctrl + K to focus search
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      searchInput.focus();
    }
  });
}

// ── Reset filters ──────────────────────────────────
function initResetFilters() {
  $('resetFilters').addEventListener('click', () => {
    searchInput.value = '';
    state.searchQuery = '';
    state.currentCategory = 'all';
    clearSearch.classList.remove('visible');
    $$('.cat-tab').forEach(t => t.classList.remove('active'));
    $('tab-all').classList.add('active');
    applyFilters();
  });
}

// ── Boot ───────────────────────────────────────────
async function init() {
  initCategoryTabs();
  initSearch();
  initBackToTop();
  initDetailModal();
  initCreatorModal();
  initKeyboardShortcuts();
  initResetFilters();

  // Fetch data
  const ok = await fetchMemes();

  // Hide loading
  loadingGrid.style.display = 'none';

  if (ok) {
    renderGrid();
    updateCount();

    // Populate creator template picker
    populateTemplatePicker();
  }
}

// ── Start app ──────────────────────────────────────
init();
