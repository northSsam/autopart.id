import express from 'express';
import db from '../config/db.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { isAdmin } from '../middleware/roleMiddleware.js';
import { uploadProduct } from '../middleware/uploadMiddleware.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';

const router = express.Router();

// GET /api/products?category_id=&search=&active_only= (Akses Publik)
router.get('/', async (req, res) => {
  try {
    const { category_id, search, active_only } = req.query;
    let sql = `
      SELECT p.*, c.name AS category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];

    if (active_only === 'true') {
      sql += ' AND p.is_active = 1';
    }
    if (category_id) {
      sql += ' AND p.category_id = ?';
      params.push(category_id);
    }
    if (search) {
      sql += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.motor_model LIKE ?)';
      const keyword = `%${search}%`;
      params.push(keyword, keyword, keyword);
    }

    sql += ' ORDER BY p.id DESC';
    const [rows] = await db.query(sql, params);

    return res.status(200).json({
      success: true,
      message: 'Daftar produk berhasil diambil.',
      data: rows,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/products/:id (Akses Publik)
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Detail produk berhasil diambil.',
      data: rows[0],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/products (Admin Only + Upload Foto ke Cloudinary)
router.post('/', verifyToken, isAdmin, uploadProduct.single('image'), async (req, res) => {
  try {
    const { category_id, sku, name, motor_model, price, stock, description, is_active } = req.body;

    if (!category_id || !sku || !name || !motor_model || !price) {
      return res.status(400).json({
        success: false,
        message: 'Kategori, kode part (SKU), nama produk, model Honda, dan harga wajib diisi.',
      });
    }

    let imageUrl = null;
    if (req.file) {
      const uploaded = await uploadToCloudinary(req.file.buffer, 'products', 'product');
      imageUrl = uploaded.secure_url;
    }

    const activeStatus = is_active === '0' || is_active === 'false' ? 0 : 1;

    const [result] = await db.query(
      `INSERT INTO products (category_id, sku, name, motor_model, price, stock, description, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id),
        sku.trim(),
        name.trim(),
        motor_model.trim(),
        Number(price),
        Number(stock || 0),
        description || null,
        imageUrl,
        activeStatus,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Produk baru berhasil ditambahkan.',
      data: {
        id: result.insertId,
        name: name.trim(),
        sku: sku.trim(),
        image_url: imageUrl,
      },
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        success: false,
        message: 'Kode part (SKU) sudah terdaftar pada produk lain.',
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/products/:id (Admin Only + Opsional Ganti Foto ke Cloudinary)
router.put('/:id', verifyToken, isAdmin, uploadProduct.single('image'), async (req, res) => {
  try {
    const [existing] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    }

    const oldProduct = existing[0];
    const { category_id, sku, name, motor_model, price, stock, description, is_active } = req.body;

    let imageUrl = oldProduct.image_url;
    if (req.file) {
      if (oldProduct.image_url) {
        await deleteFromCloudinary(oldProduct.image_url);
      }
      const uploaded = await uploadToCloudinary(req.file.buffer, 'products', 'product');
      imageUrl = uploaded.secure_url;
    }

    const activeStatus =
      is_active !== undefined ? (is_active === '0' || is_active === 'false' ? 0 : 1) : oldProduct.is_active;

    await db.query(
      `UPDATE products
       SET category_id = ?, sku = ?, name = ?, motor_model = ?, price = ?, stock = ?, description = ?, image_url = ?, is_active = ?
       WHERE id = ?`,
      [
        Number(category_id || oldProduct.category_id),
        sku ? sku.trim() : oldProduct.sku,
        name ? name.trim() : oldProduct.name,
        motor_model ? motor_model.trim() : oldProduct.motor_model,
        price !== undefined ? Number(price) : oldProduct.price,
        stock !== undefined ? Number(stock) : oldProduct.stock,
        description !== undefined ? description : oldProduct.description,
        imageUrl,
        activeStatus,
        req.params.id,
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Data produk berhasil diperbarui.',
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({
        success: false,
        message: 'Kode part (SKU) sudah digunakan produk lain.',
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/products/:id (Admin Only)
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    }

    const product = existing[0];
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);

    if (product.image_url) {
      await deleteFromCloudinary(product.image_url);
    }

    return res.status(200).json({
      success: true,
      message: 'Produk berhasil dihapus.',
    });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        success: false,
        message: 'Produk tidak dapat dihapus karena sudah tercatat dalam riwayat pesanan.',
      });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;