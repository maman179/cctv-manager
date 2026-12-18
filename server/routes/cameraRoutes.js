import express from "express";

import {
  cameraList,
  cameraDetail,
  addManualCameraForm,
  saveManualCamera,
  validateManualCamera,
  addScannedCameraForm,
  saveScannedCamera,
  validateScannedCamera,
  editCameraForm,
  updateCamera,
  validateUpdateCamera,
  scanCamera,
  getScanProgress,
  reactScanCamera,
  reactCameraList,
  reactSaveManualCamera,
  reactUpdateCamera,
  deleteCamera,
} from "../controllers/cameraController.js";

import { authRequired } from "../middleware/authMiddleware.js";

const router = express.Router();

// DAFTAR KAMERA
router.get("/list", authRequired, cameraList);

// SCAN ONVIF
router.get("/scan", authRequired, scanCamera);

// TAMBAH CAMERA MANUAL
router.get("/camera/add-manual", authRequired, addManualCameraForm);

router.post(
  "/camera/add",
  authRequired,
  validateManualCamera,
  saveManualCamera,
);

// TAMBAH CAMERA VIA SCAN
router.get("/camera/add/:id", authRequired, addScannedCameraForm);

router.post("/camera", authRequired, validateScannedCamera, saveScannedCamera);

// EDIT CAMERA
router.get("/camera/edit/:name", authRequired, editCameraForm);

router.put("/camera/update", authRequired, validateUpdateCamera, updateCamera);

// DETAIL CAMERA
router.get("/camera/:id", authRequired, cameraDetail);

// DELETE CAMERA
router.delete("/camera/:id", authRequired, deleteCamera);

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
