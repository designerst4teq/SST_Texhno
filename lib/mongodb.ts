import mongoose, { type ClientSession } from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  isReplicaSet: boolean | null;
}

declare global {
  // eslint-disable-next-line no-var
  var _mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global._mongooseCache ?? {
  conn: null,
  promise: null,
  isReplicaSet: null,
};

if (!global._mongooseCache) {
  global._mongooseCache = cached;
}

export async function connectDB(): Promise<typeof mongoose> {
  const MONGODB_URI = process.env.MONGODB_URI;
  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI environment variable is not defined. Please add it to .env.local."
    );
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts: mongoose.ConnectOptions = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    };

    cached.promise = mongoose
      .connect(MONGODB_URI, opts)
      .then(async (mongooseInstance) => {
        // Detect whether connected MongoDB supports multi-document transactions (replica set / mongos)
        try {
          const admin = mongooseInstance.connection.db?.admin();
          if (admin) {
            const hello = await admin.command({ hello: 1 });
            cached.isReplicaSet = Boolean(hello.setName || hello.msg === "isdbgrid");
          } else {
            cached.isReplicaSet = false;
          }
        } catch {
          cached.isReplicaSet = false;
        }
        return mongooseInstance;
      })
      .catch((err) => {
        cached.promise = null;
        cached.conn = null;
        cached.isReplicaSet = null;
        throw err;
      });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

export async function getMongoTopologyInfo(): Promise<{
  connected: boolean;
  isReplicaSet: boolean;
  topologyLabel: string;
  dbName: string;
}> {
  await connectDB();
  const isReplicaSet = Boolean(cached.isReplicaSet);
  const dbName = mongoose.connection.db?.databaseName ?? "sst_billing";
  return {
    connected: mongoose.connection.readyState === 1,
    isReplicaSet,
    topologyLabel: isReplicaSet
      ? "Replica Set (ACID Transactions Enabled)"
      : "Standalone (Atomic Operations + Safe Rollback)",
    dbName,
  };
}

/**
 * Runs a database operation inside a MongoDB ACID transaction when connected
 * to a replica set or mongos. If running on a local standalone MongoDB instance,
 * it executes the callback with `session = null` and relies on atomic conditional
 * updates & compensating rollback handlers inside the caller.
 */
export async function withTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>
): Promise<{ result: T; usedTransaction: boolean }> {
  await connectDB();

  if (!cached.isReplicaSet) {
    const result = await fn(null);
    return { result, usedTransaction: false };
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return { result, usedTransaction: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message.includes("Transaction numbers are only allowed on a replica set") ||
      message.includes("does not support retryable writes")
    ) {
      cached.isReplicaSet = false;
      const result = await fn(null);
      return { result, usedTransaction: false };
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
}

export default connectDB;
