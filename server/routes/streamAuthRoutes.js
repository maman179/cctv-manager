import express from "express";

import {
  getStreamToken,
  authenticateMediaMTX,
} from "../controllers/streamAuthController.js";

import { authRequired } from "../middleware/authRequired.js";

const router = express.Router();

router.get("/stream-token/:id", authRequired, getStreamToken);

router.post("/mediamtx/auth", authenticateMediaMTX);

export default router;
