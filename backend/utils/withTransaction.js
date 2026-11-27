import mongoose from 'mongoose';

/**
 * Runs `work(session)` inside a MongoDB transaction with automatic retry on
 * transient errors. Requires a replica set (MongoDB Atlas, or MongoMemoryReplSet
 * in development/tests). Every query inside `work` must pass `{ session }`.
 */
export async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
