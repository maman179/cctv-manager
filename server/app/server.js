import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import cors from "cors";

import "../database/init.js";

import getLocalIP from "../helpers/getLocalIP.js";
import loadCameras from "../helpers/loadCameras.js";

import {
  startMediaMTX,
  generateMediaMTX,
} from "../services/mediamtxService.js";

import { startCameraPipeline } from "../services/ffmpegService.js";

import cookieParser from "cookie-parser";
import session from "express-session";

// Routes
import authRoutes from "../routes/authRoutes.js";
import cameraRoutes from "../routes/cameraRoutes.js";
import videoRoutes from "../routes/videoRoutes.js";
import recordingRoutes from "../routes/recordingRoutes.js";
import streamingRoutes from "../routes/streamingRoutes.js";
import espRoutes from "../routes/espRoutes.js";
import nvrRoutes from "../routes/nvrRoutes.js";
import streamAuthRoutes from "../routes/streamAuthRoutes.js";
import apiRoutes from "../routes/api.js";

dotenv.config();

// INISIALISASI EXPRESS
const app = express();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ROOT PROJECT
const ROOT_DIR = path.resolve(__dirname, "..");

// KONFIGURASI PORT
const PORT = Number(process.env.PORT) || 3001;

// LOKASI FOLDER
const CLIENT_DIST = path.join(ROOT_DIR, "client-dist");

// RECORDS
const RECORDS_DIR = path.join(__dirname, "records");

fs.mkdirSync(RECORDS_DIR, { recursive: true });

// LOAD CAMERA
const cameras = await loadCameras();

// CORS CONFIGURATION
app.use(
  cors({
    origin: [
      `${process.env.LOCAL_IP}`,
      "http://127.0.0.1:5173",
      `${process.env.SERVER_IP}`,
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-API-KEY"],
  }),
);

// BODY PARSER
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// SESSION
app.use(cookieParser("secret"));

app.use(
  session({
    cookie: {
      maxAge: 1000 * 60 * 60,
      secure: false,
    },
    secret: "secret",
    resave: true,
    saveUninitialized: true,
  }),
);

// STATIC RECORDS
app.use("/records", express.static(RECORDS_DIR));

// REACT FRONTEND
app.use(express.static(CLIENT_DIST));

// GSAP
app.use(
  "/gsap",
  express.static(path.join(ROOT_DIR, "node_modules", "gsap", "dist")),
);

// STREAM AUTH
app.use("/", streamAuthRoutes);

// API ROUTES
app.use("/", authRoutes);
app.use("/", cameraRoutes);
app.use("/", streamingRoutes);
app.use("/", videoRoutes);
app.use("/", recordingRoutes);

app.use("/nvr", nvrRoutes);
app.use("/api/esp", espRoutes);
app.use("/api", apiRoutes);

// STREAM AUTH API
app.use("/api", streamAuthRoutes);

// SPA FALLBACK
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/records/")) {
    return next();
  }

  res.sendFile(path.join(CLIENT_DIST, "index.html"));
});

// START CAMERA PIPELINE
cameras.forEach((cam) => {
  startCameraPipeline(cam);
});

// START SERVER
const server = app.listen(PORT, "0.0.0.0", async () => {
  const ip = getLocalIP();

  console.log("🚀 Server running at:");
  console.log(` -> http://localhost:${PORT}`);
  console.log(` -> http://${ip}:${PORT}`);

  try {
    await generateMediaMTX();
    await startMediaMTX();

    console.log("✅ MediaMTX berhasil dijalankan");
  } catch (error) {
    console.error("❌ MediaMTX error:", error);
  }
});

export default server;
