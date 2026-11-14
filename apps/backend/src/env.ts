import { existsSync } from 'node:fs';

// Nạp biến từ backend/.env khi chạy local (không ghi đè biến đã có sẵn trong môi trường).
// Phải được import đầu tiên trong main.ts.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}
