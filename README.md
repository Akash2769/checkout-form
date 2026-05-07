# NaaptolCOD — Shopify COD Checkout App
> Full-featured COD popup matching Releasit functionality

## Features
- ⚡ Fast bottom-sheet popup with slide-up animation
- 🎨 Fully customizable button & popup via admin panel
- 📦 Quantity selector with live order summary
- 💰 Discount code validation via Shopify Price Rules API
- 🚚 Trust badges (Secure, Free Delivery, COD, Easy Returns)
- 📱 Mobile-first design with swipe-to-close
- 🔒 Phone number validation
- 📝 Note to seller field
- 💾 Settings persisted to JSON file (use DB in production)
- 🔄 Auto-retry order creation if customer phone conflict
- ✅ Success screen with order number

## Setup

### 1. Clone & install
```bash
cd backend
npm install
```

### 2. Configure `.env`
```bash
cp .env.example .env
# Fill in your Shopify API credentials and HOST URL
```

### 3. Start tunnel (Cloudflare recommended — free, no auth wall)
```bash
npx cloudflared tunnel --url http://localhost:3000
# Copy the https://xxx.trycloudflare.com URL into HOST in .env
```

### 4. Start server
```bash
npm run dev
```

### 5. Install on Shopify store
Visit: `https://YOUR_HOST/auth?shop=yourstore.myshopify.com`

### 6. Open Admin Panel
Visit: `https://YOUR_HOST/admin?shop=yourstore.myshopify.com`

## File Structure
```
naaptol-cod/
├── frontend/
│   └── embed.js          ← Injected into storefront via ScriptTag
├── backend/
│   ├── server.js
│   ├── .env.example
│   ├── routes/
│   │   ├── shopify.js    ← OAuth flow + ScriptTag injection
│   │   ├── orders.js     ← COD order creation
│   │   ├── settings.js   ← Admin settings API
│   │   └── discount.js   ← Discount code validation
│   └── tokens.json       ← Auto-created (gitignore this!)
└── admin-ui/
    └── index.html        ← Admin panel
```

## Releasit Feature Parity
| Feature | Status |
|---------|--------|
| COD button injection | ✅ |
| Hide native Shopify buttons | ✅ |
| Product image in popup | ✅ |
| Quantity selector | ✅ |
| Order summary with total | ✅ |
| Discount code support | ✅ |
| Trust badges | ✅ |
| Savings / compare-at price | ✅ |
| Note to seller | ✅ |
| Phone validation | ✅ |
| Swipe to close (mobile) | ✅ |
| Success screen + order # | ✅ |
| Admin enable/disable | ✅ |
| Button color/text customization | ✅ |
| Border radius control | ✅ |
| Button size (S/M/L) | ✅ |
| Auto-close after success | ✅ |
| Multiple country support | ✅ |
