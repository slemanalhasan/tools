// تطبيق متجر الحسن ميرولا أورنج للاتصالات والصيانة - حمص
const STORAGE_KEYS = {
  PRODUCTS: 'hasan_merolla_products_v2',
  CART: 'hasan_merolla_cart_v2',
  CURRENCY: 'hasan_merolla_currency_v2',
  EXCHANGE_RATE: 'hasan_merolla_rate_v2',
  STORE_CONFIG: 'hasan_merolla_config_v2',
  ADMIN_PASS_HASH: 'hasan_merolla_admin_pass_v2'
};

const DEFAULT_STORE_CONFIG = {
  storeTitle: "الحسن ميرولا أورنج",
  storeSubtitle: "للاتصالات والصيانة وقطع التبديل • حمص",
  heroSubtitle: "تشكيلة متكاملة من شاشات STC (مع حامل شاشة أو بدون) لأجهزة Infinix, Tecno, Samsung, Honor, Huawei, Xiaomi, Oppo, Realme, Vivo, Itel، بالإضافة إلى بطاريات ميرولا أورنج بكفالة سنة كاملة ومعدات الصيانة الاحترافية.",
  address: "حمص - شارع الحضارة، دخلة شارع العشاق، مقابل معجنات الأمير وكفتريا غوستو",
  whatsappPrimary: "963954322605",
  phonePrimary: "0954322605",
  phoneSecondary: "0931627153",
  topAnnouncement: "توصيل مجاني داخل مدينة حمص لطلبات الشاشات والبطاريات • جملة ومفرق"
};

// كلمة السر الافتراضية المشفرة (1234)
function simpleHash(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
  }
  return 'HMO_' + (hash >>> 0).toString(16);
}

const DEFAULT_PASS_HASH = simpleHash('1234');

let state = {
  products: [],
  cart: [],
  currency: 'USD',
  exchangeRate: 13500,
  storeConfig: { ...DEFAULT_STORE_CONFIG },
  selectedCategory: 'all',
  selectedBrand: 'all',
  searchQuery: '',
  frameSelections: {},
  orderType: 'retail',
  isAdminAuthenticated: false,
  activeAdminTab: 'products', // 'products' | 'add' | 'settings' | 'security'
  editingProductId: null,
  deferredInstallPrompt: null
};

// تسجيل Service Worker لتشغيل التطبيق بدون إنترنت وتثبيته على الأندرويد
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// التقاط حدث تثبيت التطبيق على الأندرويد (PWA Install Prompt)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.deferredInstallPrompt = e;
  const installBtn = document.getElementById('installAppBtn');
  if (installBtn) installBtn.classList.remove('hidden');
});

async function installAndroidApp() {
  if (state.deferredInstallPrompt) {
    state.deferredInstallPrompt.prompt();
    const { outcome } = await state.deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      showToast('جاري تثبيت التطبيق على هاتفك...');
    }
    state.deferredInstallPrompt = null;
    document.getElementById('installAppBtn')?.classList.add('hidden');
  } else {
    showToast('لتثبيت التطبيق: اضغط على قائمة المتصفح (⋮) ثم اختر "تثبيت التطبيق" أو "الإضافة إلى الشاشة الرئيسية"');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadState();
  applyStoreConfigToDOM();
  renderBrandFilters();
  renderProducts();
  updateCartUI();
  updateCurrencyButtons();
  bindEvents();
});

function loadState() {
  try {
    const savedProducts = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    state.products = savedProducts ? JSON.parse(savedProducts) : [...INITIAL_PRODUCTS];

    const savedCart = localStorage.getItem(STORAGE_KEYS.CART);
    state.cart = savedCart ? JSON.parse(savedCart) : [];

    const savedCurrency = localStorage.getItem(STORAGE_KEYS.CURRENCY);
    if (savedCurrency === 'USD' || savedCurrency === 'SYP') {
      state.currency = savedCurrency;
    }

    const savedRate = localStorage.getItem(STORAGE_KEYS.EXCHANGE_RATE);
    if (savedRate && !isNaN(Number(savedRate)) && Number(savedRate) > 0) {
      state.exchangeRate = Number(savedRate);
    }

    const savedConfig = localStorage.getItem(STORAGE_KEYS.STORE_CONFIG);
    if (savedConfig) {
      state.storeConfig = { ...DEFAULT_STORE_CONFIG, ...JSON.parse(savedConfig) };
    }

    if (!localStorage.getItem(STORAGE_KEYS.ADMIN_PASS_HASH)) {
      localStorage.setItem(STORAGE_KEYS.ADMIN_PASS_HASH, DEFAULT_PASS_HASH);
    }
  } catch (e) {
    state.products = [...INITIAL_PRODUCTS];
    state.cart = [];
    state.storeConfig = { ...DEFAULT_STORE_CONFIG };
  }

  state.products.forEach(p => {
    if (state.frameSelections[p.id] === undefined) {
      state.frameSelections[p.id] = false;
    }
  });
}

