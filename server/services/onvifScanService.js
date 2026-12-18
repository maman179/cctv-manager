import db from "../database/sqlite.js";
import onvif from "node-onvif";
import { randomBytes } from "crypto";

import { generateMediaMTX, restartMediaMTX } from "./mediamtxService.js";

import { reloadFFmpeg } from "./ffmpegService.js";

// STATUS SCAN
let scanning = false;
const scanStatus = new Map();
const generateId = () => randomBytes(12).toString("hex");

// GET SCAN STATUS
export function getScanStatus(userId) {
  return (
    scanStatus.get(String(userId)) || {
      scanning: false,
      progress: 0,
      message: "Belum ada proses scan",
      savedCount: 0,
      skippedCount: 0,
    }
  );
}

// ==========================================
// UPDATE STATUS
// ==========================================

function updateScanStatus(userId, data) {
  scanStatus.set(String(userId), {
    ...getScanStatus(userId),
    ...data,
  });
}

// ==========================================
// TIMEOUT HELPER
// ==========================================

function withTimeout(promise, milliseconds, message) {
  let timer;

  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(message));
      }, milliseconds);
    }),
  ]).finally(() => clearTimeout(timer));
}

// ==========================================
// NORMALIZE RTSP
// ==========================================

function normalizeRtsp(uri, ipAddress) {
  const parsed = new URL(uri);

  // Gunakan IP hasil ONVIF discovery
  parsed.hostname = ipAddress;

  // Username dan password tetap kosong
  parsed.username = "";
  parsed.password = "";

  if (!parsed.port) {
    parsed.port = "554";
  }

  return parsed.toString();
}

// ==========================================
// PROSES SCAN KAMERA
// ==========================================

