import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Tv, Ticket, Coins, Sparkles, LogOut, Copy, Check, History, Wallet, ArrowDownToLine, ChevronDown, ChevronUp, Gift, Flame, Clock } from "lucide-react";
import { useGetUser, useWatchAd, useDraw, useGetUserDraws, useCreateWithdrawal, useGetUserWithdrawals, useClaimDaily } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetUserQueryKey, getGetUserDrawsQueryKey, getGetUserWithdrawalsQueryKey } from "@workspace/api-client-react";
import { useAdSystem } from "@/hooks/use-ad-system";

const DAILY_REWARDS = [10, 20, 30, 40, 50, 60, 100];

function formatCountdown(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1_000);
  return `${h}h ${m.toString().padStart(2, "0")}m ${s.toString().padStart(2, "0")}s`;
}

interface HomeProps {
  username: string;
  onLogout: () => void;
}

export default function Home({ username, onLogout }: HomeProps) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const [ticketEarned, setTicketEarned] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [dailyClaimFlash, setDailyClaimFlash] = useState<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const [withdrawMethod, setWithdrawMethod] = useState<"jazzcash" | "easypaisa">("jazzcash");
  const [withdrawAccount, setWithdrawAccount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawError, setWithdrawError] = useState("");

  const { data: user, isLoading } = useGetUser(username, {
    query: { queryKey: getGetUserQueryKey(username) },
  });

  const { data: drawHistory } = useGetUserDraws(username, {
    query: { queryKey: getGetUserDrawsQueryKey(username) },
  });

  const { data: withdrawals } = useGetUserWithdrawals(username, {
    query: { queryKey: getGetUserWithdrawalsQueryKey(username) },
  });

  const withdrawMutation = useCreateWithdrawal({
    mutation: {
      onSuccess: (data) => {
        if (data.success) {
          queryClient.invalidateQueries({ queryKey: getGetUserWithdrawalsQueryKey(username) });
          queryClient.invalidateQueries({ queryKey: getGetUserQueryKey(username) });
          setWithdrawAmount("");
          setWithdrawAccount("");
          setWithdrawError("");
          setShowWithdrawForm(false);
        } else {
          setWithdrawError(data.error ?? "Failed to submit.");
        }
      },
      onError: () => setWithdrawError("Request failed. Please try again."),
    },
  });

  const watchAdMutation = useWatchAd({
    mutation: {
      onSuccess: (data) => {
        queryClient.setQueryData(getGetUserQueryKey(username), data.user);
        if (data.ticket_earned) {
          setTicketEarned(true);
          setTimeout(() => setTicketEarned(false), 2500);
        }
        setMessage("");
      },
    },
  });

  const adSystem = useAdSystem({
    duration: 5,
    onAdComplete: () => watchAdMutation.mutate({ username }),
  });

  const claimDailyMutation = useClaimDaily({
    mutation: {
      onSuccess: (data) => {
        if (data.success && data.user) {
          queryClient.setQueryData(getGetUserQueryKey(username), data.user);
          setDailyClaimFlash(data.points_earned ?? null);
          setTimeout(() => setDailyClaimFlash(null), 2500);
        }
      },
    },
  });

  const drawMutation = useDraw({
    mutation: {
      onMutate: () => setIsDrawing(true),
      onSuccess: (data) => {
        queryClient.setQueryData(getGetUserQueryKey(username), data.user);
        queryClient.invalidateQueries({ queryKey: getGetUserDrawsQueryKey(username) });
        if (data.result === "won") {
          setMessage("You WON 🎉");
        } else if (data.result === "lost") {
          setMessage("Try Again 😢");
        } else {
          setMessage("No Tickets 😔");
        }
        setIsDrawing(false);
      },
      onError: () => setIsDrawing(false),
    },
  });

  const points = user?.points ?? 0;
  const tickets = user?.tickets ?? 0;
  const adsWatched = user?.ads_watched ?? 0;
  const adsWatchedToday = user?.ads_watched_today ?? 0;
  const dailyLimitReached = adsWatchedToday >= 20;
  const walletBalance = user?.wallet_balance ?? 0;
  const currentStreak = user?.daily_streak ?? 0;
  const lastClaimedAt = user?.last_claimed_at ?? null;
  const nextClaimAt = lastClaimedAt ? new Date(lastClaimedAt + "Z").getTime() + 24 * 60 * 60 * 1000 : null;
  const canClaim = !nextClaimAt || now >= nextClaimAt;
  const nextClaimDay = (currentStreak % 7) + 1;
  const msUntilClaim = nextClaimAt ? Math.max(0, nextClaimAt - now) : 0;
  const countdown = formatCountdown(msUntilClaim);
  const nextReward = DAILY_REWARDS[nextClaimDay - 1];
  const referralCode = user?.referral_code ?? "…";

  function copyReferralCode() {
    navigator.clipboard.writeText(referralCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#09090b] text-foreground p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[120px] -z-10 pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-[120px] -z-10 pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card/50 backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl relative overflow-hidden"
        >
          {/* Header */}
          <div className="text-center mb-6">
            <h1 className="text-4xl font-black mb-2 bg-gradient-to-br from-primary via-accent to-primary bg-clip-text text-transparent flex items-center justify-center gap-2">
              <Sparkles className="w-8 h-8 text-accent" />
              Lucky Draw
            </h1>

            {/* Username + logout row */}
            <div className="flex items-center justify-center gap-2 mt-1">
              <span
                data-testid="text-username"
                className="text-sm font-bold text-white/80 bg-white/10 px-3 py-1 rounded-full border border-white/10"
              >
                @{username}
              </span>
              <button
                onClick={onLogout}
                data-testid="button-logout"
                title="Log out"
                className="text-muted-foreground hover:text-white transition-colors p-1 rounded-full hover:bg-white/10"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3 mt-2 flex-wrap">
              <p className="text-muted-foreground font-medium flex items-center gap-1.5">
                <Tv className="w-4 h-4" />
                Total:{" "}
                <span data-testid="text-ads-watched" className="text-white font-bold">
                  {isLoading ? "…" : adsWatched}
                </span>
              </p>
              <span className="text-white/20">·</span>
              <p className={`font-medium flex items-center gap-1.5 ${dailyLimitReached ? "text-red-400" : "text-muted-foreground"}`}>
                Today:{" "}
                <span data-testid="text-ads-today" className={`font-black tabular-nums ${dailyLimitReached ? "text-red-400" : "text-white"}`}>
                  {isLoading ? "…" : `${adsWatchedToday} / 20`}
                </span>
              </p>
            </div>
          </div>

          {/* Referral Code Card */}
          <div className="bg-black/40 rounded-2xl px-5 py-4 mb-6 border border-accent/20 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-r from-accent/5 to-primary/5 pointer-events-none" />
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2">
              Your Referral Code
            </p>
            <div className="flex items-center justify-between gap-3">
              <span
                data-testid="text-referral-code"
                className="text-2xl font-black tracking-[0.2em] text-accent drop-shadow-[0_0_8px_rgba(255,215,0,0.4)]"
              >
                {isLoading ? "……" : referralCode}
              </span>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={copyReferralCode}
                disabled={isLoading}
                data-testid="button-copy-referral"
                title="Copy referral code"
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-accent/20 hover:bg-accent/30 text-accent border border-accent/30 transition-all disabled:opacity-50"
              >
                <AnimatePresence mode="wait">
                  {copied ? (
                    <motion.span
                      key="check"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Copied!
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Share this code — you both get <span className="text-accent font-bold">+50 points</span> when someone joins!
            </p>
          </div>

          {/* Daily Reward */}
          <div className="bg-black/40 rounded-2xl px-5 py-4 mb-6 border border-primary/20 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-accent/5 pointer-events-none" />
            <div className="relative z-10">
              {/* Header */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-primary" />
                  <span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Daily Reward</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-orange-400" />
                  <span className="text-sm font-black text-white">{currentStreak}</span>
                  <span className="text-xs text-muted-foreground">day streak</span>
                </div>
              </div>

              {/* 7-day badges */}
              <div className="grid grid-cols-7 gap-1 mb-3">
                {DAILY_REWARDS.map((reward, i) => {
                  const day = i + 1;
                  const isDone = day < nextClaimDay && currentStreak > 0;
                  const isCurrent = day === nextClaimDay;
                  return (
                    <motion.div
                      key={day}
                      animate={isCurrent && canClaim ? { boxShadow: ["0 0 0px rgba(255,105,180,0)", "0 0 8px rgba(255,105,180,0.5)", "0 0 0px rgba(255,105,180,0)"] } : {}}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className={`flex flex-col items-center gap-0.5 rounded-xl py-2 border transition-all ${
                        isDone
                          ? "bg-green-500/10 border-green-500/20"
                          : isCurrent && canClaim
                          ? "bg-primary/20 border-primary/40"
                          : isCurrent
                          ? "bg-accent/10 border-accent/20"
                          : "bg-white/5 border-white/10"
                      }`}
                    >
                      <span className="text-white/60 font-bold" style={{ fontSize: "0.6rem" }}>D{day}</span>
                      {isDone ? (
                        <Check className="w-3 h-3 text-green-400" />
                      ) : (
                        <span className={`font-black tabular-nums ${isCurrent ? "text-primary" : "text-white/30"}`} style={{ fontSize: "0.55rem" }}>
                          {reward}
                        </span>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Claim button or countdown */}
              <AnimatePresence mode="wait">
                {canClaim ? (
                  <motion.button
                    key="claim-btn"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={claimDailyMutation.isPending || isLoading}
                    onClick={() => claimDailyMutation.mutate({ username })}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-black font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(255,105,180,0.3)] transition-all disabled:opacity-50"
                  >
                    <Gift className="w-4 h-4" />
                    {claimDailyMutation.isPending ? "Claiming…" : `Claim Day ${nextClaimDay} — ${nextReward} Points!`}
                  </motion.button>
                ) : (
                  <motion.div
                    key="countdown"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 border border-white/10"
                  >
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3.5 h-3.5" />
                      Next reward (Day {nextClaimDay} · {nextReward} pts)
                    </div>
                    <span className="text-sm font-black text-primary tabular-nums">{countdown}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Claim flash animation */}
            <AnimatePresence>
              {dailyClaimFlash !== null && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: 1, y: -8, scale: 1 }}
                  exit={{ opacity: 0, y: -30 }}
                  className="absolute top-3 right-4 bg-primary text-black font-black text-sm px-3 py-1.5 rounded-full shadow-[0_0_15px_rgba(255,105,180,0.5)] z-20"
                >
                  +{dailyClaimFlash} pts 🎁
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tickets Display */}
          <div className="bg-black/40 rounded-2xl p-6 mb-6 border border-white/5 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="text-center relative z-10">
              <p className="text-sm text-muted-foreground uppercase tracking-wider font-bold mb-1">
                Your Tickets
              </p>
              <motion.div
                key={tickets}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center justify-center gap-3 text-5xl font-black text-white"
                data-testid="text-tickets"
              >
                <Ticket className="w-10 h-10 text-primary drop-shadow-[0_0_15px_rgba(255,105,180,0.5)]" />
                {isLoading ? "…" : tickets}
              </motion.div>
            </div>
          </div>

          {/* Points Progress */}
          <div className="mb-6">
            <div className="flex justify-between text-sm font-bold mb-3">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-accent" /> Points
              </span>
              <span data-testid="text-points" className="text-white">
                {isLoading ? "…" : points} / 100
              </span>
            </div>
            <div className="h-4 bg-black/60 rounded-full overflow-hidden border border-white/5 relative">
              <motion.div
                className="absolute top-0 left-0 bottom-0 bg-gradient-to-r from-accent/80 to-accent rounded-full shadow-[0_0_10px_rgba(255,215,0,0.5)]"
                initial={{ width: 0 }}
                animate={{ width: `${points}%` }}
                transition={{ type: "spring", stiffness: 50, damping: 15 }}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-4">
            {/* Watch Ad button — countdown + progress bar when active */}
            <motion.button
              whileHover={!adSystem.isWatching && !isLoading && !dailyLimitReached ? { scale: 1.02 } : {}}
              whileTap={!adSystem.isWatching && !isLoading && !dailyLimitReached ? { scale: 0.98 } : {}}
              onClick={adSystem.startAd}
              disabled={adSystem.isWatching || isLoading || dailyLimitReached}
              className="w-full py-4 px-6 rounded-2xl bg-secondary border border-white/10 text-white font-bold text-lg flex items-center justify-center gap-2 transition-colors relative overflow-hidden disabled:cursor-not-allowed"
              data-testid="button-watch-ad"
            >
              {/* Progress bar that fills behind the button content */}
              <AnimatePresence>
                {adSystem.isWatching && (
                  <motion.div
                    key="ad-progress"
                    className="absolute inset-0 bg-gradient-to-r from-accent/30 to-accent/10 origin-left"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: adSystem.progress / 100 }}
                    transition={{ duration: 0.4, ease: "linear" }}
                    style={{ transformOrigin: "left" }}
                  />
                )}
              </AnimatePresence>

              {/* Button label */}
              <span className="relative z-10 flex items-center gap-2">
                {dailyLimitReached ? (
                  <><Tv className="w-5 h-5 text-red-400/60" />
                    <span className="text-red-400/80" data-testid="text-ad-limit">Daily limit reached — come back tomorrow!</span>
                  </>
                ) : adSystem.isWatching ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                    >
                      <Tv className="w-5 h-5 text-accent" />
                    </motion.div>
                    <span data-testid="text-ad-status">Watching Ad...</span>
                    <motion.span
                      key={adSystem.countdown}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="ml-1 text-accent font-black tabular-nums"
                      data-testid="text-ad-countdown"
                    >
                      {adSystem.countdown}s
                    </motion.span>
                  </>
                ) : (
                  <><Tv className="w-5 h-5 text-muted-foreground" /> Watch Ad for Points</>
                )}
              </span>
            </motion.button>

            <motion.button
              whileHover={tickets > 0 ? { scale: 1.02, boxShadow: "0 0 25px rgba(255,105,180,0.6)" } : {}}
              whileTap={tickets > 0 ? { scale: 0.98 } : {}}
              onClick={() => drawMutation.mutate({ username })}
              disabled={isDrawing || isLoading}
              animate={
                tickets > 0
                  ? { boxShadow: ["0 0 15px rgba(255,105,180,0.3)", "0 0 25px rgba(255,105,180,0.6)", "0 0 15px rgba(255,105,180,0.3)"] }
                  : {}
              }
              transition={{ boxShadow: { repeat: Infinity, duration: 2 } }}
              className="w-full py-4 px-6 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-lg flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(255,105,180,0.3)] transition-all disabled:opacity-60"
              data-testid="button-draw"
            >
              {isDrawing ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.5, ease: "linear" }}
                >
                  <Play className="w-5 h-5" />
                </motion.div>
              ) : (
                <><Play className="w-5 h-5 fill-current" /> Try Your Luck</>
              )}
            </motion.button>
          </div>

          {/* Draw History */}
          {drawHistory && drawHistory.length > 0 && (
            <div className="mt-6 border-t border-white/5 pt-5">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-3 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Recent Draws
              </p>
              <div className="space-y-2">
                {drawHistory.map((entry, i) => (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm font-medium ${
                      entry.result === "won"
                        ? "bg-green-500/10 border-green-500/20 text-green-400"
                        : "bg-white/5 border-white/5 text-white/50"
                    }`}
                  >
                    <span>
                      {entry.result === "won" ? "You WON 🎉" : "Try Again 😢"}
                    </span>
                    <span className="text-xs opacity-60">
                      {new Date(entry.created_at + "Z").toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Wallet & Withdrawal */}
          <div className="mt-6 border-t border-white/5 pt-5">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-accent" />
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Wallet</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-accent font-black text-lg">{walletBalance}</span>
                <span className="text-xs text-muted-foreground">coins</span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground/50 mb-3">Win draws to earn coins · 100 pts = 10 coins</p>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => { setShowWithdrawForm((v) => !v); setWithdrawError(""); }}
              className="w-full py-2.5 px-4 rounded-xl bg-accent/10 border border-accent/20 text-accent font-bold text-sm flex items-center justify-center gap-2 hover:bg-accent/20 transition-all"
            >
              <ArrowDownToLine className="w-4 h-4" />
              Withdraw Coins
              {showWithdrawForm ? <ChevronUp className="w-3.5 h-3.5 ml-auto" /> : <ChevronDown className="w-3.5 h-3.5 ml-auto" />}
            </motion.button>

            <AnimatePresence>
              {showWithdrawForm && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 space-y-3 p-4 bg-white/5 rounded-2xl border border-white/10">
                    <div>
                      <p className="text-xs text-muted-foreground font-bold mb-2 uppercase tracking-wider">Method</p>
                      <div className="grid grid-cols-2 gap-2">
                        {(["jazzcash", "easypaisa"] as const).map((m) => (
                          <button
                            key={m}
                            onClick={() => setWithdrawMethod(m)}
                            className={`py-2 px-3 rounded-xl text-sm font-bold border transition-all ${
                              withdrawMethod === m
                                ? "bg-primary/20 border-primary/40 text-primary"
                                : "bg-white/5 border-white/10 text-muted-foreground hover:text-white"
                            }`}
                          >
                            {m === "jazzcash" ? "JazzCash" : "EasyPaisa"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground font-bold mb-2 uppercase tracking-wider">Account Number</p>
                      <input
                        type="text"
                        value={withdrawAccount}
                        onChange={(e) => setWithdrawAccount(e.target.value)}
                        placeholder="03XXXXXXXXX"
                        className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:bg-white/15 transition-all"
                      />
                    </div>

                    <div>
                      <p className="text-xs text-muted-foreground font-bold mb-2 uppercase tracking-wider">
                        Amount (coins) · min 10 · max {walletBalance}
                      </p>
                      <input
                        type="number"
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        placeholder="e.g. 10"
                        min={10}
                        max={walletBalance}
                        className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:bg-white/15 transition-all"
                      />
                    </div>

                    {withdrawError && (
                      <p className="text-xs text-red-400 font-medium">{withdrawError}</p>
                    )}

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      disabled={withdrawMutation.isPending || walletBalance < 10}
                      onClick={() => {
                        setWithdrawError("");
                        const amt = parseInt(withdrawAmount, 10);
                        if (isNaN(amt) || amt < 10) { setWithdrawError("Minimum withdrawal is 10 coins."); return; }
                        if (amt > walletBalance) { setWithdrawError("Insufficient wallet balance."); return; }
                        if (withdrawAccount.trim().length < 5) { setWithdrawError("Enter a valid account number."); return; }
                        withdrawMutation.mutate({
                          username,
                          createWithdrawalBody: {
                            method: withdrawMethod,
                            account_number: withdrawAccount.trim(),
                            amount: amt,
                          },
                        });
                      }}
                      className="w-full py-3 rounded-xl bg-accent text-black font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(255,215,0,0.2)] transition-all disabled:opacity-50"
                    >
                      {withdrawMutation.isPending ? "Submitting…" : "Submit Request"}
                    </motion.button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {withdrawals && withdrawals.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-2">Recent Withdrawals</p>
                {withdrawals.map((w) => (
                  <div
                    key={w.id}
                    className={`flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm ${
                      w.status === "approved"
                        ? "bg-green-500/10 border-green-500/20 text-green-400"
                        : w.status === "rejected"
                        ? "bg-red-500/10 border-red-500/20 text-red-400"
                        : "bg-white/5 border-white/10 text-white/70"
                    }`}
                  >
                    <span className="font-bold">
                      {w.amount} coins · {w.method === "jazzcash" ? "JazzCash" : "EasyPaisa"}
                    </span>
                    <span className="text-xs font-bold capitalize">{w.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ticket Earned Flash */}
          <AnimatePresence mode="wait">
            {ticketEarned && (
              <motion.div
                initial={{ opacity: 0, y: -20, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20 }}
                className="absolute top-4 left-1/2 -translate-x-1/2 bg-accent text-accent-foreground px-6 py-2 rounded-full font-bold shadow-[0_0_20px_rgba(255,215,0,0.5)] whitespace-nowrap flex items-center gap-2 z-50 border border-accent/50"
              >
                🎟️ Ticket earned!
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Result Message Overlay */}
        <AnimatePresence>
          {message && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 flex items-center justify-center rounded-3xl overflow-hidden"
            >
              <div
                className="bg-black/90 absolute inset-0 backdrop-blur-md"
                onClick={() => setMessage("")}
                style={{ pointerEvents: "auto" }}
              />
              <div className="relative z-50 text-center p-6">
                <motion.div
                  initial={{ y: 30, scale: 0.5, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }}
                  transition={{ type: "spring", damping: 15 }}
                  className="text-5xl font-black mb-8 text-white drop-shadow-[0_0_25px_rgba(255,255,255,0.6)]"
                  data-testid="text-result"
                >
                  {message}
                </motion.div>
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  onClick={() => setMessage("")}
                  className="px-8 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold backdrop-blur-md border border-white/20 pointer-events-auto transition-colors"
                >
                  Continue
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
