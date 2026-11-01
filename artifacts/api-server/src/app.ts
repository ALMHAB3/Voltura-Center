import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import path from "node:path";

const app: Express = express();
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ credentials: true, origin: process.env.APP_ORIGIN || false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);
app.use("/api", (_req, res) => { res.status(404).json({ error: "API endpoint not found." }); });
// Optional single-process hosting for a standalone Node/VPS deployment.
// Replit serves the web artifact separately; STATIC_DIR is only for standalone hosting.
if (process.env.STATIC_DIR) {
  const staticDir = path.resolve(process.env.STATIC_DIR);
  app.use(express.static(staticDir));
  app.get("/{*splat}", (_req, res) => { res.sendFile(path.join(staticDir, "index.html")); });
}
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  req.log.error({ err }, "Request failed");
  const code = typeof err === "object" && err !== null && "code" in err ? String(err.code) : "";
  if (code === "23505") {
    res.status(400).json({ error: "This slug or SKU already exists." });
  } else if (code === "23503" || code === "22P02") {
    res.status(400).json({ error: "A selected category, brand, or identifier is invalid." });
  } else {
    res.status(500).json({ error: "An unexpected error occurred. Please try again." });
  }
});

export default app;
