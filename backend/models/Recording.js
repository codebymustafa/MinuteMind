import mongoose from 'mongoose';

const recordingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    sourceType: {
      type: String,
      enum: ['video', 'audio', 'link', 'document'],
      required: true,
    },
    fileExtension: {
      type: String,
      trim: true,
      default: null,
    },
    originalFilename: {
      type: String,
      trim: true,
      default: null,
    },
    mediaUrl: {
      type: String,
      trim: true,
      default: null,
    },
    youtubeVideoId: {
      type: String,
      trim: true,
      default: null,
    },
    thumbnailDataUrl: {
      type: String,
      default: null,
    },
    mimeType: {
      type: String,
      trim: true,
      default: null,
    },
    fileSize: {
      type: Number,
      default: null,
    },
    duration: {
      type: String,
      trim: true,
      default: null,
    },
    durationSeconds: {
      type: Number,
      default: null,
    },
    documentMeta: {
      documentType: { type: String, default: null },
      extractionMethod: { type: String, default: null },
      pageCount: { type: Number, default: null },
      slideCount: { type: Number, default: null },
      sheetCount: { type: Number, default: null },
      wordCount: { type: Number, default: null },
    },
    localFilePath: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: [
        'queued',
        'validating',
        'extracting_audio',
        'transcribing',
        'analysing',
        'validating_results',
        'completed',
        'failed',
        'cancelled',
      ],
      default: 'queued',
    },
    processingStage: {
      type: String,
      default: 'Preparing your recording',
    },
    processingProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    processingError: {
      type: String,
      default: null,
    },
    jobLockedAt: {
      type: Date,
      default: null,
    },
    jobAttempts: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

recordingSchema.index({ user: 1, createdAt: -1 });

const Recording = mongoose.model('Recording', recordingSchema);
export default Recording;
