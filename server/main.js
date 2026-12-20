import { app, BrowserWindow, powerSaveBlocker } from "electron";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = app.isPackaged
  ? path.join(process.resourcesPath, ".env")
  : path.join(__dirname, ".env");

dotenv.config({ path: envPath });

process.on("unhandledRejection", (reason) => {
  console.error("\n❌ UNHANDLED PROMISE REJECTION");
  console.error(reason);
});

process.on("uncaughtException", (error) => {
  console.error("\n❌ UNCAUGHT EXCEPTION");
  console.error(error.stack || error);
});

// Alamat server
const SERVER_URL = "http://127.0.0.1:3001";

let mainWindow;

async function waitForServer(url) {
  console.log("Menunggu server:", url);

  for (let i = 0; i < 30; i++) {
    try {
      const response = await fetch(url);

      if (response.ok) {
        console.log("Server berhasil diakses!");
        return true;
      }
    } catch (error) {
      console.log("Server belum siap...");
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error("Server tidak dapat diakses: " + url);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 900,
    icon: path.join(app.getAppPath(), "public", "img", "cctv.png"),
    autoHideMenuBar: true,

    webPreferences: {
      preload: path.join(app.getAppPath(), "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setMenu(null);
  mainWindow.webContents.on(
    "did-fail-load",
    (event, code, description, url) => {
      console.error("GAGAL LOAD:", {
        code,
        description,
        url,
      });
    },
  );

  mainWindow.webContents.on("render-process-gone", (event, details) => {
    console.error("RENDERER CRASH:", details);
  });

  mainWindow.loadURL(SERVER_URL);

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    console.log("=================================");
    console.log("APPLICATION STARTING");
    console.log("PACKAGED:", app.isPackaged);
    console.log("ENV PATH:", envPath);
    console.log("SERVER URL:", SERVER_URL);
    console.log("=================================");

    await import("./app/server.js");
    await waitForServer(SERVER_URL);
    powerSaveBlocker.start("prevent-app-suspension");

    createWindow();
  } catch (error) {
    console.error("APPLICATION START FAILED:", error);
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
