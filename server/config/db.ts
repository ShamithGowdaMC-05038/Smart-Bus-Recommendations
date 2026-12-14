import mongoose from 'mongoose';

export type StorageMode = 'mongodb' | 'demo-memory';

let activeStorageMode: StorageMode = 'demo-memory';
let connectionDetail = 'Running with local demonstration dataset (configure MONGODB_URI for MongoDB Atlas persistence).';

export async function connectDatabase(): Promise<{ mode: StorageMode; detail: string }> {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    activeStorageMode = 'demo-memory';
    connectionDetail =
      'MONGODB_URI not configured. Operating in demonstration memory mode with realistic sample BMTC data.';
    console.log(`[NammaBus DB] ${connectionDetail}`);
    return { mode: activeStorageMode, detail: connectionDetail };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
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
