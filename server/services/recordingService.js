import { spawn } from "child_process";
import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";
import { app } from "electron";

import db from "../database/sqlite.js";
import getUserRecordFolder from "../helpers/getUserRecordFolder.js";
import { createStreamToken } from "./streamAuthService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SERVER_DIR = path.resolve(__dirname, "..");

const FFMPEG_PATH = app.isPackaged
  ? path.join(process.resourcesPath, "ffmpeg.exe")
  : path.join(SERVER_DIR, "ffmpeg.exe");

const RTSP = process.env.RTSP_URL || "rtsp://127.0.0.1:8554";

console.log("RECORDING FFMPEG:", FFMPEG_PATH);
console.log("FFMPEG EXISTS:", fs.existsSync(FFMPEG_PATH));

// PENYIMPANAN PROSES RECORDING
const recordMap = new Map();

// KEY UNIK USER DAN CAMERA
function getRecordKey(userId, cameraId) {
  return `${userId}:${cameraId}`;
}

// CEK STATUS RECORDING
export function isRecording(userId, cameraId) {
  return recordMap.has(getRecordKey(userId, cameraId));
}

// AMBIL SEMUA RECORDING AKTIF
export function getActiveRecordings() {
  return [...recordMap.values()].map((rec) => ({
    recordingid: rec.recordingid,
    userid: rec.userid,
    cameraid: rec.cameraid,
    filename: rec.filename,
    started: rec.started,
    trigger_type: rec.triggerType,
  }));
}

// ==================================================
// START RECORDING
// ==================================================

