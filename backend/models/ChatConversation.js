import mongoose from 'mongoose';

const chatConversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recording: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Recording',
      default: null,
    },
    title: {
      type: String,
      trim: true,
      default: 'MindChat Conversation',
      maxlength: 140,
    },
  },
  {
    timestamps: true,
  }
);

chatConversationSchema.index({ user: 1, updatedAt: -1 });

const ChatConversation = mongoose.model(
  'ChatConversation',
  chatConversationSchema
);
export default ChatConversation;
