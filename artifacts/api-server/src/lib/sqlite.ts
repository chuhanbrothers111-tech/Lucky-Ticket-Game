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

export interface User {
  id: number;
  username: string;
  points: number;
  tickets: number;
  ads_watched: number;
}

export function getOrCreateUser(username: string): User {
  const existing = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User | undefined;

  if (existing) return existing;

  db.prepare(
    "INSERT INTO users (username, points, tickets, ads_watched) VALUES (?, 0, 0, 0)"
  ).run(username);

  return db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User;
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

  const updated = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User;

  return { user: updated, ticket_earned };
}

export function draw(username: string): { user: User; result: "won" | "lost" | "no_tickets" } {
  const user = getOrCreateUser(username);

  if (user.tickets === 0) {
    return { user, result: "no_tickets" };
  }

  db.prepare("UPDATE users SET tickets = tickets - 1 WHERE username = ?").run(username);

  const result: "won" | "lost" = Math.random() < 1 / 3 ? "won" : "lost";

  const updated = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User;

  return { user: updated, result };
}

export default db;
