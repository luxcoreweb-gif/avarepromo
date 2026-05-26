/**
 * Avaré Promoções — Admin Panel
 * Premium refactor: toast notifications, skeleton loading, drag-drop upload,
 * improved upload preview with remove/replace, animated counters.
 * All business logic, Firebase integration, and UI interactions fully preserved.
 * 
 * CORREÇÕES REALIZADAS:
 * 1. Logo da categoria: object-fit: cover já está no CSS
 * 2. Edição de categoria: agora preserva os estabelecimentos existentes
 * 3. Promoção: salva e recupera corretamente o índice da foto selecionada
 * 4. PALAVRAS-CHAVE: campo para até 6 palavras por categoria
 */

import { initializeApp }       from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase, ref, get, set, push, remove } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

// ─── Firebase Config ──────────────────────────────────────────────────────────
const firebaseConfig = {
    apiKey:            "AIzaSyAs-G-HwvyrOlXY8ttlBCoCYdThM9RQHhE",
    authDomain:        "avarepromocoes.firebaseapp.com",
    databaseURL:       "https://avarepromocoes-default-rtdb.firebaseio.com",
    projectId:         "avarepromocoes",
    storageBucket:     "avarepromocoes.firebasestorage.app",
    messagingSenderId: "958063932842",
    appId:             "1:958063932842:web:0bda33b541be8f681ea7d3"
};

const CLOUD_NAME    = "dsbgxm8fz";
const UPLOAD_PRESET = "my_upload";
const ADMIN_EMAIL   = "luxcoreweb@gmail.com";

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getDatabase(app);

// ─── State ────────────────────────────────────────────────────────────────────
let categoriesData    = [];
let currentCategoryId = null;
let currentDelete     = null;
let photoCount        = 0;
const MAX_PHOTOS      = 3;
const MAX_KEYWORDS    = 6;

// ─── DOM References ───────────────────────────────────────────────────────────
const sidebarNavBtns = document.querySelectorAll('.sidebar .nav-item[data-page]');
const pages          = document.querySelectorAll('.page');
const mobileToggle   = document.getElementById('mobileMenuToggle');
const mobileSidebar  = document.getElementById('mobileSidebar');
const closeSidebar   = document.getElementById('closeSidebar');
const overlay        = document.getElementById('overlay');
const mobileNavBtns  = document.querySelectorAll('.mobile-nav-btn[data-page]');
const logoutBtn      = document.getElementById('logoutBtn');
const mobileLogoutBtn= document.getElementById('mobileLogoutBtn');
const rightPanel     = document.getElementById('rightPanel');
const panelClose     = document.getElementById('panelClose');
const panelTitle     = document.getElementById('panelTitle');
const panelBody      = document.getElementById('panelBody');
const panelAddBtn    = document.getElementById('panelAddBtn');
const searchInput    = document.getElementById('searchCategories');
const newCategoryBtn = document.getElementById('newCategoryBtn');
const categoryModal  = document.getElementById('categoryModal');
const establishmentFormModal = document.getElementById('establishmentFormModal');
const confirmModal   = document.getElementById('confirmModal');
const categoryForm   = document.getElementById('categoryForm');
const establishmentForm = document.getElementById('establishmentForm');

// ─── Palavras-chave ───────────────────────────────────────────────────────────
let currentKeywords = [];

function renderKeywordTags() {
    const container = document.getElementById('keywordsTags');
    if (!container) return;
    
    container.innerHTML = currentKeywords.map((kw, idx) => `
        <span class="keyword-tag">
            ${escapeHtml(kw)}
            <button type="button" data-keyword="${escapeHtml(kw)}" data-index="${idx}" class="remove-keyword">×</button>
        </span>
    `).join('');
    
    // Adiciona evento de remoção para cada tag
    container.querySelectorAll('.remove-keyword').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = parseInt(btn.dataset.index);
            if (!isNaN(idx)) {
                currentKeywords.splice(idx, 1);
                renderKeywordTags();
            }
        });
    });
}

function setupKeywordsInput() {
    const input = document.getElementById('keywordsInput');
    if (!input) return;
    
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            let value = input.value.trim();
            if (value.endsWith(',')) value = value.slice(0, -1).trim();
            
            if (value && currentKeywords.length < MAX_KEYWORDS) {
                if (!currentKeywords.includes(value)) {
                    currentKeywords.push(value);
                    renderKeywordTags();
                }
                input.value = '';
            } else if (currentKeywords.length >= MAX_KEYWORDS) {
                showToast(`Máximo de ${MAX_KEYWORDS} palavras-chave`, 'info');
            }
        }
    });
    
    input.addEventListener('blur', () => {
        let value = input.value.trim();
        if (value && currentKeywords.length < MAX_KEYWORDS) {
            if (!currentKeywords.includes(value)) {
                currentKeywords.push(value);
                renderKeywordTags();
            }
            input.value = '';
        }
    });
}

