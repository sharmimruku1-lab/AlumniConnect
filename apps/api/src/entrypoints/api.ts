import { env } from '../platform/config/env.js';
import { logger } from '../platform/logger/index.js';
import { createApp } from '../app.js';
import { startEmailScheduler } from '../modules/email/scheduler.js';

const app = createApp();

app.listen(env.PORT, () => {
  logger.info(`AlumniConnect API listening on http://localhost:${env.PORT}`);
  startEmailScheduler();
});
