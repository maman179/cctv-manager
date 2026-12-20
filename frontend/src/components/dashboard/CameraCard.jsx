import { useEffect, useRef, useState } from "react";
import { Cctv, Maximize, MapPin, Video } from "lucide-react";
import { getStreamStatus, getStreamToken } from "../../services/cameraService";
import { openFullscreen } from "../../utils/fullscreen";

import "../../lib/reader.js";

const MEDIAMTX_URL = import.meta.env.VITE_MEDIAMTX_URL?.replace(/\/$/, "");

const getCameraId = (camera) => {
  return camera?._id || camera?.cameraid || camera?.id;
};

const getStreamPath = (camera) => {
  const path =
    camera?.streamPath ||
    camera?.mediamtxPath ||
    camera?.cameraid ||
    camera?.id;

  if (!path) return null;

  return String(path).startsWith("cam") ? String(path) : `cam${path}`;
};

export default function CameraCard({ camera }) {
  const cameraId = getCameraId(camera);
  const streamPath = getStreamPath(camera);
  const elementId = `camera-${cameraId}`;

  const videoRef = useRef(null);
  const readerRef = useRef(null);

  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [streamError, setStreamError] = useState("");
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    if (!streamPath) {
      setReady(false);
      setChecking(false);
      return;
    }

    let mounted = true;
    let interval;

    const checkStream = async () => {
      try {
        const data = await getStreamStatus(streamPath);

        if (mounted) {
          setReady(data.ready === true);
          setChecking(false);
        }
      } catch (error) {
        console.error("Gagal memeriksa stream:", error);

        if (mounted) {
          setReady(false);
          setChecking(false);
        }
      }
    };

    checkStream();

    interval = setInterval(checkStream, 5000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [streamPath]);

  // WEBRTC + TOKEN AUTHENTICATION
  useEffect(() => {
    if (!ready || !cameraId || !streamPath) {
      return;
    }

    let mounted = true;

    const startWebRTC = async () => {
      try {
        setConnecting(true);
        setStreamError("");

        // HENTIKAN READER SEBELUMNYA
        if (readerRef.current) {
          readerRef.current.close();
          readerRef.current = null;
        }

        // MINTA TOKEN KE SERVER
        const result = await getStreamToken(cameraId);

        if (!mounted) return;

        if (!result.success || !result.token) {
          throw new Error("Token akses kamera tidak tersedia");
        }

        // PASTIKAN READER TERSEDIA
        if (!window.MediaMTXWebRTCReader) {
          throw new Error("MediaMTX WebRTC Reader belum dimuat");
        }

        const reader = new window.MediaMTXWebRTCReader({
          url: `${MEDIAMTX_URL}/${streamPath}/whep`,

          token: result.token,

          onError: (error) => {
            console.error("WebRTC Error:", error);

            if (mounted) {
              setStreamError(String(error));
              setConnecting(false);
            }
          },

          onTrack: (event) => {
            if (!mounted || !videoRef.current) return;

            videoRef.current.srcObject = event.streams[0];

            videoRef.current.play().catch((error) => {
              console.warn("Autoplay belum berhasil:", error);
            });

            setConnecting(false);
            setStreamError("");
          },
        });

        if (mounted) {
          readerRef.current = reader;
        } else {
          reader.close();
        }
      } catch (error) {
        console.error("Gagal membuka kamera:", error);

        if (mounted) {
          setStreamError(error.message);
          setConnecting(false);
        }
      }
    };

    startWebRTC();

    return () => {
      mounted = false;

      if (readerRef.current) {
        readerRef.current.close();
        readerRef.current = null;
      }

      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [ready, cameraId, streamPath]);

  // CEK STATUS RECORDING
  useEffect(() => {
    if (!cameraId) return;

    let mounted = true;

    const checkRecording = async () => {
      try {
        const response = await fetch("/status", {
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": import.meta.env.VITE_API_KEY,
          },
          credentials: "include",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error("Gagal mengambil status recording");
        }

        const active = (result.recordings || []).some(
          (item) => String(item.cameraid) === String(cameraId),
        );

        if (mounted) {
          setIsRecording(active);
        }
      } catch (error) {
        console.error("RECORDING STATUS ERROR:", error);
      }
    };

    checkRecording();

    const interval = setInterval(checkRecording, 3000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [cameraId]);

  return (
    <div className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg transition hover:border-blue-400">
      {/* AREA VIDEO */}
      <div
        id={elementId}
        className="relative aspect-video overflow-hidden bg-slate-950"
      >
        {ready ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="h-full w-full object-contain"
            />

            {(connecting || streamError) && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/90 text-center">
                <Cctv size={32} className="mb-3 text-blue-400" />

                <h3 className="text-sm font-bold text-white">
                  {connecting ? "MENGHUBUNGKAN KAMERA" : "KONEKSI GAGAL"}
                </h3>

                <p className="mt-2 max-w-[85%] text-xs text-slate-400">
                  {connecting ? "Menyiapkan koneksi WebRTC..." : streamError}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-800">
              <Cctv size={32} className="text-slate-500" />
            </div>

            <h3 className="text-sm font-bold tracking-wider text-white">
              {checking ? "MEMERIKSA KAMERA" : "KAMERA OFFLINE"}
            </h3>

            <p className="mt-2 text-xs text-slate-400">
              {checking
                ? "Memeriksa koneksi stream..."
                : "Stream tidak tersedia"}
            </p>

            <div className="mt-4 flex items-center gap-2 text-xs text-blue-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" />
              Mencoba menghubungkan kembali...
            </div>
          </div>
        )}

        {/* RECORDING INDICATOR */}
        {isRecording && (
          <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded-lg border border-red-500/40 bg-black/80 px-3 py-2 shadow-lg">
            <Video size={17} className="animate-pulse text-red-500" />

            <span className="text-xs font-extrabold tracking-wider text-red-500">
              REC
            </span>

            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          </div>
        )}

        {/* STATUS BADGE */}
        <div
          className={`absolute right-3 top-3 z-20 flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-extrabold text-white shadow-lg ${
            ready ? "bg-red-600" : "bg-slate-700"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              ready ? "animate-pulse bg-white" : "bg-slate-400"
            }`}
          />

          <span>{ready ? "LIVE" : "OFFLINE"}</span>
        </div>

        {/* FULLSCREEN */}
        <button
          onClick={() => openFullscreen(cameraId)}
          className="absolute bottom-3 right-3 z-20 rounded-lg bg-black/70 p-2 text-white opacity-0 transition hover:bg-blue-600 group-hover:opacity-100"
          title="Fullscreen"
        >
          <Maximize size={17} />
        </button>
      </div>

      {/* INFORMASI KAMERA */}
      <div className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-slate-800">
            {camera.name || `Kamera ${cameraId}`}
          </h4>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <MapPin size={12} />
              {camera.ip || "-"}
            </span>

            <span className="text-slate-400">•</span>

            <span>{camera.groupname || "-"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
