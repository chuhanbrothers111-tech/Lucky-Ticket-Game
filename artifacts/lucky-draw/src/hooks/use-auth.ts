import { useState } from "react";

const SESSION_KEY = "lucky_draw_username";

export function useAuth() {
  const [username, setUsername] = useState<string | null>(
    () => localStorage.getItem(SESSION_KEY)
  );

  function login(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    localStorage.setItem(SESSION_KEY, trimmed);
    setUsername(trimmed);
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    setUsername(null);
  }

  return { username, login, logout, isLoggedIn: !!username };
}
