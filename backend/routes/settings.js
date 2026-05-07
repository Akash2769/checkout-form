const express = require('express');
const router  = express.Router();
const fs      = require('fs');
const path    = require('path');

const SETTINGS_FILE = path.join(__dirname, '../settings.json');

function loadAllSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch (e) { console.error('Settings read error:', e.message); }
  return {};
}
function saveAllSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2));
}

function defaults() {
  return {
    enabled:              true,
    btnText:              '⚡ Buy Now — Cash on Delivery',
    btnColor:             '#e65c00',
    btnTextColor:         '#ffffff',
    btnBorderRadius:      '8',
    btnSize:              'large',
    popupTitle:           'Complete Your Order',
    popupSubtitle:        'Pay when you receive. No card needed.',
    showProductImage:     true,
    showQuantitySelector: true,
    requirePhone:         true,
    requireAddress:       true,
    phoneValidation:      true,
    showTrustBadges:      true,
    showSavings:          true,
    thankYouMessage:      'Your order is confirmed! Our team will call you shortly.',
    autoCloseDelay:       6000,
    hideNativeButtons:    true,
    hideDynamicCheckout:  true,
    noteToSeller:         '',
    country:              'IN',
  };
}

// GET /api/settings?shop=...
router.get('/', (req, res) => {
  const { shop } = req.query;
  if (!shop) return res.status(400).json({ error: 'Missing shop' });
  const all  = loadAllSettings();
  const data = { ...defaults(), ...(all[shop] || {}) };
  res.json(data);
});

// POST /api/settings
router.post('/', (req, res) => {
  const { shop, ...incoming } = req.body;
  if (!shop) return res.status(400).json({ error: 'Missing shop' });
  const all     = loadAllSettings();
  all[shop]     = { ...defaults(), ...(all[shop] || {}), ...incoming };
  saveAllSettings(all);
  console.log(`⚙️  Settings saved for ${shop}`);
  res.json({ success: true, settings: all[shop] });
});

module.exports = router;
