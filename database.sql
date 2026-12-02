CREATE DATABASE IF NOT EXISTS db_autopart_id;
USE db_autopart_id;
ALTER TABLE products ADD COLUMN motor_model VARCHAR(150) DEFAULT 'Honda' AFTER name;
ALTER TABLE orders ADD COLUMN order_code VARCHAR(30) NULL AFTER id;

-- 1. Tabel Users (Autentikasi & Otorisasi Role)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  phone VARCHAR(20) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  avatar_url VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabel Categories (Data Utama 1)
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabel Products (Data Utama 2 - Berelasi dengan Categories)
CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  sku VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  motor_model VARCHAR(100) NOT NULL,
  price INT NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  description TEXT DEFAULT NULL,
  image_url VARCHAR(255) DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_product_category FOREIGN KEY (category_id)
    REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- 4. Tabel Orders (Transaksi Pesanan Pelanggan)
CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_code VARCHAR(30) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  shipping_address TEXT NOT NULL,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'BCA Virtual Account',
  total_amount INT NOT NULL,
  status ENUM('baru', 'diproses', 'dikirim', 'selesai') NOT NULL DEFAULT 'baru',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);

-- 5. Tabel Order Items (Detail Barang per Pesanan)
CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  price INT NOT NULL,
  CONSTRAINT fk_item_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_item_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Data Awal Kategori Suku Cadang Honda
INSERT INTO categories (id, name, description) VALUES
(1, 'Pengereman', 'Cakram, kampas rem depan dan belakang, serta komponen sistem rem'),
(2, 'Transmisi', 'V-Belt, roller, kampas ganda, rantai, dan gear set Honda'),
(3, 'Oli & Cairan', 'Oli mesin AHM MPX/SPX, oli gardan, dan cairan radiator'),
(4, 'Mesin & Filter', 'Busi, filter udara, gasket, dan komponen ruang bakar'),
(5, 'Kelistrikan', 'Aki kering GTZ, bohlam lampu, kiprok, dan sensor');

-- Data Awal Produk Suku Cadang
INSERT INTO products (category_id, sku, name, motor_model, price, stock, description, image_url, is_active) VALUES
(1, '45251-K59-A01', 'Cakram Depan Vario 150', 'Vario 150 (2015–2022)', 185000, 48, 'Piringan cakram depan original Honda dengan material baja tahan panas untuk pengereman stabil harian.', NULL, 1),
(1, '06455-KVB-T01', 'Kampas Rem Depan BeAT / Vario', 'BeAT FI, Vario 125/150, Scoopy', 48000, 5, 'Kampas rem cakram depan asli AHM dengan daya cengkeram optimal dan tidak merusak piringan.', NULL, 1),
(2, '23100-K35-V01', 'V-Belt Honda Vario 125 / 150', 'Vario 125 LED, Vario 150', 135000, 32, 'Sabuk penggerak CVT original Honda berbahan karet EPDM tahan gesekan dan suhu tinggi.', NULL, 1),
(3, '08232-2MB-K0LN1', 'AHM Oil MPX 2 10W-30 800ml', 'Semua Motor Matic Honda', 58000, 65, 'Oli mesin resmi Honda untuk motor matic dengan perlindungan maksimal terhadap keausan mesin.', NULL, 1),
(4, '17210-K59-A00', 'Filter Udara Vario 150 / 125', 'Vario 125/150 eSP', 52000, 18, 'Saringan udara tipe viscous element untuk menjaga aliran udara bersih ke ruang pembakaran.', NULL, 1),
(5, '31500-KZR-602', 'Aki Kering Honda GTZ6V 12V 5Ah', 'Vario 125/150, PCX, CB150R', 245000, 8, 'Aki bebas perawatan (MF) dengan tegangan stabil untuk sistem starter ACG dan kelistrikan injeksi.', NULL, 1);