function resetKeywords() {
    currentKeywords = [];
    renderKeywordTags();
    const input = document.getElementById('keywordsInput');
    if (input) input.value = '';
}

function setKeywords(keywordsArray) {
    currentKeywords = keywordsArray ? [...keywordsArray] : [];
    renderKeywordTags();
}

function getKeywords() {
    return currentKeywords;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ═══════════════════════════════════════════════════════════════════════════════
// TOAST NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════════════════════
function showToast(message, type = 'info', duration = 3200) {
    const container = document.getElementById('toastContainer');

    const icons = {
        success: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`,
        error:   `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
        info:    `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || icons.info}</div>
        <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('exit');
        toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, duration);
}


// ═══════════════════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ═══════════════════════════════════════════════════════════════════════════════
function animateCounter(el, target, duration = 600) {
    const start    = 0;
    const startTs  = performance.now();
    const update   = (ts) => {
        const elapsed  = ts - startTs;
        const progress = Math.min(elapsed / duration, 1);
        const eased    = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(start + (target - start) * eased);
        if (progress < 1) requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
}


// ═══════════════════════════════════════════════════════════════════════════════
// CLOUDINARY UPLOAD
// ═══════════════════════════════════════════════════════════════════════════════
async function uploadToCloudinary(file) {
    if (!file) return null;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', UPLOAD_PRESET);
    try {
        const response = await fetch(
            `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
            { method: 'POST', body: formData }
        );
        const data = await response.json();
        return data.secure_url;
    } catch (error) {
        console.error('Upload error:', error);
        return null;
    }
}


// ═══════════════════════════════════════════════════════════════════════════════
// MOBILE DRAWER
// ═══════════════════════════════════════════════════════════════════════════════
function openDrawer() {
    mobileSidebar.classList.add('open');
    overlay.classList.add('active');
    mobileToggle.setAttribute('aria-expanded', 'true');
}

function closeDrawer() {
    mobileSidebar.classList.remove('open');
    overlay.classList.remove('active');
    mobileToggle.setAttribute('aria-expanded', 'false');
}

mobileToggle.addEventListener('click', openDrawer);
closeSidebar.addEventListener('click', closeDrawer);
overlay.addEventListener('click', closeDrawer);


// ═══════════════════════════════════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════════
function navigateTo(page) {
    sidebarNavBtns.forEach(btn => {
        btn.classList.remove('active');
        btn.removeAttribute('aria-current');
    });
    mobileNavBtns.forEach(btn => btn.classList.remove('active'));
    pages.forEach(p => p.classList.remove('active'));

    const targetPage = document.getElementById(`${page}Page`);
    if (targetPage) targetPage.classList.add('active');

    const activeDesktop = Array.from(sidebarNavBtns).find(btn => btn.dataset.page === page);
    const activeMobile  = Array.from(mobileNavBtns).find(btn => btn.dataset.page === page);
    if (activeDesktop) { activeDesktop.classList.add('active'); activeDesktop.setAttribute('aria-current', 'page'); }
    if (activeMobile)    activeMobile.classList.add('active');

    if (page === 'categories') renderCategories();
    if (page === 'dashboard')  loadDashboard();

    closeDrawer();
}

sidebarNavBtns.forEach(btn => {
    if (btn.dataset.page) btn.addEventListener('click', () => navigateTo(btn.dataset.page));
});

mobileNavBtns.forEach(btn => {
    if (btn.dataset.page) btn.addEventListener('click', () => navigateTo(btn.dataset.page));
});


// ═══════════════════════════════════════════════════════════════════════════════
// RIGHT PANEL
// ═══════════════════════════════════════════════════════════════════════════════
function openRightPanel(categoryId, categoryName) {
    currentCategoryId = categoryId;
    panelTitle.textContent = categoryName;
    renderPanelList(categoryId);
    rightPanel.classList.add('open');
}

function closeRightPanel() {
    rightPanel.classList.remove('open');
}

panelClose.addEventListener('click', closeRightPanel);

panelAddBtn.addEventListener('click', () => {
    document.getElementById('estFormTitle').textContent = 'Novo estabelecimento';
    document.getElementById('estId').value = '';
    document.getElementById('estCategoryId').value = currentCategoryId;

    const cat = categoriesData.find(c => c.id === currentCategoryId);
    document.getElementById('estCategoryName').value = cat?.nome || '';

    establishmentForm.reset();
    document.getElementById('promoField').style.display = 'none';
    document.getElementById('photosContainer').innerHTML = '';
    photoCount = 0;
    addPhotoField();
    updateAddPhotoButton();

    // Reset upload zones
    resetUploadZone('logoUploadZone', 'logoUploadPlaceholder', 'logoPreview', 'estLogoFile');

    openModal('establishmentFormModal');
});

