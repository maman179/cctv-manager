import { useEffect, useState } from "react";

import {
  Radio,
  MapPin,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  Plus,
  Folder,
  Camera,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export default function StreamingManagement() {
  const [streamings, setStreamings] = useState([]);

  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editLocation, setEditLocation] = useState("");

  const [expandedId, setExpandedId] = useState(null);

  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const [message, setMessage] = useState(null);

  // GET STREAMINGS
  const fetchStreamings = async () => {
    try {
      setLoadingList(true);

      const response = await fetch("/api/management/streamings", {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal mengambil data streaming.");
      }

      setStreamings(data.streamings || []);
    } catch (error) {
      console.error("FETCH STREAMING ERROR:", error);

      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchStreamings();
  }, []);

  // CREATE STREAMING
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);

    if (!name.trim()) {
      setMessage({
        type: "error",
        text: "Nama streaming wajib diisi.",
      });
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/streamings", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        body: JSON.stringify({
          name: name.trim(),
          location: location.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal menyimpan streaming.");
      }

      setName("");
      setLocation("");
      setShowForm(false);

      setMessage({
        type: "success",
        text: "Streaming berhasil dibuat.",
      });

      await fetchStreamings();
    } catch (error) {
      console.error("CREATE STREAMING ERROR:", error);

      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  // EDIT STREAMING
  const handleEdit = (streaming) => {
    setEditingId(streaming.streamingid);
    setEditName(streaming.name || "");
    setEditLocation(streaming.location || "");
    setMessage(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditLocation("");
  };

  const handleUpdate = async (e) => {
    e.preventDefault();

    if (!editName.trim()) {
      setMessage({
        type: "error",
        text: "Nama streaming wajib diisi.",
      });
      return;
    }

    try {
      setSaving(true);
      setMessage(null);

      const response = await fetch(`/api/management/streamings/${editingId}`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": import.meta.env.VITE_API_KEY,
        },
        body: JSON.stringify({
          name: editName.trim(),
          location: editLocation.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal memperbarui streaming.");
      }

      cancelEdit();

      setMessage({
        type: "success",
        text: "Streaming berhasil diperbarui.",
      });

      await fetchStreamings();
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setSaving(false);
    }
  };

  // ===============================
  // DELETE STREAMING
  // ===============================
  const handleDelete = async (streaming) => {
    const confirmed = window.confirm(
      `Hapus streaming "${streaming.name}" beserta seluruh group di dalamnya?`,
    );

    if (!confirmed) return;

    try {
      setDeleting(streaming.streamingid);
      setMessage(null);

      const response = await fetch(
        `/api/management/streamings/${streaming.streamingid}`,
        {
          headers: {
            "Content-Type": "application/json",
            "X-API-KEY": import.meta.env.VITE_API_KEY,
          },
          method: "DELETE",
          credentials: "include",
        },
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Gagal menghapus streaming.");
      }

      if (editingId === streaming.streamingid) {
        cancelEdit();
      }

      setMessage({
        type: "success",
        text: "Streaming berhasil dihapus.",
      });

      await fetchStreamings();
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setDeleting(null);
    }
  };

  // ===============================
  // TOGGLE GROUP
  // ===============================
  const toggleGroup = (streamingId) => {
    setExpandedId((prev) => (prev === streamingId ? null : streamingId));
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xl font-bold text-slate-800">
            Streaming Settings
          </h3>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchStreamings}
            disabled={loadingList}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw
              size={16}
              className={loadingList ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            onClick={() => {
              setShowForm((prev) => !prev);
              setMessage(null);
            }}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            {showForm ? <X size={17} /> : <Plus size={17} />}
            {showForm ? "Tutup Form" : "Tambah Streaming"}
          </button>
        </div>
      </div>

      {/* MESSAGE */}
      {message && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-600"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}

          <span>{message.text}</span>
        </div>
      )}

      {/* CREATE FORM */}
      {showForm && (
        <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-5">
            <h4 className="font-bold text-slate-800">Tambah Streaming Baru</h4>

            <p className="mt-1 text-sm text-slate-500">
              Masukkan nama dan lokasi streaming.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-6">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Streaming Name
              </label>

              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter name"
                required
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Streaming Location
              </label>

              <div className="relative">
                <MapPin
                  size={19}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Enter location"
                  className="w-full rounded-xl border border-slate-300 py-3 pl-11 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Save size={18} />
                )}
                Simpan Streaming
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STREAMING LIST */}
      <div className="space-y-4">
        {loadingList ? (
          <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 size={18} className="mr-2 animate-spin" />
            Memuat streaming...
          </div>
        ) : streamings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <Radio size={36} className="mx-auto mb-3 text-slate-300" />

            <p className="font-semibold text-slate-600">Belum ada streaming.</p>

            <p className="mt-1 text-sm text-slate-400">
              Klik Tambah Streaming untuk membuat streaming baru.
            </p>
          </div>
        ) : (
          streamings.map((streaming) => (
            <div
              key={streaming.streamingid}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              {/* STREAMING HEADER */}
              <div className="p-5">
                {editingId === streaming.streamingid ? (
                  <form onSubmit={handleUpdate} className="space-y-4">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nama streaming"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
                    />

                    <input
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      placeholder="Lokasi streaming"
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm"
                      >
                        <X size={15} />
                        Batal
                      </button>

                      <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {saving ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Save size={15} />
                        )}
                        Simpan
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                        <Radio size={23} />
                      </div>

                      <div>
                        <h4 className="font-bold text-slate-800">
                          {streaming.name}
                        </h4>

                        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                          <MapPin size={14} />
                          {streaming.location || "Lokasi belum diisi"}
                        </p>

                        <div className="mt-2 flex flex-wrap gap-2 text-xs">
                          <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                            {streaming.groups?.length || 0} Group
                          </span>

                          <span className="rounded-full bg-green-50 px-3 py-1 font-semibold text-green-700">
                            {streaming.groups?.reduce(
                              (total, group) =>
                                total + Number(group.totalCamera || 0),
                              0,
                            ) || 0}{" "}
                            Kamera
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => toggleGroup(streaming.streamingid)}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        <Folder size={15} />
                        Group
                        {expandedId === streaming.streamingid ? (
                          <ChevronUp size={15} />
                        ) : (
                          <ChevronDown size={15} />
                        )}
                      </button>

                      <button
                        onClick={() => handleEdit(streaming)}
                        className="flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50"
                      >
                        <Pencil size={15} />
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(streaming)}
                        disabled={deleting === streaming.streamingid}
                        className="flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deleting === streaming.streamingid ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <Trash2 size={15} />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* GROUP LIST */}
              {expandedId === streaming.streamingid && (
                <div className="border-t border-slate-100 bg-slate-50/70 p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <Folder size={17} className="text-blue-600" />

                    <h5 className="text-sm font-bold text-slate-700">
                      Daftar Group
                    </h5>
                  </div>

                  {!streaming.groups?.length ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-sm text-slate-500">
                      Belum ada group pada streaming ini.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {streaming.groups.map((group) => (
                        <div
                          key={group.groupid}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
                        >
                          <div className="flex items-center gap-3">
                            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                              <Folder size={19} />
                            </div>

                            <div>
                              <p className="text-sm font-semibold text-slate-800">
                                {group.groupname}
                              </p>

                              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                                <Camera size={12} />
                                {group.totalCamera} Kamera
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
