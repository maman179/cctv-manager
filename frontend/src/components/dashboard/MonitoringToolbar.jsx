// grid 4, 6, 9
import { Cctv, ListTree, LayoutGrid, MonitorPlay } from "lucide-react";

export default function MonitoringToolbar({
  viewMode,
  setViewMode,
  grid,
  setGrid,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center gap-2">
        {viewMode === "wall" ? (
          <Cctv className="text-blue-500" size={23} />
        ) : (
          <ListTree className="text-blue-500" size={23} />
        )}

        <h3 className="font-bold">
          {viewMode === "wall" ? "CCTV Monitoring Wall" : "Daftar Kamera CCTV"}
        </h3>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-slate-700 bg-slate-950 p-1">
          <button
            onClick={() => setViewMode("wall")}
            className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
              viewMode === "wall"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            <MonitorPlay size={16} />
            Monitoring
          </button>

          <button
            onClick={() => setViewMode("tree")}
            className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
              viewMode === "tree"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            <ListTree size={16} />
            Tree
          </button>

          <div className="flex items-center gap-2">
            <LayoutGrid size={17} className="mx-2 text-slate-400" />
            <select
              value={grid}
              onChange={(e) => setGrid(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            >
              {[1, 2, 3, 4, 5, 6].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