async function renderPanelList(categoryId) {
    panelBody.innerHTML = `
        <div class="panel-list">
            ${[...Array(3)].map(() => `
                <div class="panel-item" style="pointer-events:none">
                    <div class="skeleton" style="height:12px;flex:1;border-radius:4px;max-width:160px"></div>
                    <div class="skeleton" style="height:26px;width:52px;border-radius:4px"></div>
                </div>
            `).join('')}
        </div>
    `;

    try {
        const estRef   = ref(db, `categorias/${categoryId}/estabelecimentos`);
        const snapshot = await get(estRef);

        if (!snapshot.exists()) {
            panelBody.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity=".4"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                    </div>
                    <span>Nenhum estabelecimento</span>
                </div>`;
            return;
        }

        const ests = snapshot.val();
        panelBody.innerHTML = `
            <div class="panel-list">
                ${Object.entries(ests).map(([id, est]) => `
                    <div class="panel-item" data-id="${id}">
                        <span class="panel-item-name">${est.nome}</span>
                        <div class="panel-item-actions">
                            <button class="edit" data-id="${id}" title="Editar" aria-label="Editar ${est.nome}">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"/><polygon points="18 2 22 6 12 16 8 16 8 12 18 2"/></svg>
                            </button>
                            <button class="delete" data-id="${id}" title="Excluir" aria-label="Excluir ${est.nome}">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;

        panelBody.querySelectorAll('.edit').forEach(btn => {
            btn.addEventListener('click', () => editEstablishment(currentCategoryId, btn.dataset.id));
        });
        panelBody.querySelectorAll('.delete').forEach(btn => {
            btn.addEventListener('click', () => deleteEstablishment(currentCategoryId, btn.dataset.id));
        });
    } catch (error) {
        console.error('Error loading establishments:', error);
        panelBody.innerHTML = `<div class="empty-state"><span>Erro ao carregar</span></div>`;
    }
}


// ═══════════════════════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════════
async function loadDashboard() {
    try {
        const snapshot = await get(ref(db, 'categorias'));
        let categoriesCount = 0;
        let totalEst        = 0;
        let recent          = [];

        if (snapshot.exists()) {
            const cats = snapshot.val();
            categoriesCount = Object.keys(cats).length;

            for (const [catId, catData] of Object.entries(cats)) {
                const estRef  = ref(db, `categorias/${catId}/estabelecimentos`);
                const estSnap = await get(estRef);
                if (estSnap.exists()) {
                    const ests = estSnap.val();
                    totalEst += Object.keys(ests).length;
                    for (const [, estData] of Object.entries(ests)) {
                        recent.push({
                            nome:      estData.nome,
                            categoria: catData.nome,
                            date:      estData.createdAt
                        });
                    }
                }
            }
        }

        // Animated counters
        const catEl = document.getElementById('statCategories');
        const estEl = document.getElementById('statEstablishments');
        catEl.innerHTML = '0';
        estEl.innerHTML = '0';
        animateCounter(catEl, categoriesCount);
        animateCounter(estEl, totalEst);

        recent.sort((a, b) => (b.date || 0) - (a.date || 0));

        const recentContainer = document.getElementById('recentList');
        if (recent.length === 0) {
            recentContainer.innerHTML = `
                <div class="empty-state" style="padding: var(--sp-8) var(--sp-6)">
                    <div class="empty-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity=".4"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                    </div>
                    <span>Nenhum estabelecimento cadastrado</span>
                </div>`;
        } else {
            recentContainer.innerHTML = recent.slice(0, 5).map((item, i) => `
                <div class="recent-item" style="animation-delay:${i * 0.04}s">
                    <strong>${item.nome}</strong>
                    <span>${item.categoria}</span>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Dashboard error:', error);
    }
}


// ═══════════════════════════════════════════════════════════════════════════════
// CATEGORIES (com busca por palavras-chave)
// ═══════════════════════════════════════════════════════════════════════════════
async function loadCategories() {
    const snapshot = await get(ref(db, 'categorias'));
    if (!snapshot.exists()) return [];

    const cats   = snapshot.val();
    const result = [];

    for (const [id, cat] of Object.entries(cats)) {
        const estCount = cat.estabelecimentos ? Object.keys(cat.estabelecimentos).length : 0;
        result.push({
            id,
            nome:                  cat.nome,
            imageUrl:              cat.imageUrl || '',
            keywords:              cat.keywords || [],
            estabelecimentosCount: estCount,
            createdAt:             cat.createdAt,
            updatedAt:             cat.updatedAt
        });
    }

    result.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    return result;
}

async function renderCategories() {
    const container = document.getElementById('categoriesGrid');

    // Show skeleton
    container.innerHTML = `
        <div class="loading-rows">
            ${[...Array(4)].map(() => `
                <div class="loading-row">
                    <div class="skeleton skeleton-thumb"></div>
                    <div class="skeleton skeleton-text"></div>
                    <div class="skeleton skeleton-badge"></div>
                </div>
            `).join('')}
        </div>
    `;

    categoriesData = await loadCategories();

    const filter   = searchInput?.value.toLowerCase() || '';
    let filtered   = categoriesData;

    if (filter) {
        filtered = categoriesData.filter(c => 
            c.nome.toLowerCase().includes(filter) ||
            (c.keywords && c.keywords.some(kw => kw.toLowerCase().includes(filter)))
        );
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"stroke-width="1" opacity=".4"><path d="M4 6h16M4 12h16M4 18h7"/></svg>
                </div>
                <span>Nenhuma categoria encontrada</span>
            </div>`;
        return;
    }

    container.innerHTML = filtered.map((cat, i) => `
        <div class="category-row" role="listitem" style="animation-delay:${i * 0.03}s">
            <div class="category-thumb">
                ${cat.imageUrl
                    ? `<img src="${cat.imageUrl}" alt="${cat.nome}" loading="lazy">`
                    : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".35"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`
                }
            </div>
            <span class="category-name">${cat.nome}</span>
            <span class="category-count">${cat.estabelecimentosCount} estab.</span>
            <button class="view-est-btn" data-id="${cat.id}" data-name="${cat.nome}" aria-label="Ver estabelecimentos de ${cat.nome}">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>
                <span>Ver</span>
            </button>
            <div class="category-row-actions">
                <button class="row-action-btn edit-cat" data-id="${cat.id}" title="Editar categoria" aria-label="Editar ${cat.nome}">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M20 14.66V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5.34"/><polygon points="18 2 22 6 12 16 8 16 8 12 18 2"/></svg>
                </button>
                <button class="row-action-btn danger delete-cat" data-id="${cat.id}" title="Excluir categoria" aria-label="Excluir ${cat.nome}">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
            </div>
        </div>
    `).join('');

    container.querySelectorAll('.edit-cat').forEach(btn => {
        btn.addEventListener('click', () => editCategory(btn.dataset.id));
    });
    container.querySelectorAll('.delete-cat').forEach(btn => {
        btn.addEventListener('click', () => deleteCategory(btn.dataset.id));
    });
    container.querySelectorAll('.view-est-btn').forEach(btn => {
        btn.addEventListener('click', () => openRightPanel(btn.dataset.id, btn.dataset.name));
    });
}

searchInput?.addEventListener('input', () => renderCategories());

newCategoryBtn?.addEventListener('click', () => {
    document.getElementById('categoryModalTitle').textContent = 'Nova categoria';
    document.getElementById('catId').value = '';
    categoryForm.reset();
    resetKeywords();
    resetUploadZone('catUploadZone', 'catUploadPlaceholder', 'catPreview', 'catIconFile');
    openModal('categoryModal');
});

async function editCategory(id) {
    const cat = categoriesData.find(c => c.id === id);
    if (!cat) return;
    document.getElementById('catId').value      = id;
    document.getElementById('catName').value    = cat.nome;
    document.getElementById('catIconUrl').value = cat.imageUrl || '';
    document.getElementById('categoryModalTitle').textContent = 'Editar categoria';
    setKeywords(cat.keywords || []);
    resetUploadZone('catUploadZone', 'catUploadPlaceholder', 'catPreview', 'catIconFile');
    openModal('categoryModal');
}

function deleteCategory(id) {
    currentDelete = { type: 'category', id };
    document.getElementById('confirmMsg').textContent = 'Excluir esta categoria e todos os seus estabelecimentos?';
    openModal('confirmModal');
}

// CORREÇÃO 2: Ao editar categoria, preserva os estabelecimentos existentes
categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id       = document.getElementById('catId').value;
    const nome     = document.getElementById('catName').value.trim();
    let   imageUrl = '';
    const keywords = getKeywords();

    const sourceType = document.querySelector('#categoryModal .toggle-opt.active')?.dataset.type;
    if (sourceType === 'url') {
        imageUrl = document.getElementById('catIconUrl').value.trim();
    } else {
        const file = document.getElementById('catIconFile').files[0];
        if (file) imageUrl = await uploadToCloudinary(file);
    }

    if (!nome) { showToast('Digite o nome da categoria', 'error'); return; }

    try {
        if (id) {
            // EDIT: Buscar dados existentes para não perder os estabelecimentos
            const existingRef = ref(db, `categorias/${id}`);
            const existingSnap = await get(existingRef);
            const existingData = existingSnap.val() || {};
            
            // Preservar estabelecimentos existentes e outros campos que não estão no formulário
            await set(ref(db, `categorias/${id}`), {
                nome: nome,
                imageUrl: imageUrl,
                keywords: keywords,
                estabelecimentos: existingData.estabelecimentos || null,
                createdAt: existingData.createdAt || Date.now(),
                updatedAt: Date.now()
            });
        } else {
            const newRef = push(ref(db, 'categorias'));
            await set(newRef, { 
                nome, 
                imageUrl,
                keywords: keywords,
                estabelecimentosCount: 0, 
                createdAt: Date.now(),
                updatedAt: Date.now()
            });
        }
        closeModal('categoryModal');
        categoryForm.reset();
        resetKeywords();
        document.getElementById('catId').value = '';
        showToast(id ? 'Categoria atualizada' : 'Categoria criada', 'success');
        await renderCategories();
        await loadDashboard();
    } catch (error) {
        showToast('Erro ao salvar categoria: ' + error.message, 'error');
    }
});


// ═══════════════════════════════════════════════════════════════════════════════
// ESTABLISHMENTS
// ═══════════════════════════════════════════════════════════════════════════════
function addPhotoField(url = '') {
    if (photoCount >= MAX_PHOTOS) return;

    const container = document.getElementById('photosContainer');
    const div       = document.createElement('div');
    div.className   = 'photo-card';

    div.innerHTML = `
        <div class="photo-header">
            <span class="photo-label">Foto ${photoCount + 1}</span>
            <button type="button" class="remove-photo" aria-label="Remover foto">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        </div>
        <div class="photo-options">
            <button type="button" class="photo-opt active" data-type="url">URL</button>
            <button type="button" class="photo-opt" data-type="gallery">Galeria</button>
        </div>
        <div class="photo-url-input">
            <input type="text" class="photo-url" placeholder="https://exemplo.com/foto.jpg" value="${url}">
        </div>
        <div class="photo-gallery-input" style="display:none">
            <div class="photo-gallery-zone">
                <input type="file" accept="image/*">
                <div class="photo-gallery-placeholder">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    <span>Arraste ou clique</span>
                </div>
            </div>
            <div class="photo-preview" style="display:none"></div>
        </div>
    `;

    const urlDiv        = div.querySelector('.photo-url-input');
    const galleryDiv    = div.querySelector('.photo-gallery-input');
    const galleryZone   = div.querySelector('.photo-gallery-zone');
    const options       = div.querySelectorAll('.photo-opt');
    const fileInput     = div.querySelector('input[type="file"]');
    const preview       = div.querySelector('.photo-preview');
    const galleryHolder = div.querySelector('.photo-gallery-placeholder');
    const removeBtn     = div.querySelector('.remove-photo');

    options.forEach(opt => {
        opt.addEventListener('click', () => {
            options.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
            if (opt.dataset.type === 'url') {
                urlDiv.style.display     = 'block';
                galleryDiv.style.display = 'none';
            } else {
                urlDiv.style.display     = 'none';
                galleryDiv.style.display = 'block';
            }
        });
    });

    // Drag & drop for photo gallery
    galleryZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        galleryZone.classList.add('drag-over');
    });
    galleryZone.addEventListener('dragleave', () => galleryZone.classList.remove('drag-over'));
    galleryZone.addEventListener('drop', (e) => {
        e.preventDefault();
        galleryZone.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            handlePhotoFile(file, div, preview, galleryHolder, galleryZone);
        }
    });

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) handlePhotoFile(file, div, preview, galleryHolder, galleryZone);
    });

    removeBtn.addEventListener('click', () => {
        div.remove();
        photoCount--;
        updateAddPhotoButton();
        // Renumber remaining photo labels
        document.querySelectorAll('#photosContainer .photo-label').forEach((label, i) => {
            label.textContent = `Foto ${i + 1}`;
        });
    });

    container.appendChild(div);
    photoCount++;
    updateAddPhotoButton();
}

