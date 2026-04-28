import { createServer } from "node:http";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import { env } from "./env.js";
import { authRouter } from "./routes/auth.js";
import { childrenRouter } from "./routes/children.js";
import { pairingRouter } from "./routes/pairing.js";
import { devicesRouter } from "./routes/devices.js";
import { policiesRouter } from "./routes/policies.js";
import { agentRouter } from "./routes/agent.js";
import { reportsRouter } from "./routes/reports.js";
import { notificationsRouter } from "./routes/notifications.js";
import { timeRequestsAgentRouter, timeRequestsParentRouter } from "./routes/timeRequests.js";
import { chatAgentRouter, chatParentRouter } from "./routes/chat.js";
import { badgesRouter } from "./routes/badges.js";
import { auditRouter } from "./routes/audit.js";
import { privacyAgentRouter, privacyParentRouter } from "./routes/privacy.js";
import { startRetentionScheduler } from "./retention.js";
import { attachSocket } from "./socket.js";

const app = express();
// Behind Fly / fronting reverse proxy: trust the first hop so rate limits
// and req.ip see the real client IP. Disabled in dev to avoid the
// express-rate-limit "trust proxy" misuse warning when running locally.
if (process.env.TRUST_PROXY === "1" || process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}
app.use(express.json({ limit: "1mb" }));
app.use(
  cors({
    origin: [env.PARENT_ORIGIN, env.CHILD_ORIGIN],
    credentials: true,
  }),
);

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "getkids-backend" });
});

app.use("/api/auth", authRouter);
app.use("/api/children", childrenRouter);
app.use("/api/pairing", pairingRouter);
app.use("/api/devices", devicesRouter);
app.use("/api/policies", policiesRouter);
app.use("/api/agent", agentRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/time-requests", timeRequestsParentRouter);
app.use("/api/agent/time-requests", timeRequestsAgentRouter);
app.use("/api/chat", chatParentRouter);
app.use("/api/agent/chat", chatAgentRouter);
app.use("/api/badges", badgesRouter);
app.use("/api/audit", auditRouter);
app.use("/api/privacy", privacyParentRouter);
app.use("/api/agent/privacy", privacyAgentRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("unhandled error:", err);
  res.status(500).json({ error: "internal" });
});

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: [env.PARENT_ORIGIN, env.CHILD_ORIGIN],
    credentials: true,
  },
});
attachSocket(io);

server.listen(env.PORT, () => {
  console.log(`[getkids-backend] listening on :${env.PORT}`);
});

startRetentionScheduler();
