import express from "express";

import {
  scanNVR,
  getNVRScanProgress,
  reactGetNVRs,
  reactAddNVR,
  reactUpdateNVR,
  reactDeleteNVR,
} from "../controllers/nvrController.js";

import { authRequired } from "../middleware/authMiddleware.js";

const router = express.Router();

// SCAN NVR
router.get("/scan", authRequired, scanNVR);
router.get("/scan/progress", authRequired, getNVRScanProgress);

// API MANAGEMENT REACT
router.get("/api/management/nvrs", authRequired, reactGetNVRs);
router.post("/api/management/nvrs", authRequired, reactAddNVR);
router.put("/api/management/nvrs/:nvrId", authRequired, reactUpdateNVR);
router.delete("/api/management/nvrs/:nvrId", authRequired, reactDeleteNVR);

export default router;
