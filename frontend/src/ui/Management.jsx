import { useState } from "react";

import { Cctv, LayoutDashboard, Radio, Users, FolderTree } from "lucide-react";

import StreamingManagement from "../components/management/StreamingManagement";
import CameraUserManagement from "../components/management/CameraUserManagement";
import GroupManagement from "../components/management/GroupManagement";

export default function Management({ user, onBack }) {
  const [activeMenu, setActiveMenu] = useState("streaming");

  const menus = [
    {
      id: "streaming",
      label: "Streaming",
      icon: Radio,
    },
    {
      id: "camera",
      label: "Camera User",
      icon: Users,
    },
    {
      id: "group",
      label: "Group Camera",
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

              <p className="text-xs text-slate-500">Management CCTV</p>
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
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-slate-800">
            Dashboard Manager
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Kelola streaming, pengguna kamera, dan grup CCTV.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
          {/* SIDEBAR */}
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-4 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              Management Menu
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

            {/* INFO */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="rounded-xl bg-blue-50 p-4">
                <div className="mb-2 flex items-center gap-2 text-blue-600">
                  <Cctv size={20} />

                  <span className="text-sm font-bold">DroneCam</span>
                </div>

                <p className="text-xs leading-relaxed text-slate-500">
                  CCTV Management System untuk mengelola kamera dan streaming.
                </p>
              </div>
            </div>
          </aside>

          {/* MAIN PANEL */}
          <section className="min-w-0">
            {activeMenu === "streaming" && <StreamingManagement />}
            {activeMenu === "camera" && <CameraUserManagement />}
            {activeMenu === "group" && <GroupManagement />}
          </section>
          {activeMenu === "group" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <FolderTree size={40} className="mx-auto mb-3 text-blue-500" />

              <h3 className="text-lg font-bold text-slate-800">Group Camera</h3>

              <p className="mt-2 text-sm text-slate-500">
                Modul pengelompokan kamera akan dibuat setelah Camera User
                selesai.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