function handlePhotoFile(file, card, previewEl, placeholderEl, zoneEl) {
    const reader = new FileReader();
    reader.onload = (ev) => {
        previewEl.innerHTML = `
            <img src="${ev.target.result}" alt="Preview">
            <button type="button" class="photo-remove-preview" aria-label="Remover imagem">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        `;
        previewEl.style.display  = 'block';
        zoneEl.style.display     = 'none';

        previewEl.querySelector('.photo-remove-preview').addEventListener('click', () => {
            previewEl.style.display  = 'none';
            zoneEl.style.display     = 'block';
            previewEl.innerHTML      = '';
            card._file               = null;
            // Reset file input
            const fi = card.querySelector('input[type="file"]');
            if (fi) fi.value = '';
        });
    };
    reader.readAsDataURL(file);
    card._file = file;
}

function updateAddPhotoButton() {
    const addBtn   = document.getElementById('addPhotoBtn');
    const limitMsg = document.getElementById('photoLimitMsg');
    if (photoCount >= MAX_PHOTOS) {
        addBtn.style.display  = 'none';
        limitMsg.textContent  = 'Máximo de 3 fotos atingido';
    } else {
        addBtn.style.display  = 'block';
        limitMsg.textContent  = '';
    }
}

document.getElementById('addPhotoBtn').addEventListener('click', () => addPhotoField());

