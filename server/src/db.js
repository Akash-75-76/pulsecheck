import mongoose from "mongoose";

// On a serverless host every request may land in a warm or a new instance.
// Keeping the promise means one connection per instance, not one per request.
let connecting = null;

export function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) return Promise.reject(new Error("MONGO_URI is not set"));
    connecting = mongoose
      // A fixed database name, so a cluster shared with other projects stays tidy.
      .connect(uri, { dbName: "pulsecheck", maxPoolSize: 5, serverSelectionTimeoutMS: 8000 })
      .finally(() => {
        connecting = null;
      });
  }
  return connecting;
}

export function checkEnv() {
  const missing = [];
  if (!process.env.MONGO_URI && !process.env.MONGODB_URI) missing.push("MONGO_URI");
  if (!process.env.JWT_SECRET) missing.push("JWT_SECRET");
  if (missing.length > 0) throw new Error(`Missing environment variables: ${missing.join(", ")}`);
}
