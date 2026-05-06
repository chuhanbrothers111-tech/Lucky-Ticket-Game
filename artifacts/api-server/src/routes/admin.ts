import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import db from "../lib/sqlite.js";
import type { User, DrawEntry, WithdrawalRequest } from "../lib/sqlite.js";
import { getAllDrawHistory, getAllWithdrawals, updateWithdrawalStatus, getDailyStats } from "../lib/sqlite.js";

const router: IRouter = Router();

// ─── ADMIN PASSWORD ────────────────────────────────────────────────────────
// Change this by setting the ADMIN_PASSWORD environment variable.
// Default is "admin123" for development/demo use only.
const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] ?? "admin123";

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const provided = req.headers["x-admin-password"];
  if (!provided || provided !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

router.get("/admin/users", requireAdmin, (_req, res) => {
  const users = db
    .prepare(
      "SELECT id, username, points, tickets, ads_watched, referral_code, referred_by FROM users ORDER BY id ASC"
    )
    .all() as User[];
  res.json(users);
});

router.post("/admin/users/:username/reset", requireAdmin, (req, res) => {
  const { username } = req.params;
  const existing = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User | undefined;

  if (!existing) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  db.prepare(
    "UPDATE users SET points = 0, tickets = 0, ads_watched = 0 WHERE username = ?"
  ).run(username);

  const updated = db
    .prepare("SELECT * FROM users WHERE username = ?")
    .get(username) as User;
  res.json(updated);
});

router.get("/admin/draws", requireAdmin, (_req, res) => {
  const history = getAllDrawHistory(200);
  res.json(history);
});

router.get("/admin/withdrawals", requireAdmin, (_req, res) => {
  const list = getAllWithdrawals();
  res.json(list);
});

router.post("/admin/withdrawals/:id/approve", requireAdmin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const result = updateWithdrawalStatus(id, "approved");
  if (!result.success) { res.status(400).json(result); return; }
  res.json({ success: true });
});

router.post("/admin/withdrawals/:id/reject", requireAdmin, (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const result = updateWithdrawalStatus(id, "rejected");
  if (!result.success) { res.status(400).json(result); return; }
  res.json({ success: true });
});

router.get("/admin/daily-stats", requireAdmin, (_req, res) => {
  res.json(getDailyStats());
});

export default router;
