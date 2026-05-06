import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, LogOut, RotateCcw, Users, Eye, EyeOff, History, Trophy, XCircle, Wallet, CheckCircle, Gift, Flame } from "lucide-react";
import { useAdminGetUsers, useAdminResetUser, useAdminGetDraws, useAdminGetWithdrawals, useAdminApproveWithdrawal, useAdminRejectWithdrawal, useAdminGetDailyStats } from "@workspace/api-client-react";
import { getAdminGetUsersQueryKey, getAdminGetDrawsQueryKey, getAdminGetWithdrawalsQueryKey, getAdminGetDailyStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const ADMIN_SESSION_KEY = "lucky_draw_admin";

export default function AdminPage() {
  const stored = sessionStorage.getItem(ADMIN_SESSION_KEY);
  const [password, setPassword] = useState(stored ?? "");
  const [isLoggedIn, setIsLoggedIn] = useState(!!stored);
  const [inputPassword, setInputPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [resettingUser, setResettingUser] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const headers = { "x-admin-password": password };
  const [activeTab, setActiveTab] = useState<"users" | "draws" | "withdrawals">("users");

  const { data: users, isLoading, error } = useAdminGetUsers({
    query: {
      queryKey: getAdminGetUsersQueryKey(),
      enabled: isLoggedIn,
      retry: false,
    },
    request: { headers },
  });

  const { data: allDraws, isLoading: drawsLoading } = useAdminGetDraws({
    query: {
      queryKey: getAdminGetDrawsQueryKey(),
      enabled: isLoggedIn && activeTab === "draws",
      retry: false,
    },
    request: { headers },
  });

  const { data: dailyStats } = useAdminGetDailyStats({
    query: {
      queryKey: getAdminGetDailyStatsQueryKey(),
      enabled: isLoggedIn,
      retry: false,
    },
    request: { headers },
  });

  const { data: allWithdrawals, isLoading: withdrawalsLoading } = useAdminGetWithdrawals({
    query: {
      queryKey: getAdminGetWithdrawalsQueryKey(),
      enabled: isLoggedIn && activeTab === "withdrawals",
      retry: false,
    },
    request: { headers },
  });

  const approveMutation = useAdminApproveWithdrawal({
    request: headers,
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminGetWithdrawalsQueryKey() });
      },
    },
  });

  const rejectMutation = useAdminRejectWithdrawal({
    request: headers,
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminGetWithdrawalsQueryKey() });
      },
    },
  });

  const resetMutation = useAdminResetUser({
    request: headers,
    mutation: {
      onSuccess: (updatedUser) => {
        queryClient.setQueryData(
          getAdminGetUsersQueryKey(),
          (old: typeof users) =>
            old?.map((u) => (u.username === updatedUser.username ? updatedUser : u))
        );
        setResettingUser(null);
      },
      onError: () => setResettingUser(null),
    },
  });

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!inputPassword.trim()) {
      setLoginError("Please enter the admin password.");
      return;
    }
    setPassword(inputPassword.trim());
    sessionStorage.setItem(ADMIN_SESSION_KEY, inputPassword.trim());
    setIsLoggedIn(true);
    setLoginError("");
  }

  function handleLogout() {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setIsLoggedIn(false);
    setPassword("");
    setInputPassword("");
    queryClient.removeQueries({ queryKey: getAdminGetUsersQueryKey() });
  }

  function handleReset(username: string) {
    setResettingUser(username);
    resetMutation.mutate({ username });
  }

  // Show 401 as wrong password
  const isUnauthorized = error && (error as { status?: number }).status === 401;

  if (!isLoggedIn) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#09090b] text-foreground p-4">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[120px] -z-10 pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          <div className="bg-card/50 backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/10 border border-white/10 mb-4">
                <Shield className="w-7 h-7 text-primary" />
              </div>
              <h1 className="text-2xl font-black text-white">Admin Panel</h1>
              <p className="text-muted-foreground text-sm mt-1">Enter your admin password</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={inputPassword}
                  onChange={(e) => {
                    setInputPassword(e.target.value);
                    setLoginError("");
                  }}
                  placeholder="Admin password"
                  autoFocus
                  data-testid="input-admin-password"
                  className="w-full pl-4 pr-12 py-4 rounded-2xl bg-black/40 border border-white/10 text-white placeholder:text-muted-foreground font-medium text-lg focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              {loginError && (
                <p className="text-sm text-red-400 px-1" data-testid="text-admin-login-error">
                  {loginError}
                </p>
              )}

              <motion.button
                type="submit"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                data-testid="button-admin-login"
                className="w-full py-4 rounded-2xl bg-primary text-primary-foreground font-black text-lg transition-all shadow-[0_0_15px_rgba(255,105,180,0.3)]"
              >
                Enter Admin Panel
              </motion.button>
            </form>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#09090b] text-foreground p-6">
      {/* Header */}
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 border border-white/10">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white">Admin Panel</h1>
              <p className="text-xs text-muted-foreground">Lucky Draw Management</p>
            </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleLogout}
            data-testid="button-admin-logout"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold border border-white/10 transition-all"
          >
            <LogOut className="w-4 h-4" /> Log Out
          </motion.button>
        </div>

        {/* Stats bar */}
        <div className="flex items-center gap-3 mb-6 bg-white/5 border border-white/10 rounded-2xl px-5 py-3">
          <Users className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Total users:{" "}
            <span className="text-white font-bold">
              {isLoading ? "…" : users?.length ?? 0}
            </span>
          </span>
          <span className="text-white/20 mx-1">·</span>
          <History className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Total draws:{" "}
            <span className="text-white font-bold">
              {drawsLoading && activeTab === "draws" ? "…" : allDraws?.length ?? "—"}
            </span>
          </span>
          <span className="text-white/20 mx-1">·</span>
          <Gift className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            Daily claims:{" "}
            <span className="text-white font-bold">{dailyStats?.total_claims ?? "—"}</span>
          </span>
          {dailyStats?.top_streaks[0] && (
            <>
              <span className="text-white/20 mx-1">·</span>
              <Flame className="w-4 h-4 text-orange-400" />
              <span className="text-sm text-muted-foreground">
                Top streak:{" "}
                <span className="text-orange-400 font-bold">
                  @{dailyStats.top_streaks[0].username} ({dailyStats.top_streaks[0].daily_streak}d)
                </span>
              </span>
            </>
          )}
        </div>

        {/* Tab switcher */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab("users")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
              activeTab === "users"
                ? "bg-primary/20 border-primary/40 text-primary"
                : "bg-white/5 border-white/10 text-muted-foreground hover:text-white hover:bg-white/10"
            }`}
          >
            <Users className="w-4 h-4" /> Users
          </button>
          <button
            onClick={() => setActiveTab("draws")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
              activeTab === "draws"
                ? "bg-primary/20 border-primary/40 text-primary"
                : "bg-white/5 border-white/10 text-muted-foreground hover:text-white hover:bg-white/10"
            }`}
          >
            <History className="w-4 h-4" /> Draw History
          </button>
          <button
            onClick={() => setActiveTab("withdrawals")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
              activeTab === "withdrawals"
                ? "bg-accent/20 border-accent/40 text-accent"
                : "bg-white/5 border-white/10 text-muted-foreground hover:text-white hover:bg-white/10"
            }`}
          >
            <Wallet className="w-4 h-4" /> Withdrawals
          </button>
        </div>

        {/* Wrong password error */}
        <AnimatePresence>
          {isUnauthorized && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 bg-red-500/10 border border-red-500/30 text-red-400 rounded-2xl px-5 py-3 text-sm font-medium"
            >
              Wrong admin password. Please log out and try again.
            </motion.div>
          )}
        </AnimatePresence>

        {/* Users tab */}
        {activeTab === "users" && (
          <div className="bg-card/50 backdrop-blur-xl border border-white/10 rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="admin-users-table">
                <thead>
                  <tr className="border-b border-white/10 text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-left px-6 py-4 font-bold">Username</th>
                    <th className="text-center px-4 py-4 font-bold">Points</th>
                    <th className="text-center px-4 py-4 font-bold">Tickets</th>
                    <th className="text-center px-4 py-4 font-bold">Ads Watched</th>
                    <th className="text-center px-4 py-4 font-bold">Referral Code</th>
                    <th className="text-center px-4 py-4 font-bold">Referred By</th>
                    <th className="text-center px-4 py-4 font-bold">Streak</th>
                    <th className="text-center px-4 py-4 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading && (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-muted-foreground">
                        Loading users…
                      </td>
                    </tr>
                  )}
                  {!isLoading && !isUnauthorized && users?.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-muted-foreground">
                        No users yet.
                      </td>
                    </tr>
                  )}
                  {users?.map((user, i) => (
                    <motion.tr
                      key={user.username}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                      data-testid={`row-user-${user.username}`}
                    >
                      <td className="px-6 py-4">
                        <span className="font-bold text-white">@{user.username}</span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="text-accent font-bold">{user.points}</span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className="text-primary font-bold">{user.tickets}</span>
                      </td>
                      <td className="px-4 py-4 text-center text-white/70">{user.ads_watched}</td>
                      <td className="px-4 py-4 text-center">
                        <span className="font-mono text-xs tracking-widest text-accent/80">
                          {user.referral_code}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center text-white/50 text-xs">
                        {user.referred_by ?? "—"}
                      </td>
                      <td className="px-4 py-4 text-center">
                        {user.daily_streak > 0 ? (
                          <span className="inline-flex items-center gap-1 text-orange-400 font-bold text-xs">
                            <Flame className="w-3 h-3" />{user.daily_streak}d
                          </span>
                        ) : (
                          <span className="text-white/20 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleReset(user.username)}
                          disabled={resettingUser === user.username}
                          data-testid={`button-reset-${user.username}`}
                          className="flex items-center gap-1.5 mx-auto px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/30 text-red-400 text-xs font-bold border border-red-500/20 transition-all disabled:opacity-50"
                        >
                          <RotateCcw className={`w-3 h-3 ${resettingUser === user.username ? "animate-spin" : ""}`} />
                          Reset
                        </motion.button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Draw History tab */}
        {activeTab === "draws" && (
          <div className="bg-card/50 backdrop-blur-xl border border-white/10 rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="admin-draws-table">
                <thead>
                  <tr className="border-b border-white/10 text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-center px-4 py-4 font-bold">#</th>
                    <th className="text-left px-6 py-4 font-bold">Username</th>
                    <th className="text-center px-4 py-4 font-bold">Result</th>
                    <th className="text-center px-4 py-4 font-bold">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody>
                  {drawsLoading && (
                    <tr>
                      <td colSpan={4} className="text-center py-12 text-muted-foreground">
                        Loading draw history…
                      </td>
                    </tr>
                  )}
                  {!drawsLoading && allDraws?.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center py-12 text-muted-foreground">
                        No draws yet.
                      </td>
                    </tr>
                  )}
                  {allDraws?.map((entry, i) => (
                    <motion.tr
                      key={entry.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <td className="px-4 py-3 text-center text-white/30 text-xs">{entry.id}</td>
                      <td className="px-6 py-3 font-bold text-white">@{entry.username}</td>
                      <td className="px-4 py-3 text-center">
                        {entry.result === "won" ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-500/15 border border-green-500/20 text-green-400 text-xs font-bold">
                            <Trophy className="w-3 h-3" /> Won
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-white/40 text-xs font-bold">
                            <XCircle className="w-3 h-3" /> Lost
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-white/50 text-xs">
                        {new Date(entry.created_at + "Z").toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Withdrawals tab */}
        {activeTab === "withdrawals" && (
          <div className="bg-card/50 backdrop-blur-xl border border-white/10 rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-center px-4 py-4 font-bold">#</th>
                    <th className="text-left px-6 py-4 font-bold">Username</th>
                    <th className="text-center px-4 py-4 font-bold">Method</th>
                    <th className="text-left px-4 py-4 font-bold">Account</th>
                    <th className="text-center px-4 py-4 font-bold">Amount</th>
                    <th className="text-center px-4 py-4 font-bold">Status</th>
                    <th className="text-center px-4 py-4 font-bold">Date</th>
                    <th className="text-center px-4 py-4 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {withdrawalsLoading && (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-muted-foreground">
                        Loading withdrawals…
                      </td>
                    </tr>
                  )}
                  {!withdrawalsLoading && allWithdrawals?.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-muted-foreground">
                        No withdrawal requests yet.
                      </td>
                    </tr>
                  )}
                  {allWithdrawals?.map((w, i) => (
                    <motion.tr
                      key={w.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className="border-b border-white/5 hover:bg-white/5 transition-colors"
                    >
                      <td className="px-4 py-3 text-center text-white/30 text-xs">{w.id}</td>
                      <td className="px-6 py-3 font-bold text-white">@{w.username}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${
                          w.method === "jazzcash"
                            ? "bg-red-500/10 border-red-500/20 text-red-400"
                            : "bg-green-500/10 border-green-500/20 text-green-400"
                        }`}>
                          {w.method === "jazzcash" ? "JazzCash" : "EasyPaisa"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-white/70 text-xs font-mono">{w.account_number}</td>
                      <td className="px-4 py-3 text-center font-bold text-accent">{w.amount} coins</td>
                      <td className="px-4 py-3 text-center">
                        {w.status === "approved" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-500/15 border border-green-500/20 text-green-400 text-xs font-bold">
                            <CheckCircle className="w-3 h-3" /> Approved
                          </span>
                        ) : w.status === "rejected" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold">
                            <XCircle className="w-3 h-3" /> Rejected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-bold">
                            ⏳ Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center text-white/50 text-xs">
                        {new Date(w.created_at + "Z").toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {w.status === "pending" ? (
                          <div className="flex items-center justify-center gap-2">
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              disabled={approveMutation.isPending || rejectMutation.isPending}
                              onClick={() => approveMutation.mutate({ id: w.id })}
                              className="px-3 py-1.5 rounded-lg bg-green-500/15 border border-green-500/20 text-green-400 text-xs font-bold hover:bg-green-500/25 transition-all disabled:opacity-50 flex items-center gap-1"
                            >
                              <CheckCircle className="w-3 h-3" /> Approve
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              disabled={approveMutation.isPending || rejectMutation.isPending}
                              onClick={() => rejectMutation.mutate({ id: w.id })}
                              className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold hover:bg-red-500/20 transition-all disabled:opacity-50 flex items-center gap-1"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </motion.button>
                          </div>
                        ) : (
                          <span className="text-white/20 text-xs">—</span>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-6">
          Admin password can be changed via the <code className="text-white/60">ADMIN_PASSWORD</code> environment variable.
        </p>
      </div>
    </div>
  );
}
