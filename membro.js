import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase, ref, get } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyAs-G-HwvyrOlXY8ttlBCoCYdThM9RQHhE",
    authDomain: "avarepromocoes.firebaseapp.com",
    databaseURL: "https://avarepromocoes-default-rtdb.firebaseio.com",
    projectId: "avarepromocoes",
    storageBucket: "avarepromocoes.firebasestorage.app",
    messagingSenderId: "958063932842",
    appId: "1:958063932842:web:0bda33b541be8f681ea7d3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

let categoriesData = [];
let establishmentsData = [];
let savedItems = [];
let currentFullscreenIndex = 0;
let currentFullscreenCards = [];
let currentCategory = null;

// Elementos DOM
const navSidebar = document.getElementById('navSidebar');
const menuButton = document.getElementById('menuButton');
const mobileOverlay = document.getElementById('mobileOverlay');
const logoutButton = document.getElementById('logoutButton');
const searchButton = document.getElementById('searchButton');
const searchBar = document.getElementById('searchBar');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const desktopSearchInput = document.getElementById('desktopSearchInput');
const desktopClearSearchBtn = document.getElementById('desktopClearSearchBtn');
const categoriesGrid = document.getElementById('categoriesGrid');
const historyContainer = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const fullscreen = document.getElementById('categoryFullscreen');
const closeFullscreen = document.getElementById('closeFullscreen');
const fullscreenIcon = document.getElementById('fullscreenIcon');
const fullscreenTitle = document.getElementById('fullscreenTitle');
const fullscreenScroll = document.getElementById('fullscreenScroll');
const fullscreenContainer = document.getElementById('fullscreenScrollContainer');
const welcomeNameSpan = document.getElementById('welcomeName');
const profileNameSpan = document.getElementById('profileName');
const profileAvatarDiv = document.getElementById('profileAvatar');
const categoriesCountSpan = document.getElementById('categoriesCount');

// Elementos dropdown desktop
const searchDropdownDesktop = document.getElementById('searchDropdownDesktop');

// Elementos mobile search overlay
const mobileSearchOverlay = document.getElementById('mobileSearchOverlay');
const mobileSearchResults = document.getElementById('mobileSearchResults');
const closeMobileSearch = document.getElementById('closeMobileSearch');

// Elementos PWA
const installAppBtn = document.getElementById('installAppBtn');
let deferredPrompt = null;

// Navegação setas
const prevBtn = document.createElement('button');
prevBtn.className = 'fullscreen-nav prev';
prevBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>`;
const nextBtn = document.createElement('button');
nextBtn.className = 'fullscreen-nav next';
nextBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>`;

fullscreen.appendChild(prevBtn);
fullscreen.appendChild(nextBtn);

// ================================================================
// PWA - INSTALAÇÃO (FUNCIONA EM QUALQUER LUGAR)
// ================================================================
function initPWA() {
    // Evento nativo do Chrome/Edge (funciona em HTTPS ou localhost)
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        console.log('beforeinstallprompt capturado');
    });
    
    // Fallback para iOS e outros navegadores
    // O botão já está sempre visível, então ele funciona como guia
    installAppBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
            // Chrome/Edge/Samsung Internet
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') {
                console.log('Usuário instalou o app');
            }
            deferredPrompt = null;
        } else {
            // iOS ou navegador que não suporta beforeinstallprompt
            // Mostra instruções de como instalar manualmente
            showInstallInstructions();
        }
    });
}

function showInstallInstructions() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isAndroid = /Android/.test(navigator.userAgent);
    
    let message = '';
    if (isIOS) {
        message = '📱 Para instalar no iPhone:\n\n1. Toque no botão Compartilhar 📤\n2. Role para baixo e toque em "Adicionar à Tela de Início"\n3. Confirme tocando em "Adicionar"';
    } else if (isAndroid) {
        message = '📱 Para instalar no Android:\n\n1. Toque no menu do navegador (⋮)\n2. Toque em "Instalar aplicativo" ou "Adicionar à tela inicial"\n3. Confirme a instalação';
    } else {
        message = '💻 Para instalar no computador:\n\n1. Clique no ícone de instalação na barra de endereço\n2. Ou acesse o menu do navegador e clique em "Instalar Aplicativo"';
    }
    alert(message);
}

