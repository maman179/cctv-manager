import { useState } from "react";
import {
  Radio,
  MapPin,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export default function StreamingManagement() {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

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

      setMessage({
        type: "success",
        text: "Streaming berhasil dibuat.",
      });

      setName("");
      setLocation("");
    } catch (error) {
      console.error("STREAMING ERROR:", error);

      setMessage({
        type: "error",
        text: error.message || "Terjadi kesalahan server.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* FORM */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-5">
          <h4 className="font-bold text-slate-800">CREATE STREAMING</h4>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* NAME */}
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
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          {/* LOCATION */}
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
                placeholder="Enter Location Streaming"
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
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

              {message.text}
            </div>
          )}

          {/* BUTTON */}
          <div className="flex justify-end border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Save Streaming
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