async function editEstablishment(catId, id) {
    const estRef   = ref(db, `categorias/${catId}/estabelecimentos/${id}`);
    const snapshot = await get(estRef);
    if (!snapshot.exists()) return;

    const data = snapshot.val();
    document.getElementById('estId').value           = id;
    document.getElementById('estCategoryId').value   = catId;
    const cat = categoriesData.find(c => c.id === catId);
    document.getElementById('estCategoryName').value = cat?.nome || '';
    document.getElementById('estName').value         = data.nome         || '';
    document.getElementById('estLogoUrl').value      = data.logoUrl      || '';
    document.getElementById('estAddress').value      = data.endereco     || '';
    document.getElementById('estMaps').value         = data.enderecoUrl  || '';
    document.getElementById('estPhone').value        = data.telefone     || '';
    document.getElementById('estWhatsapp').value     = data.whatsapp     || '';
    document.getElementById('estInstagram').value    = data.instagram    || '';
    document.getElementById('estFacebook').value     = data.facebook     || '';
    document.getElementById('estSite').value         = data.site         || '';
    document.getElementById('estHasPromo').checked   = data.temPromocao  || false;
    document.getElementById('estPromoText').value    = data.promotionText || '';

    document.getElementById('photosContainer').innerHTML = '';
    photoCount = 0;

    const imagens = data.imagens || [];
    if (imagens.length) imagens.forEach(img => addPhotoField(img));
    else addPhotoField();
    updateAddPhotoButton();

    // CORREÇÃO 3: Popula o select e seleciona a foto salva
    const promoSelect = document.getElementById('estPromoPhoto');
    promoSelect.innerHTML = '<option value="">Nenhuma</option>';
    imagens.forEach((_, idx) => {
        const selectedAttr = (data.promoPhotoIndex === idx) ? 'selected' : '';
        promoSelect.innerHTML += `<option value="${idx}" ${selectedAttr}>Foto ${idx + 1}</option>`;
    });

    document.getElementById('promoField').style.display = data.temPromocao ? 'block' : 'none';

    // Trigger custom checkbox visual
    const chk = document.getElementById('estHasPromo');
    chk.dispatchEvent(new Event('change'));

    resetUploadZone('logoUploadZone', 'logoUploadPlaceholder', 'logoPreview', 'estLogoFile');
    document.getElementById('estFormTitle').textContent = 'Editar estabelecimento';
    openModal('establishmentFormModal');
}

