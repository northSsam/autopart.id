const bcrypt = require('bcryptjs');
const db = require('./config/db');

async function seedUsers() {
  try {
    const adminPassword = await bcrypt.hash('admin123', 10);
    const customerPassword = await bcrypt.hash('customer123', 10);

    await db.query(
      `INSERT IGNORE INTO users (name, email, password, role, phone, address) VALUES 
      ('Abrisam M.P.S', 'admin@autopart.id', ?, 'admin', '081200001111', 'Jl. Raya Bogor KM 28, Jakarta Timur'),
      ('Adam Yuko P', 'adam25@email.com', ?, 'customer', '081234567890', 'Jl. Melati No. 12, Kebayoran Baru, Jakarta Selatan')`,
      [adminPassword, customerPassword]
    );

    console.log('Akun uji coba berhasil dibuat:');
    console.log('- Admin    : admin@autopart.id / admin123');
    console.log('- Customer : adam25@email.com / customer123');
    process.exit(0);
  } catch (error) {
    console.error('Gagal mengisi data akun:', error.message);
    process.exit(1);
  }
}

seedUsers();