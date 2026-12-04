import express from 'express';
import db from '../config/db.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { isAdmin } from '../middleware/roleMiddleware.js';

const router = express.Router();

// GET /api/orders/summary (Dashboard Ringkasan Admin)
router.get('/summary', verifyToken, isAdmin, async (req, res) => {
  try {
    const [[salesRow]] = await db.query('SELECT COALESCE(SUM(total_amount), 0) AS total_sales FROM orders');
    const [[newOrderRow]] = await db.query("SELECT COUNT(*) AS new_orders FROM orders WHERE status = 'baru'");
    const [[activeProdRow]] = await db.query('SELECT COUNT(*) AS active_products FROM products WHERE is_active = 1');
    const [[lowStockRow]] = await db.query('SELECT COUNT(*) AS low_stock FROM products WHERE stock <= 10');

    return res.status(200).json({
      success: true,
      message: 'Ringkasan dashboard berhasil diambil.',
      data: {
        total_sales: Number(salesRow.total_sales),
        new_orders: Number(newOrderRow.new_orders),
        active_products: Number(activeProdRow.active_products),
        low_stock: Number(lowStockRow.low_stock),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/orders (Admin lihat semua pesanan; Customer lihat miliknya sendiri)
router.get('/', verifyToken, async (req, res) => {
  try {
    let sql = `
      SELECT o.*, u.name AS customer_name, u.phone AS customer_phone
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
    `;
    const params = [];

    if (req.user.role !== 'admin') {
      sql += ' WHERE o.user_id = ?';
      params.push(req.user.id);
    }

    sql += ' ORDER BY o.id DESC';
    const [orders] = await db.query(sql, params);

    if (orders.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'Daftar pesanan berhasil diambil.',
        data: [],
      });
    }

    const [products] = await db.query('SELECT * FROM products');
    const productMap = new Map(products.map((p) => [p.id, p]));

    const orderIds = orders.map((o) => o.id);
    const [allItems] = await db.query(
      'SELECT * FROM order_items WHERE order_id IN (?)',
      [orderIds]
    );

    const itemsByOrder = new Map();
    for (const item of allItems) {
      const prod = productMap.get(item.product_id) || {};
      const formattedItem = {
        id: item.id,
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
        product_name: prod.name || 'Produk',
        motor_model: prod.motor_model || '',
        image_url: prod.image_url || '',
      };

      if (!itemsByOrder.has(item.order_id)) {
        itemsByOrder.set(item.order_id, []);
      }
      itemsByOrder.get(item.order_id).push(formattedItem);
    }

    for (const order of orders) {
      order.order_code = order.order_number || `AP-${order.id}`;
      order.items = itemsByOrder.get(order.id) || [];
    }

    return res.status(200).json({
      success: true,
      message: 'Daftar pesanan berhasil diambil.',
      data: orders,
    });
  } catch (error) {
    console.error('[GET /api/orders ERROR]:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// POST /api/orders (Checkout Pesanan Customer + Otomatis Kurangi Stok)
router.post('/', verifyToken, async (req, res) => {
  const connection = await db.getConnection();
  try {
    const {
      recipient_name,
      recipient_phone,
      shipping_address,
      payment_method,
      shipping_cost = 15000,
      discount = 0,
      items,
    } = req.body;

    if (!shipping_address || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Alamat pengiriman dan daftar item pesanan wajib diisi.',
      });
    }

    const [userRows] = await connection.query('SELECT name, phone FROM users WHERE id = ?', [req.user.id]);
    const userInfo = userRows[0] || {};
    const finalRecipientName = recipient_name || userInfo.name || 'Pelanggan AutoPart';
    const finalRecipientPhone = recipient_phone || userInfo.phone || '081200000000';

    await connection.beginTransaction();

    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const [prodRows] = await connection.query(
        'SELECT id, name, price, stock FROM products WHERE id = ? FOR UPDATE',
        [item.product_id]
      );

      if (prodRows.length === 0) {
        throw new Error(`Produk dengan ID ${item.product_id} tidak ditemukan.`);
      }

      const product = prodRows[0];
      if (product.stock < item.quantity) {
        throw new Error(`Stok "${product.name}" tidak mencukupi (tersisa ${product.stock}).`);
      }

      subtotal += product.price * item.quantity;
      validatedItems.push({
        product_id: product.id,
        quantity: item.quantity,
        price: product.price,
      });

      await connection.query('UPDATE products SET stock = stock - ? WHERE id = ?', [
        item.quantity,
        product.id,
      ]);
    }

    const totalAmount = Math.max(0, subtotal + Number(shipping_cost) - Number(discount));
    const orderNumber = `AP-${Date.now().toString().slice(-6)}`;

    const [orderCols] = await connection.query('SHOW COLUMNS FROM orders');
    const colNames = orderCols.map((c) => c.Field);

    const insertFields = ['order_number', 'user_id', 'shipping_address', 'payment_method', 'total_amount', 'status'];
    const insertValues = [orderNumber, req.user.id, shipping_address, payment_method || 'BCA Virtual Account', totalAmount, 'baru'];

    if (colNames.includes('recipient_name')) {
      insertFields.push('recipient_name');
      insertValues.push(finalRecipientName);
    }
    if (colNames.includes('recipient_phone')) {
      insertFields.push('recipient_phone');
      insertValues.push(finalRecipientPhone);
    }
    if (colNames.includes('subtotal')) {
      insertFields.push('subtotal');
      insertValues.push(subtotal);
    }
    if (colNames.includes('shipping_cost')) {
      insertFields.push('shipping_cost');
      insertValues.push(Number(shipping_cost));
    }

    const placeholders = insertFields.map(() => '?').join(', ');
    const [orderResult] = await connection.query(
      `INSERT INTO orders (${insertFields.join(', ')}) VALUES (${placeholders})`,
      insertValues
    );

    for (const item of validatedItems) {
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderResult.insertId, item.product_id, item.quantity, item.price]
      );
    }

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dibuat.',
      data: {
        id: orderResult.insertId,
        order_code: orderNumber,
        order_number: orderNumber,
        total_amount: totalAmount,
        status: 'baru',
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error('[POST /api/orders ERROR]:', error.message);
    return res.status(400).json({
      success: false,
      message: error.message || 'Gagal memproses pesanan.',
    });
  } finally {
    connection.release();
  }
});

// PATCH /api/orders/:id/status (Admin Ubah Status Pesanan)
router.patch('/:id/status', verifyToken, isAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatus = ['baru', 'diproses', 'dikirim', 'selesai'];

    if (!allowedStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status pesanan tidak valid.',
      });
    }

    const [result] = await db.query('UPDATE orders SET status = ? WHERE id = ?', [
      status,
      req.params.id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: `Status pesanan berhasil diubah menjadi "${status}".`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;