function deleteEstablishment(catId, id) {
    currentDelete = { type: 'establishment', catId, id };
    document.getElementById('confirmMsg').textContent = 'Excluir este estabelecimento?';
    openModal('confirmModal');
}

// CORREÇÃO 3: Salva corretamente o índice da foto selecionada para promoção
establishmentForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBtn = document.getElementById('estSubmitBtn');
    const btnText   = submitBtn.querySelector('.btn-text');
    const btnSpinner= submitBtn.querySelector('.btn-spinner');

    // Loading state
    btnText.style.display   = 'none';
    btnSpinner.style.display= 'inline-flex';
    submitBtn.disabled      = true;

    const restore = () => {
        btnText.style.display   = 'inline';
        btnSpinner.style.display= 'none';
        submitBtn.disabled      = false;
    };

    const id          = document.getElementById('estId').value;
    const categoriaId = document.getElementById('estCategoryId').value;
    const nome        = document.getElementById('estName').value.trim();
    const endereco    = document.getElementById('estAddress').value.trim();
    const enderecoUrl = document.getElementById('estMaps').value.trim();
    const telefone    = document.getElementById('estPhone').value.trim();
    const whatsapp    = document.getElementById('estWhatsapp').value.trim();
    const instagram   = document.getElementById('estInstagram').value.trim();
    const facebook    = document.getElementById('estFacebook').value.trim();
    const site        = document.getElementById('estSite').value.trim();
    const temPromocao = document.getElementById('estHasPromo').checked;
    const promotionText   = document.getElementById('estPromoText').value.trim();
    
    // CORREÇÃO 3: Pega o valor do select corretamente
    const promoPhotoSelect = document.getElementById('estPromoPhoto');
    let promoPhotoIndex = null;
    if (temPromocao && promoPhotoSelect.value !== '') {
        promoPhotoIndex = parseInt(promoPhotoSelect.value);
    }

    let logoUrl = '';
    const logoType = document.querySelector('#establishmentFormModal .toggle-opt.active')?.dataset.type;
    if (logoType === 'url') {
        logoUrl = document.getElementById('estLogoUrl').value.trim();
    } else {
        const file = document.getElementById('estLogoFile').files[0];
        if (file) logoUrl = await uploadToCloudinary(file);
    }

    const photoCards = document.querySelectorAll('#photosContainer .photo-card');
    const imagens    = [];
    for (const card of photoCards) {
        const urlInput = card.querySelector('.photo-url');
        const url      = urlInput?.value?.trim() || '';
        const file     = card._file;
        if (url) {
            imagens.push(url);
        } else if (file) {
            const uploadedUrl = await uploadToCloudinary(file);
            if (uploadedUrl) imagens.push(uploadedUrl);
        }
    }

    if (!nome)    { showToast('Digite o nome do estabelecimento', 'error'); restore(); return; }
    if (!endereco){ showToast('Digite o endereço', 'error'); restore(); return; }

    try {
        const data = {
            nome,
            logoUrl,
            endereco,
            enderecoUrl: enderecoUrl || `https://maps.google.com/?q=${encodeURIComponent(endereco)}`,
            telefone,
            whatsapp,
            instagram,
            facebook,
            site,
            temPromocao,
            promotionText:  temPromocao ? promotionText : '',
            promoPhotoIndex: promoPhotoIndex,
            imagens: imagens.slice(0, 3),
            updatedAt: Date.now()
        };

        if (id) {
            await set(ref(db, `categorias/${categoriaId}/estabelecimentos/${id}`), data);
        } else {
            data.createdAt = Date.now();
            const newRef   = push(ref(db, `categorias/${categoriaId}/estabelecimentos`));
            await set(newRef, data);
        }

        closeModal('establishmentFormModal');
        showToast(id ? 'Estabelecimento atualizado' : 'Estabelecimento criado', 'success');
        await renderPanelList(categoriaId);
        await renderCategories();
        await loadDashboard();
    } catch (error) {
        showToast('Erro ao salvar: ' + error.message, 'error');
    }

    restore();
});

