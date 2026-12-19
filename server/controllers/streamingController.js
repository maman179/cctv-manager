import db from "../database/sqlite.js";
import { reloadFFmpeg } from "../services/ffmpegService.js";
import { randomBytes } from "crypto";

// GET FORM ADD STREAMING
export const addStreamingPage = (req, res) => {
  try {
    const userId = req.session.user?.id;
    const cameras = db
      .prepare(
        `
  SELECT c.*
  FROM cameras c
  JOIN user_cameras uc ON uc.cameraid = c.cameraid
  WHERE uc.userid = ?
  ORDER BY c.cameraid ASC
`,
      )
      .all(userId);

    res.render("add-streaming.ejs", {
      layout: "layouts/admin-layouts.ejs",
      title: "Add-Streaming",
      cameras,
      user: req.session.user.username,
      msg: req.flash("msg"),
    });
  } catch (err) {
    console.error("ERROR ADD STREAMING:", err);
    res.status(500).send("Internal server error");
  }
};

export const saveStreaming = (req, res) => {
  try {
    const { name, location } = req.body;
    const userId = req.session.user?.id;

    if (!userId) {
      return res.redirect("/login");
    }

    const result = db
      .prepare(
        `
      INSERT INTO streamings (name, location, userid)
      VALUES (?, ?, ?)
    `,
      )
      .run(name, location, userId);

    const streamId = db
      .prepare(
        `
    SELECT streamingid
    FROM streamings
    WHERE rowid = ?
`,
      )
      .get(result.lastInsertRowid).streamingid;

    req.flash("msg", "Streaming berhasil ditambahkan");
    res.redirect(`/view/${streamId}`);
  } catch (err) {
    console.error("ERROR SAVE STREAMING:", err);
    req.flash("msg", "Gagal menyimpan streaming");
    res.redirect("/add-streaming");
  }
};

// FORM EDIT GROUP
export const editGroupForm = (req, res) => {
  try {
    const userId = req.session.user?.id;
    const groupId = String(req.params.id || "").trim();

    if (!userId) {
      return res.redirect("/login");
    }

    const group = db
      .prepare(
        `
        SELECT
          g.*,
          s.name AS streaming_name
        FROM groups g
        JOIN streamings s
          ON s.streamingid = g.idstreaming
        WHERE g.groupid = ?
          AND s.userid = ?
        `,
      )
      .get(groupId, userId);

    if (!group) {
      req.flash("msg", "Group tidak ditemukan.");
      return res.redirect("/list");
    }

    const cameras = db
      .prepare(
        `
        SELECT
          c.*,
          CASE
            WHEN gd.cameraid IS NOT NULL THEN 1
            ELSE 0
          END AS selected
        FROM cameras c
        JOIN user_cameras uc
          ON uc.cameraid = c.cameraid
         AND uc.userid = ?
        LEFT JOIN groupdetails gd
          ON gd.cameraid = c.cameraid
         AND gd.idgroup = ?
        ORDER BY c.cameraid ASC
        `,
      )
      .all(userId, groupId);

    return res.render("group-edit.ejs", {
      layout: "layouts/admin-layouts.ejs",
      title: "Edit Group",
      group,
      cameras,
      msg: req.flash("msg"),
      error: req.flash("error"),
    });
  } catch (error) {
    console.error("EDIT GROUP FORM ERROR:", error);

    req.flash("error", "Gagal membuka form edit group.");
    return res.redirect("/list");
  }
};

