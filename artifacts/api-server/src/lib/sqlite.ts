import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, "../../../database.db");

const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    points INTEGER NOT NULL DEFAULT 0,
    tickets INTEGER NOT NULL DEFAULT 0,
    ads_watched INTEGER NOT NULL DEFAULT 0
  )
`);

// draw_history table
db.exec(`
  CREATE TABLE IF NOT EXISTS draw_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    result TEXT NOT NULL CHECK(result IN ('won', 'lost')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// withdrawal_requests table
db.exec(`
  CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    method TEXT NOT NULL CHECK(method IN ('jazzcash','easypaisa')),
    account_number TEXT NOT NULL,
    amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// Migrations — safe to run on existing databases
try { db.exec(`ALTER TABLE users ADD COLUMN referral_code TEXT`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN referred_by TEXT`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN ads_watched_today INTEGER NOT NULL DEFAULT 0`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN last_ad_reset_date TEXT NOT NULL DEFAULT ''`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN wallet_balance INTEGER NOT NULL DEFAULT 0`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN daily_streak INTEGER NOT NULL DEFAULT 0`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN last_claimed_at TEXT`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN total_daily_claims INTEGER NOT NULL DEFAULT 0`); } catch {}

// Generate codes for any existing users who don't have one yet
const usersWithoutCode = db
  .prepare("SELECT username FROM users WHERE referral_code IS NULL")
  .all() as { username: string }[];
for (const row of usersWithoutCode) {
  db.prepare("UPDATE users SET referral_code = ? WHERE username = ?").run(
    generateCode(),
    row.username
  );
}

function generateCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export interface DrawEntry {
  id: number;
  username: string;
  result: "won" | "lost";
  created_at: string;
}