// ================================================================
// SEARCH FUNCTIONS
// ================================================================
function searchEstablishments(query) {
    if (!query || query.trim() === '') return [];
    
    const searchLower = query.toLowerCase().trim();
    const results = [];
    
    for (const est of establishmentsData) {
        if (est.name && est.name.toLowerCase().includes(searchLower)) {
            results.push({
                type: 'establishment',
                id: est.id,
                name: est.name,
                logoUrl: est.logoUrl,
                categoryId: est.categoryId,
                categoryName: est.categoryName
            });
        }
    }
    
    return results.slice(0, 10);
}

// Desktop dropdown
function renderDesktopDropdown(results) {
    if (!searchDropdownDesktop) return;
    
    if (results.length === 0) {
        searchDropdownDesktop.innerHTML = `<div class="search-dropdown-empty">Nenhum estabelecimento encontrado</div>`;
        searchDropdownDesktop.classList.add('show');
        return;
    }
    
    let html = '';
    for (const result of results) {
        html += `
            <div class="search-result-item" data-id="${result.id}" data-category-id="${result.categoryId}">
                <div class="search-result-logo">
                    ${result.logoUrl ? `<img src="${optimizeImageUrl(result.logoUrl, 60)}" alt="${escapeHtml(result.name)}">` : `
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <rect x="2" y="2" width="20" height="20" rx="2.5"/>
                            <path d="M8 2v20M16 2v20M2 8h20M2 16h20"/>
                        </svg>
                    `}
                </div>
                <div class="search-result-info">
                    <div class="search-result-name">${escapeHtml(result.name)}</div>
                    <div class="search-result-category">${escapeHtml(result.categoryName)}</div>
                </div>
            </div>
        `;
    }
    searchDropdownDesktop.innerHTML = html;
    searchDropdownDesktop.classList.add('show');
    
    searchDropdownDesktop.querySelectorAll('.search-result-item').forEach(item => {
        item.addEventListener('click', () => {
            const estId = item.dataset.id;
            const categoryId = item.dataset.categoryId;
            openEstablishmentInCategory(categoryId, estId);
            searchDropdownDesktop.classList.remove('show');
            desktopSearchInput.value = '';
        });
    });
}

// Mobile overlay (card preto)
function showMobileSearchResults(results) {
    if (!mobileSearchOverlay || !mobileSearchResults) return;
    
    if (results.length === 0) {
        mobileSearchResults.innerHTML = `<div class="mobile-search-empty">Nenhum estabelecimento encontrado</div>`;
    } else {
        let html = '';
        for (const result of results) {
            html += `
                <div class="mobile-search-result-item" data-id="${result.id}" data-category-id="${result.categoryId}">
                    <div class="mobile-search-result-logo">
                        ${result.logoUrl ? `<img src="${optimizeImageUrl(result.logoUrl, 80)}" alt="${escapeHtml(result.name)}">` : `
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                <rect x="2" y="2" width="20" height="20" rx="2.5"/>
                                <path d="M8 2v20M16 2v20M2 8h20M2 16h20"/>
                            </svg>
                        `}
                    </div>
                    <div class="mobile-search-result-info">
                        <div class="mobile-search-result-name">${escapeHtml(result.name)}</div>
                        <div class="mobile-search-result-category">${escapeHtml(result.categoryName)}</div>
                    </div>
                </div>
            `;
        }
        mobileSearchResults.innerHTML = html;
    }
    
    mobileSearchOverlay.classList.add('show');
    document.body.style.overflow = 'hidden';
    
    mobileSearchResults.querySelectorAll('.mobile-search-result-item').forEach(item => {
        item.addEventListener('click', () => {
            const estId = item.dataset.id;
            const categoryId = item.dataset.categoryId;
            closeMobileSearchOverlay();
            openEstablishmentInCategory(categoryId, estId);
            searchInput.value = '';
        });
    });
}