// ======================================
// UPDATE GROUP
// ======================================
export const updateGroup = async (req, res) => {
  try {
    const userId = req.session.user?.id;
    const groupId = String(req.params.id || "").trim();

    const groupname = String(req.body.groupname || "").trim();

    if (!userId) {
      return res.redirect("/login");
    }

    if (!groupname) {
      req.flash("error", "Nama group wajib diisi.");
      return res.redirect(`/group/${groupId}/edit`);
    }

    const group = db
      .prepare(
        `
        SELECT
          g.groupid,
          g.idstreaming
        FROM groups g
        JOIN streamings s
          ON s.streamingid = g.idstreaming
        WHERE g.groupid = ?
          AND s.userid = ?
        `,
      )
      .get(groupId, userId);

    if (!group) {
      req.flash("error", "Group tidak ditemukan.");
      return res.redirect("/list");
    }

    const cameraIds = req.body.cameraIds
      ? Array.isArray(req.body.cameraIds)
        ? req.body.cameraIds
        : [req.body.cameraIds]
      : [];

    const selectedIds = [
      ...new Set(cameraIds.map((id) => String(id).trim()).filter(Boolean)),
    ];

    const updateTransaction = db.transaction(() => {
      // Update nama group
      db.prepare(
        `
        UPDATE groups
        SET groupname = ?
        WHERE groupid = ?
        `,
      ).run(groupname, groupId);

      // Hapus relasi kamera lama
      db.prepare(
        `
        DELETE FROM groupdetails
        WHERE idgroup = ?
        `,
      ).run(groupId);

      // Tambahkan kembali kamera yang dipilih
      const insertCamera = db.prepare(
        `
        INSERT INTO groupdetails (idgroup, cameraid)
        SELECT ?, ?
        WHERE EXISTS (
          SELECT 1
          FROM user_cameras
          WHERE userid = ?
            AND cameraid = ?
        )
        `,
      );

      for (const cameraId of selectedIds) {
        insertCamera.run(groupId, cameraId, userId, cameraId);
      }
    });

    updateTransaction();

    await reloadFFmpeg();

    req.flash("msg", "Group berhasil diperbarui.");

    return res.redirect(`/view/${group.idstreaming}`);
  } catch (error) {
    console.error("UPDATE GROUP ERROR:", error);

    req.flash("error", "Gagal memperbarui group.");
    return res.redirect("/list");
  }
};

