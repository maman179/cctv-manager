import { useEffect, useState } from "react";

import {
  FolderPlus,
  RefreshCw,
  Plus,
  X,
  Camera,
  Layers,
  Radio,
  CheckCircle,
  Pencil,
  Trash2,
  Save,
} from "lucide-react";

export default function GroupManagement() {
  const [streamings, setStreamings] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [groups, setGroups] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [selectedCamera, setSelectedCamera] = useState("");

  // FORM EDIT GROUP
  const [editGroup, setEditGroup] = useState(null);
  const [editName, setEditName] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    streamingId: "",
    name: "",
    cameraId: "",
  });

  const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-500";

  // AMBIL DATA
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/management/group-options", {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal mengambil data.");
      }

      setStreamings(result.streamings || []);
      setCameras(result.cameras || []);
      setGroups(result.groups || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // =========================
  // INPUT FORM GROUP
  // =========================
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // =========================
  // RESET FORM GROUP
  // =========================
  const resetForm = () => {
    setForm({
      streamingId: "",
      name: "",
      cameraId: "",
    });
  };

  // =========================
  // TAMBAH GROUP
  // =========================
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (!form.streamingId) {
        throw new Error("Silakan pilih streaming.");
      }

      if (!form.name.trim()) {
        throw new Error("Nama group wajib diisi.");
      }

      if (!form.cameraId) {
        throw new Error("Silakan pilih kamera.");
      }

      const response = await fetch(`/api/stream/${form.streamingId}/groups`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        body: JSON.stringify({
          name: form.name.trim(),
          cameraIds: [form.cameraId],
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menyimpan group.");
      }

      setSuccess(result.message || "Group berhasil ditambahkan.");

      resetForm();
      setShowForm(false);

      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // =========================
  // BUKA FORM EDIT GROUP
  // =========================
  const openEditGroup = (group) => {
    setEditGroup(group);
    setEditName(group.groupname || "");

    setSelectedGroup(null);
    setShowForm(false);

    setError("");
    setSuccess("");
  };

  // =========================
  // UPDATE GROUP
  // =========================
  const handleUpdateGroup = async (e) => {
    e.preventDefault();

    if (!editGroup) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const name = editName.trim();

      if (!name) {
        throw new Error("Nama group wajib diisi.");
      }

      const response = await fetch(`/api/group/${editGroup.groupid}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        body: JSON.stringify({
          groupname: name,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal memperbarui group.");
      }

      setSuccess(result.message || "Group berhasil diperbarui.");

      setEditGroup(null);
      setEditName("");

      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // DELETE GROUP
  const handleDeleteGroup = async (group) => {
    const confirmed = window.confirm(
      `Yakin ingin menghapus group "${group.groupname}"?\n\nRelasi kamera dalam group ini akan dihapus, tetapi data kamera tetap tersimpan.`,
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setError("");
      setSuccess("");

      const response = await fetch(`/api/group/${group.groupid}`, {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        method: "DELETE",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menghapus group.");
      }

      setSuccess(result.message || "Group berhasil dihapus.");

      if (editGroup?.groupid === group.groupid) {
        setEditGroup(null);
      }

      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  // =========================
  // BUKA FORM TAMBAH KAMERA
  // =========================
  const openAddCamera = (group) => {
    setSelectedGroup(group);
    setSelectedCamera("");
    setEditGroup(null);

    setError("");
    setSuccess("");
  };

  // =========================
  // TAMBAH KAMERA KE GROUP
  // =========================
  const handleAddCamera = async (e) => {
    e.preventDefault();

    if (!selectedGroup) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (!selectedCamera) {
        throw new Error("Silakan pilih kamera.");
      }

      const response = await fetch(
        `/api/group/${selectedGroup.groupid}/cameras`,
        {
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": import.meta.env.VITE_API_KEY,
          },
          method: "POST",
          credentials: "include",
          body: JSON.stringify({
            cameraId: selectedCamera,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Gagal menambahkan kamera.");
      }

      setSuccess(result.message || "Kamera berhasil ditambahkan.");

      setSelectedGroup(null);
      setSelectedCamera("");

      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Setting Group</h2>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setShowForm(!showForm);
              setError("");
              setSuccess("");
              setSelectedGroup(null);
              setEditGroup(null);
            }}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? "Tutup Form" : "Tambah Group"}
          </button>
        </div>
      </div>

      {/* NOTIFIKASI */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {/* FORM TAMBAH GROUP */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h3 className="mb-5 flex items-center gap-2 text-lg font-semibold text-slate-800">
            <FolderPlus size={20} className="text-blue-600" />
            Tambah Group Baru
          </h3>

          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-600">
                Pilih Streaming *
              </label>

              <select
                name="streamingId"
                value={form.streamingId}
                onChange={handleChange}
                className={inputClass}
                required
              >
                <option value="">Pilih Streaming</option>

                {streamings.map((stream) => (
                  <option key={stream.streamingid} value={stream.streamingid}>
                    {stream.name}
                    {stream.location ? ` - ${stream.location}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-600">
                Nama Group *
              </label>

              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Contoh: Area Depan"
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-600">
                Pilih Kamera *
              </label>

              <select
                name="cameraId"
                value={form.cameraId}
                onChange={handleChange}
                className={inputClass}
                required
              >
                <option value="">Pilih Kamera</option>

                {cameras.map((camera) => (
                  <option key={camera.cameraid} value={camera.cameraid}>
                    {camera.name} - {camera.ip}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? (
                <RefreshCw size={17} className="animate-spin" />
              ) : (
                <Plus size={17} />
              )}

              {saving ? "Menyimpan..." : "Simpan Group"}
            </button>
          </div>
        </form>
      )}

      {/* FORM EDIT GROUP */}
      {editGroup && (
        <form
          onSubmit={handleUpdateGroup}
          className="max-w-2xl rounded-xl border border-amber-200 bg-amber-50 p-6"
        >
          <div className="mb-5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-lg font-bold text-slate-800">
              <Pencil size={20} className="text-amber-600" />
              Edit Group
            </h3>

            <button
              type="button"
              onClick={() => setEditGroup(null)}
              className="rounded-lg p-2 text-slate-500 hover:bg-white"
            >
              <X size={20} />
            </button>
          </div>

          <p className="mb-4 text-sm text-slate-500">
            Streaming: {editGroup.streaming_name}
          </p>

          <label className="mb-2 block text-sm font-medium text-slate-600">
            Nama Group *
          </label>

          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className={inputClass}
            placeholder="Masukkan nama group"
            required
            autoFocus
          />

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditGroup(null)}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {saving ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}

              {saving ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      )}

      {/* FORM TAMBAH KAMERA KE GROUP */}
      {selectedGroup && (
        <form
          onSubmit={handleAddCamera}
          className="max-w-2xl rounded-xl border border-blue-200 bg-blue-50 p-6"
        >
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-bold text-slate-800">
                <Camera size={20} className="text-blue-600" />
                Tambah Kamera ke Group
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Group: {selectedGroup.groupname}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedGroup(null)}
              className="rounded-lg p-2 text-slate-500 hover:bg-white"
            >
              <X size={20} />
            </button>
          </div>

          <label className="mb-2 block text-sm font-medium text-slate-600">
            Pilih Kamera *
          </label>

          <select
            value={selectedCamera}
            onChange={(e) => setSelectedCamera(e.target.value)}
            className={inputClass}
            required
          >
            <option value="">Pilih Kamera</option>

            {cameras.map((camera) => (
              <option key={camera.cameraid} value={camera.cameraid}>
                {camera.name} - {camera.ip}
              </option>
            ))}
          </select>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedGroup(null)}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <Plus size={16} />
              )}

              {saving ? "Menyimpan..." : "Tambahkan Kamera"}
            </button>
          </div>
        </form>
      )}

      {/* DAFTAR GROUP */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 p-5">
          <h3 className="font-bold text-slate-800">Daftar Group Kamera</h3>

          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600">
            {groups.length} Group
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-slate-400">
            <RefreshCw size={25} className="mx-auto mb-3 animate-spin" />
            Memuat data group...
          </div>
        ) : groups.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <Layers size={35} className="mx-auto mb-3 opacity-40" />
            Belum ada Group.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-4 text-center">No</th>
                  <th className="px-5 py-4 text-center">Nama Group</th>
                  <th className="px-5 py-4 text-center">Streaming</th>
                  <th className="px-5 py-4 text-center">Jumlah Kamera</th>
                  <th className="px-5 py-4 text-center">Aksi</th>
                </tr>
              </thead>

              <tbody>
                {groups.map((group, index) => (
                  <tr
                    key={group.groupid}
                    className="border-t border-slate-100 text-slate-600 hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 text-center">{index + 1}</td>

                    <td className="px-5 py-4 font-semibold text-slate-800">
                      {group.groupname}
                    </td>

                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-2">
                        <Radio size={15} className="text-blue-500" />
                        {group.streaming_name}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex items-center gap-2 text-blue-600">
                        {group.totalCamera || 0}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openAddCamera(group)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-600 hover:text-white"
                        >
                          <Plus size={14} />
                          Kamera
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditGroup(group)}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 transition hover:bg-amber-600 hover:text-white"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteGroup(group)}
                          disabled={deleting}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                        >
                          {deleting ? (
                            <RefreshCw size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Delete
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