function closeMobileSearchOverlay() {
    mobileSearchOverlay.classList.remove('show');
    document.body.style.overflow = '';
}

function openEstablishmentInCategory(categoryId, establishmentId) {
    const category = categoriesData.find(c => c.id === categoryId);
    if (!category) return;
    
    openCategoryFullscreen(categoryId);
    setTimeout(() => {
        const index = currentFullscreenCards.findIndex(c => c.id === establishmentId);
        if (index !== -1) {
            scrollToCard(index);
        }
    }, 150);
}

// ================================================================
// Utilitários
// ================================================================
function optimizeImageUrl(url, width = 200) {
    if (!url || url.trim() === '') return '';
    if (url.includes('cloudinary.com')) {
        return url.replace('/upload/', `/upload/w_${width},c_fill,q_auto,f_auto/`);
    }
    return url;
}

function formatPhoneNumber(phone) {
    const numbers = phone.replace(/\D/g, '');
    if (numbers.length === 11) {
        return `(${numbers.slice(0,2)}) ${numbers.slice(2,3)} ${numbers.slice(3,7)}-${numbers.slice(7)}`;
    }
    if (numbers.length === 10) {
        return `(${numbers.slice(0,2)}) ${numbers.slice(2,6)}-${numbers.slice(6)}`;
    }
    return phone;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function shuffleArray(array) {
    if (!array || array.length === 0) return [];
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function scrollToCard(index) {
    if (!fullscreenContainer) return;
    const cardWidth = fullscreenContainer.clientWidth;
    fullscreenContainer.scrollTo({
        left: index * cardWidth,
        behavior: 'smooth'
    });
    currentFullscreenIndex = index;
}

function nextCard() {
    if (currentFullscreenCards && currentFullscreenIndex < currentFullscreenCards.length - 1) {
        scrollToCard(currentFullscreenIndex + 1);
    }
}

function prevCard() {
    if (currentFullscreenIndex > 0) {
        scrollToCard(currentFullscreenIndex - 1);
    }
}

function toggleSaveItem(establishmentId) {
    const index = savedItems.indexOf(establishmentId);
    if (index === -1) {
        savedItems.push(establishmentId);
    } else {
        savedItems.splice(index, 1);
    }
    saveSavedItems();
    renderSavedList();
    
    const ribbonButton = document.querySelector(`.action-circle.save-ribbon[data-est-id="${establishmentId}"]`);
    if (ribbonButton) {
        if (savedItems.includes(establishmentId)) {
            ribbonButton.classList.add('saved');
        } else {
            ribbonButton.classList.remove('saved');
        }
    }
}

function isSaved(establishmentId) {
    return savedItems.includes(establishmentId);
}

async function fetchAllData() {
    categoriesGrid.innerHTML = '<div class="loading">Carregando...</div>';
    
    try {
        const snapshot = await get(ref(db, 'categorias'));
        
        if (!snapshot.exists()) {
            categoriesGrid.innerHTML = '<div class="empty">Nenhuma categoria cadastrada</div>';
            return;
        }
        
        const rawData = snapshot.val();
        categoriesData = [];
        establishmentsData = [];
        
        for (const [categoryId, categoryValue] of Object.entries(rawData)) {
            const establishmentList = [];
            
            if (categoryValue.estabelecimentos) {
                for (const [estId, estValue] of Object.entries(categoryValue.estabelecimentos)) {
                    const establishment = {
                        id: estId,
                        categoryId: categoryId,
                        categoryName: categoryValue.nome,
                        name: estValue.nome || '',
                        logoUrl: estValue.logoUrl || '',
                        address: estValue.endereco || '',
                        mapsUrl: estValue.enderecoUrl || '',
                        phone: estValue.telefone || '',
                        whatsapp: estValue.whatsapp || '',
                        instagram: estValue.instagram || '',
                        facebook: estValue.facebook || '',
                        website: estValue.site || '',
                        hasPromotion: estValue.temPromocao || false,
                        promotionText: estValue.promotionText || '',
                        promoPhotoIndex: estValue.promoPhotoIndex,
                        images: (estValue.imagens || []).filter(img => img && img.trim())
                    };
                    establishmentList.push(establishment);
                    establishmentsData.push(establishment);
                }
            }
            
            categoriesData.push({
                id: categoryId,
                name: categoryValue.nome || '',
                iconUrl: categoryValue.imageUrl || '',
                keywords: categoryValue.keywords || [],
                count: establishmentList.length,
                establishments: establishmentList
            });
        }
        
        categoriesData.sort((a, b) => a.name.localeCompare(b.name));
        renderCategoriesList();
        
    } catch (error) {
        console.error('Erro:', error);
        categoriesGrid.innerHTML = '<div class="empty">Erro ao carregar dados</div>';
    }
}

function renderCategoriesList(filterText = '') {
    let filteredCategories = categoriesData;
    
    if (filterText) {
        const searchLower = filterText.toLowerCase();
        filteredCategories = categoriesData.filter(cat => {
            if (cat.name.toLowerCase().includes(searchLower)) return true;
            if (cat.keywords && cat.keywords.length > 0) {
                return cat.keywords.some(kw => kw.toLowerCase().includes(searchLower));
            }
            return false;
        });
    }
    
    categoriesCountSpan.textContent = filteredCategories.length;
    
    if (filteredCategories.length === 0) {
        categoriesGrid.innerHTML = '<div class="empty">Nenhuma categoria encontrada</div>';
        return;
    }
    
    let html = '';
    for (const category of filteredCategories) {
        html += `
            <div class="category-card" data-id="${category.id}">
                <div class="category-icon">
                    ${category.iconUrl ? `<img src="${optimizeImageUrl(category.iconUrl, 80)}" loading="lazy" alt="${escapeHtml(category.name)}">` : `
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#86868B" stroke-width="1.5">
                            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
                            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
                        </svg>
                    `}
                </div>
                <div class="category-name">${escapeHtml(category.name)}</div>
                <div class="category-count">${category.count} estabelecimentos</div>
            </div>
        `;
    }
    categoriesGrid.innerHTML = html;
}

function openCategoryFullscreen(categoryId) {
    const category = categoriesData.find(cat => cat.id === categoryId);
    if (!category) return;
    
    if (!category.establishments || category.establishments.length === 0) {
        alert('Esta categoria não possui estabelecimentos cadastrados');
        return;
    }
    
    currentCategory = category;
    currentFullscreenCards = shuffleArray([...category.establishments]);
    currentFullscreenIndex = 0;
    
    fullscreenIcon.innerHTML = category.iconUrl ? 
        `<img src="${optimizeImageUrl(category.iconUrl, 60)}" alt="${escapeHtml(category.name)}">` : `
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#86868B" stroke-width="1.5">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
        </svg>
    `;
    fullscreenTitle.textContent = category.name;
    
    renderFullscreenCards();
    
    fullscreen.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    setTimeout(() => {
        if (fullscreenContainer) {
            fullscreenContainer.scrollLeft = 0;
        }
    }, 50);
}

function renderFullscreenCards() {
    if (!currentFullscreenCards || currentFullscreenCards.length === 0) {
        fullscreenScroll.innerHTML = '<div class="empty">Nenhum estabelecimento disponível</div>';
        return;
    }
    
    let html = '';
    for (const est of currentFullscreenCards) {
        const images = est.images && est.images.filter(img => img && img.trim()) || [];
        const hasImages = images.length > 0;
        const hasPromotion = est.hasPromotion && est.promotionText && est.promotionText.trim();
        const promoPhotoIndex = (est.promoPhotoIndex !== undefined && est.promoPhotoIndex !== null) ? est.promoPhotoIndex : 0;
        const isItemSaved = isSaved(est.id);
        
        let galleryHtml = '';
        if (hasImages) {
            galleryHtml = `<div class="est-gallery">`;
            for (let idx = 0; idx < images.length; idx++) {
                const imgUrl = optimizeImageUrl(images[idx], 600);
                const showPromoOnThis = (hasPromotion && idx === promoPhotoIndex);
                
                galleryHtml += `
                    <div class="gallery-image">
                        <img src="${imgUrl}" loading="lazy" draggable="false">
                        ${showPromoOnThis ? `
                            <div class="promo-on-image">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M20 12V8h-4M12 4v4M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                                </svg>
                                <span>${escapeHtml(est.promotionText)}</span>
                            </div>
                        ` : ''}
                    </div>
                `;
            }
            galleryHtml += `</div>`;
        } else if (hasPromotion) {
            galleryHtml = `
                <div class="promo-banner">
                    <div class="promo-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 12V8h-4M12 4v4M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                        </svg>
                    </div>
                    <div class="promo-text">${escapeHtml(est.promotionText)}</div>
                </div>
            `;
        }
        
        html += `
            <div class="est-full-card" data-id="${est.id}">
                <div class="est-card-header">
                    <div class="est-card-logo">
                        ${est.logoUrl ? `<img src="${optimizeImageUrl(est.logoUrl, 80)}" alt="${escapeHtml(est.name)}">` : `
                            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#86868B" stroke-width="1.5">
                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                                <polyline points="22,6 12,13 2,6"/>
                            </svg>
                        `}
                    </div>
                    <div class="est-card-info">
                        <div class="est-card-name">${escapeHtml(est.name)}</div>
                        <div class="est-card-category">${escapeHtml(currentCategory.name)}</div>
                    </div>
                </div>
                
                ${galleryHtml}
                
                <div class="est-details">
                    ${est.address ? `
                        <div class="info-row" data-url="${est.mapsUrl || 'https://maps.google.com/?q=' + encodeURIComponent(est.address)}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                                <circle cx="12" cy="10" r="3"/>
                            </svg>
                            <span>${escapeHtml(est.address)}</span>
                        </div>
                    ` : ''}
                    
                    ${est.phone ? `
                        <div class="info-row" data-whatsapp="${est.whatsapp || est.phone}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                                <line x1="12" y1="18" x2="12" y2="18"/>
                            </svg>
                            <span>${formatPhoneNumber(est.phone)}</span>
                        </div>
                    ` : ''}
                </div>
                
                <div class="action-buttons">
                    ${est.whatsapp ? `
                        <button class="action-circle whatsapp" data-whatsapp="${est.whatsapp}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8">
                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                            </svg>
                        </button>
                    ` : ''}
                    ${est.address ? `
                        <button class="action-circle maps" data-maps="${est.mapsUrl || 'https://maps.google.com/?q=' + encodeURIComponent(est.address)}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8">
                                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                                <circle cx="12" cy="10" r="3"/>
                            </svg>
                        </button>
                    ` : ''}
                    ${est.instagram ? `
                        <button class="action-circle instagram" data-instagram="${est.instagram}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8">
                                <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                            </svg>
                        </button>
                    ` : ''}
                    ${est.facebook ? `
                        <button class="action-circle facebook" data-facebook="${est.facebook}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8">
                                <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
                            </svg>
                        </button>
                    ` : ''}
                    ${est.website ? `
                        <button class="action-circle site" data-site="${est.website}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8">
                                <circle cx="12" cy="12" r="10"/>
                                <line x1="2" y1="12" x2="22" y2="12"/>
                                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                            </svg>
                        </button>
                    ` : ''}
                    <button class="action-circle save-ribbon ${isItemSaved ? 'saved' : ''}" data-est-id="${est.id}">
                        <svg viewBox="0 0 24 24" fill="currentColor" stroke="none">
                            <path d="M12 2L15 8.5L22 9.5L17 14L18.5 21L12 17.5L5.5 21L7 14L2 9.5L9 8.5L12 2Z"/>
                        </svg>
                    </button>
                </div>
                
                <div class="mobile-bg-image"></div>
                <div class="mobile-footer">
                    <img src="avare.png" alt="Avaré Promoções">
                </div>
                <div class="desktop-footer">
                    <img src="avare.png" alt="Avaré Promoções">
                </div>
            </div>
        `;
    }
    fullscreenScroll.innerHTML = html;
    
    attachFullscreenEvents();
    
    if (fullscreenContainer) {
        const handleScroll = () => {
            const index = Math.round(fullscreenContainer.scrollLeft / fullscreenContainer.clientWidth);
            if (index !== currentFullscreenIndex) {
                currentFullscreenIndex = index;
            }
        };
        fullscreenContainer.addEventListener('scroll', handleScroll);
        fullscreenContainer._scrollHandler = handleScroll;
    }
}

function attachFullscreenEvents() {
    document.querySelectorAll('.action-circle.whatsapp').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            let whatsapp = btn.dataset.whatsapp.replace(/\D/g, '');
            if (!whatsapp.startsWith('55')) whatsapp = '55' + whatsapp;
            window.open(`https://wa.me/${whatsapp}`, '_blank');
        };
    });
    
    document.querySelectorAll('.action-circle.maps').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            window.open(btn.dataset.maps, '_blank');
        };
    });
    
    document.querySelectorAll('.action-circle.instagram').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            let insta = btn.dataset.instagram;
            if (!insta.startsWith('http')) insta = `https://instagram.com/${insta.replace('@', '')}`;
            window.open(insta, '_blank');
        };
    });
    
    document.querySelectorAll('.action-circle.facebook').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            let fb = btn.dataset.facebook;
            if (!fb.startsWith('http')) fb = `https://facebook.com/${fb.replace('@', '')}`;
            window.open(fb, '_blank');
        };
    });
    
    document.querySelectorAll('.action-circle.site').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            let site = btn.dataset.site;
            if (!site.startsWith('http')) site = 'https://' + site;
            window.open(site, '_blank');
        };
    });
    
    document.querySelectorAll('.action-circle.save-ribbon').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const estId = btn.dataset.estId;
            toggleSaveItem(estId);
        };
    });
    
    document.querySelectorAll('.info-row[data-url]').forEach(row => {
        row.onclick = () => window.open(row.dataset.url, '_blank');
    });
    
    document.querySelectorAll('.info-row[data-whatsapp]').forEach(row => {
        row.onclick = () => {
            let whatsapp = row.dataset.whatsapp.replace(/\D/g, '');
            if (!whatsapp.startsWith('55')) whatsapp = '55' + whatsapp;
            window.open(`https://wa.me/${whatsapp}`, '_blank');
        };
    });
}