// CORREÇÃO 3: Atualiza o select de promoção quando fotos são adicionadas/removidas
function updatePromoPhotoSelect() {
    const photos = document.querySelectorAll('#photosContainer .photo-card');
    const select = document.getElementById('estPromoPhoto');
    const currentValue = select.value;
    
    select.innerHTML = '<option value="">Nenhuma</option>';
    photos.forEach((_, idx) => {
        const selected = (currentValue !== '' && parseInt(currentValue) === idx) ? 'selected' : '';
        select.innerHTML += `<option value="${idx}" ${selected}>Foto ${idx + 1}</option>`;
    });
}

document.getElementById('estHasPromo').addEventListener('change', (e) => {
    document.getElementById('promoField').style.display = e.target.checked ? 'block' : 'none';
    if (e.target.checked) {
        updatePromoPhotoSelect();
    }
});

// Observa mudanças nas fotos para atualizar o select de promoção
const photosContainer = document.getElementById('photosContainer');
const observer = new MutationObserver(() => {
    updatePromoPhotoSelect();
});
observer.observe(photosContainer, { childList: true, subtree: true });


// ═══════════════════════════════════════════════════════════════════════════════
// CONFIRM DELETE
// ═══════════════════════════════════════════════════════════════════════════════
document.getElementById('confirmDeleteBtn').addEventListener('click', async () => {
    if (!currentDelete) return;
    try {
        if (currentDelete.type === 'category') {
            await remove(ref(db, `categorias/${currentDelete.id}`));
            closeRightPanel();
            await renderCategories();
            await loadDashboard();
        } else {
            await remove(ref(db, `categorias/${currentDelete.catId}/estabelecimentos/${currentDelete.id}`));
            await renderPanelList(currentDelete.catId);
            await renderCategories();
            await loadDashboard();
        }
        showToast('Excluído com sucesso', 'success');
    } catch (error) {
        showToast('Erro ao excluir: ' + error.message, 'error');
    }
    closeModal('confirmModal');
    currentDelete = null;
});


// ═══════════════════════════════════════════════════════════════════════════════
// MODAL HELPERS
// ═══════════════════════════════════════════════════════════════════════════════
function openModal(id) {
    document.getElementById(id)?.classList.add('active');
}

