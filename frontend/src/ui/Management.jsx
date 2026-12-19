import { useState } from "react";

import {
  Cctv,
  LayoutDashboard,
  Radio,
  Users,
  FolderTree,
  Server,
} from "lucide-react";

import StreamingManagement from "../components/management/StreamingManagement";
import CameraUserManagement from "../components/management/CameraUserManagement";
import GroupManagement from "../components/management/GroupManagement";
import NVRManagement from "../components/management/NVRManagement";

export default function Management({ user, onBack }) {
  const [activeMenu, setActiveMenu] = useState("streaming");

  const menus = [
    {
      id: "streaming",
      label: "Create Streaming",
      icon: Radio,
    },
    {
      id: "camera",
      label: "Camera Settings",
      icon: Users,
    },
    {
      id: "nvr",
      label: "NVR Settings",
      icon: Server,
    },
    {
      id: "group",
      label: "Group Settings",
      icon: FolderTree,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      {/* TOPBAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-[1800px] items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-3 text-white">
              <Cctv size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold">
                CAMERA<span className="text-blue-600">CCTV</span>
              </h1>

              <p className="text-xs text-slate-500">Dashboard Management</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">
                {user?.username}
              </p>

              <p className="text-xs text-slate-500">{user?.role}</p>
            </div>

            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <LayoutDashboard size={18} />
              Dashboard Monitoring
            </button>
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <main className="mx-auto max-w-[1800px] p-4 md:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
          {/* SIDEBAR */}
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-4 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Menu Management
            </h3>

            <div className="space-y-2">
              {menus.map((menu) => {
                const Icon = menu.icon;
                const active = activeMenu === menu.id;

                return (
                  <button
                    key={menu.id}
                    type="button"
                    onClick={() => setActiveMenu(menu.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
                      active
                        ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                        : "text-slate-600 hover:bg-blue-50 hover:text-blue-600"
                    }`}
                  >
                    <Icon size={19} />
                    {menu.label}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* MAIN PANEL */}
          <section className="min-w-0">
            {activeMenu === "streaming" && <StreamingManagement />}

            {activeMenu === "camera" && <CameraUserManagement />}

            {activeMenu === "nvr" && <NVRManagement user={user} />}

            {activeMenu === "group" && <GroupManagement />}
          </section>
        </div>
      </main>
    </div>
  );
}
