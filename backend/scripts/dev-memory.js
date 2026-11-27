/**
 * Local development without Atlas: starts an in-memory single-node MongoDB
 * replica set (transactions work), seeds it, then starts the API.
 *
 *   npm run dev:memory
 *
 * Data is reset on every start. MongoDB listens on mongodb://127.0.0.1:27027/
 * so you can inspect it with mongosh or Compass while it runs.
 */
import { randomBytes } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const replSet = await MongoMemoryReplSet.create({
  // Pinned so dev and tests share one cached binary (override with MONGOMS_VERSION).
  binary: { version: process.env.MONGOMS_VERSION ?? '7.0.24' },
  replSet: { count: 1, name: 'rs0', storageEngine: 'wiredTiger' },
  instanceOpts: [{ port: 27027 }],
});

process.env.MONGODB_URI = replSet.getUri('medirush');
process.env.NODE_ENV ??= 'development';
process.env.JWT_SECRET ??= randomBytes(48).toString('hex');

const { connectDB } = await import('../config/db.js');
await connectDB(process.env.MONGODB_URI);
const { runSeed } = await import('../seed/seed.js');
await runSeed();

console.log(`In-memory MongoDB replica set: ${process.env.MONGODB_URI}`);
await import('../server.js');

const stop = async () => {
  await replSet.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
