import onvif from "node-onvif";
import db from "../database/sqlite.js";
import { body, validationResult } from "express-validator";
import {
  generateMediaMTX,
  restartMediaMTX,
  reloadMediaMTXConfig,
} from "../services/mediamtxService.js";
import { reloadFFmpeg } from "../services/ffmpegService.js";
import { randomBytes } from "crypto";
import { scanCameras, getScanStatus } from "../services/onvifScanService.js";

// STATUS SCAN ONVIF
const scanStatus = new Map();

// GENERATE ID OBJECTID 24 KARAKTER
const generateId = () => {
  return randomBytes(12).toString("hex");
};

// NORMALISASI ID
const normalizeId = (id) => {
  return String(id || "").trim();
};

// MEMBUAT URL RTSP
const buildRtspUrl = (protocol, username, password, ip, port, path) => {
  const safeUsername = encodeURIComponent(username || "");
  const safePassword = encodeURIComponent(password || "");

  return `${protocol}://${safeUsername}:${safePassword}@${ip}:${port}${path}`;
};

// QUERY KAMERA BERDASARKAN USER
const getUserCameras = (userId) => {
  return db
    .prepare(
      `
      SELECT DISTINCT c.*
      FROM cameras c
      JOIN groupdetails gd ON gd.cameraid = c.cameraid
      JOIN groups g ON g.groupid = gd.idgroup
      JOIN streamings s ON s.streamingid = g.idstreaming
      WHERE s.userid = ?
      ORDER BY c.cameraid ASC
      `,
    )
    .all(userId);
};

// CEK KAMERA BERDASARKAN ID DAN USER
const getUserCamera = (cameraId, userId) => {
  return db
    .prepare(
      `
      SELECT DISTINCT c.*
      FROM cameras c
      JOIN user_cameras uc ON uc.cameraid = c.cameraid
      WHERE c.cameraid = ?
        AND uc.userid = ?
      `,
    )
    .get(cameraId, userId);
};

// API PROGRESS SCAN
export const getScanProgress = (req, res) => {
  const userId = req.session.user?.id;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  return res.json(getScanStatus(userId));
};

// REACT
// API DAFTAR CAMERA USER UNTUK REACT MANAGEMENT
export const reactCameraList = (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const cameras = db
      .prepare(
        `
        SELECT
          c.cameraid,
          c.name,
          c.ip,
          c.port,
          c.username,
          c.password,
          c.rtsp,
          c.rtsp1,
          c.ip_esp,
          c.manufacturer,
          c.model,
          c.firmwareVersion,
          c.serialNumber
        FROM cameras c
        JOIN user_cameras uc ON uc.cameraid = c.cameraid
        WHERE uc.userid = ?
        ORDER BY c.name ASC
        `,
      )
      .all(userId);

    return res.json({
      success: true,
      data: cameras,
    });
  } catch (error) {
    console.error("REACT CAMERA LIST:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data kamera",
    });
  }
};

