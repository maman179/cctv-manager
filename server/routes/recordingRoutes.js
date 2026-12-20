import express from "express";

import {
  startRecording,
  stopRecording,
  recordingStatus,
} from "../controllers/recordingController.js";

import { authRequired } from "../middleware/authMiddleware.js";

const router = express.Router();

// START RECORDING
router.get("/start-record/:id", authRequired, startRecording);

// STOP RECORDING
router.get("/stop-record/:id", authRequired, stopRecording);

router.get("/status", authRequired, recordingStatus);

export default router;
