import express from "express";

import {
  reactCameraList,
  reactSaveManualCamera,
  reactUpdateCamera,
  deleteCamera,
  reactScanCamera,
  getScanProgress,
} from "../controllers/cameraController.js";

import { authRequired } from "../middleware/authMiddleware.js";

const router = express.Router();

//REACT
//Menampilkan List Camera
router.get("/api/management/cameras", authRequired, reactCameraList);

//Simpan Camera Manual
router.post("/api/management/cameras", authRequired, reactSaveManualCamera);

//update camera
router.put("/api/management/cameras/:id", authRequired, reactUpdateCamera);

//Hapus Kamera
router.delete("/api/management/cameras/:id", authRequired, deleteCamera);

//SCAN CAMERA ONVIF
router.post("/api/management/cameras/scan", authRequired, reactScanCamera);

// REACT SCAN PROGRESS
router.get(
  "/api/management/cameras/scan/progress",
  authRequired,
  getScanProgress,
);

export default router;