export interface WithdrawalRequest {
  id: number;
  username: string;
  method: "jazzcash" | "easypaisa";
  account_number: string;
  amount: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface User {
  id: number;
  username: string;
  points: number;
  tickets: number;
  ads_watched: number;
  ads_watched_today: number;
  last_ad_reset_date: string;
  wallet_balance: number;
  daily_streak: number;
  last_claimed_at: string | null;
  total_daily_claims: number;
  referral_code: string;
  referred_by: string | null;
}

// Returns today's date as "YYYY-MM-DD" in UTC
function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

export const DAILY_AD_LIMIT = 20;

export function getOrCreateUser(username: string): User {
  const existing = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User | undefined;

  if (existing) return existing;

  db.prepare(
    "INSERT INTO users (username, points, tickets, ads_watched, referral_code) VALUES (?, 0, 0, 0, ?)"
  ).run(username, generateCode());

  return db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
}

export interface RegisterResult {
  user: User;
  is_new_user: boolean;
  bonus_applied: boolean;
}

export function registerUser(username: string, referralCode?: string): RegisterResult {
  const existing = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User | undefined;

  if (existing) {
    // Returning user — no bonus, just log them in
    return { user: existing, is_new_user: false, bonus_applied: false };
  }

  // New user — create account
  const newCode = generateCode();
  db.prepare(
    "INSERT INTO users (username, points, tickets, ads_watched, referral_code) VALUES (?, 0, 0, 0, ?)"
  ).run(username, newCode);

  let bonus_applied = false;

  if (referralCode) {
    const referrer = db
      .prepare("SELECT * FROM users WHERE referral_code = ?")
      .get(referralCode.toUpperCase().trim()) as User | undefined;

    if (referrer && referrer.username !== username) {
      // Award +50 points to both the new user and the referrer
      db.prepare("UPDATE users SET points = points + 50 WHERE username = ?").run(username);
      db.prepare("UPDATE users SET points = points + 50 WHERE username = ?").run(referrer.username);
      db.prepare("UPDATE users SET referred_by = ? WHERE username = ?").run(referrer.username, username);
      bonus_applied = true;
    }
  }

  const newUser = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
  return { user: newUser, is_new_user: true, bonus_applied };
}

export function watchAd(username: string): { user: User; ticket_earned: boolean; limit_reached: boolean } {
  const user = getOrCreateUser(username);
  const today = todayUTC();

  // Reset daily counter if it's a new day
  if (user.last_ad_reset_date !== today) {
    db.prepare(
      "UPDATE users SET ads_watched_today = 0, last_ad_reset_date = ? WHERE username = ?"
    ).run(today, username);
    user.ads_watched_today = 0;
    user.last_ad_reset_date = today;
  }

  // Enforce daily limit
  if (user.ads_watched_today >= DAILY_AD_LIMIT) {
    return { user, ticket_earned: false, limit_reached: true };
  }

  let newPoints = user.points + 20;
  let newTickets = user.tickets;
  let ticket_earned = false;

  if (newPoints >= 100) {
    newPoints -= 100;
    newTickets += 1;
    ticket_earned = true;
  }

  db.prepare(
    "UPDATE users SET points = ?, tickets = ?, ads_watched = ads_watched + 1, ads_watched_today = ads_watched_today + 1, last_ad_reset_date = ? WHERE username = ?"
  ).run(newPoints, newTickets, today, username);

  const updated = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
  return { user: updated, ticket_earned, limit_reached: false };
}

export function draw(username: string): { user: User; result: "won" | "lost" | "no_tickets" } {
  const user = getOrCreateUser(username);

  if (user.tickets === 0) {
    return { user, result: "no_tickets" };
  }

  db.prepare("UPDATE users SET tickets = tickets - 1 WHERE username = ?").run(username);
  const result: "won" | "lost" = Math.random() < 1 / 3 ? "won" : "lost";

  // Award 10 coins to wallet on win
  if (result === "won") {
    db.prepare("UPDATE users SET wallet_balance = wallet_balance + 10 WHERE username = ?").run(username);
  }

  // Save to history
  db.prepare(
    "INSERT INTO draw_history (username, result) VALUES (?, ?)"
  ).run(username, result);

  const updated = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
  return { user: updated, result };
}

export function getDrawHistory(username: string, limit = 5): DrawEntry[] {
  return db
    .prepare(
      "SELECT * FROM draw_history WHERE username = ? ORDER BY id DESC LIMIT ?"
    )
    .all(username, limit) as DrawEntry[];
}

export function getAllDrawHistory(limit = 100): DrawEntry[] {
  return db
    .prepare(
      "SELECT * FROM draw_history ORDER BY id DESC LIMIT ?"
    )
    .all(limit) as DrawEntry[];
}

export default db;

export const MIN_WITHDRAWAL = 10; // minimum coins to withdraw

export function createWithdrawalRequest(
  username: string,
  method: "jazzcash" | "easypaisa",
  accountNumber: string,
  amount: number
): { success: true; request: WithdrawalRequest } | { success: false; error: string } {
  const user = getOrCreateUser(username);

  if (amount < MIN_WITHDRAWAL) {
    return { success: false, error: `Minimum withdrawal is ${MIN_WITHDRAWAL} coins.` };
  }
  if (amount > user.wallet_balance) {
    return { success: false, error: "Insufficient wallet balance." };
  }

  // Deduct coins immediately; refunded if rejected
  db.prepare("UPDATE users SET wallet_balance = wallet_balance - ? WHERE username = ?").run(amount, username);

  db.prepare(
    "INSERT INTO withdrawal_requests (username, method, account_number, amount) VALUES (?, ?, ?, ?)"
  ).run(username, method, accountNumber, amount);

  const request = db.prepare(
    "SELECT * FROM withdrawal_requests WHERE id = last_insert_rowid()"
  ).get() as WithdrawalRequest;

  return { success: true, request };
}

export function getUserWithdrawals(username: string): WithdrawalRequest[] {
  return db
    .prepare("SELECT * FROM withdrawal_requests WHERE username = ? ORDER BY id DESC LIMIT 20")
    .all(username) as WithdrawalRequest[];
}

export function getAllWithdrawals(): WithdrawalRequest[] {
  return db
    .prepare("SELECT * FROM withdrawal_requests ORDER BY id DESC LIMIT 200")
    .all() as WithdrawalRequest[];
}

export function updateWithdrawalStatus(
  id: number,
  status: "approved" | "rejected"
): { success: boolean; error?: string } {
  const req = db
    .prepare("SELECT * FROM withdrawal_requests WHERE id = ?")
    .get(id) as WithdrawalRequest | undefined;

  if (!req) return { success: false, error: "Request not found." };
  if (req.status !== "pending") return { success: false, error: "Request already processed." };

  db.prepare("UPDATE withdrawal_requests SET status = ? WHERE id = ?").run(status, id);

  // Refund wallet balance if rejected
  if (status === "rejected") {
    db.prepare("UPDATE users SET wallet_balance = wallet_balance + ? WHERE username = ?").run(
      req.amount,
      req.username
    );
  }

  return { success: true };
}

export const DAILY_REWARDS = [10, 20, 30, 40, 50, 60, 100]; // Day 1–7

export function claimDailyReward(
  username: string
): { success: true; points_earned: number; new_streak: number; user: User } | { success: false; error: string; next_claim_at: string } {
  const user = getOrCreateUser(username);
  const now = Date.now();
  const MS_24H = 24 * 60 * 60 * 1000;
  const MS_48H = 48 * 60 * 60 * 1000;

  if (user.last_claimed_at) {
    const lastMs = new Date(user.last_claimed_at + "Z").getTime();
    const elapsed = now - lastMs;
    if (elapsed < MS_24H) {
      const next_claim_at = new Date(lastMs + MS_24H).toISOString();
      return { success: false, error: "Already claimed today.", next_claim_at };
    }
    // If more than 48h → streak resets; otherwise continues
    const old_streak = elapsed >= MS_48H ? 0 : user.daily_streak;
    const new_streak = (old_streak % 7) + 1;
    const points_earned = DAILY_REWARDS[new_streak - 1];
    const claimed_at = new Date(now).toISOString().replace("T", " ").slice(0, 19);

    db.prepare(
      `UPDATE users SET points = points + ?, daily_streak = ?, last_claimed_at = ?, total_daily_claims = total_daily_claims + 1 WHERE username = ?`
    ).run(points_earned, new_streak, claimed_at, username);

    const updated = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
    return { success: true, points_earned, new_streak, user: updated };
  } else {
    // First ever claim
    const new_streak = 1;
    const points_earned = DAILY_REWARDS[0];
    const claimed_at = new Date(now).toISOString().replace("T", " ").slice(0, 19);

    db.prepare(
      `UPDATE users SET points = points + ?, daily_streak = ?, last_claimed_at = ?, total_daily_claims = total_daily_claims + 1 WHERE username = ?`
    ).run(points_earned, new_streak, claimed_at, username);

    const updated = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
    return { success: true, points_earned, new_streak, user: updated };
  }
}

export function getDailyStats(): { total_claims: number; top_streaks: { username: string; daily_streak: number }[] } {
  const row = db.prepare("SELECT SUM(total_daily_claims) as total FROM users").get() as { total: number | null };
  const total_claims = row.total ?? 0;
  const top_streaks = db
    .prepare("SELECT username, daily_streak FROM users WHERE daily_streak > 0 ORDER BY daily_streak DESC LIMIT 5")
    .all() as { username: string; daily_streak: number }[];
  return { total_claims, top_streaks };
}
