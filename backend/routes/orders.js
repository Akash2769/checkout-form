const express = require('express');
const router  = express.Router();
const axios   = require('axios');
const { tokenStore } = require('./shopify');

// POST /api/orders/cod
router.post('/cod', async (req, res) => {
  const { shop, variantId, quantity, customer, discountCode, noteToSeller } = req.body;

  console.log('\n📦 COD Order:', shop, '| Variant:', variantId, '| Qty:', quantity);
  console.log('   Customer:', customer.firstName, customer.lastName, customer.phone);

  const token = tokenStore[shop];
  if (!token) return res.status(401).json({ error: 'Shop not authenticated. Please reinstall the app.' });

  try {
    const orderPayload = {
      order: {
        line_items: [{ variant_id: Number(variantId), quantity: quantity || 1 }],
        financial_status: 'pending',
        fulfillment_status: null,
        shipping_address: {
          first_name: customer.firstName,
          last_name:  customer.lastName,
          phone:      customer.phone,
          address1:   customer.address1,
          address2:   customer.address2 || '',
          city:       customer.city,
          province:   customer.province || '',
          zip:        customer.zip,
          country:    customer.country || 'IN',
        },
        billing_address: {
          first_name: customer.firstName,
          last_name:  customer.lastName,
          phone:      customer.phone,
          address1:   customer.address1,
          address2:   customer.address2 || '',
          city:       customer.city,
          province:   customer.province || '',
          zip:        customer.zip,
          country:    customer.country || 'IN',
        },
        send_receipt:             false,
        send_fulfillment_receipt: false,
        note:                     noteToSeller
          ? `COD Order — NaaptolCOD\n\nNote: ${noteToSeller}`
          : 'COD Order — NaaptolCOD',
        tags:                     'COD,naaptol-cod',
        payment_gateway:          'Cash on Delivery (COD)',
        // Apply discount code if provided
        ...(discountCode ? { discount_codes: [{ code: discountCode, amount: null, type: 'percentage' }] } : {}),
      }
    };

    const response = await axios.post(
      `https://${shop}/admin/api/2024-01/orders.json`,
      orderPayload,
      { headers: { 'X-Shopify-Access-Token': token, 'Content-Type': 'application/json' } }
    );

    const order = response.data.order;
    console.log(`✅ Order #${order.order_number} created (ID: ${order.id})`);

    res.json({
      success:     true,
      orderId:     order.id,
      orderNumber: order.order_number,
      message:     `Order #${order.order_number} placed!`,
    });

  } catch (err) {
    const errorData = err.response?.data;
    console.error('❌ Order creation failed:', JSON.stringify(errorData, null, 2));

    // Retry with existing customer if phone conflict
    const errors = errorData?.errors || {};
    if (errors['customer.phone_number'] || errors.customer) {
      return retryWithExistingCustomer(req, res, shop, token, customer, variantId, quantity, noteToSeller);
    }

    let userMsg = 'Order creation failed. Please try again.';
    if (errors.line_items)       userMsg = 'This product variant is unavailable.';
    if (errors.shipping_address) userMsg = 'Invalid shipping address. Please check and retry.';
    if (errors.base)             userMsg = errors.base.join(', ');

    res.status(500).json({ error: userMsg, details: errorData });
  }
});

// Retry by finding existing customer
async function retryWithExistingCustomer(req, res, shop, token, customer, variantId, quantity, note) {
  console.log('🔄 Retrying — looking up existing customer by phone...');
  try {
    const search = await axios.get(
      `https://${shop}/admin/api/2024-01/customers/search.json?query=phone:${encodeURIComponent(customer.phone)}&limit=1`,
      { headers: { 'X-Shopify-Access-Token': token } }
    );
    const existing = search.data.customers?.[0];
    const payload  = {
      order: {
        line_items: [{ variant_id: Number(variantId), quantity: quantity || 1 }],
        financial_status: 'pending',
        ...(existing ? { customer: { id: existing.id } } : {}),
        shipping_address: {
          first_name: customer.firstName, last_name: customer.lastName,
          phone: customer.phone, address1: customer.address1,
          address2: customer.address2 || '', city: customer.city,
          province: customer.province || '', zip: customer.zip, country: customer.country || 'IN',
        },
        billing_address: {
          first_name: customer.firstName, last_name: customer.lastName,
          phone: customer.phone, address1: customer.address1,
          address2: customer.address2 || '', city: customer.city,
          province: customer.province || '', zip: customer.zip, country: customer.country || 'IN',
        },
        send_receipt: false, send_fulfillment_receipt: false,
        note: note ? `COD Order — NaaptolCOD\n\nNote: ${note}` : 'COD Order — NaaptolCOD',
        tags: 'COD,naaptol-cod',
        payment_gateway: 'Cash on Delivery (COD)',
      }
    };
    const r     = await axios.post(`https://${shop}/admin/api/2024-01/orders.json`, payload, {
      headers: { 'X-Shopify-Access-Token': token, 'Content-Type': 'application/json' },
    });
    const order = r.data.order;
    console.log(`✅ Retry order #${order.order_number} created`);
    res.json({ success: true, orderId: order.id, orderNumber: order.order_number });
  } catch (e) {
    console.error('❌ Retry failed:', e.response?.data);
    res.status(500).json({ error: 'Could not place order. Please contact support.', details: e.response?.data });
  }
}

module.exports = router;
