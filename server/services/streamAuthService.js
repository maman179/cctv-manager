import { randomBytes } from "crypto";

const streamTokens = new Map();

const TOKEN_EXPIRE_MS = 5 * 60 * 1000;

// BUAT TOKEN
export function createStreamToken(userId, cameraId, isAdmin = false) {
  const token = randomBytes(32).toString("hex");

  const expiresAt = Date.now() + TOKEN_EXPIRE_MS;

  streamTokens.set(token, {
    userId,
    cameraId: String(cameraId),
    streamPath: `cam${cameraId}`,
    isAdmin,
    expiresAt,
  });

  return {
    token,
    expiresAt,
  };
}

export function validateStreamToken(token, streamPath) {
  if (!token) return null;

  const data = streamTokens.get(token);

  if (!data) return null;

  if (Date.now() > data.expiresAt) {
    streamTokens.delete(token);
    return null;
  }

  if (streamPath !== `cam${data.cameraId}`) {
    return null;
  }

  return data;
}
