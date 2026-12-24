import express from "express";
import { body } from "express-validator";

import db from "../database/sqlite.js";

import {
  reactLogin,
  reactMe,
  reactLogout,
  reactRegister,
} from "../controllers/authController.js";

const router = express.Router();

/// ================= API AUTH REACT =================
router.post("/api/auth/register", reactRegister);
router.post("/api/auth/login", reactLogin);
router.get("/api/auth/me", reactMe);
router.post("/api/auth/logout", reactLogout);

export default router;
