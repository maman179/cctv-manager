import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { app } from "electron";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lokasi folder database di project
const dbDir = path.join(__dirname, "../database");
// Pastikan folder tersedia
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Lokasi file SQLite
const dbPath = path.join(dbDir, "cctv.db");
console.log("DATABASE PATH:", dbPath);

// Koneksi SQLite
const db = new Database(dbPath);

// Aktifkan foreign key
db.pragma("foreign_keys = ON");
console.log("DATABASE AKTIF:", dbPath);

export default db;
