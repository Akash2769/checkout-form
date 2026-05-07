const dotenv = require('dotenv');
dotenv.config();

const express        = require('express');
const cors           = require('cors');
const session        = require('express-session'); // ✅ FIXED: use express-session not cookie-session
const path           = require('path');
const fs             = require('fs');

const shopifyRoutes  = require('./routes/shopify');
const ordersRoutes   = require('./routes/orders');
const settingsRoutes = require('./routes/settings');
const discountRoutes = require('./routes/discount');

const app = express();

// ── 1. Trust Cloudflare proxy (REQUIRED for secure cookies to work)
app.set('trust proxy', 1);

// ── 2. Bypass ngrok/cloudflare warning headers
app.use((req, res, next) => {
  res.setHeader('ngrok-skip-browser-warning', '1');
  res.setHeader('bypass-tunnel-reminder', '1');
  next();
});

// ── 3. CORS
const allowedOrigins = [
  /\.myshopify\.com$/,
  /\.shopify\.com$/,
  /\.ngrok-free\.app$/,
  /\.trycloudflare\.com$/,
  /\.udly\.in$/,
  /localhost/,
];
app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    if (allowedOrigins.some(r => r.test(origin))) return cb(null, true);
    cb(new Error('CORS blocked: ' + origin));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning'],
  credentials: true,
}));
app.options('*', cors());

// ── 4. Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── 5. Session (FIXED: express-session with correct options)
app.use(session({
  secret: process.env.SESSION_SECRET || 'naaptol-super-secret-key-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: true,       // Required for HTTPS (Cloudflare tunnel)
    sameSite: 'none',   // Required for cross-domain Shopify OAuth
    maxAge: 10 * 60 * 1000, // 10 minutes
  },
}));

// ── 6. Serve embed.js with HOST injected (FIXED: try/catch prevents silent crash)
app.get('/embed.js', (req, res) => {
  try {
    const filePath = path.join(__dirname, '../frontend/embed.js');
    if (!fs.existsSync(filePath)) {
      console.error('❌ embed.js not found at:', filePath);
      return res.status(404).send('// embed.js not found');
    }
    const raw  = fs.readFileSync(filePath, 'utf8');
    const host = (process.env.HOST || '').trim().replace(/\/$/, '');
    const out  = `window.__NAAPTOL_HOST__ = "${host}";\n` + raw;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache'); // No cache during development
    console.log(`📦 embed.js served with HOST: ${host}`);
    res.send(out);
  } catch (err) {
    console.error('❌ embed.js serve error:', err.message);
    res.status(500).send('// Error loading embed.js: ' + err.message);
  }
});

// ── 7. Root / install page
app.get('/', (req, res) => {
  const { shop, installed } = req.query;
  const adminFile = path.join(__dirname, '../admin-ui/index.html');

  if (fs.existsSync(adminFile)) {
    return res.sendFile(adminFile);
  }

  // Fallback if admin-ui/index.html missing
  res.send(`<!DOCTYPE html><html><body style="font-family:sans-serif;text-align:center;padding:60px">
    <h1>🛒 NaaptolCOD</h1>
    <p style="color:#e65c00;font-weight:bold;">Server running ✅</p>
    <p>HOST: ${process.env.HOST}</p>
    <p style="color:red;">⚠️ admin-ui/index.html not found</p>
  </body></html>`);
});

// ── 8. Serve admin panel
app.use('/admin', express.static(path.join(__dirname, '../admin-ui')));

// ── 9. API Routes
app.use('/auth',         shopifyRoutes);
app.use('/api/orders',   ordersRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/discount', discountRoutes);

// ── 10. 404 handler
app.use((req, res) => {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
});

// ── 11. Error handler
app.use((err, req, res, next) => {
  console.error('💥', err.message);
  res.status(500).json({ error: err.message });
});

// ── 12. Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀 NaaptolCOD server: http://localhost:${PORT}`);
  console.log(`🌍 Public URL: ${process.env.HOST}`);
  console.log(`📦 embed.js:   ${process.env.HOST}/embed.js\n`);
});

process.on('uncaughtException',  e => console.error('Uncaught:', e));
process.on('unhandledRejection', e => console.error('Rejection:', e));