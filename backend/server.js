import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { startJobs } from './jobs/runner.js';

async function start() {
  await connectDB(env.MONGODB_URI);
  console.log('MongoDB connected');

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`MediRush API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`);
  });

  const stopJobs = startJobs();

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);
    stopJobs();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
