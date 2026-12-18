import {
  User,
  Folder,
  ChevronDown,
  ChevronRight,
  MonitorPlay,
} from "lucide-react";

import CameraCard from "./CameraCard";
import RecordingList from "./RecordingList";

export default function TreeView({
  users = [],
  recordings = [],
  expanded,
  toggleExpanded,
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      {users.map((userData) => {
        const userId = String(userData.userid || userData._id);

        const userKey = `user-${userId}`;

        const groups = userData.groups || [];

        const totalUserGroup = userData.totalGroup ?? groups.length;

        const totalUserCamera =
          userData.totalCamera ??
          groups.reduce(
            (total, group) => total + (group.cameras || []).length,
            0,
          );

        return (
          <div key={userId} className="mb-4">
            {/* USER HEADER */}
            <button
              onClick={() => toggleExpanded(userKey)}
              className="flex w-full flex-wrap items-center gap-3 rounded-lg border border-slate-700 bg-slate-950 p-4 text-left transition hover:border-blue-400"
            >
              {expanded[userKey] ? (
                <ChevronDown size={18} />
              ) : (
                <ChevronRight size={18} />
              )}

              <User size={20} className="text-blue-500" />

              <div className="flex flex-1 flex-wrap items-center gap-x-8 gap-y-2">
                <div>
                  <p className="text-xs text-slate-500">Username</p>
                  <p className="font-bold">{userData.username}</p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Total Group</p>
                  <p className="font-bold">{totalUserGroup}</p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Total Kamera</p>
                  <p className="font-bold">{totalUserCamera}</p>
                </div>
              </div>
            </button>

            {/* USER CONTENT */}
            {expanded[userKey] && (
              <div className="ml-4 mt-3 border-l border-slate-700 pl-4 sm:ml-8">
                {/* GROUP */}
                {groups.map((group) => {
                  const groupId = String(group._id || group.groupid);

                  const groupKey = `group-${userId}-${groupId}`;

                  const cameras = group.cameras || [];

                  return (
                    <div key={groupId} className="mb-4">
                      <button
                        onClick={() => toggleExpanded(groupKey)}
                        className="flex w-full items-center gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-left transition hover:bg-blue-500/10"
                      >
                        {expanded[groupKey] ? (
                          <ChevronDown size={17} />
                        ) : (
                          <ChevronRight size={17} />
                        )}

                        <Folder size={18} className="text-blue-400" />

                        <span className="font-semibold">
                          {group.groupname || group.name}
                        </span>

                        <span className="ml-auto text-xs text-slate-400">
                          {cameras.length} kamera
                        </span>
                      </button>

                      {/* CAMERA LIST */}
                      {expanded[groupKey] && (
                        <div className="ml-4 mt-3 border-l border-slate-700 pl-4">
                          {cameras.length > 0 ? (
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                              {cameras.map((camera) => {
                                const cameraId = String(
                                  camera._id || camera.cameraid,
                                );

                                return (
                                  <CameraCard
                                    key={`${userId}-${cameraId}`}
                                    camera={{
                                      ...camera,
                                      _id: cameraId,
                                      userid: userId,
                                      username: userData.username,
                                      groupname: group.groupname || group.name,
                                    }}
                                  />
                                );
                              })}
                            </div>
                          ) : (
                            <p className="py-4 text-sm text-slate-500">
                              Belum ada kamera dalam group ini.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* RECORDING LIST */}
                <RecordingList
                  userId={userId}
                  recordings={recordings}
                  expanded={expanded}
                  toggleExpanded={toggleExpanded}
                />
              </div>
            )}
          </div>
        );
      })}

      {users.length === 0 && (
        <div className="py-12 text-center text-slate-400">
          <MonitorPlay size={40} className="mx-auto mb-3" />
          Belum ada kamera atau rekaman.
        </div>
      )}
    </div>
  );
}