function saveProducts() {
  localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(state.products));
}

function saveCart() {
  localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(state.cart));
}

function saveStoreConfig() {
  localStorage.setItem(STORAGE_KEYS.STORE_CONFIG, JSON.stringify(state.storeConfig));
}

function applyStoreConfigToDOM() {
  const cfg = state.storeConfig;
  const elTop = document.getElementById('domTopAnnouncement');
  const elSub = document.getElementById('domStoreSubtitle');
  const elHeroSub = document.getElementById('domHeroSubtitle');
  const elAddr = document.getElementById('domStoreAddress');
  const elPhone1 = document.getElementById('domPhonePrimary');
  const elPhone2 = document.getElementById('domPhoneSecondary');
  const elTopPhone = document.getElementById('domTopPhone');

  if (elTop) elTop.textContent = cfg.topAnnouncement;
  if (elSub) elSub.textContent = cfg.storeSubtitle;
  if (elHeroSub) elHeroSub.textContent = cfg.heroSubtitle;
  if (elAddr) elAddr.textContent = cfg.address;
  if (elPhone1) {
    elPhone1.textContent = cfg.phonePrimary;
    elPhone1.href = `https://wa.me/${cfg.whatsappPrimary}`;
  }
  if (elPhone2) {
    elPhone2.textContent = cfg.phoneSecondary;
    elPhone2.href = `tel:${cfg.phoneSecondary}`;
  }
  if (elTopPhone) {
    elTopPhone.textContent = cfg.phonePrimary;
    elTopPhone.href = `tel:${cfg.phonePrimary}`;
  }
}

function formatPrice(usdAmount) {
  if (state.currency === 'USD') {
    return `$${Number(usdAmount).toFixed(2).replace(/\.00$/, '')}`;
  } else {
    const syp = Math.round((Number(usdAmount) * state.exchangeRate) / 500) * 500;
    return `${syp.toLocaleString('ar-SY')} ل.س`;
  }
}

function getProductUnitPrice(product, withFrame = false) {
  const base = Number(product.priceUsd) || 0;
  const extra = (product.hasFrameOption && withFrame) ? (Number(product.frameExtraUsd) || 0) : 0;
  return base + extra;
}

function toggleCurrency() {
  state.currency = state.currency === 'USD' ? 'SYP' : 'USD';
  localStorage.setItem(STORAGE_KEYS.CURRENCY, state.currency);
  updateCurrencyButtons();
  renderProducts();
  updateCartUI();
}

function updateCurrencyButtons() {
  const btn = document.getElementById('currencyToggleBtn');
  const rateBadge = document.getElementById('exchangeRateIndicator');
  if (btn) {
    btn.innerHTML = state.currency === 'USD'
      ? `<span class="font-bold text-orange-400">$ USD</span> <span class="text-xs text-slate-300 hidden sm:inline">| ل.س</span>`
      : `<span class="font-bold text-emerald-400">ل.س SYP</span> <span class="text-xs text-slate-300 hidden sm:inline">| $</span>`;
  }
  if (rateBadge) {
    rateBadge.textContent = `سعر الصرف: 1$ = ${state.exchangeRate.toLocaleString('en-US')} ل.س`;
  }
}

function renderBrandFilters() {
  const container = document.getElementById('brandFilterContainer');
  if (!container) return;

  const brands = ['all', ...new Set(state.products.map(p => p.brand))];
  container.innerHTML = brands.map(brand => {
    const label = brand === 'all' ? 'كل الماركات' : brand;
    const active = state.selectedBrand === brand;
    return `
      <button
        onclick="selectBrand('${brand}')"
        class="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
          active
            ? 'bg-slate-900 text-white shadow-sm'
            : 'bg-white text-slate-600 border border-slate-200 hover:border-orange-400 hover:text-orange-600'
        }">
        ${label}
      </button>
    `;
  }).join('');
}

function selectCategory(cat) {
  state.selectedCategory = cat;
  document.querySelectorAll('[data-cat-btn]').forEach(btn => {
    const isSelected = btn.getAttribute('data-cat-btn') === cat;
    btn.className = isSelected
      ? 'px-4 py-2 rounded-xl text-sm font-bold bg-orange-500 text-white shadow-md shadow-orange-500/20 whitespace-nowrap transition'
      : 'px-4 py-2 rounded-xl text-sm font-semibold bg-white text-slate-700 border border-slate-200 hover:border-orange-400 whitespace-nowrap transition';
  });
  renderProducts();
}

function selectBrand(brand) {
  state.selectedBrand = brand;
  renderBrandFilters();
  renderProducts();
}

