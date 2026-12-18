import { FileVideo, Download } from "lucide-react";

export default function RecordingList({
  userId,
  recordings,
  expanded,
  toggleExpanded,
}) {
  const userRecording = recordings.find(
    (item) => String(item.userid) === String(userId),
  );

  const files = userRecording?.recordings || [];
  const recordingKey = `recording-${userId}`;

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 MB";

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  return (
    <div className="mb-4">
      <button
        onClick={() => toggleExpanded(recordingKey)}
        className="flex w-full items-center gap-2 rounded-lg border border-green-500/20 bg-green-500/5 p-3 text-left transition hover:bg-green-500/10"
      >
        <FileVideo size={19} className="text-green-500" />

        <span className="font-semibold">Rekaman</span>

        <span className="ml-auto text-xs text-slate-400">
          {files.length} file
        </span>
      </button>

      {expanded[recordingKey] && (
        <div className="ml-4 mt-3 border-l border-slate-700 pl-4">
          {files.length > 0 ? (
            <div className="space-y-2">
              {files.map((file, index) => (
                <div
                  key={`${file.filename}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-950 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileVideo size={22} className="shrink-0 text-green-500" />

                    <div className="min-w-0">
                      <p className="break-all text-sm font-medium">
                        {file.filename}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {formatFileSize(file.size)} • {formatDate(file.date)}
                      </p>
                    </div>
                  </div>

                  <a
                    href={file.downloadUrl}
                    className="flex shrink-0 items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Download size={15} />
                    Download
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-4 text-sm text-slate-500">Belum ada rekaman.</p>
          )}
        </div>
      )}
    </div>
  );
}
