import { Router, type IRouter } from "express";
import { getOrCreateUser, watchAd, draw, registerUser, getDrawHistory, createWithdrawalRequest, getUserWithdrawals, claimDailyReward } from "../lib/sqlite.js";

const router: IRouter = Router();

router.post("/users", (req, res) => {
  const { username, referral_code } = req.body as {
    username?: string;
    referral_code?: string;
  };

  if (!username || typeof username !== "string" || username.trim().length < 2) {
    res.status(400).json({ error: "Invalid username" });
    return;
  }

  const result = registerUser(username.trim(), referral_code);
  res.json(result);
});

router.get("/users/:username", (req, res) => {
  const user = getOrCreateUser(req.params.username);
  res.json(user);
});

router.post("/users/:username/watch-ad", (req, res) => {
  const result = watchAd(req.params.username);
  res.json(result);
});

router.post("/users/:username/draw", (req, res) => {
  const result = draw(req.params.username);
  res.json(result);
});

router.get("/users/:username/draws", (req, res) => {
  const history = getDrawHistory(req.params.username, 5);
  res.json(history);
});

router.post("/users/:username/withdrawals", (req, res) => {
  const { method, account_number, amount } = req.body as {
    method?: string;
    account_number?: string;
    amount?: number;
  };

  if (!method || (method !== "jazzcash" && method !== "easypaisa")) {
    res.status(400).json({ success: false, error: "Invalid method. Use jazzcash or easypaisa." });
    return;
  }
  if (!account_number || typeof account_number !== "string" || account_number.trim().length < 5) {
    res.status(400).json({ success: false, error: "Invalid account number." });
    return;
  }
  if (typeof amount !== "number" || amount <= 0) {
    res.status(400).json({ success: false, error: "Invalid amount." });
    return;
  }

  const result = createWithdrawalRequest(
    req.params.username,
    method,
    account_number.trim(),
    amount
  );

  if (!result.success) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

router.get("/users/:username/withdrawals", (req, res) => {
  const list = getUserWithdrawals(req.params.username);
  res.json(list);
});

router.post("/users/:username/claim-daily", (req, res) => {
  const result = claimDailyReward(req.params.username);
  if (!result.success) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

export default router;
