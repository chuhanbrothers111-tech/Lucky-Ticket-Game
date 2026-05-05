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

// Migrations for referral columns — safe to run on existing databases
try { db.exec(`ALTER TABLE users ADD COLUMN referral_code TEXT`); } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN referred_by TEXT`); } catch {}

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

export interface User {
  id: number;
  username: string;
  points: number;
  tickets: number;
  ads_watched: number;
  referral_code: string;
  referred_by: string | null;
}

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

export function watchAd(username: string): { user: User; ticket_earned: boolean } {
  const user = getOrCreateUser(username);
  let newPoints = user.points + 20;
  let newTickets = user.tickets;
  let ticket_earned = false;

  if (newPoints >= 100) {
    newPoints -= 100;
    newTickets += 1;
    ticket_earned = true;
  }

  db.prepare(
    "UPDATE users SET points = ?, tickets = ?, ads_watched = ads_watched + 1 WHERE username = ?"
  ).run(newPoints, newTickets, username);

  const updated = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as User;
  return { user: updated, ticket_earned };
}

export function draw(username: string): { user: User; result: "won" | "lost" | "no_tickets" } {
  const user = getOrCreateUser(username);

  if (user.tickets === 0) {
    return { user, result: "no_tickets" };
  }

  db.prepare("UPDATE users SET tickets = tickets - 1 WHERE username = ?").run(username);
  const result: "won" | "lost" = Math.random() < 1 / 3 ? "won" : "lost";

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
