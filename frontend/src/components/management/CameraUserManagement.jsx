import { useEffect, useState } from "react";

import {
  Camera,
  Plus,
  RefreshCw,
  Wifi,
  X,
  Search,
  Radar,
  Pencil,
  Trash2,
  Save,
} from "lucide-react";

export default function CameraUserManagement() {
  const [cameras, setCameras] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanMessage, setScanMessage] = useState("");

  const [recordingCameras, setRecordingCameras] = useState([]);
  const [recordingLoading, setRecordingLoading] = useState({});

  const initialForm = {
    name: "",
    ip: "",
    port: "554",
    username: "",
    password: "",
    path_stream: "/tcp/av0_1",
    path_rec: "/tcp/av0_0",
  };

  const initialEditForm = {
    cameraid: "",
    name: "",
    ip: "",
    port: "554",
    username: "",
    password: "",
    ip_esp: "",
  };

  const [form, setForm] = useState(initialForm);
  const [editForm, setEditForm] = useState(initialEditForm);

  // STYLE INPUT
  const inputClass =
    "w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500";

  const selectClass =
    "w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-blue-500 cursor-pointer";

  // AMBIL DATA KAMERA
  const fetchCameras = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/management/cameras", {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal mengambil data kamera");
      }

      setCameras(result.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // STATUS RECORDING
  const fetchRecordingStatus = async () => {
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
        throw new Error(result.message || "Gagal mengambil status recording");
      }

      const activeIds = (result.recordings || []).map((item) =>
        String(item.cameraid),
      );

      setRecordingCameras(activeIds);
    } catch (err) {
      console.error("RECORDING STATUS ERROR:", err);
    }
  };

  useEffect(() => {
    fetchCameras();
    fetchRecordingStatus();
    const interval = setInterval(fetchRecordingStatus, 3000);
    return () => clearInterval(interval);
  }, []);

  // SCAN CAMERA ONVIF
  const handleScanCamera = async () => {
    if (scanning) return;

    try {
      setScanning(true);
      setScanProgress(0);
      setScanMessage("Memulai scan kamera...");
      setError("");
      setSuccess("");

      const response = await fetch("/api/management/cameras/scan", {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        method: "POST",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal memulai scan");
      }

      const pollProgress = async () => {
        try {
          const response = await fetch(
            "/api/management/cameras/scan/progress",
            {
              headers: {
                "Content-Type": "application/json",
                "X-API-KEY": import.meta.env.VITE_API_KEY,
              },
              credentials: "include",
            },
          );

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.message || "Gagal mengambil progress scan");
          }

          setScanProgress(result.progress ?? 0);
          setScanMessage(result.message || "Memproses scan...");

          if (result.scanning === true) {
            setTimeout(pollProgress, 1000);
            return;
          }

          setScanning(false);

          await fetchCameras();

          if (result.savedCount > 0) {
            setSuccess(result.message);
            setError("");
          } else {
            setSuccess(result.message || "Scan selesai.");
          }
        } catch (err) {
          console.error("POLL SCAN ERROR:", err);

          setScanning(false);
          setError(err.message);
        }
      };

      pollProgress();
    } catch (err) {
      setScanning(false);
      setError(err.message);
    }
  };

  // INPUT TAMBAH KAMERA
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // INPUT EDIT KAMERA
  const handleEditChange = (e) => {
    const { name, value } = e.target;

    setEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // RESET FORM
  const resetForm = () => {
    setForm(initialForm);
  };

  // SIMPAN KAMERA MANUAL
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch("/api/management/cameras", {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        method: "POST",
        credentials: "include",
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menyimpan kamera");
      }

      setSuccess(result.message);

      resetForm();
      setShowForm(false);

      await fetchCameras();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // BUKA FORM EDIT
  const handleEdit = (camera) => {
    setError("");
    setSuccess("");

    setEditForm({
      cameraid: camera.cameraid,
      name: camera.name || "",
      ip: camera.ip || "",
      port: String(camera.port || "554"),
      username: camera.username || "",
      password: "",
      ip_esp: camera.ip_esp || "",
    });

    setShowForm(false);
    setShowEditForm(true);
  };

  // UPDATE KAMERA
  const handleUpdate = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/management/cameras/${editForm.cameraid}`,
        {
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": import.meta.env.VITE_API_KEY,
          },
          method: "PUT",
          credentials: "include",
          body: JSON.stringify({
            name: editForm.name,
            ip: editForm.ip,
            port: editForm.port,
            username: editForm.username,
            password: editForm.password,
            ip_esp: editForm.ip_esp,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal memperbarui kamera");
      }

      setSuccess(result.message || "Kamera berhasil diperbarui.");

      setShowEditForm(false);
      setEditForm(initialEditForm);

      await fetchCameras();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // DELETE KAMERA
  const handleDelete = async (camera) => {
    const confirmed = window.confirm(
      `Apakah Anda yakin ingin menghapus kamera "${camera.name}" (${camera.ip})?`,
    );

    if (!confirmed) return;

    try {
      setDeleting(camera.cameraid);
      setError("");
      setSuccess("");

      const response = await fetch(
        `/api/management/cameras/${camera.cameraid}`,
        {
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": import.meta.env.VITE_API_KEY,
          },
          method: "DELETE",
          credentials: "include",
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menghapus kamera");
      }

      setSuccess(result.message || "Kamera berhasil dihapus.");

      await fetchCameras();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting("");
    }
  };

  // TOGGLE RECORDING
  const handleToggleRecording = async (camera) => {
    const cameraId = String(camera.cameraid);

    const isRecording = recordingCameras.includes(cameraId);

    try {
      setRecordingLoading((prev) => ({
        ...prev,
        [cameraId]: true,
      }));

      setError("");
      setSuccess("");

      const endpoint = isRecording
        ? `/stop-record/${cameraId}`
        : `/start-record/${cameraId}`;

      const response = await fetch(endpoint, {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || result.message || "Recording gagal");
      }

      setSuccess(
        isRecording
          ? `Recording ${camera.name} berhasil dihentikan.`
          : `Recording ${camera.name} berhasil dimulai.`,
      );

      await fetchRecordingStatus();
    } catch (err) {
      setError(err.message);
      await fetchRecordingStatus();
    } finally {
      setRecordingLoading((prev) => ({
        ...prev,
        [cameraId]: false,
      }));
    }
  };

  // TAMPILAN
  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Camera User</h2>

          <p className="mt-1 text-sm text-slate-400">
            Kelola kamera yang terhubung dengan akun pengguna.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {/* SCAN ONVIF */}
          <button
            onClick={handleScanCamera}
            disabled={scanning}
            className="flex items-center gap-2 rounded-lg border border-green-600/50 bg-green-600/10 px-4 py-2.5 text-sm font-semibold text-green-400 hover:bg-green-600/20 disabled:opacity-50"
          >
            {scanning ? (
              <Radar size={17} className="animate-pulse" />
            ) : (
              <Search size={17} />
            )}

            {scanning ? "Scanning..." : "Scan ONVIF"}
          </button>

          {/* REFRESH */}
          <button
            onClick={fetchCameras}
            disabled={loading || scanning}
            className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          {/* TAMBAH MANUAL */}
          <button
            onClick={() => {
              setShowForm(!showForm);
              setShowEditForm(false);
              setError("");
              setSuccess("");
            }}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}

            {showForm ? "Tutup Form" : "Tambah Kamera"}
          </button>
        </div>
      </div>

      {/* NOTIFIKASI */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-400">
          {success}
        </div>
      )}

      {/* PROGRESS SCAN */}
      {scanning && (
        <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-green-400">
              <Radar size={18} className="animate-pulse" />
              Proses Scan Kamera ONVIF
            </div>

            <span className="text-sm font-bold text-green-400">
              {scanProgress}%
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-green-500 transition-all duration-500"
              style={{ width: `${scanProgress}%` }}
            />
          </div>

          <p className="mt-3 text-sm text-slate-400">{scanMessage}</p>
        </div>
      )}

      {/* FORM TAMBAH KAMERA */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-800 bg-slate-900 p-6"
        >
          <h3 className="mb-5 flex items-center gap-2 text-lg font-semibold text-white">
            <Camera size={20} className="text-blue-400" />
            Tambah Kamera Manual
          </h3>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Nama Kamera *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Contoh: CCTV Gerbang"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                IP Address *
              </label>
              <input
                name="ip"
                value={form.ip}
                onChange={handleChange}
                placeholder="192.168.1.100"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Port RTSP
              </label>
              <input
                name="port"
                value={form.port}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Username Kamera
              </label>
              <input
                name="username"
                value={form.username}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm text-slate-300">
                Password Kamera
              </label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Link Stream *
              </label>
              <select
                name="path_stream"
                value={form.path_stream}
                onChange={handleChange}
                className={selectClass}
                required
              >
                <option value="/tcp/av0_1">/tcp/av0_1</option>
                <option value="/Stream/Channel/101">/Stream/Channel/101</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Link Record *
              </label>
              <select
                name="path_rec"
                value={form.path_rec}
                onChange={handleChange}
                className={selectClass}
                required
              >
                <option value="/tcp/av0_0">/tcp/av0_0</option>
                <option value="/Stream/Channel/102">/Stream/Channel/102</option>
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? (
                <RefreshCw size={17} className="animate-spin" />
              ) : (
                <Plus size={17} />
              )}

              {saving ? "Menyimpan..." : "Simpan Kamera"}
            </button>
          </div>
        </form>
      )}

      {/* MODAL EDIT KAMERA */}
      {showEditForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <form
            onSubmit={handleUpdate}
            className="my-auto w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="mb-6 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Pencil size={20} className="text-blue-400" />
                Edit Kamera
              </h3>

              <button
                type="button"
                onClick={() => setShowEditForm(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Nama Kamera *
                </label>
                <input
                  name="name"
                  value={editForm.name}
                  onChange={handleEditChange}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  IP Address *
                </label>
                <input
                  name="ip"
                  value={editForm.ip}
                  onChange={handleEditChange}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Port RTSP
                </label>
                <input
                  name="port"
                  value={editForm.port}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Username Kamera
                </label>
                <input
                  name="username"
                  value={editForm.username}
                  onChange={handleEditChange}
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm text-slate-300">
                  Password Kamera
                </label>
                <input
                  type="password"
                  name="password"
                  value={editForm.password}
                  onChange={handleEditChange}
                  placeholder="Kosongkan jika tidak ingin mengubah password"
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm text-slate-300">
                  IP ESP (Opsional)
                </label>
                <input
                  name="ip_esp"
                  value={editForm.ip_esp}
                  onChange={handleEditChange}
                  placeholder="Contoh: 192.168.1.200"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-blue-300">
              Link RTSP hasil scan ONVIF akan dipertahankan. Username dan
              password digunakan untuk membangun ulang URL RTSP.
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowEditForm(false)}
                className="rounded-lg border border-slate-700 px-5 py-3 text-sm text-slate-300 hover:bg-slate-800"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {saving ? (
                  <RefreshCw size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}

                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DAFTAR KAMERA */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 p-5">
          <h3 className="font-semibold text-white">Daftar Kamera Terdaftar</h3>

          <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-400">
            {cameras.length} Kamera
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-400">
            <RefreshCw size={25} className="mx-auto mb-3 animate-spin" />
            Memuat data kamera...
          </div>
        ) : cameras.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <Camera size={35} className="mx-auto mb-3 opacity-40" />
            Belum ada kamera yang terdaftar.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-5 py-4">No</th>
                  <th className="px-5 py-4">Nama Kamera</th>
                  <th className="px-5 py-4">IP Address</th>
                  <th className="px-5 py-4">Port</th>
                  <th className="px-5 py-4 text-center">Recording</th>
                  <th className="px-5 py-4 text-center">Aksi</th>
                </tr>
              </thead>

              <tbody>
                {cameras.map((camera, index) => (
                  <tr
                    key={camera.cameraid}
                    className="border-t border-slate-800 text-slate-300 hover:bg-slate-800/50"
                  >
                    <td className="px-5 py-4">{index + 1}</td>

                    <td className="px-5 py-4 font-medium text-white">
                      {camera.name}
                    </td>

                    <td className="px-5 py-4">{camera.ip}</td>

                    <td className="px-5 py-4">{camera.port}</td>

                    <td className="px-5 py-4">
                      {(() => {
                        const cameraId = String(camera.cameraid);

                        const isRecording = recordingCameras.includes(cameraId);

                        const isLoading = recordingLoading[cameraId];

                        return (
                          <div className="flex items-center justify-center gap-3">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isRecording}
                              disabled={isLoading}
                              onClick={() => handleToggleRecording(camera)}
                              title={
                                isRecording
                                  ? "Stop Recording"
                                  : "Start Recording"
                              }
                              className={`relative h-7 w-12 rounded-full transition-all duration-300 ${
                                isRecording ? "bg-red-600" : "bg-slate-600"
                              } ${isLoading ? "cursor-wait opacity-50" : "cursor-pointer"}`}
                            >
                              <span
                                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all duration-300 ${
                                  isRecording ? "left-6" : "left-1"
                                }`}
                              />
                            </button>

                            <span
                              className={`min-w-[75px] text-xs font-bold ${
                                isRecording ? "text-red-400" : "text-slate-500"
                              }`}
                            >
                              {isLoading
                                ? "PROCESS..."
                                : isRecording
                                  ? "RECORDING"
                                  : "STOPPED"}
                            </span>
                          </div>
                        );
                      })()}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        {/* EDIT */}
                        <button
                          onClick={() => handleEdit(camera)}
                          title="Edit kamera"
                          className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-2 text-blue-400 hover:bg-blue-500/20"
                        >
                          <Pencil size={16} />
                        </button>

                        {/* DELETE */}
                        <button
                          onClick={() => handleDelete(camera)}
                          disabled={deleting === camera.cameraid}
                          title="Hapus kamera"
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20 disabled:opacity-50"
                        >
                          {deleting === camera.cameraid ? (
                            <RefreshCw size={16} className="animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
