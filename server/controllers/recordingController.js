import db from "../database/sqlite.js";

import {
  startRecordingService,
  stopRecordingService,
  isRecording,
  getActiveRecordings,
} from "../services/recordingService.js";

// ==================================================
// CEK KEPEMILIKAN KAMERA
// ==================================================

function getUserCamera(userId, cameraId) {
  return db
    .prepare(
      `
      SELECT DISTINCT
        c.*,
        s.streamingid,
        s.name AS streaming_name
      FROM cameras c
      JOIN groupdetails gd ON gd.cameraid = c.cameraid
      JOIN groups g ON g.groupid = gd.idgroup
      JOIN streamings s ON s.streamingid = g.idstreaming
      WHERE s.userid = ?
        AND c.cameraid = ?
      `,
    )
    .get(userId, cameraId);
}

// ==================================================
// START RECORDING
// ==================================================

export const startRecording = (req, res) => {
  try {
    const user = req.session.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    // DEKLARASIKAN DAHULU
    const userId = user.id || user.userid;
    const username = user.username;
    const cameraId = String(req.params.id || "").trim();

    // DEBUG
    console.log("========== RECORDING DEBUG ==========");
    console.log("SESSION USER:", user);
    console.log("USER ID:", userId);
    console.log("CAMERA ID:", cameraId);

    const camera = getUserCamera(userId, cameraId);

    console.log("CAMERA RESULT:", camera);
    console.log("=====================================");

    if (!camera) {
      return res.status(404).json({
        success: false,
        message: "Camera not found",
      });
    }

    // LANJUTKAN KODE START RECORDING

    if (isRecording(userId, cameraId)) {
      return res.status(400).json({
        success: false,
        message: "Recording sudah berjalan",
      });
    }

    const result = startRecordingService({
      userId,
      username,
      camera,
      triggerType: "manual",
    });

    return res.json({
      success: true,
      message: "Recording berhasil dimulai",
      ...result,
    });
  } catch (error) {
    console.error("START RECORDING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal memulai recording",
      error: error.message,
    });
  }
};

// ==================================================
// STOP RECORDING
// ==================================================

export const stopRecording = async (req, res) => {
  try {
    const user = req.session.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const userId = user.id || user.userid;
    const cameraId = String(req.params.id || "").trim();

    if (!cameraId) {
      return res.status(400).json({
        success: false,
        message: "ID kamera tidak valid",
      });
    }

    const camera = getUserCamera(userId, cameraId);

    if (!camera) {
      return res.status(404).json({
        success: false,
        message: "Camera not found",
      });
    }

    const result = await stopRecordingService(userId, cameraId);

    return res.json({
      success: true,
      message: "Recording berhasil dihentikan",
      ...result,
    });
  } catch (error) {
    console.error("STOP RECORDING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menghentikan recording",
      error: error.message,
    });
  }
};

// ==================================================
// STATUS RECORDING
// ==================================================

export const recordingStatus = (req, res) => {
  try {
    const user = req.session.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const userId = user.id || user.userid;

    return res.json({
      success: true,
      recordings: getActiveRecordings().filter((rec) => rec.userid === userId),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
