import mongoose from 'mongoose';

const userSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    lastActivity: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB TTL index for automatic cleanup
    },
  },
  {
    timestamps: true,
  }
);

const UserSession = mongoose.model('UserSession', userSessionSchema);
export default UserSession;
