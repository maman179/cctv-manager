import db from "../database/sqlite.js";
import { reloadFFmpeg } from "../services/ffmpegService.js";
import { randomBytes } from "crypto";

// API CAMERA BERDASARKAN STREAMING
export const getCamerasByStream = (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.status(401).json({
        error: "Unauthorized",
      });
    }

    const stream = db
      .prepare(
        `
      SELECT streamingid FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(req.params.streamId, userId);

    if (!stream) {
      return res.status(404).json({
        error: "Streaming not found",
      });
    }

    const cameras = db
      .prepare(
        `
  SELECT DISTINCT
    c.*,
    g.groupid,
    g.groupname
  FROM cameras c
  JOIN user_cameras uc
    ON uc.cameraid = c.cameraid
   AND uc.userid = ?
  JOIN groupdetails gd
    ON gd.cameraid = c.cameraid
  JOIN groups g
    ON g.groupid = gd.idgroup
  WHERE g.idstreaming = ?
  ORDER BY g.groupid, c.cameraid
`,
      )
      .all(userId, stream.streamingid);

    return res.json(cameras);
  } catch (err) {
    console.error("GET CAMERAS BY STREAM ERROR:", err);

    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// API SAVE STREAMING REACT
export const reactSaveStreaming = (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    const name = String(req.body.name || "").trim();
    const location = String(req.body.location || "").trim();

    if (!name) {
      return res.status(422).json({
        success: false,
        message: "Nama streaming wajib diisi.",
      });
    }

    const result = db
      .prepare(
        `
        INSERT INTO streamings (name, location, userid)
        VALUES (?, ?, ?)
      `,
      )
      .run(name, location, userId);

    const stream = db
      .prepare(
        `
        SELECT streamingid, name, location, userid
        FROM streamings
        WHERE rowid = ?
      `,
      )
      .get(result.lastInsertRowid);

    return res.status(201).json({
      success: true,
      message: "Streaming berhasil ditambahkan.",
      streaming: stream,
    });
  } catch (error) {
    console.error("REACT SAVE STREAMING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menyimpan streaming.",
    });
  }
};

// REACT - AMBIL DATA FORM GROUP
export const reactGetGroupOptions = (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    // Ambil streaming milik user
    const streamings = db
      .prepare(
        `
      SELECT streamingid, name, location
      FROM streamings
      WHERE userid = ?
      ORDER BY name ASC
    `,
      )
      .all(userId);

    // Ambil kamera milik user
    const cameras = db
      .prepare(
        `
      SELECT c.cameraid, c.name, c.ip
      FROM cameras c
      JOIN user_cameras uc
        ON uc.cameraid = c.cameraid
      WHERE uc.userid = ?
      ORDER BY c.name ASC
    `,
      )
      .all(userId);

    // Ambil daftar group milik user
    const groups = db
      .prepare(
        `
      SELECT
        g.groupid,
        g.groupname,
        g.idstreaming,
        s.name AS streaming_name,
        COUNT(gd.cameraid) AS totalCamera
      FROM groups g
      JOIN streamings s
        ON s.streamingid = g.idstreaming
      LEFT JOIN groupdetails gd
        ON gd.idgroup = g.groupid
      WHERE s.userid = ?
      GROUP BY g.groupid
      ORDER BY g.groupname ASC
    `,
      )
      .all(userId);

    return res.json({
      success: true,
      streamings,
      cameras,
      groups,
    });
  } catch (error) {
    console.error("REACT GET GROUP OPTIONS:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data group.",
    });
  }
};

// REACT - SIMPAN GROUP
export const reactSaveGroup = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const streamId = String(req.params.streamId || "").trim();

    const name = String(req.body.name || "").trim();
    const cameraIds = req.body.cameraIds;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    if (!name) {
      return res.status(422).json({
        success: false,
        message: "Nama group wajib diisi.",
      });
    }

    if (!cameraIds || !Array.isArray(cameraIds) || cameraIds.length === 0) {
      return res.status(422).json({
        success: false,
        message: "Pilih minimal satu kamera.",
      });
    }

    // Pastikan streaming milik user
    const stream = db
      .prepare(
        `
      SELECT streamingid
      FROM streamings
      WHERE streamingid = ?
        AND userid = ?
    `,
      )
      .get(streamId, userId);

    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Streaming tidak ditemukan.",
      });
    }

    const selectedIds = [
      ...new Set(cameraIds.map((id) => String(id).trim()).filter(Boolean)),
    ];

    // Pastikan semua kamera milik user
    const checkCamera = db.prepare(`
      SELECT cameraid
      FROM user_cameras
      WHERE userid = ?
        AND cameraid = ?
    `);

    for (const cameraId of selectedIds) {
      if (!checkCamera.get(userId, cameraId)) {
        return res.status(403).json({
          success: false,
          message: "Ada kamera yang bukan milik akun Anda.",
        });
      }
    }

    const saveTransaction = db.transaction(() => {
      const groupId = randomBytes(12).toString("hex");

      // Simpan group
      db.prepare(
        `
        INSERT INTO groups (
          groupid,
          groupname,
          idstreaming
        )
        VALUES (?, ?, ?)
      `,
      ).run(groupId, name, streamId);

      // Simpan relasi kamera
      const insertDetail = db.prepare(`
        INSERT INTO groupdetails (
          idgroup,
          cameraid
        )
        VALUES (?, ?)
      `);

      for (const cameraId of selectedIds) {
        insertDetail.run(groupId, cameraId);
      }

      return groupId;
    });

    const groupId = saveTransaction();

    // Perbarui pipeline FFmpeg
    await reloadFFmpeg();

    return res.status(201).json({
      success: true,
      message: "Group berhasil dibuat dan kamera berhasil ditambahkan.",
      groupId,
    });
  } catch (error) {
    console.error("REACT SAVE GROUP ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Group gagal diproses. Periksa log server.",
    });
  }
};

// REACT: TAMBAH KAMERA KE GROUP
export const reactAddCameraToGroup = (req, res) => {
  try {
    const userId = req.session.user?.id;
    const groupId = String(req.params.groupId || "").trim();
    const cameraId = String(req.body.cameraId || "").trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    if (!groupId || !cameraId) {
      return res.status(400).json({
        success: false,
        message: "Group dan kamera wajib dipilih.",
      });
    }

    // PASTIKAN GROUP MILIK USER
    const group = db
      .prepare(
        `
      SELECT g.groupid, g.groupname
      FROM groups g
      JOIN streamings s ON s.streamingid = g.idstreaming
      WHERE g.groupid = ?
        AND s.userid = ?
    `,
      )
      .get(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group tidak ditemukan.",
      });
    }

    // PASTIKAN KAMERA MILIK USER
    const camera = db
      .prepare(
        `
      SELECT c.cameraid, c.name
      FROM cameras c
      JOIN user_cameras uc ON uc.cameraid = c.cameraid
      WHERE c.cameraid = ?
        AND uc.userid = ?
    `,
      )
      .get(cameraId, userId);

    if (!camera) {
      return res.status(404).json({
        success: false,
        message: "Kamera tidak ditemukan pada akun Anda.",
      });
    }

    // CEK KAMERA SUDAH ADA DI GROUP
    const duplicate = db
      .prepare(
        `
      SELECT detailgroupid
      FROM groupdetails
      WHERE idgroup = ?
        AND cameraid = ?
    `,
      )
      .get(groupId, cameraId);

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Kamera sudah terdaftar pada Group ini.",
      });
    }

    // SIMPAN KAMERA KE GROUP
    db.prepare(
      `
      INSERT INTO groupdetails (
        detailgroupid,
        idgroup,
        cameraid
      )
      VALUES (?, ?, ?)
    `,
    ).run(randomBytes(12).toString("hex"), groupId, cameraId);

    return res.json({
      success: true,
      message: `Kamera ${camera.name} berhasil ditambahkan ke ${group.groupname}.`,
    });
  } catch (error) {
    console.error("REACT ADD CAMERA TO GROUP:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menambahkan kamera ke Group: " + error.message,
    });
  }
};

// REACT - UPDATE GROUP
export const reactUpdateGroup = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const groupId = String(req.params.groupId || "").trim();
    const groupname = String(req.body.groupname || "").trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    if (!groupId) {
      return res.status(400).json({
        success: false,
        message: "ID group tidak valid.",
      });
    }

    if (!groupname) {
      return res.status(422).json({
        success: false,
        message: "Nama group wajib diisi.",
      });
    }

    // Pastikan group merupakan milik user
    const group = db
      .prepare(
        `
        SELECT g.groupid
        FROM groups g
        JOIN streamings s
          ON s.streamingid = g.idstreaming
        WHERE g.groupid = ?
          AND s.userid = ?
      `,
      )
      .get(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group tidak ditemukan.",
      });
    }

    // Update nama group saja.
    // Relasi kamera tidak diubah.
    db.prepare(
      `
      UPDATE groups
      SET groupname = ?
      WHERE groupid = ?
    `,
    ).run(groupname, groupId);

    await reloadFFmpeg();

    return res.json({
      success: true,
      message: "Group berhasil diperbarui.",
    });
  } catch (error) {
    console.error("REACT UPDATE GROUP ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui group.",
    });
  }
};

// REACT - DELETE GROUP
export const reactDeleteGroup = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const groupId = String(req.params.groupId || "").trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    if (!groupId) {
      return res.status(400).json({
        success: false,
        message: "ID group tidak valid.",
      });
    }

    // Pastikan group milik user
    const group = db
      .prepare(
        `
        SELECT g.groupid
        FROM groups g
        JOIN streamings s
          ON s.streamingid = g.idstreaming
        WHERE g.groupid = ?
          AND s.userid = ?
      `,
      )
      .get(groupId, userId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group tidak ditemukan.",
      });
    }

    // Hapus group dan relasi kameranya dalam satu transaksi
    const deleteTransaction = db.transaction(() => {
      db.prepare(
        `
        DELETE FROM groupdetails
        WHERE idgroup = ?
      `,
      ).run(groupId);

      db.prepare(
        `
        DELETE FROM groups
        WHERE groupid = ?
      `,
      ).run(groupId);
    });

    deleteTransaction();

    await reloadFFmpeg();

    return res.json({
      success: true,
      message: "Group berhasil dihapus.",
    });
  } catch (error) {
    console.error("REACT DELETE GROUP ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menghapus group.",
    });
  }
};

// REACT - UPDATE STREAMING
export const reactUpdateStreaming = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const streamingId = String(req.params.streamingId || "").trim();

    const name = String(req.body.name || "").trim();
    const location = String(req.body.location || "").trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    if (!name) {
      return res.status(422).json({
        success: false,
        message: "Nama streaming wajib diisi.",
      });
    }

    const stream = db
      .prepare(
        `
      SELECT streamingid
      FROM streamings
      WHERE streamingid = ?
        AND userid = ?
    `,
      )
      .get(streamingId, userId);

    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Streaming tidak ditemukan.",
      });
    }

    db.prepare(
      `
      UPDATE streamings
      SET name = ?, location = ?
      WHERE streamingid = ?
        AND userid = ?
    `,
    ).run(name, location, streamingId, userId);

    await reloadFFmpeg();

    return res.json({
      success: true,
      message: "Streaming berhasil diperbarui.",
    });
  } catch (error) {
    console.error("REACT UPDATE STREAMING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal memperbarui streaming.",
    });
  }
};

// REACT - DELETE STREAMING
export const reactDeleteStreaming = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const streamingId = String(req.params.streamingId || "").trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    const stream = db
      .prepare(
        `
      SELECT streamingid
      FROM streamings
      WHERE streamingid = ?
        AND userid = ?
    `,
      )
      .get(streamingId, userId);

    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Streaming tidak ditemukan.",
      });
    }

    const deleteTransaction = db.transaction(() => {
      // Ambil semua group dalam streaming
      const groups = db
        .prepare(
          `
        SELECT groupid
        FROM groups
        WHERE idstreaming = ?
      `,
        )
        .all(streamingId);

      // Hapus relasi kamera setiap group
      const deleteDetails = db.prepare(`
        DELETE FROM groupdetails
        WHERE idgroup = ?
      `);

      for (const group of groups) {
        deleteDetails.run(group.groupid);
      }

      // Hapus semua group
      db.prepare(
        `
        DELETE FROM groups
        WHERE idstreaming = ?
      `,
      ).run(streamingId);

      // Hapus streaming
      db.prepare(
        `
        DELETE FROM streamings
        WHERE streamingid = ?
          AND userid = ?
      `,
      ).run(streamingId, userId);
    });

    deleteTransaction();

    await reloadFFmpeg();

    return res.json({
      success: true,
      message: "Streaming beserta seluruh group berhasil dihapus.",
    });
  } catch (error) {
    console.error("REACT DELETE STREAMING ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal menghapus streaming.",
    });
  }
};

// GET STREAMING UNTUK REACT
export const reactGetStreamings = (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu.",
      });
    }

    const streamings = db
      .prepare(
        `
      SELECT
        streamingid,
        name,
        location
      FROM streamings
      WHERE userid = ?
      ORDER BY name ASC
    `,
      )
      .all(userId);

    const getGroups = db.prepare(`
      SELECT
        g.groupid,
        g.groupname,
        COUNT(gd.cameraid) AS totalCamera
      FROM groups g
      LEFT JOIN groupdetails gd
        ON gd.idgroup = g.groupid
      WHERE g.idstreaming = ?
      GROUP BY g.groupid, g.groupname
      ORDER BY g.groupname ASC
    `);

    const result = streamings.map((streaming) => ({
      ...streaming,
      groups: getGroups.all(streaming.streamingid),
    }));

    return res.json({
      success: true,
      streamings: result,
    });
  } catch (error) {
    console.error("REACT GET STREAMINGS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Gagal mengambil data streaming.",
    });
  }
};
