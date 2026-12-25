import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { app as electronApp } from "electron";
import db from "../database/sqlite.js";

let mediamtxProcess = null;

// LOKASI MEDIAMTX
const BASE_DIR = electronApp.isPackaged ? process.resourcesPath : process.cwd();

// Lokasi executable
const MEDIAMTX_PATH = path.join(BASE_DIR, "mediamtx.exe");

// Lokasi konfigurasi
const CONFIG_PATH = path.join(process.cwd(), "app", "mediamtx.yml");

// GENERATE KONFIGURASI MEDIAMTX
export function generateMediaMTX() {
  const cams = db
    .prepare(
      `
      SELECT DISTINCT
        c.cameraid,
        c.rtsp
      FROM user_cameras uc
      INNER JOIN cameras c
        ON c.cameraid = uc.cameraid
      WHERE c.rtsp IS NOT NULL
        AND c.rtsp != ''
      ORDER BY c.cameraid ASC
    `,
    )
    .all();

  let config = `logLevel: info

api: yes
apiAddress: 127.0.0.1:9997

rtsp: yes
rtspAddress: :8554

rtmp: yes
rtmpAddress: :1935

hls: yes
hlsAddress: :8888

webrtc: yes
webrtcAddress: :8889

authMethod: http
authHTTPAddress: http://127.0.0.1:3001/api/mediamtx/auth

paths:
`;

  cams.forEach((cam) => {
    const id = `cam${cam.cameraid}`;

    config += `
  ${id}:
    source: "${cam.rtsp}"
    sourceProtocol: tcp
    sourceOnDemand: no
`;
  });

  config += `
  live/mobile1:
    source: publisher
`;

  fs.mkdirSync(BASE_DIR, { recursive: true });

  fs.writeFileSync(CONFIG_PATH, config, "utf8");

  console.log("JUMLAH KAMERA:", cams.length);
  console.log("DATA CAMERA:", cams);
  console.log("MediaMTX executable:", MEDIAMTX_PATH);
  console.log("MediaMTX config:", CONFIG_PATH);

  return CONFIG_PATH;
}

// START MEDIAMTX
export function startMediaMTX() {
  if (mediamtxProcess && mediamtxProcess.exitCode === null) {
    console.log("MediaMTX already running");
    return;
  }

  if (!fs.existsSync(MEDIAMTX_PATH)) {
    console.error("MediaMTX executable tidak ditemukan:", MEDIAMTX_PATH);
    return;
  }

  if (!fs.existsSync(CONFIG_PATH)) {
    console.error("MediaMTX config tidak ditemukan:", CONFIG_PATH);
    return;
  }

  console.log("Menjalankan MediaMTX...");

  mediamtxProcess = spawn(MEDIAMTX_PATH, [CONFIG_PATH], {
    cwd: BASE_DIR,
    windowsHide: true,
  });

  mediamtxProcess.stdout.on("data", (data) => {
    console.log("[MediaMTX]", data.toString());
  });

  mediamtxProcess.stderr.on("data", (data) => {
    console.error("[MediaMTX ERROR]", data.toString());
  });

  mediamtxProcess.on("error", (error) => {
    console.error("MediaMTX spawn error:", error);
    mediamtxProcess = null;
  });

  mediamtxProcess.on("exit", (code) => {
    console.log("MediaMTX stopped:", code);
    mediamtxProcess = null;
  });
}

// RELOAD KONFIGURASI TANPA RESTART SERVER
export function reloadMediaMTXConfig() {
  try {
    const configPath = generateMediaMTX();

    console.log("[MediaMTX] Config berhasil dibuat:", configPath);

    return true;
  } catch (error) {
    console.error("[MediaMTX] Gagal membuat config:", error);
    return false;
  }
}

// STOP MEDIAMTX
export async function stopMediaMTX() {
  if (!mediamtxProcess) {
    return;
  }

  const processToStop = mediamtxProcess;

  await new Promise((resolve) => {
    processToStop.once("exit", resolve);
    processToStop.kill();
  });

  mediamtxProcess = null;

  console.log("MediaMTX berhasil dihentikan");
}

// RESTART MEDIAMTX

export async function restartMediaMTX() {
  console.log("Restart MediaMTX...");
  await stopMediaMTX();
  generateMediaMTX();
  startMediaMTX();
}