function toggleFrameOption(productId, withFrame) {
  state.frameSelections[productId] = withFrame;
  renderProducts();
}

function getCategoryLabel(cat) {
  const map = {
    screens: 'شاشات جوالات',
    batteries: 'بطاريات ميرولا أورنج',
    tools: 'معدات صيانة',
    accessories: 'سماعات وإكسسوارات'
  };
  return map[cat] || 'منتجات متنوعة';
}

function getCategoryIcon(cat) {
  const icons = {
    screens: `<svg class="w-10 h-10 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2" stroke-width="1.8"/><line x1="12" y1="18" x2="12.01" y2="18" stroke-width="2" stroke-linecap="round"/></svg>`,
    batteries: `<svg class="w-10 h-10 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="7" y="4" width="10" height="17" rx="2" stroke-width="1.8"/><path d="M10 2h4v2h-4z" stroke-width="1.8"/><path d="M12 9v6m-2-3h4" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    tools: `<svg class="w-10 h-10 text-sky-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    accessories: `<svg class="w-10 h-10 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M3 18v-6a9 9 0 0 1 18 0v6" stroke-width="1.8"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" stroke-width="1.8"/></svg>`
  };
  return icons[cat] || icons.screens;
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  const countEl = document.getElementById('productsCount');
  if (!grid) return;

  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.products.filter(p => {
    const matchCat = state.selectedCategory === 'all' || p.category === state.selectedCategory;
    const matchBrand = state.selectedBrand === 'all' || p.brand === state.selectedBrand;
    const matchSearch = !q ||
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.quality.toLowerCase().includes(q);
    return matchCat && matchBrand && matchSearch;
  });

  if (countEl) {
    countEl.textContent = `عرض ${filtered.length} منتج من أصل ${state.products.length}`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <div class="w-16 h-16 bg-orange-50 text-orange-500 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke-width="2"/><path d="m21 21-4.3-4.3" stroke-width="2" stroke-linecap="round"/></svg>
        </div>
        <h3 class="text-lg font-bold text-slate-900 mb-1">لم يتم العثور على منتجات مطابقة</h3>
        <p class="text-sm text-slate-500 mb-4">جرّب البحث باسم الموديل مثل: Smart 8 أو Note 10 Pro أو Poco M3 أو مجهر</p>
        <button onclick="resetFilters()" class="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-xl text-sm transition">
          إظهار جميع المنتجات
        </button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(product => {
    const withFrame = Boolean(state.frameSelections[product.id]);
    const finalPriceUsd = getProductUnitPrice(product, withFrame);
    const available = product.inStock !== false;

    return `
      <div class="product-card bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between ${!available ? 'opacity-75' : ''}">
        <div>
          <div class="p-4 bg-gradient-to-bl from-slate-900 via-slate-800 to-slate-900 text-white relative">
            <div class="flex items-center justify-between gap-2 mb-3">
              <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/10 text-orange-300 border border-orange-400/20">
                ${getCategoryLabel(product.category)}
              </span>
              ${!available
                ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-600 text-white">نفد مؤقتاً</span>`
                : (product.badge ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-500 text-white">${product.badge}</span>` : `<span class="text-[11px] font-mono text-slate-400">${product.sku}</span>`)
              }
            </div>

            <div class="flex items-center gap-3">
              <div class="w-14 h-14 rounded-xl bg-slate-950/70 border border-slate-700 flex items-center justify-center shrink-0">
                ${getCategoryIcon(product.category)}
              </div>
              <div>
                <div class="text-xs text-orange-400 font-bold mb-0.5">${product.brand} • ${product.quality}</div>
                <h3 class="font-bold text-base leading-snug text-white">${product.name}</h3>
              </div>
            </div>
          </div>

          <div class="p-4">
            <p class="text-xs text-slate-600 leading-relaxed mb-3">${product.description}</p>

            <div class="bg-emerald-50/80 border border-emerald-200/80 rounded-xl p-2.5 mb-3 flex items-start gap-2">
              <svg class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke-width="2"/></svg>
              <span class="text-[11px] font-semibold text-emerald-900 leading-tight">${product.warranty}</span>
            </div>

            ${product.hasFrameOption ? `
              <div class="mb-3">
                <label class="block text-[11px] font-bold text-slate-500 mb-1.5">اختر نوع التجهيز:</label>
                <div class="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onclick="toggleFrameOption('${product.id}', false)"
                    class="py-1.5 px-2 rounded-lg text-xs font-bold transition ${!withFrame ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}">
                    بدون حامل شاشة
                  </button>
                  <button
                    type="button"
                    onclick="toggleFrameOption('${product.id}', true)"
                    class="py-1.5 px-2 rounded-lg text-xs font-bold transition ${withFrame ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}">
                    مع حامل (+${formatPrice(product.frameExtraUsd)})
                  </button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <span class="block text-[11px] text-slate-400 font-semibold">السعر الحالي</span>
            <span class="text-lg font-extrabold text-slate-900">${formatPrice(finalPriceUsd)}</span>
          </div>

          <button
            onclick="addToCart('${product.id}')"
            ${!available ? 'disabled' : ''}
            class="px-4 py-2.5 ${available ? 'bg-slate-900 hover:bg-orange-500 text-white cursor-pointer' : 'bg-slate-200 text-slate-400 cursor-not-allowed'} font-bold rounded-xl text-xs flex items-center gap-1.5 transition shadow-sm">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 5v14m-7-7h14" stroke-width="2.2" stroke-linecap="round"/></svg>
            <span>${available ? 'أضف للسلة' : 'غير متوفر'}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function resetFilters() {
  state.selectedCategory = 'all';
  state.selectedBrand = 'all';
  state.searchQuery = '';
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';
  selectCategory('all');
  renderBrandFilters();
}

// إدارة السلة
function addToCart(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product || product.inStock === false) return;

  const withFrame = product.hasFrameOption ? Boolean(state.frameSelections[product.id]) : false;
  const cartKey = `${product.id}_${withFrame ? 'frame' : 'noframe'}`;
  const unitPriceUsd = getProductUnitPrice(product, withFrame);

  const existing = state.cart.find(item => item.cartKey === cartKey);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      cartKey,
      productId: product.id,
      name: product.name,
      sku: product.sku,
      brand: product.brand,
      category: product.category,
      withFrame,
      hasFrameOption: product.hasFrameOption,
      unitPriceUsd,
      qty: 1
    });
  }

  saveCart();
  updateCartUI();
  showToast(`تمت إضافة "${product.name}" إلى السلة`);
}

function updateCartQty(cartKey, delta) {
  const idx = state.cart.findIndex(item => item.cartKey === cartKey);
  if (idx === -1) return;

  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  saveCart();
  updateCartUI();
}

function clearCart() {
  state.cart = [];
  saveCart();
  updateCartUI();
}

function updateCartUI() {
  const badge = document.getElementById('cartCountBadge');
  const itemsContainer = document.getElementById('cartItemsContainer');
  const subtotalEl = document.getElementById('cartSubtotal');
  const totalItemsCount = state.cart.reduce((sum, item) => sum + item.qty, 0);

  if (badge) {
    badge.textContent = totalItemsCount;
    badge.classList.toggle('hidden', totalItemsCount === 0);
  }

  const totalUsd = state.cart.reduce((sum, item) => sum + item.unitPriceUsd * item.qty, 0);
  if (subtotalEl) {
    subtotalEl.textContent = formatPrice(totalUsd);
  }

  if (!itemsContainer) return;

  if (state.cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="text-center py-12 px-4">
        <div class="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
          <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" stroke-width="1.8"/><line x1="3" y1="6" x2="21" y2="6" stroke-width="1.8"/><path d="M16 10a4 4 0 0 1-8 0" stroke-width="1.8"/></svg>
        </div>
        <p class="font-bold text-slate-700 mb-1">سلة المشتريات فارغة حالياً</p>
        <p class="text-xs text-slate-500">اختر الشاشات أو البطاريات أو معدات الصيانة لإضافتها إلى فاتورتك</p>
      </div>
    `;
    return;
  }

  itemsContainer.innerHTML = state.cart.map(item => `
    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3">
      <div class="flex-1 min-w-0">
        <h4 class="font-bold text-xs text-slate-900 truncate">${item.name}</h4>
        <div class="flex items-center gap-2 mt-1">
          <span class="text-[11px] font-mono text-slate-400">${item.sku}</span>
          ${item.hasFrameOption ? `
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-700">
              ${item.withFrame ? 'مع حامل شاشة' : 'بدون حامل'}
            </span>
          ` : ''}
        </div>
        <div class="text-xs font-extrabold text-orange-600 mt-1">
          ${formatPrice(item.unitPriceUsd * item.qty)}
          <span class="text-[10px] font-normal text-slate-400">(${formatPrice(item.unitPriceUsd)} للقطعة)</span>
        </div>
      </div>

      <div class="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1">
        <button onclick="updateCartQty('${item.cartKey}', -1)" class="w-6 h-6 rounded bg-slate-100 hover:bg-rose-100 hover:text-rose-600 font-bold text-sm flex items-center justify-center">-</button>
        <span class="w-6 text-center text-xs font-bold">${item.qty}</span>
        <button onclick="updateCartQty('${item.cartKey}', 1)" class="w-6 h-6 rounded bg-slate-100 hover:bg-emerald-100 hover:text-emerald-600 font-bold text-sm flex items-center justify-center">+</button>
      </div>
    </div>
  `).join('');
}

function openCart() {
  document.getElementById('cartDrawer')?.classList.remove('hidden');
}

function closeCart() {
  document.getElementById('cartDrawer')?.classList.add('hidden');
}

function setOrderType(type) {
  state.orderType = type;
  document.getElementById('btnOrderRetail').className = type === 'retail'
    ? 'py-2 px-3 rounded-lg text-xs font-bold bg-slate-900 text-white'
    : 'py-2 px-3 rounded-lg text-xs font-bold bg-slate-100 text-slate-600';
  document.getElementById('btnOrderWholesale').className = type === 'wholesale'
    ? 'py-2 px-3 rounded-lg text-xs font-bold bg-orange-500 text-white'
    : 'py-2 px-3 rounded-lg text-xs font-bold bg-slate-100 text-slate-600';
}

function setNeighborhood(area) {
  const input = document.getElementById('customerAddressInput');
  if (input) input.value = `حمص - ${area}`;
}

function buildInvoiceText() {
  const customerName = document.getElementById('customerNameInput')?.value.trim() || 'زبون كريم';
  const customerPhone = document.getElementById('customerPhoneInput')?.value.trim() || 'غير محدد';
  const customerAddress = document.getElementById('customerAddressInput')?.value.trim() || 'حمص';
  const notes = document.getElementById('customerNotesInput')?.value.trim() || '';
  const orderTypeLabel = state.orderType === 'wholesale' ? 'طلب جملة (محلات / فنيي صيانة)' : 'طلب مفرق';
  const totalUsd = state.cart.reduce((sum, item) => sum + item.unitPriceUsd * item.qty, 0);

  const lines = [
    `*طلب جديد - ${state.storeConfig.storeTitle} للاتصالات والصيانة*`,
    `━━━━━━━━━━━━━━━━━━`,
    `👤 *الاسم:* ${customerName}`,
    `📞 *الهاتف:* ${customerPhone}`,
    `📍 *العنوان:* ${customerAddress}`,
    `🏷️ *نوع الطلب:* ${orderTypeLabel}`,
    `💱 *العملة المعروضة:* ${state.currency === 'USD' ? 'الدولار الأمريكي ($)' : `الليرة السورية (1$ = ${state.exchangeRate} ل.س)`}`,
    `━━━━━━━━━━━━━━━━━━`,
    `*تفاصيل الأصناف:*`
  ];

  state.cart.forEach((item, index) => {
    const frameLabel = item.hasFrameOption ? (item.withFrame ? ' [مع حامل شاشة]' : ' [بدون حامل]') : '';
    lines.push(`${index + 1}. ${item.name}${frameLabel}`);
    lines.push(`   الكمية: ${item.qty} × ${formatPrice(item.unitPriceUsd)} = *${formatPrice(item.unitPriceUsd * item.qty)}*`);
  });

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`🚚 *التوصيل داخل حمص:* مجاني`);
  lines.push(`💰 *الإجمالي النهائي:* *${formatPrice(totalUsd)}*`);
  if (notes) {
    lines.push(`📝 *ملاحظات:* ${notes}`);
  }
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`📍 عنوان المحل: ${state.storeConfig.address}`);

  return lines.join('\n');
}

