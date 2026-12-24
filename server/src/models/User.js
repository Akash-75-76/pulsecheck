import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: {
      type: String,
      required() {
        return !this.isGuest;
      },
      select: false,
    },
    isGuest: { type: Boolean, default: false },
    // Only guests have this. MongoDB deletes them once the date has passed.
    expiresAt: { type: Date, expires: 0 },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
