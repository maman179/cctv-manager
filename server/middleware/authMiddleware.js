import crypto from "crypto";

export const validateApiKey = (req, res, next) => {
  try {
    const apiKey = req.headers["x-api-key"];
    const validApiKey = process.env.API_KEY;

    if (!validApiKey) {
      console.error("API_KEY belum dikonfigurasi di .env");
      return res.status(500).json({
        success: false,
        message: "API Key belum dikonfigurasi",
      });
    }

    if (!apiKey) {
      return res.status(401).json({
        success: false,
        message: "API Key tidak ditemukan",
      });
    }

    const received = Buffer.from(apiKey);
    const expected = Buffer.from(validApiKey);

    if (
      received.length !== expected.length ||
      !crypto.timingSafeEqual(received, expected)
    ) {
      return res.status(403).json({
        success: false,
        message: "API Key tidak valid",
      });
    }

    next();
  } catch (error) {
    console.error("API KEY ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Kesalahan validasi API Key",
    });
  }
};

export const authRequired = [
  validateApiKey,
  (req, res, next) => {
    if (!req.session?.user) {
      return res.status(401).json({
        success: false,
        message: "Silakan login terlebih dahulu",
      });
    }

    next();
  },
];
