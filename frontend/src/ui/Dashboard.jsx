import { useEffect, useState, useCallback, useMemo } from "react";

import { RefreshCw } from "lucide-react";

import Topbar from "../components/Topbar";

import DashboardOverview from "../components/dashboard/DashboardOverview";
import MonitoringToolbar from "../components/dashboard/MonitoringToolbar";
import MonitoringWall from "../components/dashboard/MonitoringWall";
import TreeView from "../components/dashboard/TreeView";

import { getGroups, getRecordings } from "../services/cameraService";
import { logout } from "../services/authService";

import { updateTheme } from "../utils/darkmode";

export default function Dashboard({ user, onManagement, onNVR }) {
  const [groups, setGroups] = useState([]);
  const [recordings, setRecordings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [viewMode, setViewMode] = useState("wall");
  const [grid, setGrid] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);

  const [expanded, setExpanded] = useState({});

  // DARK MODE
  useEffect(() => {
    updateTheme();

    const timer = setInterval(updateTheme, 60000);

    return () => clearInterval(timer);
  }, []);

  // FETCH DATA
  const fetchGroups = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [groupResult, recordingResult] = await Promise.all([
        getGroups(),
        getRecordings(),
      ]);

      if (!groupResult.success) {
        throw new Error(groupResult.message || "Gagal mengambil data kamera");
      }

      if (!recordingResult.success) {
        throw new Error(
          recordingResult.message || "Gagal mengambil data rekaman",
        );
      }

      setGroups(groupResult.data || []);
      setRecordings(recordingResult.data || []);
    } catch (err) {
      console.error("FETCH DASHBOARD ERROR:", err);
      setError(err.message || "Gagal mengambil data server");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  // FLATTEN CAMERA
  const allCameras = useMemo(() => {
    const cameraMap = new Map();

    groups.forEach((userData) => {
      (userData.groups || []).forEach((group) => {
        (group.cameras || []).forEach((camera) => {
          const key = `${userData.userid}-${camera.cameraid}`;

          if (!cameraMap.has(key)) {
            cameraMap.set(key, {
              ...camera,
              userid: userData.userid,
              username: userData.username,
              groupname: group.groupname,
              groupid: group.groupid,
            });
          }
        });
      });
    });

    return Array.from(cameraMap.values());
  }, [groups]);

  // FILTER CAMERA
  const filteredCameras = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return allCameras;

    return allCameras.filter((camera) =>
      [
        camera.name,
        camera.ip,
        camera.username,
        camera.groupname,
        String(camera.cameraid),
      ].some(
        (value) =>
          value?.toLowerCase?.().includes(keyword) || value === keyword,
      ),
    );
  }, [allCameras, search]);

  // PAGINATION
  const totalPages = Math.max(1, Math.ceil(filteredCameras.length / grid));

  const paginatedCameras = useMemo(() => {
    const startIndex = (currentPage - 1) * grid;

    return filteredCameras.slice(startIndex, startIndex + grid);
  }, [filteredCameras, currentPage, grid]);

  useEffect(() => {
    setCurrentPage(1);
  }, [grid, search]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  // FILTER TREE
  const filteredUsers = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return groups;

    return groups
      .map((userData) => {
        const filteredGroups = (userData.groups || [])
          .map((group) => {
            const groupMatch = group.groupname?.toLowerCase().includes(keyword);

            const filteredCameras = (group.cameras || []).filter(
              (camera) =>
                camera.name?.toLowerCase().includes(keyword) ||
                camera.ip?.toLowerCase().includes(keyword) ||
                String(camera.cameraid).includes(keyword),
            );

            if (groupMatch) return group;

            if (filteredCameras.length > 0) {
              return {
                ...group,
                cameras: filteredCameras,
              };
            }

            return null;
          })
          .filter(Boolean);

        const usernameMatch = userData.username
          ?.toLowerCase()
          .includes(keyword);

        const userIdMatch = String(userData.userid).includes(keyword);

        const recordingData = recordings.find(
          (item) => Number(item.userid) === Number(userData.userid),
        );

        const recordingMatch = (recordingData?.recordings || []).some((file) =>
          file.filename?.toLowerCase().includes(keyword),
        );

        if (
          usernameMatch ||
          userIdMatch ||
          filteredGroups.length > 0 ||
          recordingMatch
        ) {
          return {
            ...userData,
            groups: filteredGroups,
          };
        }

        return null;
      })
      .filter(Boolean);
  }, [groups, recordings, search]);

  // TOTAL RECORDING
  const totalRecording = useMemo(() => {
    return recordings.reduce(
      (total, item) => total + (item.recordings?.length || 0),
      0,
    );
  }, [recordings]);

  // TOGGLE TREE
  const toggleExpanded = (key) => {
    setExpanded((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // LOGOUT
  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("LOGOUT ERROR:", err);
    } finally {
      window.location.href = "/";
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <Topbar
        title="Dashboard Monitoring"
        search={search}
        setSearch={setSearch}
        loading={loading}
        error={error}
        onRefresh={fetchGroups}
        onLogout={handleLogout}
        onManagement={onManagement}
        onNVR={onNVR}
      />

      <main className="mx-auto max-w-[1900px] space-y-5 p-4 md:p-6">
        <DashboardOverview
          user={user}
          totalCamera={allCameras.length}
          totalRecording={totalRecording}
        />

        {!loading && error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-400">
            <p className="font-semibold">Gagal memuat Dashboard</p>
            <p className="mt-1 text-sm">{error}</p>

            <button
              onClick={fetchGroups}
              className="mt-3 rounded-lg bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {loading && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center">
            <RefreshCw
              size={30}
              className="mx-auto mb-3 animate-spin text-blue-500"
            />
            <p className="text-slate-400">Memuat kamera dan rekaman...</p>
          </div>
        )}

        {!loading && !error && (
          <>
            <MonitoringToolbar
              viewMode={viewMode}
              setViewMode={setViewMode}
              grid={grid}
              setGrid={setGrid}
            />

            {viewMode === "wall" ? (
              <MonitoringWall
                cameras={paginatedCameras}
                totalCameras={filteredCameras.length}
                currentPage={currentPage}
                totalPages={totalPages}
                grid={grid}
                setCurrentPage={setCurrentPage}
              />
            ) : (
              <TreeView
                users={filteredUsers}
                recordings={recordings}
                expanded={expanded}
                toggleExpanded={toggleExpanded}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