function closeFullscreenView() {
    fullscreen.classList.remove('active');
    document.body.style.overflow = '';
    if (fullscreenContainer && fullscreenContainer._scrollHandler) {
        fullscreenContainer.removeEventListener('scroll', fullscreenContainer._scrollHandler);
    }
}

prevBtn.addEventListener('click', prevCard);
nextBtn.addEventListener('click', nextCard);

function loadSavedItems() {
    const saved = localStorage.getItem('avare_saved');
    savedItems = saved ? JSON.parse(saved) : [];
    renderSavedList();
}

function saveSavedItems() {
    localStorage.setItem('avare_saved', JSON.stringify(savedItems));
}

function renderSavedList() {
    if (!historyContainer) return;
    
    const savedEstablishments = establishmentsData.filter(est => savedItems.includes(est.id));
    
    if (savedEstablishments.length === 0) {
        historyContainer.innerHTML = '<div class="empty">Nenhum item salvo</div>';
        return;
    }
    
    let html = '';
    for (const est of savedEstablishments) {
        html += `
            <div class="history-card" data-id="${est.id}">
                <div class="history-name">${escapeHtml(est.name)}</div>
                <div class="history-date">${escapeHtml(est.categoryName)}</div>
            </div>
        `;
    }
    historyContainer.innerHTML = html;
    
    document.querySelectorAll('.history-card').forEach(card => {
        card.onclick = () => {
            const est = establishmentsData.find(e => e.id === card.dataset.id);
            if (est) {
                const category = categoriesData.find(c => c.id === est.categoryId);
                if (category) {
                    openCategoryFullscreen(est.categoryId);
                    setTimeout(() => {
                        const index = currentFullscreenCards.findIndex(c => c.id === est.id);
                        if (index !== -1) {
                            scrollToCard(index);
                        }
                    }, 100);
                }
            }
        };
    });
}

