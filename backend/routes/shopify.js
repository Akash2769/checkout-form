const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const axios   = require('axios');
const fs      = require('fs');
const path    = require('path');

// ── File-based token store (survives restarts)
const TOKEN_FILE = path.join(__dirname, '../tokens.json');

function loadTokens() {
  try {
    if (fs.existsSync(TOKEN_FILE)) return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
  } catch (e) { console.error('Token read error:', e.message); }
  return {};
}
function saveToken(shop, token) {
  const t = loadTokens();
  t[shop] = token;
  fs.writeFileSync(TOKEN_FILE, JSON.stringify(t, null, 2));
  console.log(`💾 Token saved for ${shop}`);
}

const tokenStore = loadTokens();
console.log('📂 Loaded tokens for:', Object.keys(tokenStore));

// ── STEP 1: Start OAuth
router.get('/', (req, res) => {
  const shop = req.query.shop;
  if (!shop) return res.status(400).send('Missing shop');
  const state = crypto.randomBytes(16).toString('hex');
  req.session.state = state;
  const redirectUri = `${process.env.HOST}/auth/callback`;
  const url = `https://${shop}/admin/oauth/authorize?client_id=${process.env.SHOPIFY_API_KEY}&scope=${process.env.SCOPES}&state=${state}&redirect_uri=${encodeURIComponent(redirectUri)}`;
  res.redirect(url);
});

// ── STEP 2: OAuth callback
router.get('/callback', async (req, res) => {
  const { shop, hmac, code, state } = req.query;
  if (state !== req.session.state) return res.status(403).send('State mismatch');

  // Validate HMAC
  const map = { ...req.query };
  delete map.hmac;
  const message = Object.keys(map).sort().map(k => `${k}=${map[k]}`).join('&');
  const digest  = crypto.createHmac('sha256', process.env.SHOPIFY_API_SECRET).update(message).digest('hex');
  if (digest !== hmac) return res.status(403).send('HMAC invalid');

  try {
    const tokenRes = await axios.post(`https://${shop}/admin/oauth/access_token`, {
      client_id: process.env.SHOPIFY_API_KEY,
      client_secret: process.env.SHOPIFY_API_SECRET,
      code,
    });
    const accessToken = tokenRes.data.access_token;
    tokenStore[shop] = accessToken;
    saveToken(shop, accessToken);
    await injectScriptTag(shop, accessToken);
    res.redirect(`/?shop=${shop}&installed=true`);
  } catch (err) {
    console.error('Token exchange failed:', err.response?.data || err.message);
    res.status(500).send('OAuth failed: ' + JSON.stringify(err.response?.data));
  }
});

// ── Inject ScriptTag
async function injectScriptTag(shop, token) {
  const scriptUrl = `${process.env.HOST}/embed.js`;
  try {
    const existing = await axios.get(`https://${shop}/admin/api/2024-01/script_tags.json`, {
      headers: { 'X-Shopify-Access-Token': token },
    });
    // Remove old tags from this app
    for (const tag of existing.data.script_tags) {
      if (tag.src.includes(process.env.HOST?.replace('https://', '') || '') ||
          tag.src.includes('embed.js')) {
        await axios.delete(`https://${shop}/admin/api/2024-01/script_tags/${tag.id}.json`, {
          headers: { 'X-Shopify-Access-Token': token },
        });
        console.log('🗑️  Removed old script tag:', tag.src);
      }
    }
    // Inject fresh
    const resp = await axios.post(`https://${shop}/admin/api/2024-01/script_tags.json`,
      { script_tag: { event: 'onload', src: scriptUrl } },
      { headers: { 'X-Shopify-Access-Token': token, 'Content-Type': 'application/json' } }
    );
    console.log('✅ Script tag injected ID:', resp.data.script_tag.id);
  } catch (err) {
    console.error('ScriptTag error:', err.response?.data || err.message);
  }
}

// ── Debug routes
router.get('/reset-scripts', async (req, res) => {
  const { shop } = req.query;
  const token = tokenStore[shop];
  if (!token) return res.json({ error: 'Not authenticated' });
  try {
    const r = await axios.get(`https://${shop}/admin/api/2024-01/script_tags.json`, {
      headers: { 'X-Shopify-Access-Token': token },
    });
    for (const tag of r.data.script_tags) {
      await axios.delete(`https://${shop}/admin/api/2024-01/script_tags/${tag.id}.json`, {
        headers: { 'X-Shopify-Access-Token': token },
      });
    }
    await injectScriptTag(shop, token);
    res.json({ success: true, newUrl: `${process.env.HOST}/embed.js` });
  } catch (e) { res.json({ error: e.message }); }
});

router.get('/status', (req, res) => {
  res.json({ shops: Object.keys(tokenStore), host: process.env.HOST });
});

module.exports = router;
module.exports.tokenStore = tokenStore;
