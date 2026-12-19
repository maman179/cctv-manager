import { User } from "lucide-react";
import { getGreeting } from "../../utils/darkmode";

export default function DashboardOverview({
  user,
  totalCamera,
  totalRecording,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/10 text-blue-400">
          <User size={25} />
        </div>

        <div>
          <h2 className="text-lg font-bold">
            {getGreeting()}, {user?.username || "Pengguna"}
          </h2>

          <p className="text-sm text-slate-400">{user?.role || "Pengguna"}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <div className="rounded-lg bg-slate-800 px-4 py-2">
          <span className="text-slate-400">Total Kamera</span>
          <p className="font-bold text-blue-400">{totalCamera}</p>
        </div>

        <div className="rounded-lg bg-slate-800 px-4 py-2">
          <span className="text-slate-400">Total Rekaman</span>
          <p className="font-bold text-green-400">{totalRecording}</p>
        </div>
      </div>
    </div>
  );
}
