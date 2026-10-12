import app from "./app";
import { logger } from "./lib/logger";
import { runImageCleanup } from "./lib/image-cleanup";

const rawPort = process.env["PORT"] ?? "8080";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  // Bounded hourly batch; no overlapping runs within this process.
  let cleaning = false;
  const cleanupTimer = setInterval(async () => {
    if (cleaning) return;
    cleaning = true;
    try {
      logger.info(await runImageCleanup({ dryRun: false }), "Image cleanup counts");
    } catch {
      logger.warn("Image cleanup unavailable; will retry next hour");
    } finally { cleaning = false; }
  }, 60 * 60 * 1000);
  cleanupTimer.unref();
});
