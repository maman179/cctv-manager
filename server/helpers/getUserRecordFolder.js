import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lokasi SERVER/app/records
const RECORDS_DIR = path.resolve(__dirname, "../app/records");

// Pastikan folder records tersedia
fs.mkdirSync(RECORDS_DIR, { recursive: true });

// Folder rekaman berdasarkan username
function getUserRecordFolder(username) {
  if (!username) {
    throw new Error("Username tidak valid");
  }

  const safeUsername = String(username).replace(/[<>:"/\\|?*\x00-\x1F]/g, "_");

  const folder = path.join(RECORDS_DIR, safeUsername);

  fs.mkdirSync(folder, { recursive: true });

  return folder;
}

export default getUserRecordFolder;
