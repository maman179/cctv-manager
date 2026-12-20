import db from "./sqlite.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    userid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    username TEXT NOT NULL,
    email TEXT,
    password TEXT NOT NULL,
    organization TEXT,
    alamat TEXT,
    role TEXT DEFAULT 'user'
      CHECK(role IN ('admin', 'user'))
  );

  CREATE TABLE IF NOT EXISTS cameras (
    cameraid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    name TEXT NOT NULL,
    ip TEXT NOT NULL,
    port TEXT NOT NULL,
    username TEXT,
    password TEXT,
    rtsp TEXT,
    rtsp1 TEXT,
    manufacturer TEXT,
    model TEXT,
    firmwareVersion TEXT,
    serialNumber TEXT,
    ip_esp TEXT
  );

  CREATE TABLE IF NOT EXISTS streamings (
    streamingid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    name TEXT,
    location TEXT,
    userid TEXT NOT NULL,
    FOREIGN KEY (userid) REFERENCES users(userid)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS groups (
    groupid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    groupname TEXT,
    idstreaming TEXT NOT NULL,
    FOREIGN KEY (idstreaming) REFERENCES streamings(streamingid)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS groupdetails (
    detailgroupid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    idgroup TEXT NOT NULL,
    cameraid TEXT NOT NULL,
    FOREIGN KEY (idgroup) REFERENCES groups(groupid)
      ON DELETE CASCADE,
    FOREIGN KEY (cameraid) REFERENCES cameras(cameraid)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_cameras (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    userid TEXT NOT NULL,
    cameraid TEXT NOT NULL,
    FOREIGN KEY (userid) REFERENCES users(userid)
      ON DELETE CASCADE,
    FOREIGN KEY (cameraid) REFERENCES cameras(cameraid)
      ON DELETE CASCADE,
    UNIQUE(userid, cameraid)
  );

  CREATE TABLE IF NOT EXISTS nvrs (
    nvrid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    userid TEXT NOT NULL,
    name TEXT,
    brand TEXT,
    ip TEXT NOT NULL,
    port TEXT DEFAULT '80',
    rtsp_port TEXT DEFAULT '554',
    username TEXT,
    password TEXT,
    model TEXT,
    firmwareVersion TEXT,
    serialNumber TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (userid) REFERENCES users(userid)
      ON DELETE CASCADE,

    UNIQUE(userid, ip)
  );

  CREATE TABLE IF NOT EXISTS nvr_channels (
    channelid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    nvrid TEXT NOT NULL,
    channel_number INTEGER NOT NULL,
    name TEXT,
    ip TEXT,
    rtsp TEXT,
    rtsp1 TEXT,
    cameraid TEXT,
    status TEXT DEFAULT 'unknown',

    FOREIGN KEY (nvrid) REFERENCES nvrs(nvrid)
      ON DELETE CASCADE,

    FOREIGN KEY (cameraid) REFERENCES cameras(cameraid)
      ON DELETE SET NULL,

    UNIQUE(nvrid, channel_number)
  );

  CREATE TABLE IF NOT EXISTS recording_settings (
    settingid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
    userid TEXT NOT NULL,
    cameraid TEXT NOT NULL,

    mode TEXT NOT NULL DEFAULT 'manual'
        CHECK (mode IN ('auto', 'manual', 'schedule')),

    enabled INTEGER NOT NULL DEFAULT 1
        CHECK (enabled IN (0, 1)),

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (userid) REFERENCES users(userid)
        ON DELETE CASCADE,

    FOREIGN KEY (cameraid) REFERENCES cameras(cameraid)
        ON DELETE CASCADE,

    UNIQUE(userid, cameraid)
);

CREATE TABLE IF NOT EXISTS recording_schedules (
    scheduleid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),

    userid TEXT NOT NULL,
    cameraid TEXT NOT NULL,

    day_of_week INTEGER NOT NULL
        CHECK (day_of_week BETWEEN 0 AND 6),

    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,

    enabled INTEGER NOT NULL DEFAULT 1
        CHECK (enabled IN (0, 1)),

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (userid) REFERENCES users(userid)
        ON DELETE CASCADE,

    FOREIGN KEY (cameraid) REFERENCES cameras(cameraid)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recording_history (
    recordingid TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),

    userid TEXT NOT NULL,
    cameraid TEXT NOT NULL,

    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,

    trigger_type TEXT NOT NULL
        CHECK (trigger_type IN ('auto', 'manual', 'schedule')),

    status TEXT NOT NULL DEFAULT 'recording'
        CHECK (status IN ('recording', 'completed', 'failed')),

    started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    ended_at DATETIME,

    duration INTEGER DEFAULT 0,
    file_size INTEGER DEFAULT 0,

    error_message TEXT,

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recording_settings_user
ON recording_settings(userid, cameraid);

CREATE INDEX IF NOT EXISTS idx_recording_schedules_camera
ON recording_schedules(userid, cameraid);

CREATE INDEX IF NOT EXISTS idx_recording_history_user
ON recording_history(userid, started_at);

CREATE INDEX IF NOT EXISTS idx_recording_history_camera
ON recording_history(cameraid, started_at);

CREATE INDEX IF NOT EXISTS idx_recording_history_status
ON recording_history(status);

CREATE INDEX IF NOT EXISTS idx_recording_settings_mode
ON recording_settings(mode, enabled);
`);

console.log("SQLite database initialized");

export default db;
