import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  total,
  grid,
  currentPage,
  totalPages,
  setCurrentPage,
}) {
  if (total === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <p className="text-sm text-slate-400">
        Menampilkan{" "}
        <span className="font-semibold text-white">
          {(currentPage - 1) * grid + 1}
        </span>
        {" - "}
        <span className="font-semibold text-white">
          {Math.min(currentPage * grid, total)}
        </span>
        {" dari "}
        <span className="font-semibold text-white">{total}</span>
        {" kamera"}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          disabled={currentPage === 1}
          onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
          className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
        >
          <ChevronLeft size={18} />
        </button>

        {Array.from({ length: totalPages }, (_, index) => index + 1).map(
          (page) => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={`h-9 min-w-9 rounded-lg px-3 text-sm font-semibold ${
                currentPage === page
                  ? "bg-blue-600 text-white"
                  : "border border-slate-700 text-slate-400 hover:bg-slate-800"
              }`}
            >
              {page}
            </button>
          ),
        )}

        <button
          disabled={currentPage === totalPages}
          onClick={() =>
            setCurrentPage((prev) => Math.min(totalPages, prev + 1))
          }
          className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 disabled:opacity-30"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
