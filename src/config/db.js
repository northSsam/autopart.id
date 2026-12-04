import mysql from 'mysql2/promise';
import dot from 'dotenv';
dot.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  decimalNumbers: true,
  ssl: { rejectUnauthorized: false },
  waitForConnections: true,
  connectionLimit: 3,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

export default pool;