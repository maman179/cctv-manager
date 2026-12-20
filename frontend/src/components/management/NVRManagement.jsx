import { useEffect, useState } from "react";

import {
  Server,
  Plus,
  RefreshCw,
  Search,
  Radar,
  X,
  Pencil,
  Trash2,
  Save,
  Wifi,
  WifiOff,
  Camera,
} from "lucide-react";

const API = "/nvr/api/management/nvrs";

const initialForm = {
  name: "",
  brand: "",
  ip: "",
  port: "80",
  rtsp_port: "554",
  username: "",
  password: "",
  model: "",
  firmwareVersion: "",
  serialNumber: "",
};

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-API-KEY": import.meta.env.VITE_API_KEY,
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";
  const responseText = await response.text();

  console.log("NVR API DEBUG:", {
    requestedURL: url,
    finalURL: response.url,
    status: response.status,
    contentType,
    response: responseText.substring(0, 500),
  });

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Respons bukan JSON. HTTP ${response.status}. Periksa Console untuk detail.`,
    );
  }

  const data = JSON.parse(responseText);

  if (!response.ok || data.success === false) {
    throw new Error(data.message || "Terjadi kesalahan");
  }

  return data;
}

export default function NVRManagement() {
  const [nvrs, setNvrs] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);

  const [scanProgress, setScanProgress] = useState(0);
  const [scanMessage, setScanMessage] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // =====================================
  // LOAD NVR
  // =====================================
  const loadNVRs = async () => {
    try {
      setLoading(true);

      const data = await apiRequest(API);

      setNvrs(data.nvrs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNVRs();
  }, []);

  // =====================================
  // FORM HANDLER
  // =====================================
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const openAddForm = () => {
    setEditingId(null);
    setForm(initialForm);
    setShowForm(true);
    setError("");
    setMessage("");
  };

  const openEditForm = (nvr) => {
    setEditingId(nvr.nvrid);

    setForm({
      name: nvr.name || "",
      brand: nvr.brand || "",
      ip: nvr.ip || "",
      port: nvr.port || "80",
      rtsp_port: nvr.rtsp_port || "554",
      username: nvr.username || "",
      password: "",
      model: nvr.model || "",
      firmwareVersion: nvr.firmwareVersion || "",
      serialNumber: nvr.serialNumber || "",
    });

    setShowForm(true);
    setError("");
    setMessage("");
  };

  // =====================================
  // SAVE NVR
  // =====================================
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const url = editingId ? `${API}/${editingId}` : API;

      await apiRequest(url, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(form),
      });

      setMessage(
        editingId ? "NVR berhasil diperbarui" : "NVR berhasil ditambahkan",
      );

      setShowForm(false);
      setEditingId(null);
      setForm(initialForm);

      await loadNVRs();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // DELETE NVR
  // =====================================
  const handleDelete = async (nvr) => {
    const confirmDelete = window.confirm(
      `Hapus NVR "${nvr.name || nvr.ip}"?\n\nSemua data channel NVR ini juga akan dihapus.`,
    );

    if (!confirmDelete) return;

    try {
      setError("");
      setMessage("");

      await apiRequest(`${API}/${nvr.nvrid}`, {
        method: "DELETE",
      });

      setMessage("NVR berhasil dihapus");

      await loadNVRs();
    } catch (err) {
      setError(err.message);
    }
  };

  // =====================================
  // SCAN NVR
  // =====================================
  const handleScan = async () => {
    try {
      setError("");
      setMessage("");
      setScanning(true);
      setScanProgress(0);
      setScanMessage("Memulai scan NVR...");

      await apiRequest("/nvr/scan");
    } catch (err) {
      setError(err.message);
      setScanning(false);
    }
  };

  // =====================================
  // POLLING SCAN PROGRESS
  // =====================================
  useEffect(() => {
    if (!scanning) return;

    let active = true;

    const checkProgress = async () => {
      try {
        const data = await apiRequest("/nvr/scan/progress");

        if (!active) return;

        setScanProgress(data.progress || 0);
        setScanMessage(data.message || "Memindai perangkat...");

        if (!data.scanning) {
          setScanning(false);
          setScanProgress(100);

          await loadNVRs();
        }
      } catch (err) {
        if (!active) return;

        setError(err.message);
        setScanning(false);
      }
    };

    const timer = setInterval(checkProgress, 1200);

    checkProgress();

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [scanning]);

  // =====================================
  // SEARCH
  // =====================================
  const filteredNVRs = nvrs.filter((nvr) => {
    const keyword = search.toLowerCase();

    return (
      (nvr.name || "").toLowerCase().includes(keyword) ||
      (nvr.ip || "").toLowerCase().includes(keyword) ||
      (nvr.brand || "").toLowerCase().includes(keyword) ||
      (nvr.model || "").toLowerCase().includes(keyword)
    );
  });

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Management NVR</h1>

          <p className="mt-1 text-sm text-slate-500">
            Kelola perangkat NVR dan koneksi kamera.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadNVRs}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            onClick={handleScan}
            disabled={scanning}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Radar size={17} />
            {scanning ? "Scanning..." : "Scan NVR"}
          </button>

          <button
            onClick={openAddForm}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus size={17} />
            Tambah NVR
          </button>
        </div>
      </div>

      {/* ALERT */}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* SCAN PROGRESS */}
      {scanning && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-blue-800">
              <Radar size={18} className="animate-pulse" />
              Proses Scan NVR
            </div>

            <span className="text-sm font-semibold text-blue-700">
              {scanProgress}%
            </span>
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500"
              style={{ width: `${scanProgress}%` }}
            />
          </div>

          <p className="mt-3 text-sm text-blue-700">{scanMessage}</p>
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <Server size={25} />
          </div>

          <div>
            <p className="text-sm text-slate-500">Total NVR</p>

            <h3 className="text-2xl font-bold text-slate-800">{nvrs.length}</h3>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
            <Camera size={25} />
          </div>

          <div>
            <p className="text-sm text-slate-500">Total Channel</p>

            <h3 className="text-2xl font-bold text-slate-800">
              {nvrs.reduce(
                (total, nvr) => total + Number(nvr.totalChannel || 0),
                0,
              )}
            </h3>
          </div>
        </div>
      </div>

      {/* FORM */}
      {showForm && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-800">
              {editingId ? "Edit NVR" : "Tambah NVR"}
            </h2>

            <button
              onClick={() => setShowForm(false)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            >
              <X size={19} />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Nama NVR"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="NVR Utama"
              />

              <Input
                label="Brand"
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="Dahua / Hikvision"
              />

              <Input
                label="IP Address"
                name="ip"
                value={form.ip}
                onChange={handleChange}
                placeholder="192.168.1.100"
                required
              />

              <Input
                label="HTTP Port"
                name="port"
                value={form.port}
                onChange={handleChange}
              />

              <Input
                label="RTSP Port"
                name="rtsp_port"
                value={form.rtsp_port}
                onChange={handleChange}
              />

              <Input
                label="Username"
                name="username"
                value={form.username}
                onChange={handleChange}
              />

              <Input
                label="Password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                placeholder={
                  editingId
                    ? "Kosongkan jika tidak ingin mengubah password"
                    : ""
                }
              />

              <Input
                label="Model"
                name="model"
                value={form.model}
                onChange={handleChange}
              />

              <Input
                label="Firmware Version"
                name="firmwareVersion"
                value={form.firmwareVersion}
                onChange={handleChange}
              />

              <Input
                label="Serial Number"
                name="serialNumber"
                value={form.serialNumber}
                onChange={handleChange}
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Save size={16} />
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SEARCH */}
      <div className="relative">
        <Search
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, IP, brand, atau model NVR..."
          className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {/* NVR LIST */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-800">Daftar NVR</h2>
        </div>

        {loading && nvrs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Memuat data NVR...
          </div>
        ) : filteredNVRs.length === 0 ? (
          <div className="p-10 text-center">
            <Server size={35} className="mx-auto mb-3 text-slate-300" />

            <p className="font-medium text-slate-600">NVR belum ditemukan</p>

            <p className="mt-1 text-sm text-slate-400">
              Tambahkan NVR secara manual atau gunakan Scan NVR.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Perangkat</th>
                  <th className="px-5 py-3">IP Address</th>
                  <th className="px-5 py-3">Brand / Model</th>
                  <th className="px-5 py-3">Channel</th>
                  <th className="px-5 py-3">Port</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredNVRs.map((nvr) => (
                  <tr key={nvr.nvrid} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                          <Server size={19} />
                        </div>

                        <div>
                          <p className="font-semibold text-slate-700">
                            {nvr.name || "NVR"}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {nvr.serialNumber || "Serial number -"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Wifi size={15} className="text-emerald-500" />
                        {nvr.ip}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-700">
                        {nvr.brand || "Unknown"}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {nvr.model || "-"}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 font-semibold text-blue-700">
                        <Camera size={14} />
                        {nvr.totalChannel || 0}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      HTTP: {nvr.port || "80"}
                      <br />
                      RTSP: {nvr.rtsp_port || "554"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEditForm(nvr)}
                          title="Edit NVR"
                          className="rounded-lg border border-slate-200 p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => handleDelete(nvr)}
                          title="Hapus NVR"
                          className="rounded-lg border border-slate-200 p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={16} />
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

// =====================================
// INPUT COMPONENT
// =====================================
function Input({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
  required = false,
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-600">
        {label}
      </label>

      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>
  );
}
