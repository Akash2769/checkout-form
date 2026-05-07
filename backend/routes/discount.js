const express = require('express');
const router  = express.Router();
const axios   = require('axios');
const { tokenStore } = require('./shopify');

// POST /api/discount/validate
router.post('/validate', async (req, res) => {
  const { shop, code } = req.body;
  if (!shop || !code) return res.status(400).json({ valid: false, error: 'Missing parameters' });

  const token = tokenStore[shop];
  if (!token) return res.json({ valid: false, error: 'Shop not authenticated' });

  try {
    // Search for price rule by discount code
    const priceRulesRes = await axios.get(
      `https://${shop}/admin/api/2024-01/discount_codes/lookup.json?code=${encodeURIComponent(code)}`,
      { headers: { 'X-Shopify-Access-Token': token } }
    );

    const discountCode = priceRulesRes.data.discount_code;
    if (!discountCode) return res.json({ valid: false, error: 'Discount code not found' });

    // Get the price rule
    const priceRuleRes = await axios.get(
      `https://${shop}/admin/api/2024-01/price_rules/${discountCode.price_rule_id}.json`,
      { headers: { 'X-Shopify-Access-Token': token } }
    );
    const rule = priceRuleRes.data.price_rule;

    // Check if code is expired
    if (rule.ends_at && new Date(rule.ends_at) < new Date()) {
      return res.json({ valid: false, error: 'This discount code has expired' });
    }
    // Check usage limit
    if (rule.usage_limit && discountCode.usage_count >= rule.usage_limit) {
      return res.json({ valid: false, error: 'This discount code has reached its usage limit' });
    }

    const isPercent = rule.value_type === 'percentage';
    const amount    = Math.abs(parseFloat(rule.value));

    res.json({
      valid:  true,
      code,
      type:   isPercent ? 'percentage' : 'fixed_amount',
      amount,
      label:  isPercent ? `${amount}% off` : `₹${amount} off`,
    });

  } catch (err) {
    const status = err.response?.status;
    if (status === 404) return res.json({ valid: false, error: 'Invalid discount code' });
    console.error('Discount validation error:', err.response?.data || err.message);
    // Don't block order if discount API fails
    res.json({ valid: false, error: 'Could not validate code. You can still place your order.' });
  }
});

module.exports = router;
