import { MonitorPlay } from "lucide-react";

import CameraCard from "./CameraCard";
import Pagination from "./Pagination";

export default function MonitoringWall({
  cameras,
  totalCameras,
  currentPage,
  totalPages,
  grid,
  setCurrentPage,
}) {
  const gridClasses = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
    5: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5",
    6: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6",
  };
  return (
    <>
      {cameras.length > 0 ? (
        <div className={`grid gap-4 ${gridClasses[grid] || gridClasses[3]}`}>
          {cameras.map((camera) => (
            <CameraCard
              key={`${camera.userid}-${camera._id || camera.cameraid}`}
              camera={camera}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-slate-900 py-16 text-center text-slate-400">
          <MonitorPlay size={45} className="mx-auto mb-3" />
          Kamera tidak ditemukan atau belum terdaftar.
        </div>
      )}

      <Pagination
        total={totalCameras}
        grid={grid}
        currentPage={currentPage}
        totalPages={totalPages}
        setCurrentPage={setCurrentPage}
      />
    </>
  );
}
