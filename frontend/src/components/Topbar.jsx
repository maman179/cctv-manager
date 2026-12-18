import {
  Cctv,
  Search,
  RefreshCw,
  Wifi,
  WifiOff,
  LayoutDashboard,
  LogOut,
} from "lucide-react";

export default function Topbar({
  title = "Camera Monitoring System",
  search = "",
  setSearch,
  loading = false,
  error = "",
  onRefresh,
  onLogout,
  onManagement,
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-4 px-4 py-4">
        {/* LOGO */}
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-600 p-3">
            <Cctv size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-wide">
              CAMERA<span className="text-blue-500">CCTV</span>
            </h1>

            <p className="text-xs text-slate-400">{title}</p>
          </div>
        </div>

        {/* SEARCH */}
        <div className="relative w-full md:max-w-sm">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />

          <input
            type="text"
            placeholder="Search Camera ..."
            value={search}
            onChange={(e) => setSearch?.(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white outline-none transition focus:border-blue-500"
          />
        </div>

        {/* STATUS DAN REFRESH */}
        <div className="flex flex-wrap items-center gap-3">
          {/* STATUS SERVER */}
          <div
            className={`hidden items-center gap-2 rounded-full border px-4 py-2 sm:flex ${
              error
                ? "border-red-500/20 bg-red-500/10"
                : loading
                  ? "border-yellow-500/20 bg-yellow-500/10"
                  : "border-green-500/20 bg-green-500/10"
            }`}
          >
            {error ? (
              <WifiOff size={16} className="text-red-400" />
            ) : (
              <Wifi
                size={16}
                className={
                  loading ? "animate-pulse text-yellow-400" : "text-green-400"
                }
              />
            )}

            <span
              className={`text-xs font-semibold ${
                error
                  ? "text-red-400"
                  : loading
                    ? "text-yellow-400"
                    : "text-green-400"
              }`}
            >
              {error
                ? "DISCONNECTED"
                : loading
                  ? "CONNECTING TO SERVER"
                  : "CONNECTED"}
            </span>
          </div>

          {/* DASHBOARD MANAGER */}
          <button
            type="button"
            onClick={onManagement}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-blue-500"
          >
            <LayoutDashboard size={18} />
            Dashboard Manager
          </button>

          {/* REFRESH */}
          <button
            onClick={onRefresh}
            disabled={loading || !onRefresh}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold transition hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={onLogout}
            className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-400 transition hover:bg-red-500 hover:text-white"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