function closeModal(id) {
    document.getElementById(id)?.classList.remove('active');
}

document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', () => {
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
    });
});

document.querySelectorAll('[data-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
        const target = btn.dataset.modal;
        if (target) closeModal(target);
    });
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal.active').forEach(m => m.classList.remove('active'));
    }
});


// ═══════════════════════════════════════════════════════════════════════════════
// PREMIUM UPLOAD ZONE (URL ↔ Upload toggle + drag & drop)
// ═══════════════════════════════════════════════════════════════════════════════
function resetUploadZone(zoneId, placeholderId, previewId, fileInputId) {
    const zone        = document.getElementById(zoneId);
    const placeholder = document.getElementById(placeholderId);
    const preview     = document.getElementById(previewId);
    const fileInput   = document.getElementById(fileInputId);
    if (!zone) return;
    if (placeholder) placeholder.style.display = 'flex';
    if (preview)     { preview.style.display = 'none'; }
    if (fileInput)   fileInput.value = '';
}

function setupUploadZone(zoneId, placeholderId, previewId, previewImgId, removeId, fileInputId) {
    const zone        = document.getElementById(zoneId);
    const placeholder = document.getElementById(placeholderId);
    const preview     = document.getElementById(previewId);
    const previewImg  = document.getElementById(previewImgId);
    const removeBtn   = document.getElementById(removeId);
    const fileInput   = document.getElementById(fileInputId);
    if (!zone || !fileInput) return;

    function showPreview(file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (previewImg) previewImg.src = ev.target.result;
            if (preview)     { preview.style.display = 'block'; }
            if (placeholder) placeholder.style.display = 'none';
        };
        reader.readAsDataURL(file);
    }

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) showPreview(file);
    });

    zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
    });

    zone.addEventListener('dragleave', (e) => {
        if (!zone.contains(e.relatedTarget)) zone.classList.remove('drag-over');
    });

    zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            const dt = new DataTransfer();
            dt.items.add(file);
            fileInput.files = dt.files;
            showPreview(file);
        }
    });

    removeBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (preview)     { preview.style.display = 'none'; }
        if (placeholder) placeholder.style.display = 'flex';
        if (previewImg)  previewImg.src = '';
        fileInput.value = '';
    });
}

function setupImageToggle(modalId, urlBoxId, fileBoxId) {
    const container = document.getElementById(modalId);
    if (!container) return;

    const btns    = container.querySelectorAll('.toggle-opt');
    const urlBox  = document.getElementById(urlBoxId);
    const fileBox = document.getElementById(fileBoxId);

    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            btns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            if (btn.dataset.type === 'url') {
                urlBox.style.display  = 'block';
                fileBox.style.display = 'none';
            } else {
                urlBox.style.display  = 'none';
                fileBox.style.display = 'block';
            }
        });
    });
}

// Initialize upload zones
setupUploadZone('catUploadZone',  'catUploadPlaceholder',  'catPreview',  'catPreviewImg',  'catRemoveFile',  'catIconFile');
setupUploadZone('logoUploadZone', 'logoUploadPlaceholder', 'logoPreview', 'logoPreviewImg', 'logoRemoveFile', 'estLogoFile');

// Initialize toggles
setupImageToggle('categoryModal',          'catUrlBox',  'catFileBox');
setupImageToggle('establishmentFormModal', 'logoUrlBox', 'logoFileBox');

// Initialize keywords input
setupKeywordsInput();

// ═══════════════════════════════════════════════════════════════════════════════
// LOGOUT
// ═══════════════════════════════════════════════════════════════════════════════
const handleLogout = async () => {
    await signOut(auth);
    window.location.href = 'index.html';
};

logoutBtn?.addEventListener('click', handleLogout);
mobileLogoutBtn?.addEventListener('click', handleLogout);


// ═══════════════════════════════════════════════════════════════════════════════
// AUTH STATE
// ═══════════════════════════════════════════════════════════════════════════════
onAuthStateChanged(auth, async (user) => {
    if (!user || user.email !== ADMIN_EMAIL) {
        window.location.href = 'index.html';
        return;
    }

    const name = user.displayName || 'Administrador';

    document.getElementById('adminName').textContent     = name;
    document.getElementById('adminEmail').textContent    = user.email;
    document.getElementById('sidebarAvatar').textContent = name.charAt(0).toUpperCase();
    document.getElementById('mobileUserName').textContent  = name;
    document.getElementById('mobileUserEmail').textContent = user.email;
    document.getElementById('mobileAvatar').textContent    = name.charAt(0).toUpperCase();

    await loadDashboard();
    await renderCategories();
});