// HAPUS STREAMING DAN SEMUA GROUP
export const deleteStreaming = async (req, res) => {
  try {
    const streamingId = req.params.id;
    const userId = req.session.user.id;

    const stream = db
      .prepare(
        `
      SELECT * FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(streamingId, userId);

    if (!stream) {
      return res.status(404).json({
        success: false,
        message: "Streaming tidak ditemukan",
      });
    }

    const deleteTransaction = db.transaction(() => {
      // Ambil seluruh group dalam streaming
      const groups = db
        .prepare(
          `
        SELECT groupid FROM groups
        WHERE idstreaming = ?
      `,
        )
        .all(streamingId);

      // Hapus detail kamera setiap group
      const deleteDetails = db.prepare(`
        DELETE FROM groupdetails WHERE idgroup = ?
      `);

      for (const group of groups) {
        deleteDetails.run(group.groupid);
      }

      // Hapus seluruh group
      db.prepare(
        `
        DELETE FROM groups WHERE idstreaming = ?
      `,
      ).run(streamingId);

      // Hapus streaming
      db.prepare(
        `
        DELETE FROM streamings
        WHERE streamingid = ? AND userid = ?
      `,
      ).run(streamingId, userId);
    });

    deleteTransaction();

    await reloadFFmpeg();

    res.json({
      success: true,
      message: "Streaming dan seluruh group berhasil dihapus",
    });
  } catch (error) {
    console.error("Delete Streaming:", error);

    res.status(500).json({
      success: false,
      message: "Gagal menghapus streaming",
    });
  }
};

// TAMPIL FORM TAMBAH GROUP
export const addGroupForm = (req, res) => {
  try {
    const userId = req.session.user?.id;

    if (!userId) {
      return res.redirect("/login");
    }

    // Cek kepemilikan streaming
    const stream = db
      .prepare(
        `
      SELECT *
      FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(req.params.id, userId);

    if (!stream) {
      return res.status(404).send("Streaming tidak ditemukan");
    }

    // Ambil kamera yang sudah terhubung
    // dengan grup milik akun ini
    const cameras = db
      .prepare(
        `
  SELECT c.*
  FROM cameras c
  JOIN user_cameras uc ON uc.cameraid = c.cameraid
  WHERE uc.userid = ?
  ORDER BY c.cameraid ASC
`,
      )
      .all(userId);

    res.render("streaming-detail.ejs", {
      stream,
      cameras,
      layout: "layouts/admin-layouts.ejs",
      title: "Tambah Group",
      msg: req.flash("msg2"),
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Gagal membuka halaman tambah group");
  }
};

// PROSES TAMBAH GROUP
export const saveGroup = async (req, res) => {
  try {
    const streamId = String(req.params.id || "").trim();
    const userId = String(req.session.user?.id || "").trim();

    const { name, cameraIds } = req.body;

    if (!streamId || !userId) {
      console.log("STREAM ID:", streamId);
      console.log("USER ID:", userId);

      req.flash("msg", "ID streaming atau user tidak ditemukan");
      return res.redirect("/dronecam");
    }

    // Pastikan streaming milik user
    const stream = db
      .prepare(
        `
      SELECT streamingid
      FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(streamId, userId);

    if (!stream) {
      req.flash("msg", "Streaming tidak ditemukan");
      return res.redirect("/dronecam");
    }

    const camArray = (Array.isArray(cameraIds) ? cameraIds : [cameraIds])
      .filter(Boolean)
      .map((id) => String(id).trim())
      .filter((id) => id !== "");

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
        INSERT INTO groupdetails (idgroup, cameraid)
        SELECT ?, ?
        WHERE EXISTS (
          SELECT 1
          FROM user_cameras
          WHERE userid = ?
            AND cameraid = ?
        )
      `);

      for (const cameraId of camArray) {
        insertDetail.run(groupId, cameraId, userId, cameraId);
      }

      return groupId;
    });

    const groupId = saveTransaction();

    await reloadFFmpeg();

    console.log("GROUP BERHASIL DIBUAT:", groupId);

    req.flash("msg2", "Group berhasil dibuat dan kamera ditambahkan!");

    return res.redirect("/dronecam");
  } catch (error) {
    console.error("SAVE GROUP ERROR:", error);

    req.flash("msg", "Gagal menambahkan group: " + error.message);
    return res.redirect("/droncam");
  }
};

// VIEW DATA GROUP DALAM STREAMING
export const viewStreaming = (req, res) => {
  try {
    const stream = db
      .prepare(
        `
      SELECT * FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(req.params.id, req.session.user.id);

    if (!stream) {
      return res.status(404).send("Streaming tidak ditemukan");
    }

    const groups = db
      .prepare(
        `
      SELECT
        g.*,
        COUNT(gd.cameraid) AS totalCamera
      FROM groups g
      LEFT JOIN groupdetails gd ON gd.idgroup = g.groupid
      WHERE g.idstreaming = ?
      GROUP BY g.groupid
    `,
      )
      .all(stream.streamingid);

    res.render("view-streaming", {
      layout: "layouts/admin-layouts.ejs",
      title: "Detail Group",
      Stream: {
        ...stream,
        groups,
      },
      msg: req.flash("msg"),
    });
  } catch (error) {
    console.error("View Streaming:", error);
    res.status(500).send("Gagal menampilkan detail streaming");
  }
};

// HAPUS GROUP DALAM STREAMING
export const deleteGroupFromStreaming = async (req, res) => {
  try {
    const streamId = req.params.streamId;
    const groupId = req.body.groupId?.trim();
    const userId = req.session.user.id;

    if (!groupId) {
      req.flash("msg", "Group ID tidak ditemukan");
      return res.redirect(`/view/${streamId}`);
    }

    const stream = db
      .prepare(
        `
      SELECT streamingid FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(streamId, userId);

    if (!stream) {
      return res.status(404).send("Streaming tidak ditemukan");
    }

    const group = db
      .prepare(
        `
      SELECT groupid FROM groups
      WHERE groupid = ? AND idstreaming = ?
    `,
      )
      .get(groupId, streamId);

    if (!group) {
      req.flash("msg", "Group tidak ditemukan dalam streaming");
      return res.redirect(`/view/${streamId}`);
    }

    const deleteTransaction = db.transaction(() => {
      db.prepare(
        `
        DELETE FROM groupdetails WHERE idgroup = ?
      `,
      ).run(groupId);

      db.prepare(
        `
        DELETE FROM groups WHERE groupid = ?
      `,
      ).run(groupId);
    });

    deleteTransaction();

    await reloadFFmpeg();

    req.flash("msg", "Group berhasil dihapus");
    res.redirect(`/view/${streamId}`);
  } catch (error) {
    console.error("Delete Group:", error);
    req.flash("msg", "Gagal menghapus group");
    res.redirect(`/view/${req.params.streamId}`);
  }
};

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

// PREVIEW STREAMING
export const previewStream = (req, res) => {
  try {
    if (!req.session.user) {
      return res.redirect("/login");
    }

    const streamId = req.params.streamId;
    const userId = req.session.user.id;

    const stream = db
      .prepare(
        `
      SELECT * FROM streamings
      WHERE streamingid = ? AND userid = ?
    `,
      )
      .get(streamId, userId);

    if (!stream) {
      return res.render("preview-stream.ejs", {
        layout: "layouts/admin-layouts.ejs",
        title: "Live Stream",
        stream: null,
        error: "Stream tidak ditemukan",
      });
    }

    const groups = db
      .prepare(
        `
      SELECT * FROM groups
      WHERE idstreaming = ?
    `,
      )
      .all(streamId);

    const getGroupCameras = db.prepare(`
      SELECT c.*
      FROM cameras c
      JOIN groupdetails gd ON gd.cameraid = c.cameraid
      WHERE gd.idgroup = ?
    `);

    const populatedGroups = groups.map((group) => ({
      ...group,
      cameras: getGroupCameras.all(group.groupid),
    }));

    return res.render("preview-stream.ejs", {
      layout: "layouts/admin-layouts.ejs",
      title: "Preview Stream",
      stream: {
        ...stream,
        groups: populatedGroups,
      },
      error: null,
    });
  } catch (err) {
    console.error("PREVIEW STREAM ERROR:", err);
    return res.status(500).send("Internal Server Error");
  }
};

// FORM TAMBAH KAMERA KE GROUP
export const addCameraToGroupForm = (req, res) => {
  try {
    const groupId = req.params.id;
    const userId = req.session.user.id;

    // Pastikan group milik user
    const group = db
      .prepare(
        `
      SELECT g.*, s.userid
      FROM groups g
      JOIN streamings s ON s.streamingid = g.idstreaming
      WHERE g.groupid = ? AND s.userid = ?
    `,
      )
      .get(groupId, userId);

    if (!group) {
      return res.status(404).send("Group tidak ditemukan");
    }

    // Ambil kamera yang belum ada di group tersebut
    const cameras = db
      .prepare(
        `
  SELECT c.*
  FROM cameras c
  JOIN user_cameras uc
    ON uc.cameraid = c.cameraid
   AND uc.userid = ?
  WHERE NOT EXISTS (
    SELECT 1
    FROM groupdetails gd
    WHERE gd.cameraid = c.cameraid
      AND gd.idgroup = ?
  )
  ORDER BY c.cameraid ASC
`,
      )
      .all(userId, groupId);

    res.render("add-camera-group.ejs", {
      layout: "layouts/admin-layouts.ejs",
      title: "Tambah Kamera ke Group",
      group,
      cameras,
      msg: req.flash("msg"),
      error: req.flash("error"),
    });
  } catch (error) {
    console.error("ADD CAMERA GROUP:", error);
    res.status(500).send("Gagal membuka halaman tambah kamera");
  }
};

// SIMPAN KAMERA KE GROUP
export const saveCameraToGroup = (req, res) => {
  try {
    const groupId = req.params.id;
    const userId = req.session.user.id;

    const cameraIds = req.body.cameraIds;

    if (!cameraIds) {
      req.flash("error", "Pilih minimal satu kamera");
      return res.redirect(`/group/${groupId}/add-camera`);
    }

    const selectedIds = Array.isArray(cameraIds) ? cameraIds : [cameraIds];

    // Pastikan group milik user
    const group = db
      .prepare(
        `
      SELECT g.*
      FROM groups g
      JOIN streamings s ON s.streamingid = g.idstreaming
      WHERE g.groupid = ? AND s.userid = ?
    `,
      )
      .get(groupId, userId);

    if (!group) {
      return res.status(404).send("Group tidak ditemukan");
    }

    const insertCamera = db.prepare(`
  INSERT INTO groupdetails (idgroup, cameraid)
  SELECT ?, ?
  WHERE EXISTS (
    SELECT 1
    FROM user_cameras
    WHERE userid = ?
      AND cameraid = ?
  )
  AND NOT EXISTS (
    SELECT 1
    FROM groupdetails
    WHERE idgroup = ?
      AND cameraid = ?
  )
`);

    const save = db.transaction((ids) => {
      let total = 0;

      for (const id of ids) {
        const cameraId = String(id).trim();

        if (!cameraId) {
          continue;
        }

        const result = insertCamera.run(
          groupId,
          cameraId,
          userId,
          cameraId,
          groupId,
          cameraId,
        );

        total += result.changes;
      }

      return total;
    });

    const total = save(selectedIds);

    req.flash("msg", `${total} kamera berhasil ditambahkan ke group`);

    return res.redirect(`/group/${groupId}/add-camera`);
  } catch (error) {
    console.error("SAVE CAMERA TO GROUP:", error);

    req.flash("error", "Gagal menambahkan kamera");
    return res.redirect("/list");
  }
};

//======REACT==========//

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

// ======================================
// REACT - AMBIL DATA FORM GROUP
// ======================================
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

// ======================================
// REACT - SIMPAN GROUP
// ======================================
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

// =====================================================
// REACT: TAMBAH KAMERA KE GROUP
// =====================================================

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

// ======================================
// REACT - UPDATE GROUP
// ======================================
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

// ======================================
// REACT - DELETE GROUP
// ======================================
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

// ======================================
// REACT - UPDATE STREAMING
// ======================================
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

// ======================================
// REACT - DELETE STREAMING
// ======================================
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

// ===============================
// GET STREAMING UNTUK REACT
// ===============================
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
