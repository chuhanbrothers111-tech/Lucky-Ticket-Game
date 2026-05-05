import { Router, type IRouter } from "express";
import { getOrCreateUser, watchAd, draw } from "../lib/sqlite.js";

const router: IRouter = Router();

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

export default router;
