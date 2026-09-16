import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";

export { createApp };

if (process.env.NODE_ENV !== "test") {
  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info(`StockFlow API listening on http://localhost:${env.PORT}`);
  });
}