clearHistoryBtn?.addEventListener('click', () => {
    if (confirm('Deseja limpar todos os itens salvos?')) {
        savedItems = [];
        saveSavedItems();
        renderSavedList();
    }
});

categoriesGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.category-card');
    if (card && card.dataset.id) {
        openCategoryFullscreen(card.dataset.id);
    }
});

closeFullscreen?.addEventListener('click', closeFullscreenView);
closeMobileSearch?.addEventListener('click', closeMobileSearchOverlay);

menuButton?.addEventListener('click', () => {
    navSidebar.classList.toggle('open');
    mobileOverlay.classList.toggle('active');
});

mobileOverlay?.addEventListener('click', () => {
    navSidebar.classList.remove('open');
    mobileOverlay.classList.remove('active');
});

searchButton?.addEventListener('click', () => {
    searchBar.classList.toggle('open');
    if (searchBar.classList.contains('open')) {
        setTimeout(() => searchInput.focus(), 100);
    }
});

function handleSearch(value) {
    renderCategoriesList(value);
}

// Desktop search
if (desktopSearchInput && searchDropdownDesktop) {
    desktopSearchInput.addEventListener('input', (e) => {
        const value = e.target.value;
        if (!value || value.trim() === '') {
            searchDropdownDesktop.classList.remove('show');
            handleSearch('');
            return;
        }
        const results = searchEstablishments(value);
        renderDesktopDropdown(results);
        handleSearch(value);
    });
    
    document.addEventListener('click', (e) => {
        if (searchDropdownDesktop && !searchDropdownDesktop.contains(e.target) && e.target !== desktopSearchInput) {
            searchDropdownDesktop.classList.remove('show');
        }
    });
}

