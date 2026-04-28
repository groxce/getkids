import { Router } from "express";
import { prisma } from "../db.js";
import { requireDevice } from "../middleware.js";
import { serializePolicy } from "../policy.js";

/**
 * Routes used by the on-device child agent. Authed via the device JWT
 * (NOT the parent JWT). The agent uses these to fetch its own policy
 * after a `command:refreshPolicy` is received over the websocket.
 */
export const agentRouter = Router();

agentRouter.use(requireDevice);

agentRouter.get("/policy", async (req, res) => {
  const childId = req.device!.cid;
  const policy = await prisma.policy.findUnique({
    where: { childId },
    include: { geofences: true, appRules: true },
  });
  if (!policy) {
    res.status(404).json({ error: "no_policy" });
    return;
  }
  res.json({ policy: serializePolicy(policy) });
});