// API TAMBAH CAMERA USER DARI REACT
export const reactSaveManualCamera = async (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const { name, ip, port, username, password, path_stream, path_rec } =
      req.body;

    // VALIDASI
    if (!name?.trim() || !ip?.trim()) {
      return res.status(422).json({
        success: false,
        message: "Nama dan IP kamera wajib diisi",
      });
    }

    const cleanName = name.trim();
    const cleanIP = ip.trim();
    const cleanPort = port || "554";

    // CEK NAMA DUPLIKAT KHUSUS AKUN INI
    const duplicateName = db
      .prepare(
        `
        SELECT c.cameraid
        FROM cameras c
        JOIN user_cameras uc ON uc.cameraid = c.cameraid
        WHERE uc.userid = ?
          AND LOWER(c.name) = LOWER(?)
      `,
      )
      .get(userId, cleanName);

    if (duplicateName) {
      return res.status(409).json({
        success: false,
        message: "Nama kamera sudah digunakan pada akun ini",
      });
    }

    // CEK IP DI DATABASE
    const existingCamera = db
      .prepare(
        `
        SELECT c.*
        FROM cameras c
        WHERE c.ip = ?
        LIMIT 1
      `,
      )
      .get(cleanIP);

    // JIKA IP SUDAH ADA
    if (existingCamera) {
      // CEK APAKAH SUDAH TERHUBUNG KE AKUN INI
      const alreadyOwned = db
        .prepare(
          `
          SELECT id
          FROM user_cameras
          WHERE userid = ?
            AND cameraid = ?
        `,
        )
        .get(userId, existingCamera.cameraid);

      if (alreadyOwned) {
        return res.status(409).json({
          success: false,
          message: "Kamera dengan IP tersebut sudah terdaftar pada akun ini",
        });
      }

      // HUBUNGKAN KAMERA YANG SUDAH ADA KE AKUN BARU
      db.prepare(
        `
        INSERT INTO user_cameras (
          userid,
          cameraid
        )
        VALUES (?, ?)
      `,
      ).run(userId, existingCamera.cameraid);

      await generateMediaMTX();
      await reloadFFmpeg();

      return res.status(200).json({
        success: true,
        message:
          "Kamera yang sudah terdaftar berhasil ditambahkan ke akun Anda",
        data: {
          cameraid: existingCamera.cameraid,
          name: existingCamera.name,
          ip: existingCamera.ip,
          port: existingCamera.port,
        },
      });
    }

    // JIKA IP BELUM ADA, BUAT KAMERA BARU
    const cameraId = generateId();

    const rtsp1 = buildRtspUrl(
      "rtsp",
      username,
      password,
      cleanIP,
      cleanPort,
      path_stream || "/tcp/av0_1",
    );

    const rtsp = buildRtspUrl(
      "rtsp",
      username,
      password,
      cleanIP,
      cleanPort,
      path_rec || "/tcp/av0_0",
    );

    const saveTransaction = db.transaction(() => {
      db.prepare(
        `
        INSERT INTO cameras (
          cameraid,
          name,
          ip,
          port,
          username,
          password,
          rtsp,
          rtsp1
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        cameraId,
        cleanName,
        cleanIP,
        cleanPort,
        username || "",
        password || "",
        rtsp,
        rtsp1,
      );

      db.prepare(
        `
        INSERT INTO user_cameras (
          userid,
          cameraid
        )
        VALUES (?, ?)
      `,
      ).run(userId, cameraId);
    });

    saveTransaction();

    await generateMediaMTX();
    await reloadFFmpeg();

    return res.status(201).json({
      success: true,
      message: "Kamera berhasil ditambahkan",
      data: {
        cameraid: cameraId,
        name: cleanName,
        ip: cleanIP,
        port: cleanPort,
      },
    });
  } catch (error) {
    console.error("REACT SAVE CAMERA:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menyimpan kamera: " + error.message,
    });
  }
};

// REACT - SCAN CAMERA ONVIF
export const reactScanCamera = async (req, res) => {
  const userId = req.session.user?.id;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized",
    });
  }

  if (getScanStatus(userId).scanning) {
    return res.status(409).json({
      success: false,
      message: "Scan kamera sedang berjalan",
    });
  }

  res.json({
    success: true,
    message: "Scan kamera dimulai",
  });

  scanCameras(userId, "", "").catch((error) => {
    console.error("BACKGROUND SCAN ERROR:", error);
  });
};

// REACT - UPDATE CAMERA
export const reactUpdateCamera = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const cameraId = normalizeId(req.params.id);

    // VALIDASI LOGIN
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    if (!cameraId) {
      return res.status(400).json({
        success: false,
        message: "ID kamera tidak valid",
      });
    }

    // AMBIL KAMERA MILIK USER
    const camera = getUserCamera(cameraId, userId);

    if (!camera) {
      return res.status(404).json({
        success: false,
        message: "Kamera tidak ditemukan pada akun ini",
      });
    }

    const { name, ip, port, username, password, ip_esp } = req.body;

    // VALIDASI INPUT
    if (!name?.trim() || !ip?.trim()) {
      return res.status(422).json({
        success: false,
        message: "Nama dan IP kamera wajib diisi",
      });
    }

    const cleanName = name.trim();
    const cleanIP = ip.trim();
    const cleanPort = String(port || "554").trim();
    const cleanUsername = username ?? "";

    // PASSWORD LAMA TETAP DIGUNAKAN JIKA INPUT KOSONG
    const cleanPassword = password?.trim() ? password : camera.password || "";

    // CEK NAMA DUPLIKAT PADA AKUN USER
    const duplicateName = db
      .prepare(
        `
        SELECT c.cameraid
        FROM cameras c
        JOIN user_cameras uc
          ON uc.cameraid = c.cameraid
        WHERE uc.userid = ?
          AND LOWER(c.name) = LOWER(?)
          AND c.cameraid != ?
        LIMIT 1
      `,
      )
      .get(userId, cleanName, cameraId);

    if (duplicateName) {
      return res.status(409).json({
        success: false,
        message: "Nama kamera sudah digunakan",
      });
    }

    // CEK IP DUPLIKAT PADA AKUN USER
    const duplicateIP = db
      .prepare(
        `
        SELECT c.cameraid
        FROM cameras c
        JOIN user_cameras uc
          ON uc.cameraid = c.cameraid
        WHERE uc.userid = ?
          AND c.ip = ?
          AND c.cameraid != ?
        LIMIT 1
      `,
      )
      .get(userId, cleanIP, cameraId);

    if (duplicateIP) {
      return res.status(409).json({
        success: false,
        message: "IP kamera sudah digunakan",
      });
    }

    // AMBIL PATH RTSP LAMA
    const getRtspPath = (url, fallback) => {
      try {
        const parsed = new URL(url);
        return parsed.pathname + parsed.search;
      } catch {
        return fallback;
      }
    };

    const recPath = getRtspPath(camera.rtsp, "/tcp/av0_0");

    const streamPath = getRtspPath(camera.rtsp1, "/tcp/av0_1");

    // BANGUN RTSP BARU
    const rtsp = buildRtspUrl(
      "rtsp",
      cleanUsername,
      cleanPassword,
      cleanIP,
      cleanPort,
      recPath,
    );

    const rtsp1 = buildRtspUrl(
      "rtsp",
      cleanUsername,
      cleanPassword,
      cleanIP,
      cleanPort,
      streamPath,
    );

    // CEK JUMLAH PEMILIK KAMERA
    const owners = db
      .prepare(
        `
        SELECT COUNT(*) AS total
        FROM user_cameras
        WHERE cameraid = ?
      `,
      )
      .get(cameraId).total;

    let targetCameraId = cameraId;

    // TRANSAKSI UPDATE
    const updateTransaction = db.transaction(() => {
      // JIKA KAMERA DIGUNAKAN LEBIH DARI SATU USER
      if (owners > 1) {
        const newCameraId = generateId();

        console.log("KAMERA DIGUNAKAN BERSAMA, MEMBUAT CLONE:", cameraId);

        // SALIN DATA KAMERA MASTER
        db.prepare(
          `
          INSERT INTO cameras (
            cameraid,
            name,
            ip,
            port,
            username,
            password,
            rtsp,
            rtsp1,
            ip_esp,
            manufacturer,
            model,
            firmwareVersion,
            serialNumber
          )
          SELECT
            ?,
            name,
            ip,
            port,
            username,
            password,
            rtsp,
            rtsp1,
            ip_esp,
            manufacturer,
            model,
            firmwareVersion,
            serialNumber
          FROM cameras
          WHERE cameraid = ?
        `,
        ).run(newCameraId, cameraId);

        // PINDAHKAN RELASI USER KE KAMERA BARU
        const updateUserCamera = db.prepare(`
          UPDATE user_cameras
          SET cameraid = ?
          WHERE userid = ?
            AND cameraid = ?
        `);

        updateUserCamera.run(newCameraId, userId, cameraId);

        // PINDAHKAN RELASI GROUP MILIK USER
        db.prepare(
          `
          UPDATE groupdetails
          SET cameraid = ?
          WHERE cameraid = ?
            AND idgroup IN (
              SELECT g.groupid
              FROM groups g
              JOIN streamings s
                ON s.streamingid = g.idstreaming
              WHERE s.userid = ?
            )
        `,
        ).run(newCameraId, cameraId, userId);

        targetCameraId = newCameraId;
      }

      // UPDATE DATA KAMERA
      db.prepare(
        `
        UPDATE cameras
        SET
          name = ?,
          ip = ?,
          port = ?,
          username = ?,
          password = ?,
          rtsp = ?,
          rtsp1 = ?,
          ip_esp = ?
        WHERE cameraid = ?
      `,
      ).run(
        cleanName,
        cleanIP,
        cleanPort,
        cleanUsername,
        cleanPassword,
        rtsp,
        rtsp1,
        ip_esp || "",
        targetCameraId,
      );
    });

    // JALANKAN TRANSAKSI DATABASE
    updateTransaction();

    console.log("KAMERA BERHASIL DIPERBARUI:", targetCameraId);

    // GENERATE ULANG KONFIGURASI MEDIAMTX
    try {
      const reloadResult = reloadMediaMTXConfig();
      console.log("HASIL GENERATE MEDIAMTX:", reloadResult);
    } catch (error) {
      console.error("GAGAL GENERATE MEDIAMTX:", error);
    }

    return res.json({
      success: true,
      message: "Kamera berhasil diperbarui",
      cameraid: targetCameraId,
    });
  } catch (error) {
    console.error("REACT UPDATE CAMERA:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui kamera: " + error.message,
    });
  }
};

// HAPUS KAMERA DARI AKUN
export const deleteCamera = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const cameraId = normalizeId(req.params.id);

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    if (!cameraId) {
      return res.status(400).json({
        success: false,
        message: "ID kamera tidak valid",
      });
    }

    // CEK KEPEMILIKAN KAMERA
    const camera = db
      .prepare(
        `
      SELECT cameraid
      FROM user_cameras
      WHERE userid = ?
        AND cameraid = ?
    `,
      )
      .get(userId, cameraId);

    if (!camera) {
      return res.status(404).json({
        success: false,
        message: "Kamera tidak ditemukan pada akun ini",
      });
    }

    // HAPUS KAMERA DARI GROUP MILIK USER
    const deleteTransaction = db.transaction(() => {
      db.prepare(
        `
        DELETE FROM groupdetails
        WHERE cameraid = ?
          AND idgroup IN (
            SELECT g.groupid
            FROM groups g
            JOIN streamings s
              ON s.streamingid = g.idstreaming
            WHERE s.userid = ?
          )
      `,
      ).run(cameraId, userId);

      // HAPUS RELASI USER_CAMERA
      db.prepare(
        `
        DELETE FROM user_cameras
        WHERE userid = ?
          AND cameraid = ?
      `,
      ).run(userId, cameraId);
    });

    // EKSEKUSI TRANSAKSI
    deleteTransaction();

    console.log("KAMERA BERHASIL DIHAPUS DARI AKUN:", {
      userId,
      cameraId,
    });

    // RELOAD MEDIAMTX DAN FFMPEG
    // GENERATE ULANG KONFIGURASI MEDIAMTX
    try {
      const reloadResult = reloadMediaMTXConfig();

      console.log("HASIL GENERATE MEDIAMTX:", reloadResult);
    } catch (reloadError) {
      console.error("GAGAL GENERATE MEDIAMTX:", reloadError.message);
    }
    return res.json({
      success: true,
      message: "Kamera berhasil dihapus",
    });
  } catch (error) {
    console.error("DELETE CAMERA ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Gagal menghapus kamera: " + error.message,
    });
  }
};
