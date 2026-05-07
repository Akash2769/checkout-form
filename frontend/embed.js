/**
 * NaaptolCOD — Storefront Embed Script
 * Mirrors Releasit COD functionality: settings-driven, fast, reliable
 * Version: 2.0.0
 */
(function () {
  'use strict';

  // ─────────────────────────────────────────────
  // CONFIG — populated from admin settings
  // ─────────────────────────────────────────────
  const CONFIG = {
    shop: (window.Shopify && window.Shopify.shop) || window.location.hostname,
    host: (window.__NAAPTOL_HOST__ || 'https://YOUR_HOST_HERE').trim().replace(/\/$/, ''),
    enabled: true,
    btnText: '⚡ Buy Now — Cash on Delivery',
    btnColor: '#e65c00',
    btnTextColor: '#ffffff',
    btnBorderRadius: '8',
    btnSize: 'large',            // small | medium | large
    popupTitle: 'Complete Your Order',
    popupSubtitle: 'Pay when you receive. No card needed.',
    showProductImage: true,
    showQuantitySelector: true,
    requirePhone: true,
    requireAddress: true,
    phoneValidation: true,
    pincodeValidation: false,
    thankYouMessage: 'Your order is confirmed! Our team will call you shortly.',
    autoCloseDelay: 6000,
    country: 'IN',
    currency: '₹',
    hideNativeButtons: true,
    hideDynamicCheckout: true,
    showTrustBadges: true,
    showSavings: true,
    noteToSeller: '',
    discountCode: '',
  };

  window.__NAAPTOL_CONFIG__ = CONFIG;

  // ─────────────────────────────────────────────
  // STATE
  // ─────────────────────────────────────────────
  let currentProduct   = null;
  let currentVariantId = null;
  let quantity         = 1;
  let settingsLoaded   = false;
  let popupBuilt       = false;

  // ─────────────────────────────────────────────
  // UTILS
  // ─────────────────────────────────────────────
  function formatMoney(cents) {
    const amount = typeof cents === 'string'
      ? parseFloat(cents)
      : (cents / 100);
    return CONFIG.currency + amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function isProductPage() {
    return window.location.pathname.includes('/products/');
  }

  function getProductHandle() {
    return window.location.pathname.split('/products/')[1]?.split('?')[0]?.split('/')[0];
  }

  function log(...args) {
    console.log('%c[NaaptolCOD]', 'color:#e65c00;font-weight:bold', ...args);
  }

  // ─────────────────────────────────────────────
  // 1. FETCH SETTINGS FROM BACKEND
  // ─────────────────────────────────────────────
  async function loadSettings() {
    try {
      const resp = await fetch(`${CONFIG.host}/api/settings?shop=${CONFIG.shop}`, {
        headers: { 'ngrok-skip-browser-warning': '1' },
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) throw new Error('Settings fetch failed');
      const s = await resp.json();

      Object.assign(CONFIG, {
        enabled:             s.enabled !== false,
        btnText:             s.btnText             || CONFIG.btnText,
        btnColor:            s.btnColor            || CONFIG.btnColor,
        btnTextColor:        s.btnTextColor        || CONFIG.btnTextColor,
        btnBorderRadius:     s.btnBorderRadius     ?? CONFIG.btnBorderRadius,
        btnSize:             s.btnSize             || CONFIG.btnSize,
        popupTitle:          s.popupTitle          || CONFIG.popupTitle,
        popupSubtitle:       s.popupSubtitle       || CONFIG.popupSubtitle,
        showProductImage:    s.showProductImage    !== false,
        showQuantitySelector:s.showQuantitySelector!== false,
        requirePhone:        s.requirePhone        !== false,
        requireAddress:      s.requireAddress      !== false,
        phoneValidation:     s.phoneValidation     !== false,
        showTrustBadges:     s.showTrustBadges     !== false,
        showSavings:         s.showSavings         !== false,
        thankYouMessage:     s.thankYouMessage     || CONFIG.thankYouMessage,
        autoCloseDelay:      s.autoCloseDelay      ?? CONFIG.autoCloseDelay,
        hideNativeButtons:   s.hideNativeButtons   !== false,
        hideDynamicCheckout: s.hideDynamicCheckout !== false,
        noteToSeller:        s.noteToSeller        || '',
        discountCode:        s.discountCode        || '',
        country:             s.country             || 'IN',
      });
      settingsLoaded = true;
      log('Settings loaded ✓');
    } catch (e) {
      log('Using default settings (backend unreachable)');
      settingsLoaded = true;
    }
  }

  // ─────────────────────────────────────────────
  // 2. INJECT CSS
  // ─────────────────────────────────────────────
  function injectCSS() {
    if (document.getElementById('naaptol-cod-styles')) return;
    const style = document.createElement('style');
    style.id = 'naaptol-cod-styles';
    style.textContent = `
      :root {
        --nc-accent:   ${CONFIG.btnColor};
        --nc-accent-d: color-mix(in srgb, ${CONFIG.btnColor} 75%, #000);
        --nc-radius:   ${CONFIG.btnBorderRadius}px;
        --nc-white:    #ffffff;
        --nc-bg:       #f9fafb;
        --nc-border:   #e5e7eb;
        --nc-text:     #111827;
        --nc-muted:    #6b7280;
        --nc-success:  #16a34a;
        --nc-error:    #dc2626;
      }

      /* ── OVERLAY ── */
      #nc-overlay {
        display:none; position:fixed; inset:0;
        background:rgba(0,0,0,.6); z-index:2147483647;
        align-items:flex-end; justify-content:center;
        font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        backdrop-filter:blur(2px);
      }
      #nc-overlay.nc-active { display:flex; }
      @media(min-width:540px){
        #nc-overlay { align-items:center; }
      }

      /* ── DRAWER/SHEET ── */
      #nc-drawer {
        background:#fff; width:100%; max-width:480px;
        border-radius:20px 20px 0 0; padding:0;
        box-shadow:0 -8px 40px rgba(0,0,0,.18);
        position:relative; max-height:92vh; overflow:hidden;
        display:flex; flex-direction:column;
        transform:translateY(100%);
        transition:transform .32s cubic-bezier(.34,1.26,.64,1);
        will-change:transform;
      }
      #nc-overlay.nc-active #nc-drawer {
        transform:translateY(0);
      }
      @media(min-width:540px){
        #nc-drawer {
          border-radius:20px; max-height:88vh;
          transform:scale(.92) translateY(20px); opacity:0;
          transition:transform .28s cubic-bezier(.34,1.26,.64,1), opacity .22s ease;
        }
        #nc-overlay.nc-active #nc-drawer {
          transform:scale(1) translateY(0); opacity:1;
        }
      }

      /* ── HANDLE BAR ── */
      .nc-handle {
        width:40px; height:4px; background:#d1d5db;
        border-radius:2px; margin:10px auto 0;
        flex-shrink:0;
      }
      @media(min-width:540px){ .nc-handle{display:none;} }

      /* ── HEADER ── */
      .nc-header {
        display:flex; align-items:center; justify-content:space-between;
        padding:14px 20px 12px; border-bottom:1px solid var(--nc-border);
        flex-shrink:0;
      }
      .nc-title-wrap h2 {
        margin:0; font-size:17px; font-weight:700; color:var(--nc-text);
        letter-spacing:-.3px;
      }
      .nc-title-wrap p {
        margin:2px 0 0; font-size:12px; color:var(--nc-muted);
      }
      .nc-close {
        width:32px; height:32px; border-radius:50%;
        background:var(--nc-bg); border:none; cursor:pointer;
        display:flex; align-items:center; justify-content:center;
        color:var(--nc-muted); font-size:18px; flex-shrink:0;
        transition:background .15s;
      }
      .nc-close:hover { background:#e5e7eb; color:var(--nc-text); }

      /* ── SCROLL BODY ── */
      .nc-body {
        overflow-y:auto; flex:1;
        padding:16px 20px 20px;
        -webkit-overflow-scrolling:touch;
      }

      /* ── PRODUCT CARD ── */
      .nc-product {
        display:flex; gap:12px;
        background:var(--nc-bg); border-radius:12px;
        padding:12px; margin-bottom:16px;
        border:1px solid var(--nc-border);
      }
      .nc-product-img {
        width:72px; height:72px; border-radius:8px;
        object-fit:cover; flex-shrink:0;
        background:#e5e7eb;
      }
      .nc-product-info { flex:1; min-width:0; }
      .nc-product-name {
        font-size:13px; font-weight:600; color:var(--nc-text);
        margin:0 0 3px; white-space:nowrap; overflow:hidden;
        text-overflow:ellipsis;
      }
      .nc-product-variant {
        font-size:11px; color:var(--nc-muted); margin:0 0 6px;
      }
      .nc-price-row { display:flex; align-items:baseline; gap:6px; }
      .nc-price {
        font-size:16px; font-weight:700; color:var(--nc-accent);
      }
      .nc-compare {
        font-size:12px; color:var(--nc-muted);
        text-decoration:line-through;
      }
      .nc-savings {
        font-size:11px; font-weight:600;
        color:var(--nc-success);
        background:#dcfce7; padding:2px 6px;
        border-radius:20px;
      }

      /* ── QTY SELECTOR ── */
      .nc-qty-section {
        display:flex; align-items:center; justify-content:space-between;
        background:var(--nc-bg); border-radius:10px;
        padding:10px 14px; margin-bottom:16px;
        border:1px solid var(--nc-border);
      }
      .nc-qty-label { font-size:13px; font-weight:500; color:var(--nc-text); }
      .nc-qty-ctrl {
        display:flex; align-items:center; gap:0;
        border:1.5px solid var(--nc-border); border-radius:8px;
        overflow:hidden;
      }
      .nc-qty-btn {
        width:36px; height:36px; border:none;
        background:#fff; font-size:20px; cursor:pointer;
        color:var(--nc-text); transition:background .12s;
        display:flex; align-items:center; justify-content:center;
        line-height:1;
      }
      .nc-qty-btn:hover { background:var(--nc-bg); }
      .nc-qty-btn:disabled { opacity:.35; cursor:default; }
      .nc-qty-val {
        width:44px; text-align:center; font-size:15px;
        font-weight:600; color:var(--nc-text);
        border-left:1px solid var(--nc-border);
        border-right:1px solid var(--nc-border);
        line-height:36px;
      }

      /* ── SECTION LABEL ── */
      .nc-section-label {
        font-size:11px; font-weight:700; color:var(--nc-muted);
        text-transform:uppercase; letter-spacing:.8px;
        margin:0 0 10px;
      }

      /* ── FORM ── */
      .nc-form { display:flex; flex-direction:column; gap:10px; }
      .nc-row { display:flex; gap:10px; }
      .nc-row .nc-field { flex:1; min-width:0; }
      .nc-field { display:flex; flex-direction:column; gap:4px; }
      .nc-field label {
        font-size:11px; font-weight:600; color:var(--nc-muted);
        text-transform:uppercase; letter-spacing:.5px;
      }
      .nc-field .nc-required { color:var(--nc-error); margin-left:2px; }
      .nc-field input, .nc-field select {
        width:100%; padding:10px 12px;
        border:1.5px solid var(--nc-border); border-radius:8px;
        font-size:14px; color:var(--nc-text); outline:none;
        transition:border-color .18s, box-shadow .18s;
        background:#fff; box-sizing:border-box;
        -webkit-appearance:none;
      }
      .nc-field input:focus, .nc-field select:focus {
        border-color:var(--nc-accent);
        box-shadow:0 0 0 3px color-mix(in srgb, var(--nc-accent) 15%, transparent);
      }
      .nc-field input.nc-err {
        border-color:var(--nc-error);
        box-shadow:0 0 0 3px rgba(220,38,38,.1);
      }
      .nc-field .nc-hint {
        font-size:11px; color:var(--nc-error); margin-top:2px;
        display:none;
      }
      .nc-field input.nc-err ~ .nc-hint { display:block; }

      /* ── DISCOUNT INPUT ── */
      .nc-discount-wrap {
        display:flex; gap:8px; align-items:stretch;
        margin-bottom:4px;
      }
      .nc-discount-wrap input { flex:1; }
      .nc-apply-btn {
        padding:0 14px; border:1.5px solid var(--nc-accent);
        border-radius:8px; background:#fff;
        color:var(--nc-accent); font-weight:600; font-size:13px;
        cursor:pointer; white-space:nowrap;
        transition:background .15s, color .15s;
      }
      .nc-apply-btn:hover { background:var(--nc-accent); color:#fff; }
      .nc-discount-status {
        font-size:12px; font-weight:500; min-height:16px;
      }
      .nc-discount-status.success { color:var(--nc-success); }
      .nc-discount-status.error   { color:var(--nc-error); }

      /* ── NOTE ── */
      .nc-note-input {
        width:100%; padding:10px 12px;
        border:1.5px solid var(--nc-border); border-radius:8px;
        font-size:13px; color:var(--nc-text); resize:none;
        outline:none; box-sizing:border-box; min-height:64px;
        font-family:inherit; transition:border-color .18s;
      }
      .nc-note-input:focus { border-color:var(--nc-accent); }

      /* ── ORDER SUMMARY ── */
      .nc-summary {
        background:var(--nc-bg); border-radius:10px;
        padding:12px 14px; margin:14px 0;
        border:1px solid var(--nc-border);
      }
      .nc-summary-row {
        display:flex; justify-content:space-between;
        font-size:13px; color:var(--nc-muted); margin-bottom:6px;
      }
      .nc-summary-row:last-child { margin-bottom:0; }
      .nc-summary-row.nc-total {
        font-size:15px; font-weight:700; color:var(--nc-text);
        border-top:1px solid var(--nc-border);
        padding-top:8px; margin-top:4px;
      }
      .nc-summary-row .nc-discount-amt { color:var(--nc-success); }

      /* ── TRUST BADGES ── */
      .nc-trust {
        display:flex; gap:8px; justify-content:center;
        margin:12px 0; flex-wrap:wrap;
      }
      .nc-trust-item {
        display:flex; align-items:center; gap:4px;
        font-size:11px; color:var(--nc-muted);
        background:var(--nc-bg); padding:5px 10px;
        border-radius:20px; border:1px solid var(--nc-border);
      }

      /* ── SUBMIT ── */
      .nc-footer { padding:0 20px 20px; flex-shrink:0; }
      .nc-submit {
        width:100%; padding:15px;
        background:var(--nc-accent);
        color:var(--nc-btnTextColor, #fff);
        border:none; border-radius:var(--nc-radius);
        font-size:16px; font-weight:700; cursor:pointer;
        letter-spacing:.2px;
        transition:transform .15s, box-shadow .15s, opacity .15s;
        box-shadow:0 4px 14px color-mix(in srgb, var(--nc-accent) 40%, transparent);
        position:relative; overflow:hidden;
      }
      .nc-submit:hover:not(:disabled) {
        transform:translateY(-2px);
        box-shadow:0 6px 20px color-mix(in srgb, var(--nc-accent) 45%, transparent);
      }
      .nc-submit:active:not(:disabled) { transform:translateY(0); }
      .nc-submit:disabled { opacity:.6; cursor:not-allowed; box-shadow:none; }
      .nc-submit .nc-spinner {
        display:none; width:18px; height:18px;
        border:2px solid rgba(255,255,255,.35);
        border-top-color:#fff; border-radius:50%;
        animation:nc-spin .65s linear infinite;
        position:absolute; left:50%; top:50%;
        transform:translate(-50%,-50%);
      }
      .nc-submit.nc-loading .nc-btn-text { opacity:0; }
      .nc-submit.nc-loading .nc-spinner  { display:block; }
      @keyframes nc-spin { to { transform:translate(-50%,-50%) rotate(360deg); } }

      /* ── SUCCESS ── */
      #nc-success {
        display:none; flex-direction:column; align-items:center;
        text-align:center; padding:32px 24px 16px;
      }
      #nc-success.nc-show { display:flex; }
      .nc-success-anim {
        width:72px; height:72px; border-radius:50%;
        background:#dcfce7; display:flex; align-items:center;
        justify-content:center; margin-bottom:16px;
        animation:nc-pop .4s cubic-bezier(.34,1.56,.64,1);
      }
      @keyframes nc-pop {
        from { transform:scale(0); opacity:0; }
        to   { transform:scale(1); opacity:1; }
      }
      .nc-success-anim svg { width:36px; height:36px; }
      #nc-success h3 {
        font-size:20px; font-weight:700; color:var(--nc-text);
        margin:0 0 8px;
      }
      #nc-success .nc-success-sub {
        font-size:14px; color:var(--nc-muted); line-height:1.55;
        margin:0 0 20px;
      }
      .nc-order-badge {
        background:var(--nc-bg); border:1px solid var(--nc-border);
        border-radius:10px; padding:10px 20px;
        font-size:13px; color:var(--nc-muted);
      }
      .nc-order-badge strong {
        font-size:16px; color:var(--nc-text); display:block;
        margin-bottom:2px;
      }

      /* ── HIDE NATIVE BUTTONS ── */
      [data-nc-hidden="true"] {
        display:none !important; visibility:hidden !important;
        pointer-events:none !important; height:0 !important;
        overflow:hidden !important; opacity:0 !important;
      }

      /* ── COD TRIGGER BUTTON ── */
      #nc-cod-btn {
        display:block !important; width:100% !important;
        border:none !important; cursor:pointer !important;
        font-weight:700 !important; text-align:center !important;
        transition:transform .12s, box-shadow .12s !important;
        position:relative !important; overflow:hidden !important;
      }
      #nc-cod-btn:hover {
        transform:translateY(-1px) !important;
      }
      #nc-cod-btn:active {
        transform:translateY(0) !important;
      }
      #nc-cod-btn .nc-ripple {
        position:absolute; border-radius:50%;
        background:rgba(255,255,255,.3);
        transform:scale(0); animation:nc-ripple .5s linear;
        pointer-events:none;
      }
      @keyframes nc-ripple {
        to { transform:scale(4); opacity:0; }
      }
    `;
    document.head.appendChild(style);
  }

  // ─────────────────────────────────────────────
  // 3. BUILD POPUP HTML
  // ─────────────────────────────────────────────
  function buildPopup() {
    if (document.getElementById('nc-overlay')) return;
    popupBuilt = true;

    const el = document.createElement('div');
    el.id = 'nc-overlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'COD Order Form');
    el.innerHTML = `
      <div id="nc-drawer">
        <div class="nc-handle"></div>

        <!-- HEADER -->
        <div class="nc-header">
          <div class="nc-title-wrap">
            <h2 id="nc-popup-title">${CONFIG.popupTitle}</h2>
            <p id="nc-popup-subtitle">${CONFIG.popupSubtitle}</p>
          </div>
          <button class="nc-close" id="nc-close-btn" aria-label="Close">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>

        <!-- SCROLLABLE BODY -->
        <div class="nc-body" id="nc-form-wrap">

          <!-- PRODUCT CARD -->
          <div class="nc-product" id="nc-product-card">
            <img class="nc-product-img" id="nc-prod-img" src="" alt="Product" />
            <div class="nc-product-info">
              <p class="nc-product-name" id="nc-prod-name">Loading…</p>
              <p class="nc-product-variant" id="nc-prod-variant"></p>
              <div class="nc-price-row">
                <span class="nc-price" id="nc-prod-price"></span>
                <span class="nc-compare" id="nc-prod-compare" style="display:none"></span>
                <span class="nc-savings" id="nc-prod-savings" style="display:none"></span>
              </div>
            </div>
          </div>

          <!-- QUANTITY -->
          <div class="nc-qty-section" id="nc-qty-section">
            <span class="nc-qty-label">Quantity</span>
            <div class="nc-qty-ctrl">
              <button class="nc-qty-btn" id="nc-qty-minus" aria-label="Decrease">
                <svg width="14" height="2" viewBox="0 0 14 2" fill="none">
                  <path d="M1 1h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
              </button>
              <span class="nc-qty-val" id="nc-qty-val">1</span>
              <button class="nc-qty-btn" id="nc-qty-plus" aria-label="Increase">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- CONTACT INFO -->
          <p class="nc-section-label">Contact Information</p>
          <div class="nc-form" id="nc-contact-form">
            <div class="nc-field">
              <label>Full Name <span class="nc-required">*</span></label>
              <input type="text" id="nc-name" placeholder="Rahul Sharma"
                autocomplete="name" inputmode="text" />
              <span class="nc-hint">Please enter your full name</span>
            </div>
            <div class="nc-field">
              <label>Phone Number <span class="nc-required">*</span></label>
              <input type="tel" id="nc-phone" placeholder="9876543210"
                autocomplete="tel" inputmode="numeric" maxlength="15" />
              <span class="nc-hint" id="nc-phone-hint">Enter valid phone number</span>
            </div>
          </div>

          <!-- SHIPPING ADDRESS -->
          <p class="nc-section-label" style="margin-top:16px">Shipping Address</p>
          <div class="nc-form" id="nc-address-form">
            <div class="nc-field">
              <label>Address <span class="nc-required">*</span></label>
              <input type="text" id="nc-address1" placeholder="House No, Street, Area"
                autocomplete="street-address" />
              <span class="nc-hint">Please enter your address</span>
            </div>
            <div class="nc-field">
              <label>Landmark <span style="color:var(--nc-muted);font-size:10px">(optional)</span></label>
              <input type="text" id="nc-address2" placeholder="Near temple, metro etc" />
            </div>
            <div class="nc-row">
              <div class="nc-field">
                <label>City <span class="nc-required">*</span></label>
                <input type="text" id="nc-city" placeholder="Mumbai"
                  autocomplete="address-level2" />
                <span class="nc-hint">Required</span>
              </div>
              <div class="nc-field">
                <label>PIN Code <span class="nc-required">*</span></label>
                <input type="text" id="nc-zip" placeholder="400001"
                  inputmode="numeric" maxlength="10" autocomplete="postal-code" />
                <span class="nc-hint">Enter valid PIN</span>
              </div>
            </div>
            <div class="nc-field">
              <label>State</label>
              <input type="text" id="nc-province" placeholder="Maharashtra"
                autocomplete="address-level1" />
            </div>
          </div>

          <!-- DISCOUNT CODE -->
          <div id="nc-discount-section" style="margin-top:16px">
            <p class="nc-section-label">Discount Code</p>
            <div class="nc-discount-wrap">
              <input type="text" id="nc-discount-input"
                placeholder="Enter coupon code" style="text-transform:uppercase" />
              <button class="nc-apply-btn" id="nc-apply-discount">Apply</button>
            </div>
            <div class="nc-discount-status" id="nc-discount-status"></div>
          </div>

          <!-- NOTE TO SELLER -->
          <div id="nc-note-section" style="margin-top:16px">
            <p class="nc-section-label">Order Note <span style="color:var(--nc-muted);font-size:10px">(optional)</span></p>
            <textarea class="nc-note-input" id="nc-note"
              placeholder="Special instructions for your order…"></textarea>
          </div>

          <!-- ORDER SUMMARY -->
          <div class="nc-summary" id="nc-order-summary">
            <div class="nc-summary-row">
              <span>Subtotal (<span id="nc-sum-qty">1</span> item)</span>
              <span id="nc-sum-subtotal">₹0.00</span>
            </div>
            <div class="nc-summary-row" id="nc-sum-discount-row" style="display:none">
              <span>Discount</span>
              <span class="nc-discount-amt" id="nc-sum-discount">-₹0.00</span>
            </div>
            <div class="nc-summary-row">
              <span>Delivery</span>
              <span style="color:var(--nc-success);font-weight:600">FREE</span>
            </div>
            <div class="nc-summary-row">
              <span>Payment</span>
              <span style="font-weight:600">Cash on Delivery</span>
            </div>
            <div class="nc-summary-row nc-total">
              <span>Total</span>
              <span id="nc-sum-total">₹0.00</span>
            </div>
          </div>

          <!-- TRUST BADGES -->
          <div class="nc-trust" id="nc-trust-badges">
            <div class="nc-trust-item">🔒 Secure Order</div>
            <div class="nc-trust-item">🚚 Free Delivery</div>
            <div class="nc-trust-item">✅ COD Available</div>
            <div class="nc-trust-item">↩️ Easy Returns</div>
          </div>

        </div><!-- /.nc-body -->

        <!-- SUCCESS STATE (hidden initially) -->
        <div id="nc-success">
          <div class="nc-success-anim">
            <svg viewBox="0 0 36 36" fill="none">
              <path d="M7 18l8 8L29 10" stroke="#16a34a" stroke-width="3"
                stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
          <h3>Order Confirmed! 🎉</h3>
          <p class="nc-success-sub" id="nc-success-msg">
            Your COD order has been placed.<br/>We'll call you to confirm shortly.
          </p>
          <div class="nc-order-badge" id="nc-order-badge">
            <strong id="nc-order-num">—</strong>
            Order Number
          </div>
        </div>

        <!-- FOOTER (submit btn) -->
        <div class="nc-footer" id="nc-footer">
          <button class="nc-submit" id="nc-submit-btn">
            <span class="nc-btn-text">✅ Place COD Order</span>
            <span class="nc-spinner"></span>
          </button>
        </div>

      </div><!-- /#nc-drawer -->
    `;

    document.body.appendChild(el);
    applyTheme();
  }

  function applyTheme() {
    const root = document.documentElement;
    root.style.setProperty('--nc-accent', CONFIG.btnColor);
    root.style.setProperty('--nc-btnTextColor', CONFIG.btnTextColor);
    root.style.setProperty('--nc-radius', CONFIG.btnBorderRadius + 'px');

    const submitBtn = document.getElementById('nc-submit-btn');
    if (submitBtn) {
      submitBtn.style.background = CONFIG.btnColor;
      submitBtn.style.color = CONFIG.btnTextColor;
      submitBtn.style.borderRadius = CONFIG.btnBorderRadius + 'px';
    }
  }

  // ─────────────────────────────────────────────
  // 4. POPULATE POPUP WITH PRODUCT DATA
  // ─────────────────────────────────────────────
  let appliedDiscount = null; // { code, amount, type }

  function populateProduct(product, variantId) {
    const variant = product.variants.find(v => String(v.id) === String(variantId))
      || product.variants[0];
    currentVariantId = variant.id;

    const price   = parseFloat(variant.price);
    const compare = variant.compare_at_price ? parseFloat(variant.compare_at_price) : null;

    document.getElementById('nc-prod-name').textContent    = product.title;
    document.getElementById('nc-prod-price').textContent   = formatMoney(price * 100);

    // Variant label
    const variantLabel = variant.title !== 'Default Title' ? variant.title : '';
    const vp = document.getElementById('nc-prod-variant');
    vp.textContent = variantLabel;
    vp.style.display = variantLabel ? 'block' : 'none';

    // Image
    const img = document.getElementById('nc-prod-img');
    const featImg = variant.featured_image?.src
      || product.images?.[0]?.src
      || product.featured_image
      || '';
    img.src = featImg ? featImg.split('?')[0] + '?width=144' : '';
    img.style.display = CONFIG.showProductImage && featImg ? 'block' : 'none';

    // Compare price + savings
    const compareEl = document.getElementById('nc-prod-compare');
    const savingsEl = document.getElementById('nc-prod-savings');
    if (compare && compare > price && CONFIG.showSavings) {
      compareEl.textContent = formatMoney(compare * 100);
      compareEl.style.display = 'inline';
      const saved = ((compare - price) / compare * 100).toFixed(0);
      savingsEl.textContent = `${saved}% OFF`;
      savingsEl.style.display = 'inline';
    } else {
      compareEl.style.display = 'none';
      savingsEl.style.display = 'none';
    }

    // Qty selector
    document.getElementById('nc-qty-section').style.display
      = CONFIG.showQuantitySelector ? 'flex' : 'none';

    // Trust badges
    document.getElementById('nc-trust-badges').style.display
      = CONFIG.showTrustBadges ? 'flex' : 'none';

    updateSummary(price);
  }

  function updateSummary(basePrice) {
    const subtotal = basePrice * quantity;
    let discount = 0;

    if (appliedDiscount) {
      if (appliedDiscount.type === 'percentage') {
        discount = subtotal * (appliedDiscount.amount / 100);
      } else {
        discount = appliedDiscount.amount;
      }
      discount = Math.min(discount, subtotal);
    }

    const total = subtotal - discount;

    document.getElementById('nc-sum-qty').textContent     = quantity;
    document.getElementById('nc-sum-subtotal').textContent = formatMoney(subtotal * 100);
    document.getElementById('nc-sum-total').textContent    = formatMoney(total * 100);

    const discRow = document.getElementById('nc-sum-discount-row');
    if (discount > 0) {
      discRow.style.display = 'flex';
      document.getElementById('nc-sum-discount').textContent = '-' + formatMoney(discount * 100);
    } else {
      discRow.style.display = 'none';
    }
  }

  // ─────────────────────────────────────────────
  // 5. OPEN / CLOSE
  // ─────────────────────────────────────────────
  function openPopup(product, variantId) {
    currentProduct = product;
    quantity = 1;
    appliedDiscount = null;

    document.getElementById('nc-qty-val').textContent    = 1;
    document.getElementById('nc-qty-minus').disabled     = true;
    document.getElementById('nc-success').classList.remove('nc-show');
    document.getElementById('nc-form-wrap').style.display = 'block';
    document.getElementById('nc-footer').style.display   = 'block';

    // Reset form
    ['nc-name','nc-phone','nc-address1','nc-address2',
     'nc-city','nc-zip','nc-province','nc-note'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.value = ''; el.classList.remove('nc-err'); }
    });
    document.getElementById('nc-discount-input').value  = '';
    document.getElementById('nc-discount-status').textContent = '';
    document.getElementById('nc-discount-status').className   = 'nc-discount-status';
    document.getElementById('nc-sum-discount-row').style.display = 'none';

    const btn = document.getElementById('nc-submit-btn');
    btn.disabled = false;
    btn.classList.remove('nc-loading');
    btn.querySelector('.nc-btn-text').textContent = '✅ Place COD Order';

    populateProduct(product, variantId);

    document.getElementById('nc-overlay').classList.add('nc-active');
    document.body.style.overflow = 'hidden';

    // Focus first field
    setTimeout(() => document.getElementById('nc-name')?.focus(), 350);
  }

  function closePopup() {
    document.getElementById('nc-overlay').classList.remove('nc-active');
    document.body.style.overflow = '';
  }

  // ─────────────────────────────────────────────
  // 6. VALIDATION
  // ─────────────────────────────────────────────
  function setErr(id, msg) {
    const el = document.getElementById(id);
    if (!el) return false;
    el.classList.add('nc-err');
    const hint = document.getElementById(id + '-hint') || el.nextElementSibling;
    if (hint && hint.classList.contains('nc-hint') && msg) hint.textContent = msg;
    return true;
  }
  function clrErr(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('nc-err');
  }

  function validatePhone(phone) {
    if (!CONFIG.phoneValidation) return true;
    const clean = phone.replace(/[\s\-\+\(\)]/g, '');
    return clean.length >= 7 && clean.length <= 15 && /^\d+$/.test(clean);
  }

  function validateForm() {
    let valid = true;

    const name = document.getElementById('nc-name')?.value.trim();
    if (!name) { setErr('nc-name', 'Please enter your full name'); valid = false; }
    else clrErr('nc-name');

    const phone = document.getElementById('nc-phone')?.value.trim();
    if (!phone) { setErr('nc-phone', 'Phone number is required'); valid = false; }
    else if (!validatePhone(phone)) { setErr('nc-phone', 'Enter a valid phone number'); valid = false; }
    else clrErr('nc-phone');

    if (CONFIG.requireAddress) {
      const addr = document.getElementById('nc-address1')?.value.trim();
      if (!addr) { setErr('nc-address1', 'Address is required'); valid = false; }
      else clrErr('nc-address1');

      const city = document.getElementById('nc-city')?.value.trim();
      if (!city) { setErr('nc-city', 'City is required'); valid = false; }
      else clrErr('nc-city');

      const zip = document.getElementById('nc-zip')?.value.trim();
      if (!zip) { setErr('nc-zip', 'PIN code is required'); valid = false; }
      else clrErr('nc-zip');
    }

    return valid;
  }

  // ─────────────────────────────────────────────
  // 7. SUBMIT ORDER
  // ─────────────────────────────────────────────
  async function submitOrder() {
    if (!validateForm()) {
      // Scroll to first error
      const firstErr = document.querySelector('.nc-err');
      firstErr?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const btn = document.getElementById('nc-submit-btn');
    btn.disabled = true;
    btn.classList.add('nc-loading');

    const nameParts = document.getElementById('nc-name').value.trim().split(/\s+/);
    const payload = {
      shop:      CONFIG.shop,
      variantId: currentVariantId,
      quantity,
      discountCode: appliedDiscount?.code || document.getElementById('nc-discount-input').value.trim() || undefined,
      noteToSeller: document.getElementById('nc-note').value.trim() || CONFIG.noteToSeller || undefined,
      customer: {
        firstName: nameParts[0] || 'Customer',
        lastName:  nameParts.slice(1).join(' ') || '.',
        phone:     document.getElementById('nc-phone').value.trim(),
        address1:  document.getElementById('nc-address1').value.trim(),
        address2:  document.getElementById('nc-address2').value.trim(),
        city:      document.getElementById('nc-city').value.trim(),
        zip:       document.getElementById('nc-zip').value.trim(),
        province:  document.getElementById('nc-province').value.trim(),
        country:   CONFIG.country,
      },
    };

    try {
      const ctrl = new AbortController();
      const tid  = setTimeout(() => ctrl.abort(), 12000);

      const resp = await fetch(`${CONFIG.host}/api/orders/cod`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
        body:    JSON.stringify(payload),
        signal:  ctrl.signal,
      });
      clearTimeout(tid);

      const data = await resp.json();

      if (data.success) {
        // Show success
        document.getElementById('nc-form-wrap').style.display = 'none';
        document.getElementById('nc-footer').style.display    = 'none';
        document.getElementById('nc-order-num').textContent   = '#' + data.orderNumber;
        document.getElementById('nc-success-msg').innerHTML   =
          CONFIG.thankYouMessage.replace('{phone}', payload.customer.phone)
            .replace('{order}', '#' + data.orderNumber)
          + `<br/><br/>We'll call <strong>${payload.customer.phone}</strong> shortly.`;
        document.getElementById('nc-success').classList.add('nc-show');

        if (CONFIG.autoCloseDelay > 0) {
          setTimeout(closePopup, CONFIG.autoCloseDelay);
        }
      } else {
        const msg = data.error || 'Order failed. Please try again.';
        showSubmitError(msg);
        btn.disabled = false;
        btn.classList.remove('nc-loading');
      }
    } catch (e) {
      const msg = e.name === 'AbortError'
        ? 'Request timed out. Please check your connection and try again.'
        : 'Network error. Please try again.';
      showSubmitError(msg);
      btn.disabled = false;
      btn.classList.remove('nc-loading');
    }
  }

  function showSubmitError(msg) {
    // Remove existing error
    document.getElementById('nc-submit-error')?.remove();
    const div = document.createElement('div');
    div.id = 'nc-submit-error';
    div.style.cssText = 'color:#dc2626;font-size:13px;text-align:center;margin-top:8px;padding:8px 12px;background:#fef2f2;border-radius:8px;';
    div.textContent = '⚠️ ' + msg;
    document.getElementById('nc-footer').appendChild(div);
    setTimeout(() => div.remove(), 5000);
  }

  // ─────────────────────────────────────────────
  // 8. DISCOUNT CODE
  // ─────────────────────────────────────────────
  async function applyDiscountCode() {
    const code = document.getElementById('nc-discount-input').value.trim().toUpperCase();
    const statusEl = document.getElementById('nc-discount-status');
    if (!code) return;

    statusEl.textContent = '⏳ Checking…';
    statusEl.className   = 'nc-discount-status';

    try {
      const resp = await fetch(`${CONFIG.host}/api/discount/validate`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
        body:    JSON.stringify({ shop: CONFIG.shop, code }),
        signal:  AbortSignal.timeout(5000),
      });
      const data = await resp.json();

      if (data.valid) {
        appliedDiscount = { code, amount: data.amount, type: data.type };
        statusEl.textContent = `✅ "${code}" applied! You save ${data.type === 'percentage' ? data.amount + '%' : formatMoney(data.amount * 100)}`;
        statusEl.className   = 'nc-discount-status success';
        const price = parseFloat(currentProduct.variants.find(v => String(v.id) === String(currentVariantId))?.price || 0);
        updateSummary(price);
      } else {
        appliedDiscount = null;
        statusEl.textContent = '❌ ' + (data.error || 'Invalid discount code');
        statusEl.className   = 'nc-discount-status error';
      }
    } catch {
      appliedDiscount = null;
      statusEl.textContent = 'Could not verify code. You can still place order.';
      statusEl.className   = 'nc-discount-status';
    }
  }

  // ─────────────────────────────────────────────
  // 9. BIND EVENTS
  // ─────────────────────────────────────────────
  function bindEvents() {
    // Close
    document.getElementById('nc-close-btn')
      .addEventListener('click', closePopup);
    document.getElementById('nc-overlay')
      .addEventListener('click', e => { if (e.target.id === 'nc-overlay') closePopup(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closePopup();
    });

    // Quantity
    document.getElementById('nc-qty-plus').addEventListener('click', () => {
      quantity++;
      document.getElementById('nc-qty-val').textContent = quantity;
      document.getElementById('nc-qty-minus').disabled = quantity <= 1;
      const price = parseFloat(currentProduct?.variants.find(v => String(v.id) === String(currentVariantId))?.price || 0);
      updateSummary(price);
    });
    document.getElementById('nc-qty-minus').addEventListener('click', () => {
      if (quantity > 1) {
        quantity--;
        document.getElementById('nc-qty-val').textContent = quantity;
        document.getElementById('nc-qty-minus').disabled = quantity <= 1;
        const price = parseFloat(currentProduct?.variants.find(v => String(v.id) === String(currentVariantId))?.price || 0);
        updateSummary(price);
      }
    });

    // Submit
    document.getElementById('nc-submit-btn')
      .addEventListener('click', submitOrder);

    // Discount
    document.getElementById('nc-apply-discount')
      .addEventListener('click', applyDiscountCode);
    document.getElementById('nc-discount-input')
      .addEventListener('keydown', e => { if (e.key === 'Enter') applyDiscountCode(); });

    // Clear errors on input
    document.querySelectorAll('#nc-overlay input, #nc-overlay textarea')
      .forEach(inp => inp.addEventListener('input', () => inp.classList.remove('nc-err')));

    // Swipe to close (mobile)
    let touchStartY = 0;
    const drawer = document.getElementById('nc-drawer');
    drawer.addEventListener('touchstart', e => { touchStartY = e.touches[0].clientY; }, { passive: true });
    drawer.addEventListener('touchend', e => {
      const delta = e.changedTouches[0].clientY - touchStartY;
      if (delta > 80) closePopup();
    }, { passive: true });
  }

  // ─────────────────────────────────────────────
  // 10. HIDE NATIVE SHOPIFY BUTTONS
  // ─────────────────────────────────────────────
  const NATIVE_SELECTORS = [
    '[name="add"]', 'button[name="add"]',
    '.product-form__submit', '.product-form__cart-submit',
    '#AddToCart', '#AddToCartForm .btn', '.btn.add-to-cart',
    '.shopify-payment-button', '.shopify-payment-button__button',
    '.shopify-payment-button__button--unbranded',
    '[data-shopify="payment-button"]', '.product-form__payment-button',
    '.dynamic-checkout__content', '#dynamic-checkout-cart',
    'div[data-shopify="payment-button"]', '.dynamic-checkout',
  ];

  function hideNativeButtons() {
    if (!CONFIG.hideNativeButtons) return;
    NATIVE_SELECTORS.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        if (el.id === 'nc-cod-btn') return;
        el.setAttribute('data-nc-hidden', 'true');
        el.style.setProperty('display',         'none',   'important');
        el.style.setProperty('visibility',      'hidden', 'important');
        el.style.setProperty('pointer-events',  'none',   'important');
        el.style.setProperty('height',          '0',      'important');
        el.style.setProperty('overflow',        'hidden', 'important');
        el.style.setProperty('opacity',         '0',      'important');
      });
    });
  }

  // ─────────────────────────────────────────────
  // 11. INJECT COD BUTTON ON PRODUCT PAGE
  // ─────────────────────────────────────────────
  function getBtnSizeStyles() {
    const sizes = {
      small:  'padding:10px 16px !important; font-size:14px !important;',
      medium: 'padding:13px !important;      font-size:15px !important;',
      large:  'padding:16px !important;      font-size:16px !important;',
    };
    return sizes[CONFIG.btnSize] || sizes.large;
  }

  function injectCODButton() {
    if (!isProductPage()) return;
    if (document.getElementById('nc-cod-btn')) return;

    hideNativeButtons();
    // Retry hiding for lazy themes
    [300, 800, 1500, 3000].forEach(d => setTimeout(hideNativeButtons, d));

const anchor = document.querySelector('[name="add"]')
  || document.querySelector('.product-form__submit')
  || document.querySelector('#AddToCart')
  || document.querySelector('.btn-product-form')
  || document.querySelector('button[type="submit"]');

if (!anchor) {
  console.warn('[NaaptolCOD] ❌ No anchor button found');
  return;
}

console.log('[NaaptolCOD] ✅ Anchor found:', anchor.className);

    const btn      = document.createElement('button');
    btn.id         = 'nc-cod-btn';
    btn.type       = 'button';
    btn.innerHTML  = CONFIG.btnText;
    btn.style.cssText = `
      background:${CONFIG.btnColor} !important;
      color:${CONFIG.btnTextColor} !important;
      border-radius:${CONFIG.btnBorderRadius}px !important;
      ${getBtnSizeStyles()}
      width:100% !important; display:block !important;
      border:none !important; cursor:pointer !important;
      font-weight:700 !important; margin-top:10px !important;
      box-sizing:border-box !important; text-align:center !important;
      letter-spacing:.2px !important;
      box-shadow:0 4px 14px color-mix(in srgb, ${CONFIG.btnColor} 35%, transparent) !important;
      transition:transform .12s, box-shadow .12s !important;
    `;

    // Ripple effect on click
    btn.addEventListener('click', function(e) {
      const ripple = document.createElement('span');
      const rect   = this.getBoundingClientRect();
      const size   = Math.max(rect.width, rect.height);
      ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX-rect.left-size/2}px;top:${e.clientY-rect.top-size/2}px`;
      ripple.className = 'nc-ripple';
      this.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    });

    anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    log('COD button injected ✓');

    btn.addEventListener('click', handleCODClick);

    // MutationObserver to keep native buttons hidden
    const obs = new MutationObserver(hideNativeButtons);
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), 20000);
  }

  async function handleCODClick() {
    if (!popupBuilt) {
      buildPopup();
      bindEvents();
    }

    const handle    = getProductHandle();
    const variantEl = document.querySelector('[name="id"]')
      || document.querySelector('select[name="id"]')
      || document.querySelector('.product-form__input--dropdown select');
    const variantId = variantEl?.value;

    try {
      const resp    = await fetch(`/products/${handle}.js`);
      const product = await resp.json();
      openPopup(product, variantId || product.variants[0].id);
    } catch (e) {
      log('Product fetch failed:', e);
      alert('Could not load product. Please try again.');
    }
  }

  // ─────────────────────────────────────────────
  // 12. INIT
  // ─────────────────────────────────────────────
  async function init() {
    log('Initializing for', CONFIG.shop);

    // Load settings first (with fallback)
    await loadSettings();

    if (!CONFIG.enabled) {
      log('App disabled by admin — skipping injection');
      return;
    }

    injectCSS();

    // Pre-build popup for faster first open
    buildPopup();
    bindEvents();

    // Inject button
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectCODButton);
    } else {
      requestAnimationFrame(injectCODButton);
    }
  }

  init();
})();
