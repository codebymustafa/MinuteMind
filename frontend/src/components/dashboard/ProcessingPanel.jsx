import { motion } from 'framer-motion';
import { CheckCircle2, Loader2, AlertCircle, RotateCcw, XCircle } from 'lucide-react';
import './ProcessingPanel.css';

const MEDIA_STAGES = [
  { key: 'validating', label: 'Preparing your recording' },
  { key: 'extracting_audio', label: 'Extracting audio' },
  { key: 'transcribing', label: 'Transcribing content' },
  { key: 'analysing', label: 'Identifying important topics' },
  { key: 'validating_results', label: 'Building your Intelligence Report' },
  { key: 'completed', label: 'Finalising results' },
];

const DOCUMENT_STAGES = [
  { key: 'validating', label: 'Preparing your document' },
  { key: 'extracting_audio', label: 'Extracting content' },
  { key: 'transcribing', label: 'Identifying document structure' },
  { key: 'analysing', label: 'Analysing content' },
  { key: 'validating_results', label: 'Building your Intelligence Report' },
  { key: 'completed', label: 'Finalising results' },
];

function ProcessingPanel({
  recordingTitle,
  sourceType,
  status,
  stageText,
  progress,
  error,
  onRetry,
  onCancel,
}) {
  const isFailed = status === 'failed';
  const stages = sourceType === 'document' ? DOCUMENT_STAGES : MEDIA_STAGES;
  const currentIdx = stages.findIndex((s) => s.key === status);

  return (
    <motion.div
      className="mm-processing-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="min-w-0">
          <span className="mm-proc-badge">
            {isFailed ? 'Processing Failed' : 'AI Pipeline Active'}
          </span>
          <h3 className="mm-proc-title mt-2 mb-0 text-break">{recordingTitle}</h3>
        </div>
        {!isFailed && (
          <span className="mm-proc-percent">{Math.round(progress || 0)}%</span>
        )}
      </div>

      {isFailed ? (
        <div className="mt-3">
          <div
            className="d-flex align-items-start gap-2 p-3 rounded-3 mb-3"
            style={{ backgroundColor: 'rgba(242, 70, 46, 0.16)' }}
          >
            <AlertCircle
              size={18}
              className="flex-shrink-0 mt-1"
              style={{ color: '#FF8E7D' }}
            />
            <div className="small" style={{ color: 'var(--mm-cream)' }}>
              {error ||
                'An error occurred while processing this item.'}
            </div>
          </div>
          {onRetry && (
            <button type="button" className="mm-btn-coral" onClick={onRetry}>
              <RotateCcw size={16} />
              Retry Analysis
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mm-proc-track mb-3">
            <motion.div
              className="mm-proc-fill"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(progress || 5, 5)}%` }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />
          </div>

          <p className="mm-proc-status mb-3">
            {stageText ||
              (sourceType === 'document'
                ? 'Analysing your document...'
                : 'Processing your recording...')}
          </p>

          <div className="mm-proc-stages mb-3">
            {stages.map((stage, idx) => {
              const isDone = currentIdx > idx || status === 'completed';
              const isCurrent = currentIdx === idx && status !== 'completed';
              return (
                <div
                  key={stage.key}
                  className={`mm-proc-stage ${isDone ? 'done' : ''} ${
                    isCurrent ? 'current' : ''
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 size={15} className="mm-stage-icon" />
                  ) : isCurrent ? (
                    <Loader2 size={15} className="mm-stage-icon mm-spin" />
                  ) : (
                    <span className="mm-stage-dot" />
                  )}
                  <span>{stage.label}</span>
                </div>
              );
            })}
          </div>

          {onCancel && (
            <button
              type="button"
              className="btn btn-sm"
              style={{
                color: 'rgba(238, 229, 212, 0.78)',
                border: '1px solid rgba(238, 229, 212, 0.25)',
              }}
              onClick={onCancel}
            >
              <XCircle size={14} className="me-1" />
              Cancel
            </button>
          )}
        </>
      )}
    </motion.div>
  );
}

export default ProcessingPanel;
