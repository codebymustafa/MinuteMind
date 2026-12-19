import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Video,
  FileAudio,
  FileText,
  Link2,
  UploadCloud,
  X,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import './UploadPanel.css';

const MODES = [
  { id: 'video', label: 'Video', icon: Video },
  { id: 'audio', label: 'Audio', icon: FileAudio },
  { id: 'document', label: 'Document', icon: FileText },
  { id: 'link', label: 'Link', icon: Link2 },
];

const DOC_ACCEPT =
  '.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.rtf,.md,.odt,.ods,.odp';

export function extractYouTubeId(url) {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function UploadPanel({ onStartAnalysis, saving }) {
  const [mode, setMode] = useState('video');
  const [customTitle, setCustomTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleModeChange = (newMode) => {
    setMode(newMode);
    setSelectedFile(null);
    setVideoUrl('');
    setValidationError('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setValidationError('');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      setValidationError('');
    }
  };

  const handleAnalyse = () => {
    setValidationError('');
    const trimmedTitle = customTitle.trim();

    if (mode === 'link') {
      const trimmedUrl = videoUrl.trim();
      if (!trimmedUrl) {
        setValidationError('Please enter a valid YouTube or direct media URL.');
        return;
      }
      const ytId = extractYouTubeId(trimmedUrl);
      onStartAnalysis({
        title: trimmedTitle || (ytId ? 'YouTube Video' : 'Linked Recording'),
        sourceType: 'link',
        mediaUrl: trimmedUrl,
        youtubeVideoId: ytId,
      });
      return;
    }

    if (!selectedFile) {
      setValidationError(`Please select a ${mode} file to upload.`);
      return;
    }

    const fallbackLabel =
      mode === 'document'
        ? 'Uploaded Document'
        : `Uploaded ${mode === 'video' ? 'Video' : 'Audio'}`;

    onStartAnalysis({
      title:
        trimmedTitle ||
        selectedFile.name?.replace(/\.[^/.]+$/, '') ||
        fallbackLabel,
      sourceType: mode,
      file: selectedFile,
      originalFilename: selectedFile.name || null,
      mimeType: selectedFile.type || null,
      fileSize: selectedFile.size || null,
    });
  };

  const acceptTypes =
    mode === 'video'
      ? 'video/*'
      : mode === 'audio'
      ? 'audio/*'
      : DOC_ACCEPT;

  const formatHint =
    mode === 'video'
      ? 'Supported: MP4, MOV, WebM'
      : mode === 'audio'
      ? 'Supported: MP3, WAV, M4A'
      : 'PDF, DOCX, DOC, XLSX, XLS, CSV, PPTX, PPT, TXT, MD, RTF, ODT, ODS, ODP';

  const DropIcon =
    mode === 'video' ? Video : mode === 'audio' ? FileAudio : FileText;

  return (
    <div className="mm-upload-card">
      <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="mm-upload-title mb-1">Upload Media or Document</h2>
          <p className="mm-upload-subtitle mb-0">
            Upload a video, audio file, document, or paste a YouTube link to analyse.
          </p>
        </div>

        <div className="mm-segmented" role="tablist" aria-label="Input type">
          {MODES.map((item) => {
            const Icon = item.icon;
            const isActive = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mm-segmented-btn ${isActive ? 'active' : ''}`}
                onClick={() => handleModeChange(item.id)}
              >
                {isActive && (
                  <motion.span
                    layoutId="upload-tab-pill"
                    className="mm-segmented-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="mm-segmented-label">
                  <Icon size={15} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {validationError && (
        <div className="mm-auth-error mb-3" role="alert">
          <span>{validationError}</span>
        </div>
      )}

      {mode !== 'link' ? (
        <div
          className={`mm-dropzone ${isDragging ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptTypes}
            onChange={handleFileChange}
            className="d-none"
          />

          {selectedFile ? (
            <div className="mm-file-preview">
              <div className="d-flex align-items-center gap-3 min-w-0 flex-grow-1">
                <div className="mm-file-preview-icon">
                  <CheckCircle2 size={22} />
                </div>
                <div className="min-w-0 flex-grow-1">
                  <div
                    className="mm-file-name text-truncate"
                    title={selectedFile.name}
                  >
                    {selectedFile.name}
                  </div>
                  <div className="mm-file-size">
                    {formatFileSize(selectedFile.size)} • Ready to analyse
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="mm-clear-file-btn"
                onClick={() => {
                  setSelectedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Clear selected file"
              >
                <X size={18} />
              </button>
            </div>
          ) : (
            <div className="text-center">
              <div className="mm-dropzone-icon mx-auto mb-3">
                <DropIcon size={26} />
              </div>
              <p className="mm-dropzone-heading mb-1">
                Drag and drop your {mode} file here
              </p>
              <p className="mm-dropzone-formats mb-3">{formatHint}</p>
              <button
                type="button"
                className="mm-btn-outline-green mm-browse-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadCloud size={17} />
                Browse Files
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mm-link-box">
          <label htmlFor="recordingUrl" className="form-label mm-link-label">
            YouTube or Media URL
          </label>
          <div className="input-group">
            <input
              id="recordingUrl"
              type="url"
              className="form-control mm-link-input"
              placeholder="https://www.youtube.com/watch?v=..."
              value={videoUrl}
              onChange={(e) => {
                setVideoUrl(e.target.value);
                if (validationError) setValidationError('');
              }}
            />
            {videoUrl && (
              <button
                type="button"
                className="btn mm-link-clear"
                onClick={() => setVideoUrl('')}
                aria-label="Clear URL"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <p className="mm-link-helper mt-2 mb-0">
            Paste a valid YouTube link to embed, transcribe, and analyse it in your Workspace.
          </p>
        </div>
      )}

      <div className="mt-3">
        <label htmlFor="recordingTitleInput" className="form-label mm-link-label">
          {mode === 'document' ? 'Document Title' : 'Recording Title'}
        </label>
        <input
          id="recordingTitleInput"
          type="text"
          className="form-control mm-link-input"
          placeholder={
            mode === 'document'
              ? 'e.g., Q4 Financial Report or Research Paper'
              : 'e.g., Q4 Product Sync or Lecture 03'
          }
          maxLength={160}
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
        />
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-4">
        <span className="mm-demo-hint">
          {saving
            ? 'Uploading and starting AI analysis...'
            : mode === 'document'
            ? 'Extract content, generate insights, and export a PDF report.'
            : 'Save and analyse in your Workspace.'}
        </span>
        <button
          type="button"
          className="mm-btn-coral"
          onClick={handleAnalyse}
          disabled={saving}
        >
          <Sparkles size={17} />
          {saving
            ? 'Uploading...'
            : mode === 'document'
            ? 'Analyse Document'
            : 'Save & Open Recording'}
        </button>
      </div>
    </div>
  );
}

export default UploadPanel;