export async function scanCameras(userId, username = "", password = "") {
  userId = String(userId || "").trim();

  if (!userId) {
    throw new Error("USER_ID_NOT_FOUND");
  }

  if (scanning) {
    throw new Error("SCAN_BUSY");
  }

  scanning = true;

  let savedCount = 0;
  let skippedCount = 0;

  updateScanStatus(userId, {
    scanning: true,
    progress: 0,
    message: "Memulai scan kamera ONVIF...",
    savedCount: 0,
    skippedCount: 0,
  });

  console.log("=================================");
  console.log("MEMULAI SCAN ONVIF");
  console.log("USER:", userId);
  console.log("=================================");

  try {
    // ========================================
    // 1. AMBIL KAMERA YANG SUDAH TERDAFTAR
    // ========================================

    const existingCameras = db
      .prepare(
        `
        SELECT cameraid, ip
        FROM cameras
      `,
      )
      .all();

    const existingIPs = new Set(existingCameras.map((cam) => cam.ip));

    // ========================================
    // 2. PROGRESS SCAN
    // ========================================

    const progressInterval = setInterval(() => {
      const current = getScanStatus(userId);

      if (current.scanning && current.progress < 25) {
        updateScanStatus(userId, {
          progress: Math.min(current.progress + 2, 25),
          message: "Mencari perangkat ONVIF...",
        });
      }
    }, 1000);

    let devices = [];

    try {
      // ======================================
      // 3. ONVIF DISCOVERY
      // ======================================

      devices = await withTimeout(
        onvif.startProbe(),
        30000,
        "Timeout pencarian ONVIF",
      );

      if (!Array.isArray(devices)) {
        devices = [];
      }
    } finally {
      clearInterval(progressInterval);
    }

    console.log(`Ditemukan ${devices.length} perangkat`);

    if (devices.length === 0) {
      updateScanStatus(userId, {
        scanning: false,
        progress: 100,
        message: "Tidak ditemukan kamera ONVIF.",
      });

      return {
        total: 0,
        saved: 0,
        skipped: 0,
        cameras: [],
      };
    }

    const foundDevices = [];

    // ========================================
    // 4. PROSES SETIAP KAMERA
    // ========================================

    for (let i = 0; i < devices.length; i++) {
      const cam = devices[i];

      try {
        if (!cam.xaddrs || cam.xaddrs.length === 0) {
          skippedCount++;
          continue;
        }

        const xaddr = cam.xaddrs[0];

        let ipAddress;

        try {
          ipAddress = new URL(xaddr).hostname;
        } catch {
          throw new Error("Alamat ONVIF tidak valid");
        }

        console.log("---------------------------------");
        console.log("MEMPROSES KAMERA:", ipAddress);

        const progress = 25 + Math.round(((i + 1) / devices.length) * 60);

        updateScanStatus(userId, {
          scanning: true,
          progress,
          message: `Memproses kamera ${ipAddress}...`,
          savedCount,
          skippedCount,
        });

        // ====================================
        // 5. INISIALISASI ONVIF
        // ====================================

        const device = new onvif.OnvifDevice({
          xaddr,
          user: username,
          pass: password,
        });

        await withTimeout(
          device.init(),
          15000,
          `ONVIF init timeout: ${ipAddress}`,
        );

        const info = device.getInformation();

        console.log("INFORMASI KAMERA:", info);

        // ====================================
        // 6. AMBIL PROFILE ONVIF
        // ====================================

        const profilesResponse = await withTimeout(
          device.services.media.getProfiles(),
          15000,
          `GetProfiles timeout: ${ipAddress}`,
        );

        const profiles = profilesResponse?.data?.GetProfilesResponse?.Profiles;

        if (!profiles || profiles.length === 0) {
          throw new Error("Profile ONVIF tidak ditemukan");
        }

        const profileToken1 = profiles[0].$?.token;

        const profileToken2 = profiles[1]?.$?.token || profileToken1;

        if (!profileToken1) {
          throw new Error("Profile token tidak ditemukan");
        }

        // ====================================
        // 7. AMBIL RTSP UTAMA
        // ====================================

        const uriResponse1 = await withTimeout(
          device.services.media.getStreamUri({
            ProfileToken: profileToken1,
            Protocol: "RTSP",
          }),
          15000,
          `RTSP utama timeout: ${ipAddress}`,
        );

        // ====================================
        // 8. AMBIL RTSP KEDUA
        // ====================================

        const uriResponse2 = await withTimeout(
          device.services.media.getStreamUri({
            ProfileToken: profileToken2,
            Protocol: "RTSP",
          }),
          15000,
          `RTSP kedua timeout: ${ipAddress}`,
        );

        const uri = uriResponse1?.data?.GetStreamUriResponse?.MediaUri?.Uri;

        const uri1 = uriResponse2?.data?.GetStreamUriResponse?.MediaUri?.Uri;

        if (!uri) {
          throw new Error("URL RTSP tidak ditemukan");
        }

        // ====================================
        // 9. NORMALISASI RTSP
        // ====================================

        const rtspRecord = normalizeRtsp(uri, ipAddress);

        const rtspPreview = normalizeRtsp(uri1 || uri, ipAddress);

        const rtspPort = new URL(rtspRecord).port || "554";

        console.log("RTSP UTAMA:", rtspRecord);
        console.log("RTSP KEDUA:", rtspPreview);

        // ====================================
        // 10. CEK DATABASE BERDASARKAN IP
        // ====================================

        const existing = db
          .prepare(
            `
            SELECT cameraid
            FROM cameras
            WHERE ip = ?
            LIMIT 1
          `,
          )
          .get(ipAddress);

        let cameraId;

        // ====================================
        // 11. SIMPAN / UPDATE KAMERA
        // ====================================

        const saveTransaction = db.transaction(() => {
          if (existing) {
            // Kamera sudah ada
            cameraId = String(existing.cameraid);

            console.log("KAMERA SUDAH TERDAFTAR:", cameraId);

            // Update informasi dan RTSP
            // Jangan menimpa username/password
            // yang sudah diisi melalui Edit Camera.

            db.prepare(
              `
              UPDATE cameras
              SET
                port = ?,
                manufacturer = ?,
                model = ?,
                firmwareVersion = ?,
                serialNumber = ?,
                rtsp = ?,
                rtsp1 = ?
              WHERE cameraid = ?
            `,
            ).run(
              rtspPort,
              info.Manufacturer || "",
              info.Model || "",
              info.FirmwareVersion || "",
              info.SerialNumber || "",
              rtspRecord,
              rtspPreview,
              cameraId,
            );
          } else {
            // Kamera baru
            cameraId = generateId();

            db.prepare(
              `
              INSERT INTO cameras (
                cameraid,
                name,
                ip,
                port,
                username,
                password,
                manufacturer,
                model,
                firmwareVersion,
                serialNumber,
                rtsp,
                rtsp1,
                ip_esp
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            ).run(
              cameraId,
              cam.name || info.Model || `Camera ${ipAddress}`,
              ipAddress,
              rtspPort,
              "",
              "",
              info.Manufacturer || "",
              info.Model || "",
              info.FirmwareVersion || "",
              info.SerialNumber || "",
              rtspRecord,
              rtspPreview,
              "",
            );

            console.log("KAMERA BARU DISIMPAN:", cameraId);
          }

          // ==================================
          // 12. RELASI USER DAN KAMERA
          // ==================================

          db.prepare(
            `
            INSERT OR IGNORE INTO user_cameras (
              userid,
              cameraid
            )
            VALUES (?, ?)
          `,
          ).run(userId, cameraId);
        });

        saveTransaction();

        // ====================================
        // 13. AMBIL DATA KAMERA
        // ====================================

        const savedCamera = db
          .prepare(
            `
            SELECT *
            FROM cameras
            WHERE cameraid = ?
          `,
          )
          .get(cameraId);

        foundDevices.push(savedCamera);

        existingIPs.add(ipAddress);

        savedCount++;

        console.log("KAMERA BERHASIL DISIMPAN:", ipAddress);
      } catch (err) {
        skippedCount++;

        console.warn(`GAGAL MEMPROSES KAMERA:`, cam.xaddrs?.[0], err.message);
      }

      updateScanStatus(userId, {
        scanning: true,
        progress: 25 + Math.round(((i + 1) / devices.length) * 60),
        message: `Memproses kamera ${i + 1} dari ${devices.length}`,
        savedCount,
        skippedCount,
      });
    }

    // ========================================
    // 14. UPDATE MEDIAMTX
    // ========================================

    updateScanStatus(userId, {
      scanning: true,
      progress: 90,
      message: "Memperbarui konfigurasi MediaMTX...",
      savedCount,
      skippedCount,
    });

    if (savedCount > 0) {
      await generateMediaMTX();

      await restartMediaMTX();

      await reloadFFmpeg();
    }

    // ========================================
    // 15. SCAN SELESAI
    // ========================================

    updateScanStatus(userId, {
      scanning: false,
      progress: 100,
      message: `Scan selesai. ${savedCount} kamera berhasil diproses, ${skippedCount} dilewati.`,
      savedCount,
      skippedCount,
    });

    console.log("=================================");
    console.log("SCAN ONVIF SELESAI");
    console.log("BERHASIL:", savedCount);
    console.log("DILEWATI:", skippedCount);
    console.log("=================================");

    return {
      total: devices.length,
      saved: savedCount,
      skipped: skippedCount,
      cameras: foundDevices,
    };
  } catch (err) {
    console.error("SCAN ONVIF ERROR:", err);

    updateScanStatus(userId, {
      scanning: false,
      progress: 100,
      message: "Scan gagal: " + err.message,
      savedCount,
      skippedCount,
      error: true,
    });

    throw err;
  } finally {
    scanning = false;
  }
}
