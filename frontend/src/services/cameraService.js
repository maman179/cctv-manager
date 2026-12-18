import { apiRequest } from "./api";

// AMBIL SEMUA GROUP
export async function getGroups() {
  return apiRequest("/api/groups");
}

// AMBIL SEMUA KAMERA
export async function getCameras() {
  return apiRequest("/api/cameras");
}

// AMBIL DETAIL KAMERA
export async function getCamera(id) {
  return apiRequest(`/api/cameras/${id}`);
}

// KAMERA BERDASARKAN USER LOGIN
export async function getMyCameras() {
  return apiRequest("/api/my-cameras");
}

// AMBIL REKAMAN BERDASARKAN USER
export async function getRecordings() {
  return apiRequest("/api/recordings");
}

// CEK STATUS STREAM MEDIAMTX
export async function getStreamStatus(path) {
  return apiRequest(`/api/stream/status?path=${encodeURIComponent(path)}`);
}

// MEMINTA TOKEN AKSES LIVE CAMERA
export async function getStreamToken(cameraId) {
  return apiRequest(`/api/stream-token/${cameraId}`);
}
