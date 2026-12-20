import db from "../database/sqlite.js";

import {
  createStreamToken,
  validateStreamToken,
} from "../services/streamAuthService.js";

// PEMERIKSAAN KEPEMILIKAN KAMERA
function getUserCamera(userId, cameraId) {
  return db
    .prepare(
      `
      SELECT DISTINCT c.cameraid
      FROM cameras c
      JOIN groupdetails gd
        ON gd.cameraid = c.cameraid
      JOIN groups g
        ON g.groupid = gd.idgroup
      JOIN streamings s
        ON s.streamingid = g.idstreaming
      WHERE s.userid = ?
        AND c.cameraid = ?
    `,
    )
    .get(userId, cameraId);
}

// API REACT MEMINTA TOKEN
export const getStreamToken = (req, res) => {
  try {
    const user = req.session.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Silakan login kembali",
      });
    }

    const cameraId = String(req.params.id || "").trim();

    if (!cameraId) {
      return res.status(400).json({
        success: false,
        message: "ID kamera tidak valid",
      });
    }

    // Admin boleh mengakses semua kamera
    const camera =
      user.role === "admin"
        ? db
            .prepare(
              `
            SELECT cameraid
            FROM cameras
            WHERE cameraid = ?
          `,
            )
            .get(cameraId)
        : getUserCamera(user.id, cameraId);

    if (!camera) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki akses ke kamera ini",
      });
    }

    // BUAT TOKEN
    const tokenData = createStreamToken(
      user.id,
      cameraId,
      user.role === "admin",
    );

    return res.json({
      success: true,
      token: tokenData.token,
      expiresAt: tokenData.expiresAt,
      expiresIn: 300,
    });
  } catch (error) {
    console.error("GET STREAM TOKEN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal membuat token stream",
      error: error.message,
    });
  }
};

export const authenticateMediaMTX = (req, res) => {
  const { action, path, token, protocol, query } = req.body || {};

  // Ambil token dari query jika token tidak tersedia langsung
  const params = new URLSearchParams(query || "");
  const streamToken = token || params.get("token");

  console.log("MEDIAMTX AUTH DEBUG:", {
    action,
    path,
    protocol,
    tokenReceived: Boolean(streamToken),
    query,
  });

  if (action !== "read") {
    return res.sendStatus(401);
  }

  const validToken = validateStreamToken(streamToken, path);

  if (!validToken) {
    console.log("AUTH DITOLAK: TOKEN ATAU PATH TIDAK VALID");
    return res.sendStatus(401);
  }

  console.log("AUTH BERHASIL:", path);

  return res.sendStatus(200);
};