export function startRecordingService({
  userId,
  username,
  camera,
  triggerType = "manual",
  isAdmin = false,
}) {
  const cameraId = String(camera.cameraid);

  const recordKey = getRecordKey(userId, cameraId);

  if (recordMap.has(recordKey)) {
    throw new Error("Recording kamera sudah berjalan");
  }

  if (!fs.existsSync(FFMPEG_PATH)) {
    throw new Error("FFmpeg tidak ditemukan");
  }

  if (!camera.rtsp1) {
    throw new Error("RTSP kamera tidak tersedia");
  }

  const userFolder = getUserRecordFolder(username);

  const streamingName = camera.streaming_name || "Streaming";
  const cameraName = camera.name || "Camera";

  const safeName = (value) =>
    String(value)
      .trim()
      .replace(/[<>:"/\\|?*]/g, "_")
      .replace(/\s+/g, "_");

  const date = new Date();

  const tanggal = [
    String(date.getDate()).padStart(2, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    date.getFullYear(),
  ].join("");

  const baseFilename = `${safeName(streamingName)}_${safeName(cameraName)}_${tanggal}`;

  const filename = `${baseFilename}.ts`;
  const filepath = path.join(userFolder, filename);

  // BUAT TOKEN MEDIA MTX
  const tokenData = createStreamToken(userId, cameraId, isAdmin);

  // RTSP DENGAN TOKEN
  const streamURL = `${RTSP}/cam${cameraId}?token=${encodeURIComponent(tokenData.token)}`;

  console.log("START RECORDING:", camera.name);
  console.log("RECORDING PATH:", `cam${cameraId}`);

  const args = [
    "-rtsp_transport",
    "tcp",
    "-i",
    streamURL,
    "-c:v",
    "copy",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-y",
    filepath,
  ];

  const rec = spawn(FFMPEG_PATH, args, {
    stdio: ["pipe", "ignore", "pipe"],
    windowsHide: true,
  });

  // INSERT RIWAYAT
  const result = db
    .prepare(
      `
    INSERT INTO recording_history (
      userid,
      cameraid,
      filename,
      file_path,
      trigger_type,
      status
    )
    VALUES (?, ?, ?, ?, ?, 'recording')
  `,
    )
    .run(userId, cameraId, filename, filepath, triggerType);

  const recording = db
    .prepare(
      `
    SELECT recordingid
    FROM recording_history
    WHERE userid = ?
      AND cameraid = ?
      AND file_path = ?
  `,
    )
    .get(userId, cameraId, filepath);

  const recObj = {
    proc: rec,
    recordingid: recording.recordingid,
    userid: userId,
    username,
    cameraid: cameraId,
    filename,
    filepath,
    triggerType,
    started: false,
    startedAt: Date.now(),
    stopping: false,
  };

  recordMap.set(recordKey, recObj);

  rec.on("spawn", () => {
    recObj.started = true;
    console.log("RECORDING ACTIVE:", cameraId);
  });

  rec.stderr.on("data", (data) => {
    const message = data.toString().trim();

    if (message && !message.includes("frame=")) {
      console.log(`[RECORDING ${cameraId}] ${message}`);
    }
  });

  rec.on("error", (err) => {
    console.error("FFMPEG RECORDING ERROR:", err);

    db.prepare(
      `
      UPDATE recording_history
      SET status = 'failed',
          ended_at = CURRENT_TIMESTAMP,
          error_message = ?
      WHERE recordingid = ?
    `,
    ).run(err.message, recObj.recordingid);

    recordMap.delete(recordKey);
  });

  rec.on("close", (code, signal) => {
    console.log(
      `RECORDING PROCESS CLOSED: ${cameraId}, code=${code}, signal=${signal}`,
    );

    if (!recObj.stopping) {
      db.prepare(
        `
        UPDATE recording_history
        SET status = 'failed',
            ended_at = CURRENT_TIMESTAMP,
            error_message = ?
        WHERE recordingid = ?
      `,
      ).run(
        `FFmpeg berhenti tidak normal. Code: ${code}, signal: ${signal}`,
        recObj.recordingid,
      );

      recordMap.delete(recordKey);
    }
  });

  return {
    recordingid: recObj.recordingid,
    filename,
    cameraid: cameraId,
  };
}

// ==================================================
// STOP RECORDING
// ==================================================

export function stopRecordingService(userId, cameraId) {
  const recordKey = getRecordKey(userId, cameraId);

  const recObj = recordMap.get(recordKey);

  if (!recObj) {
    throw new Error("Tidak ada proses recording");
  }

  if (recObj.stopping) {
    throw new Error("Recording sedang dihentikan");
  }

  recObj.stopping = true;

  return new Promise((resolve, reject) => {
    const inputFile = recObj.filepath;
    const outputFile = inputFile.replace(/\.ts$/i, ".mp4");

    let finished = false;

    function fail(message) {
      if (finished) return;

      finished = true;

      db.prepare(
        `
        UPDATE recording_history
        SET status = 'failed',
            ended_at = CURRENT_TIMESTAMP,
            error_message = ?
        WHERE recordingid = ?
      `,
      ).run(message, recObj.recordingid);

      recordMap.delete(recordKey);

      reject(new Error(message));
    }

    recObj.proc.once("close", (code) => {
      if (code !== 0) {
        return fail(`FFmpeg gagal berhenti normal. Code: ${code}`);
      }

      if (!fs.existsSync(inputFile)) {
        return fail("File rekaman TS tidak ditemukan");
      }

      console.log("CONVERT:", inputFile);

      const conv = spawn(
        FFMPEG_PATH,
        [
          "-i",
          inputFile,
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          "-movflags",
          "+faststart",
          "-y",
          outputFile,
        ],
        {
          stdio: ["ignore", "ignore", "pipe"],
          windowsHide: true,
        },
      );

      conv.stderr.on("data", (data) => {
        const message = data.toString().trim();

        if (message && !message.includes("frame=")) {
          console.log(`[CONVERT] ${message}`);
        }
      });

      conv.on("error", (err) => {
        fail(`Gagal menjalankan konversi: ${err.message}`);
      });

      conv.on("close", (convertCode) => {
        if (finished) return;

        if (convertCode !== 0) {
          return fail(`Konversi MP4 gagal. Code: ${convertCode}`);
        }

        try {
          const stat = fs.statSync(outputFile);

          const duration = Math.max(
            0,
            Math.floor((Date.now() - recObj.startedAt) / 1000),
          );

          db.prepare(
            `
            UPDATE recording_history
            SET filename = ?,
                file_path = ?,
                status = 'completed',
                ended_at = CURRENT_TIMESTAMP,
                duration = ?,
                file_size = ?,
                error_message = NULL
            WHERE recordingid = ?
          `,
          ).run(
            path.basename(outputFile),
            outputFile,
            duration,
            stat.size,
            recObj.recordingid,
          );

          fs.unlinkSync(inputFile);

          recordMap.delete(recordKey);

          finished = true;

          console.log("RECORDING COMPLETED:", outputFile);

          resolve({
            recordingid: recObj.recordingid,
            filename: path.basename(outputFile),
            filepath: outputFile,
            duration,
            filesize: stat.size,
          });
        } catch (err) {
          fail(err.message);
        }
      });
    });

    // PERINTAH STOP FFMPEG
    recObj.proc.stdin.end("q\n");
  });
}
