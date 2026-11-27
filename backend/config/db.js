import mongoose from 'mongoose';

mongoose.set('strictQuery', true);

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // Build indexes declared in schemas (unique, text, partial, ...).
  await mongoose.connection.syncIndexes();
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
