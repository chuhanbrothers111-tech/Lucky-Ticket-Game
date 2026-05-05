import { Router, type IRouter } from "express";
import { getOrCreateUser, watchAd, draw, registerUser, getDrawHistory } from "../lib/sqlite.js";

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

export default router;
