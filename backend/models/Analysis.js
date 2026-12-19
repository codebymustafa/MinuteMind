import mongoose from 'mongoose';

const analysisSchema = new mongoose.Schema(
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
      required: true,
      unique: true,
    },
    documentType: {
      type: String,
      default: 'media',
    },
    overview: {
      summary: { type: String, default: '' },
      problem: { type: String, default: '' },
      solution: { type: String, default: '' },
    },
    detailedSummary: {
      type: String,
      default: '',
    },
    concepts: [
      {
        name: { type: String, required: true },
        explanation: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    topics: [
      {
        name: { type: String, required: true },
        explanation: { type: String, default: '' },
        range: { type: String, default: '' },
        timestamps: { type: [String], default: [] },
        sourceRef: { type: String, default: '' },
      },
    ],
    keyPoints: [
      {
        title: { type: String, default: '' },
        timestamp: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
        text: { type: String, required: true },
      },
    ],
    decisions: [
      {
        title: { type: String, required: true },
        timestamp: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
        detail: { type: String, default: '' },
      },
    ],
    recommendations: [
      {
        title: { type: String, required: true },
        detail: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    figuresAndStats: [
      {
        label: { type: String, required: true },
        value: { type: String, default: '' },
        context: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    questionsAndAnswers: [
      {
        question: { type: String, required: true },
        answer: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    risksAndLimitations: [
      {
        title: { type: String, required: true },
        detail: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    actionItems: [
      {
        task: { type: String, required: true },
        owner: { type: String, default: 'Unassigned' },
        deadline: { type: String, default: 'Not specified' },
        timestamp: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    mentions: [
      {
        person: { type: String, required: true },
        entityType: { type: String, default: 'Person' },
        timestamp: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
        context: { type: String, default: '' },
      },
    ],
    problemsIdentified: [
      {
        title: { type: String, required: true },
        explanation: { type: String, default: '' },
        timestamp: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    proposedSolutions: [
      {
        title: { type: String, required: true },
        explanation: { type: String, default: '' },
        timestamp: { type: String, default: '' },
        sourceRef: { type: String, default: '' },
      },
    ],
    additionalInsights: {
      type: [String],
      default: [],
    },
    transcript: [
      {
        startSeconds: { type: Number, required: true },
        endSeconds: { type: Number, required: true },
        timestamp: { type: String, default: '' },
        text: { type: String, required: true },
        originalText: { type: String, default: '' },
        displayText: { type: String, default: '' },
        detectedLanguage: { type: String, default: 'unknown' },
        displayScript: { type: String, default: 'original' },
        transliterationApplied: { type: Boolean, default: false },
      },
    ],
    documentSections: [
      {
        refLabel: { type: String, required: true },
        refType: { type: String, default: 'section' },
        refNumber: { type: Number, default: null },
        title: { type: String, default: '' },
        content: { type: String, required: true },
      },
    ],
    processingMetadata: {
      transcriptionModel: { type: String, default: null },
      analysisModel: { type: String, default: null },
      language: { type: String, default: null },
      chunkCount: { type: Number, default: 1 },
      extractionMethod: { type: String, default: null },
      pageCount: { type: Number, default: null },
      slideCount: { type: Number, default: null },
      sheetCount: { type: Number, default: null },
      wordCount: { type: Number, default: null },
    },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'failed'],
      default: 'queued',
    },
  },
  {
    timestamps: true,
  }
);

const Analysis = mongoose.model('Analysis', analysisSchema);
export default Analysis;
