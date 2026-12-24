import { validationResult } from "express-validator";
import db from "../database/sqlite.js";
import bcrypt from "bcrypt";

import {
  generateMediaMTX,
  startMediaMTX,
  restartMediaMTX,
} from "../services/mediamtxService.js";

//REGISTER REACT
export const reactRegister = async (req, res) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(422).json({
        success: false,
        message: errors.array()[0].msg,
        errors: errors.array(),
      });
    }

    const { username, email, password } = req.body;

    // Periksa username
    const existingUsername = db
      .prepare(`SELECT userid FROM users WHERE username = ? COLLATE NOCASE`)
      .get(username.trim());

    if (existingUsername) {
      return res.status(409).json({
        success: false,
        message: "Username sudah digunakan",
      });
    }

    // Periksa email
    const existingEmail = db
      .prepare(`SELECT userid FROM users WHERE email = ? COLLATE NOCASE`)
      .get(email.trim());

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "Email sudah terdaftar",
      });
    }

    // Hash password
    const hash = await bcrypt.hash(password, 10);

    // Simpan user
    db.prepare(
      `
      INSERT INTO users (username, email, password, role)
      VALUES (?, ?, ?, ?)
    `,
    ).run(username.trim(), email.trim(), hash, "user");

    return res.status(201).json({
      success: true,
      message: "Registrasi berhasil. Silakan login.",
    });
  } catch (err) {
    console.error("REACT REGISTER ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan saat registrasi",
    });
  }
};

// LOGIN REACT
export const reactLogin = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: "Username/email dan password wajib diisi",
      });
    }

    // Cari user di SQLite
    const user = db
      .prepare(
        `
      SELECT userid, username, email, password, role
      FROM users
      WHERE username = ? COLLATE NOCASE
         OR email = ? COLLATE NOCASE
    `,
      )
      .get(username.trim(), username.trim());

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Akun tidak ditemukan",
      });
    }

    // Verifikasi password
    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({
        success: false,
        message: "Password salah",
      });
    }

    // Buat session baru
    req.session.regenerate((err) => {
      if (err) {
        console.error("SESSION ERROR:", err);

        return res.status(500).json({
          success: false,
          message: "Gagal membuat session",
        });
      }

      req.session.user = {
        id: user.userid,
        username: user.username,
        email: user.email,
        role: user.role,
      };

      req.session.save((err) => {
        if (err) {
          console.error("SAVE SESSION ERROR:", err);

          return res.status(500).json({
            success: false,
            message: "Gagal menyimpan session",
          });
        }

        return res.json({
          success: true,
          message: "Login berhasil",
          user: {
            id: user.userid,
            username: user.username,
            email: user.email,
            role: user.role,
          },
        });
      });
    });
  } catch (err) {
    console.error("REACT LOGIN ERROR:", err);

    res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server",
    });
  }
};

// CEK SESSION REACT
export const reactMe = (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: "Belum login",
    });
  }

  return res.json({
    success: true,
    user: req.session.user,
  });
};

// LOGOUT REACT
export const reactLogout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message: "Gagal logout",
      });
    }

    res.clearCookie("connect.sid");

    return res.json({
      success: true,
      message: "Berhasil logout",
    });
  });
};