// Mobile search - mostra o card preto com resultados
if (searchInput) {
    searchInput.addEventListener('input', (e) => {
        const value = e.target.value;
        if (!value || value.trim() === '') {
            closeMobileSearchOverlay();
            handleSearch('');
            return;
        }
        const results = searchEstablishments(value);
        if (results.length > 0) {
            showMobileSearchResults(results);
        } else {
            showMobileSearchResults([]);
        }
        handleSearch(value);
    });
}

clearSearchBtn?.addEventListener('click', () => {
    searchInput.value = '';
    closeMobileSearchOverlay();
    handleSearch('');
});

desktopClearSearchBtn?.addEventListener('click', () => {
    desktopSearchInput.value = '';
    if (searchDropdownDesktop) searchDropdownDesktop.classList.remove('show');
    handleSearch('');
});

document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.addEventListener('click', () => {
        const page = link.dataset.page;
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(`${page}View`).classList.add('active');
        
        if (page === 'history') renderSavedList();
        
        navSidebar.classList.remove('open');
        mobileOverlay.classList.remove('active');
        closeMobileSearchOverlay();
    });
});

logoutButton?.addEventListener('click', async () => {
    await signOut(auth);
    window.location.href = 'index.html';
});

// Inicialização
onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = 'index.html';
        return;
    }
    
    if (user.email === 'luxcoreweb@gmail.com') {
        window.location.href = 'admin.html';
        return;
    }
    
    const displayName = user.displayName || user.email.split('@')[0];
    welcomeNameSpan.textContent = displayName;
    profileNameSpan.textContent = displayName;
    profileAvatarDiv.textContent = displayName.charAt(0).toUpperCase();
    
    await fetchAllData();
    loadSavedItems();
    initPWA();
});