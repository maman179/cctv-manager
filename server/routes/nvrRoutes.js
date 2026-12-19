import express from "express";

import {
  scanNVR,
  getNVRScanProgress,
  nvrList,
  reactGetNVRs,
  reactAddNVR,
  reactUpdateNVR,
  reactDeleteNVR,
} from "../controllers/nvrController.js";

import { authRequired } from "../middleware/authMiddleware.js";

const router = express.Router();

// API MANAGEMENT REACT
router.get("/api/management/nvrs", authRequired, reactGetNVRs);
router.post("/api/management/nvrs", authRequired, reactAddNVR);
router.put("/api/management/nvrs/:nvrId", authRequired, reactUpdateNVR);
router.delete("/api/management/nvrs/:nvrId", authRequired, reactDeleteNVR);

// SCAN NVR
router.get("/scan", authRequired, scanNVR);
router.get("/scan/progress", authRequired, getNVRScanProgress);

// EJS LAMA
router.get("/", authRequired, nvrList);

export default router;
