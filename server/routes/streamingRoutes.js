import express from "express";

import {
  saveCameraToGroup,
  addCameraToGroupForm,
  addStreamingPage,
  saveStreaming,
  deleteStreaming,
  viewStreaming,
  deleteGroupFromStreaming,
  addGroupForm,
  saveGroup,
  getCamerasByStream,
  previewStream,
  editGroupForm,
  updateGroup,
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

//ExpressJS
// Form tambah streaming
router.get("/add-streaming", authRequired, addStreamingPage);

// Proses tambah streaming
router.post("/save-streaming", authRequired, saveStreaming);

// GROUP STREAMING

// Tampilkan form tambah group
router.get("/stream/:id/add-group", authRequired, addGroupForm);

// Proses tambah group
router.post("/stream/:id/add-group", authRequired, saveGroup);

// Hapus group dalam streaming
router.post(
  "/view/group/delete/:streamId",
  authRequired,
  deleteGroupFromStreaming,
);

// VIEW STREAMING
router.get("/view/:id", authRequired, viewStreaming);

// Hapus streaming
router.delete("/stream/:id", authRequired, deleteStreaming);
router.get("/group/:id/add-camera", authRequired, addCameraToGroupForm);
router.post("/group/:id/add-camera", authRequired, saveCameraToGroup);

// PREVIEW STREAMING
router.get("/stream/:streamId/preview", authRequired, previewStream);

//Edit Group
router.get("/group/:id/edit", authRequired, editGroupForm);
router.post("/group/:id/edit", authRequired, updateGroup);

// API CAMERA BERDASARKAN STREAMING
router.get("/api/stream/:streamId/cameras", authRequired, getCamerasByStream);

export default router;
