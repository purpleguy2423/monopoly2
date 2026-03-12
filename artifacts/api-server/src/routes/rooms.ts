import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.get("/rooms", async (_req, res): Promise<void> => {
  res.json([]);
});

export default router;
