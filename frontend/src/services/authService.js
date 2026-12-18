import { apiRequest } from "./api";

// LOGIN
export async function login(username, password) {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      username,
      password,
    }),
  });
}

// CEK SESSION
export async function checkAuth() {
  return apiRequest("/api/auth/me");
}

// LOGOUT
export async function logout() {
  return apiRequest("/api/auth/logout", {
    method: "POST",
  });
}
