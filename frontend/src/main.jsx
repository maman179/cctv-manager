import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

import Login from "./ui/Login.jsx";
import Dashboard from "./ui/Dashboard.jsx";
import Register from "./ui/Register.jsx";
import Management from "./ui/Management.jsx";

function App() {
  const [page, setPage] = useState("login");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState("");

  // CHECK AUTH
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          setUser(null);
          return;
        }

        const data = await response.json();

        if (data.success && data.user?.role) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("AUTH CHECK ERROR:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  // LOADING
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-blue-500" />
          <p className="text-sm text-slate-400">Memeriksa autentikasi...</p>
        </div>
      </div>
    );
  }

  // LOGIN / REGISTER
  if (!user) {
    if (page === "register") {
      return (
        <Register
          onShowLogin={(message = "") => {
            setSuccessMessage(message);
            setPage("login");
          }}
        />
      );
    }

    return (
      <Login
        onShowRegister={() => {
          setSuccessMessage("");
          setPage("register");
        }}
        successMessage={successMessage}
      />
    );
  }

  // MANAGEMENT CCTV
  if (page === "management") {
    return <Management user={user} onBack={() => setPage("dashboard")} />;
  }

  // MANAGEMENT NVR
  if (page === "nvr") {
    return <NVRManagement user={user} onBack={() => setPage("dashboard")} />;
  }

  // DASHBOARD MONITORING
  return (
    <Dashboard
      user={user}
      onManagement={() => setPage("management")}
      onNVR={() => setPage("nvr")}
    />
  );
}

// RENDER REACT
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