function checkoutWhatsApp() {
  if (state.cart.length === 0) {
    showToast('يرجى إضافة منتجات إلى السلة أولاً');
    return;
  }
  const text = buildInvoiceText();
  const url = `https://wa.me/${state.storeConfig.whatsappPrimary}?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
}

function showDirectReceipt() {
  if (state.cart.length === 0) {
    showToast('يرجى إضافة منتجات إلى السلة أولاً');
    return;
  }
  const receiptText = buildInvoiceText().replace(/\*/g, '');
  const pre = document.getElementById('receiptContent');
  if (pre) pre.textContent = receiptText;
  document.getElementById('receiptModal')?.classList.remove('hidden');
}

function closeReceiptModal() {
  document.getElementById('receiptModal')?.classList.add('hidden');
}

function copyReceiptText() {
  const text = document.getElementById('receiptContent')?.textContent || '';
  navigator.clipboard.writeText(text).then(() => {
    showToast('تم نسخ الفاتورة إلى الحافظة بنجاح');
  });
}

// =========================================================================
// لوحة التحكم المحمية بكلمة سر (Admin Dashboard + Password Protection)
// =========================================================================

function openAdminGate() {
  if (state.isAdminAuthenticated) {
    openAdminDashboard();
  } else {
    const passInput = document.getElementById('adminLoginPassword');
    const errEl = document.getElementById('adminLoginError');
    if (passInput) passInput.value = '';
    if (errEl) errEl.classList.add('hidden');
    document.getElementById('adminLoginModal')?.classList.remove('hidden');
    setTimeout(() => passInput?.focus(), 100);
  }
}

function closeAdminLoginModal() {
  document.getElementById('adminLoginModal')?.classList.add('hidden');
}

function toggleLoginPassVisibility() {
  const inp = document.getElementById('adminLoginPassword');
  if (!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
}

function handleAdminLogin(e) {
  e.preventDefault();
  const inp = document.getElementById('adminLoginPassword');
  const box = document.getElementById('adminLoginBox');
  const errEl = document.getElementById('adminLoginError');
  const entered = (inp?.value || '').trim();
  const storedHash = localStorage.getItem(STORAGE_KEYS.ADMIN_PASS_HASH) || DEFAULT_PASS_HASH;

  if (simpleHash(entered) === storedHash) {
    state.isAdminAuthenticated = true;
    closeAdminLoginModal();
    openAdminDashboard();
    showToast('تم تسجيل الدخول إلى لوحة التحكم بنجاح');
  } else {
    errEl?.classList.remove('hidden');
    box?.classList.remove('shake-error');
    void box?.offsetWidth;
    box?.classList.add('shake-error');
  }
}

function logoutAdmin() {
  state.isAdminAuthenticated = false;
  closeAdminModal();
  showToast('تم قفل لوحة التحكم وتسجيل الخروج');
}

function openAdminDashboard() {
  state.editingProductId = null;
  document.getElementById('adminModal')?.classList.remove('hidden');
  switchAdminTab('products');
  populateAdminSettingsFields();
}

function closeAdminModal() {
  document.getElementById('adminModal')?.classList.add('hidden');
}

function switchAdminTab(tab) {
  state.activeAdminTab = tab;
  const tabs = ['products', 'add', 'settings', 'security'];
  tabs.forEach(t => {
    const btn = document.getElementById(`tabBtn-${t}`);
    const panel = document.getElementById(`tabPanel-${t}`);
    if (btn) {
      btn.className = t === tab
        ? 'px-3.5 py-2 rounded-xl text-xs font-bold bg-orange-500 text-white shadow-sm whitespace-nowrap transition'
        : 'px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 whitespace-nowrap transition';
    }
    if (panel) {
      panel.classList.toggle('hidden', t !== tab);
    }
  });

  if (tab === 'products') {
    renderAdminProductsList();
  }
}

function renderAdminProductsList() {
  const container = document.getElementById('adminProductsList');
  const filterQ = (document.getElementById('adminProductSearch')?.value || '').trim().toLowerCase();
  if (!container) return;

  const list = state.products.filter(p =>
    !filterQ ||
    p.name.toLowerCase().includes(filterQ) ||
    p.brand.toLowerCase().includes(filterQ) ||
    p.sku.toLowerCase().includes(filterQ)
  );

  container.innerHTML = list.map(p => `
    <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">${getCategoryLabel(p.category)}</span>
          <span class="text-[11px] font-bold text-orange-600">$${p.priceUsd}</span>
          ${p.hasFrameOption ? `<span class="text-[10px] text-slate-500">(+$${p.frameExtraUsd} حامل)</span>` : ''}
          ${p.inStock === false ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-700">نفد</span>` : ''}
        </div>
        <h5 class="font-bold text-xs text-slate-900 mt-1 truncate">${p.name}</h5>
      </div>

      <div class="flex items-center gap-1.5">
        <button onclick="toggleProductStock('${p.id}')" title="تبديل حالة التوفر" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${p.inStock !== false ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-amber-100 text-amber-800 hover:bg-amber-200'}">
          ${p.inStock !== false ? 'متوفر' : 'غير متوفر'}
        </button>
        <button onclick="startEditProduct('${p.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-orange-500 text-white text-[11px] font-bold transition">
          تعديل
        </button>
        <button onclick="deleteProduct('${p.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-bold transition">
          حذف
        </button>
      </div>
    </div>
  `).join('');
}

function toggleProductStock(productId) {
  const prod = state.products.find(p => p.id === productId);
  if (!prod) return;
  prod.inStock = prod.inStock === false ? true : false;
  saveProducts();
  renderAdminProductsList();
  renderProducts();
  showToast(`تم تحديث حالة توفر "${prod.name}"`);
}

function deleteProduct(productId) {
  const prod = state.products.find(p => p.id === productId);
  if (!prod) return;
  if (!confirm(`هل أنت متأكد من حذف "${prod.name}"؟`)) return;

  state.products = state.products.filter(p => p.id !== productId);
  saveProducts();
  renderAdminProductsList();
  renderBrandFilters();
  renderProducts();
  showToast('تم حذف المنتج بنجاح');
}

function startEditProduct(productId) {
  const prod = state.products.find(p => p.id === productId);
  if (!prod) return;

  state.editingProductId = prod.id;
  document.getElementById('formProductHeading').textContent = `تعديل المنتج: ${prod.name}`;
  document.getElementById('formSubmitBtn').textContent = 'حفظ التعديلات';
  document.getElementById('cancelEditBtn').classList.remove('hidden');

  document.getElementById('newProdName').value = prod.name;
  document.getElementById('newProdCategory').value = prod.category;
  document.getElementById('newProdBrand').value = prod.brand;
  document.getElementById('newProdQuality').value = prod.quality;
  document.getElementById('newProdPrice').value = prod.priceUsd;
  document.getElementById('newProdHasFrame').checked = Boolean(prod.hasFrameOption);
  document.getElementById('newProdFrameExtra').value = prod.frameExtraUsd || 3;
  document.getElementById('newProdWarranty').value = prod.warranty || '';
  document.getElementById('newProdBadge').value = prod.badge || '';
  document.getElementById('newProdDesc').value = prod.description || '';

  switchAdminTab('add');
}

function cancelEditProduct() {
  state.editingProductId = null;
  document.getElementById('addProductForm')?.reset();
  document.getElementById('formProductHeading').textContent = 'إضافة منتج جديد إلى الكتالوج';
  document.getElementById('formSubmitBtn').textContent = 'حفظ وإضافة للمتجر';
  document.getElementById('cancelEditBtn').classList.add('hidden');
}

function handleAddOrEditProductSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('newProdName').value.trim();
  const category = document.getElementById('newProdCategory').value;
  const brand = document.getElementById('newProdBrand').value.trim() || 'عام';
  const quality = document.getElementById('newProdQuality').value.trim() || 'STC Grade A';
  const priceUsd = Number(document.getElementById('newProdPrice').value);
  const hasFrameOption = document.getElementById('newProdHasFrame').checked;
  const frameExtraUsd = hasFrameOption ? Number(document.getElementById('newProdFrameExtra').value || 3) : 0;
  const warrantyInput = document.getElementById('newProdWarranty').value.trim();
  const badgeInput = document.getElementById('newProdBadge').value.trim();
  const description = document.getElementById('newProdDesc').value.trim() || 'منتج أصلي مضمون من الحسن ميرولا أورنج للاتصالات والصيانة.';

  if (!name || isNaN(priceUsd) || priceUsd <= 0) {
    showToast('يرجى إدخال اسم المنتج والسعر الصحيح بالدولار');
    return;
  }

  const defaultWarranties = {
    screens: 'فحص قبل التركيب + كفالة تاتش + كفالة كسر أسبوع + تبديل 3 أشهر',
    batteries: 'كفالة ميرولا أورنج الحقيقية لمدة سنة كاملة (12 شهراً)',
    tools: 'فحص وتشغيل فوري في المحل',
    accessories: 'فحص فوري'
  };

  if (state.editingProductId) {
    const idx = state.products.findIndex(p => p.id === state.editingProductId);
    if (idx !== -1) {
      state.products[idx] = {
        ...state.products[idx],
        name,
        category,
        brand,
        quality,
        priceUsd,
        hasFrameOption,
        frameExtraUsd,
        warranty: warrantyInput || state.products[idx].warranty,
        badge: badgeInput,
        description
      };
    }
    showToast(`تم تعديل "${name}" بنجاح`);
    cancelEditProduct();
  } else {
    const newProduct = {
      id: `custom-${Date.now()}`,
      name,
      category,
      brand,
      quality,
      sku: `HMO-${Math.floor(1000 + Math.random() * 9000)}`,
      priceUsd,
      frameExtraUsd,
      hasFrameOption,
      warranty: warrantyInput || defaultWarranties[category] || 'ضمان الحسن ميرولا أورنج',
      description,
      inStock: true,
      badge: badgeInput || 'جديد'
    };
    state.products.unshift(newProduct);
    state.frameSelections[newProduct.id] = false;
    e.target.reset();
    showToast(`تمت إضافة "${name}" إلى المتجر بنجاح`);
  }

  saveProducts();
  renderBrandFilters();
  renderProducts();
  switchAdminTab('products');
}

function populateAdminSettingsFields() {
  const cfg = state.storeConfig;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('adminExchangeRate', state.exchangeRate);
  setVal('cfgTopAnnouncement', cfg.topAnnouncement);
  setVal('cfgStoreSubtitle', cfg.storeSubtitle);
  setVal('cfgHeroSubtitle', cfg.heroSubtitle);
  setVal('cfgAddress', cfg.address);
  setVal('cfgWhatsappPrimary', cfg.whatsappPrimary);
  setVal('cfgPhonePrimary', cfg.phonePrimary);
  setVal('cfgPhoneSecondary', cfg.phoneSecondary);
}

function handleSaveStoreSettings(e) {
  e.preventDefault();
  const rateVal = Number(document.getElementById('adminExchangeRate')?.value);
  if (rateVal && rateVal > 0) {
    state.exchangeRate = rateVal;
    localStorage.setItem(STORAGE_KEYS.EXCHANGE_RATE, String(rateVal));
  }

  state.storeConfig = {
    ...state.storeConfig,
    topAnnouncement: document.getElementById('cfgTopAnnouncement').value.trim() || DEFAULT_STORE_CONFIG.topAnnouncement,
    storeSubtitle: document.getElementById('cfgStoreSubtitle').value.trim() || DEFAULT_STORE_CONFIG.storeSubtitle,
    heroSubtitle: document.getElementById('cfgHeroSubtitle').value.trim() || DEFAULT_STORE_CONFIG.heroSubtitle,
    address: document.getElementById('cfgAddress').value.trim() || DEFAULT_STORE_CONFIG.address,
    whatsappPrimary: document.getElementById('cfgWhatsappPrimary').value.trim() || DEFAULT_STORE_CONFIG.whatsappPrimary,
    phonePrimary: document.getElementById('cfgPhonePrimary').value.trim() || DEFAULT_STORE_CONFIG.phonePrimary,
    phoneSecondary: document.getElementById('cfgPhoneSecondary').value.trim() || DEFAULT_STORE_CONFIG.phoneSecondary
  };

  saveStoreConfig();
  applyStoreConfigToDOM();
  updateCurrencyButtons();
  renderProducts();
  updateCartUI();
  showToast('تم حفظ إعدادات المتجر وسعر الصرف بنجاح');
}

function handleChangeAdminPassword(e) {
  e.preventDefault();
  const currentPass = document.getElementById('secCurrentPass').value.trim();
  const newPass = document.getElementById('secNewPass').value.trim();
  const confirmPass = document.getElementById('secConfirmPass').value.trim();
  const storedHash = localStorage.getItem(STORAGE_KEYS.ADMIN_PASS_HASH) || DEFAULT_PASS_HASH;

  if (simpleHash(currentPass) !== storedHash) {
    showToast('كلمة السر الحالية غير صحيحة!');
    return;
  }
  if (newPass.length < 4) {
    showToast('يجب أن تتكون كلمة السر الجديدة من 4 أحرف أو أرقام على الأقل');
    return;
  }
  if (newPass !== confirmPass) {
    showToast('كلمة السر الجديدة وتأكيدها غير متطابقتين');
    return;
  }

  localStorage.setItem(STORAGE_KEYS.ADMIN_PASS_HASH, simpleHash(newPass));
  e.target.reset();
  showToast('تم تغيير كلمة سر لوحة التحكم بنجاح');
}

function exportStoreBackup() {
  const backup = {
    version: 2,
    exportedAt: new Date().toISOString(),
    exchangeRate: state.exchangeRate,
    storeConfig: state.storeConfig,
    products: state.products
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `alhasan-store-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('تم تصدير ملف النسخة الاحتياطية بنجاح');
}

function importStoreBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (Array.isArray(data.products)) {
        state.products = data.products;
        saveProducts();
      }
      if (data.storeConfig) {
        state.storeConfig = { ...DEFAULT_STORE_CONFIG, ...data.storeConfig };
        saveStoreConfig();
        applyStoreConfigToDOM();
      }
      if (data.exchangeRate) {
        state.exchangeRate = Number(data.exchangeRate);
        localStorage.setItem(STORAGE_KEYS.EXCHANGE_RATE, String(state.exchangeRate));
      }
      updateCurrencyButtons();
      renderBrandFilters();
      renderProducts();
      renderAdminProductsList();
      showToast('تمت استعادة النسخة الاحتياطية بنجاح');
    } catch (err) {
      showToast('ملف النسخة الاحتياطية غير صالح');
    }
  };
  reader.readAsText(file);
}

function resetCatalogToDefault() {
  if (!confirm('هل تريد استعادة قائمة المنتجات الافتراضية؟')) return;
  localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
  state.products = [...INITIAL_PRODUCTS];
  renderBrandFilters();
  renderProducts();
  renderAdminProductsList();
  showToast('تمت استعادة المنتجات الافتراضية');
}

function bindEvents() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderProducts();
    });
  }

  document.getElementById('adminLoginForm')?.addEventListener('submit', handleAdminLogin);
  document.getElementById('addProductForm')?.addEventListener('submit', handleAddOrEditProductSubmit);
  document.getElementById('storeSettingsForm')?.addEventListener('submit', handleSaveStoreSettings);
  document.getElementById('changePasswordForm')?.addEventListener('submit', handleChangeAdminPassword);
}

function showToast(message) {
  const toast = document.getElementById('toastNotification');
  const msgEl = document.getElementById('toastMessage');
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
  }, 3000);
}
