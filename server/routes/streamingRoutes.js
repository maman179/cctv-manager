import express from "express";

import {
  getCamerasByStream,
  reactSaveStreaming,
  reactGetGroupOptions,
  reactSaveGroup,
  reactAddCameraToGroup,
  reactUpdateGroup,
  reactDeleteGroup,
  reactGetStreamings,
  reactUpdateStreaming,
  reactDeleteStreaming,
} from "../controllers/streamingController.js";

import { authRequired } from "../middleware/authMiddleware.js";

const router = express.Router();

// API STREAMING REACT
router.get("/api/management/streamings", reactGetStreamings);
router.post("/api/streamings", authRequired, reactSaveStreaming);
router.put("/api/management/streamings/:streamingId", reactUpdateStreaming);
router.delete("/api/management/streamings/:streamingId", reactDeleteStreaming);

// API GROUP REACT
router.get("/api/management/group-options", authRequired, reactGetGroupOptions);
router.post("/api/stream/:streamId/groups", authRequired, reactSaveGroup);
router.post("/api/group/:groupId/cameras", authRequired, reactAddCameraToGroup);
router.put("/api/group/:groupId", reactUpdateGroup);
router.delete("/api/group/:groupId", reactDeleteGroup);

// API CAMERA BERDASARKAN STREAMING
router.get("/api/stream/:streamId/cameras", authRequired, getCamerasByStream);

export default router;
