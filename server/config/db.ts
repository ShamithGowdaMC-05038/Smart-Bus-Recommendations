import mongoose from 'mongoose';

export type StorageMode = 'mongodb' | 'demo-memory';

let activeStorageMode: StorageMode = 'demo-memory';
let connectionDetail =
  'Running with local demonstration dataset (set MONGODB_URI in Settings > Secrets for MongoDB Atlas persistence).';

export async function connectDatabase(): Promise<{ mode: StorageMode; detail: string }> {
  const rawUri = (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();

  if (!rawUri || rawUri.includes('<db_username>') || rawUri.includes('<db_password>')) {
    activeStorageMode = 'demo-memory';
    connectionDetail =
      'MONGODB_URI not configured yet. Operating in demonstration memory mode with realistic sample BMTC data.';
    console.log(`[NammaBus DB] ${connectionDetail}`);
    return { mode: activeStorageMode, detail: connectionDetail };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(rawUri, {
      serverSelectionTimeoutMS: 5000,
    });
    activeStorageMode = 'mongodb';
    connectionDetail = 'Connected to MongoDB Atlas via Mongoose ODM.';
    console.log(`[NammaBus DB] ${connectionDetail}`);
    return { mode: activeStorageMode, detail: connectionDetail };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown connection error';
    activeStorageMode = 'demo-memory';
    connectionDetail = `MongoDB Atlas unreachable (${message}). Falling back to demonstration memory mode.`;
    console.warn(`[NammaBus DB] ${connectionDetail}`);
    return { mode: activeStorageMode, detail: connectionDetail };
  }
}

export function getStorageStatus(): { mode: StorageMode; detail: string } {
  return { mode: activeStorageMode, detail: connectionDetail };
}
