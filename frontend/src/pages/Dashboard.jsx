import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  PlusCircle,
  AlertCircle,
  AudioLines,
  MessageSquareText,
  Sparkles,
  PanelLeftOpen,
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Sidebar from '../components/dashboard/Sidebar.jsx';
import UploadPanel from '../components/dashboard/UploadPanel.jsx';
import ProcessingPanel from '../components/dashboard/ProcessingPanel.jsx';
import ResultsPanel from '../components/dashboard/ResultsPanel.jsx';
import MindChat from '../components/dashboard/MindChat.jsx';
import {
  downloadAiReportPdf,
  downloadOriginalMediaFile,
} from '../utils/downloadHelper.js';
import './Dashboard.css';

function formatDisplayName(name) {
  if (!name || typeof name !== 'string') return '';
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function parseTimestampToSeconds(ts) {
  if (!ts) return 0;
  const parts = String(ts).split(':').map(Number);
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function loadYouTubeIframeAPI() {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (window._mmYtApiPromise) {
    return window._mmYtApiPromise;
  }
  window._mmYtApiPromise = new Promise((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevCallback) prevCallback();
      resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  });
  return window._mmYtApiPromise;
}

function Dashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [activeAnalysis, setActiveAnalysis] = useState(null);
  const [localMediaUrl, setLocalMediaUrl] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [downloadingOriginal, setDownloadingOriginal] = useState(false);

  const mediaRef = useRef(null);
  const ytContainerRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const savedDurationForIdRef = useRef(new Set());

  const displayName = formatDisplayName(user?.name);

  useEffect(() => {
    const recId = searchParams.get('recording');
    if (recId) {
      handleSelectAnalysis(recId);
    }
    return () => {
      if (localMediaUrl) {
        URL.revokeObjectURL(localMediaUrl);
      }
    };
  }, [searchParams]);

  // Persist durationSeconds to MongoDB once per recording if missing
  const persistDurationIfMissing = async (recordingId, rawSeconds) => {
    if (
      !recordingId ||
      String(recordingId).startsWith('demo-') ||
      user?.isDemo ||
      savedDurationForIdRef.current.has(recordingId)
    ) {
      return;
    }
    const seconds = Math.round(Number(rawSeconds));
    if (!Number.isFinite(seconds) || seconds <= 0) return;

    savedDurationForIdRef.current.add(recordingId);
    try {
      await api.patch(`/recordings/${recordingId}`, {
        durationSeconds: seconds,
      });
      setActiveAnalysis((prev) =>
        prev && prev.id === recordingId
          ? { ...prev, durationSeconds: seconds }
          : prev
      );
    } catch {
      savedDurationForIdRef.current.delete(recordingId);
    }
  };

  // Initialize YouTube IFrame Player API when a YouTube recording is active
  useEffect(() => {
    const videoId = activeAnalysis?.youtubeVideoId;
    const recId = activeAnalysis?.id;
    const needsDuration = activeAnalysis?.durationSeconds == null;

    if (!videoId || !ytContainerRef.current) {
      return undefined;
    }

    let cancelled = false;

    loadYouTubeIframeAPI().then((YT) => {
      if (cancelled || !ytContainerRef.current) return;

      if (ytPlayerRef.current) {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }

      ytPlayerRef.current = new YT.Player(ytContainerRef.current, {
        events: {
          onReady: (event) => {
            if (cancelled) return;
            if (needsDuration) {
              const dur = event.target.getDuration?.();
              if (dur && dur > 0) {
                persistDurationIfMissing(recId, dur);
              }
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
    };
  }, [activeAnalysis?.id, activeAnalysis?.youtubeVideoId]);

  const handleStartAnalysis = async (payload) => {
    setSaveError('');
    setSaving(true);
    try {
      if (localMediaUrl) {
        URL.revokeObjectURL(localMediaUrl);
        setLocalMediaUrl(null);
      }

      if (payload.file && (payload.sourceType === 'video' || payload.sourceType === 'audio')) {
        const objectUrl = URL.createObjectURL(payload.file);
        setLocalMediaUrl(objectUrl);
      }

      let res;
      if (payload.file) {
        const formData = new FormData();
        formData.append('media', payload.file);
        formData.append('title', payload.title);
        formData.append('sourceType', payload.sourceType);
        if (payload.mediaUrl) formData.append('mediaUrl', payload.mediaUrl);
        if (payload.youtubeVideoId) formData.append('youtubeVideoId', payload.youtubeVideoId);
        res = await api.post('/recordings', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      } else {
        res = await api.post('/recordings', {
          title: payload.title,
          sourceType: payload.sourceType,
          mediaUrl: payload.mediaUrl,
          youtubeVideoId: payload.youtubeVideoId,
        });
      }

      const created = res.data.recording;
      setActiveAnalysis(created);
    } catch (err) {
      setSaveError(
        err.response?.data?.message || 'Unable to save recording.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Poll backend progress when recording is queued or processing
  useEffect(() => {
    const recId = activeAnalysis?.id;
    const status = activeAnalysis?.status;
    const isProcessing =
      recId &&
      !String(recId).startsWith('demo-') &&
      ['queued', 'validating', 'extracting_audio', 'transcribing', 'analysing', 'validating_results'].includes(status);

    if (!isProcessing) return undefined;

    const timer = setInterval(async () => {
      try {
        const res = await api.get(`/recordings/${recId}/progress`);
        const data = res.data;
        if (data.status === 'completed') {
          clearInterval(timer);
          const full = await api.get(`/recordings/${recId}`);
          setActiveAnalysis(full.data.recording);
        } else if (data.status === 'failed' || data.status === 'cancelled') {
          clearInterval(timer);
          setActiveAnalysis((prev) =>
            prev
              ? {
                  ...prev,
                  status: data.status,
                  processingStage: data.processingStage,
                  processingProgress: data.processingProgress,
                  processingError: data.processingError,
                }
              : prev
          );
        } else {
          setActiveAnalysis((prev) =>
            prev
              ? {
                  ...prev,
                  status: data.status,
                  processingStage: data.processingStage,
                  processingProgress: data.processingProgress,
                }
              : prev
          );
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [activeAnalysis?.id, activeAnalysis?.status]);

  const handleRetryProcessing = async () => {
    if (!activeAnalysis?.id) return;
    try {
      const res = await api.post(`/recordings/${activeAnalysis.id}/retry`);
      setActiveAnalysis((prev) =>
        prev
          ? {
              ...prev,
              status: res.data.status,
              processingStage: res.data.processingStage,
              processingProgress: res.data.processingProgress,
              processingError: null,
            }
          : prev
      );
    } catch {
      setSaveError('Unable to retry processing.');
    }
  };

  const handleCancelProcessing = async () => {
    if (!activeAnalysis?.id) return;
    try {
      await api.post(`/recordings/${activeAnalysis.id}/cancel`);
      setActiveAnalysis((prev) =>
        prev ? { ...prev, status: 'cancelled' } : prev
      );
    } catch {
      // Ignore cancel error
    }
  };
  const handleSelectAnalysis = async (id) => {
    setSaveError('');
    try {
      const res = await api.get(`/recordings/${id}`);
      setActiveAnalysis(res.data.recording);
    } catch {
      setSaveError('Unable to load selected recording.');
    }
  };

  const handleNewAnalysis = () => {
    setActiveAnalysis(null);
    setSaveError('');
    setSearchParams({});
  };

  const handleRenameRecording = async (newTitle) => {
    if (!activeAnalysis?.id) return;
    const res = await api.patch(`/recordings/${activeAnalysis.id}`, {
      title: newTitle,
    });
    setActiveAnalysis((prev) =>
      prev ? { ...prev, title: res.data.recording.title } : prev
    );
  };

  const handleDownloadReport = async () => {
    if (!activeAnalysis?.id) return;
    setSaveError('');
    setDownloadingReport(true);
    try {
      await downloadAiReportPdf(activeAnalysis.id, activeAnalysis.title);
    } catch (err) {
      setSaveError(
        err.response?.data?.message || 'Unable to generate PDF report right now.'
      );
    } finally {
      setDownloadingReport(false);
    }
  };

  const handleDownloadOriginal = async () => {
    if (!activeAnalysis?.id) return;
    setSaveError('');
    setDownloadingOriginal(true);
    try {
      await downloadOriginalMediaFile(
        activeAnalysis.id,
        activeAnalysis.originalFilename,
        activeAnalysis.title,
        activeAnalysis.fileExtension
      );
    } catch (err) {
      setSaveError(
        err.response?.data?.message || 'Original file is not available for download.'
      );
    } finally {
      setDownloadingOriginal(false);
    }
  };

  const handleSeekTimestamp = (ts) => {
    const rawSeconds = parseTimestampToSeconds(ts);
    const media = mediaRef.current;
    if (media) {
      const maxDur = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : Infinity;
      const target = Math.max(0, Math.min(rawSeconds, maxDur));
      if (media.readyState >= 1) {
        media.currentTime = target;
        media.play().catch(() => {});
      } else {
        const onReady = () => {
          media.currentTime = target;
          media.play().catch(() => {});
          media.removeEventListener('loadedmetadata', onReady);
        };
        media.addEventListener('loadedmetadata', onReady);
      }
    }
    if (ytPlayerRef.current && typeof ytPlayerRef.current.seekTo === 'function') {
      ytPlayerRef.current.seekTo(rawSeconds, true);
      ytPlayerRef.current.playVideo?.();
    }
  };

  const handleLoadedMetadata = (e) => {
    if (activeAnalysis?.id && activeAnalysis.durationSeconds == null) {
      persistDurationIfMissing(activeAnalysis.id, e.target.duration);
    }
  };

  const hasMediaPlayer =
    Boolean(activeAnalysis?.youtubeVideoId) ||
    Boolean(
      localMediaUrl &&
        (activeAnalysis?.sourceType === 'video' ||
          activeAnalysis?.sourceType === 'audio')
    );

  return (
    <div className="mm-dashboard">
      {sidebarOpen && (
        <div
          className="mm-sidebar-backdrop d-lg-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {chatOpen && (
        <div
          className="mm-sidebar-backdrop d-xl-none"
          onClick={() => setChatOpen(false)}
        />
      )}

      <Sidebar
        onNewAnalysis={handleNewAnalysis}
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <div className="mm-workspace-main">
        {/* Compact Branded Mobile/Tablet Top Bar */}
        <div className="mm-mobile-topbar d-lg-none">
          <button
            type="button"
            className="mm-mobile-nav-trigger"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <PanelLeftOpen size={18} />
            <span className="mm-mobile-brand-mark">
              <AudioLines size={15} />
            </span>
            <span>MinuteMind</span>
          </button>

          <button
            type="button"
            className="mm-mobile-chat-trigger d-xl-none"
            onClick={() => setChatOpen(true)}
            aria-label="Open MindChat"
          >
            <MessageSquareText size={16} />
            <span>MindChat</span>
          </button>
        </div>

        <header className="mm-workspace-topbar">
          <div className="d-flex align-items-center gap-3">
            <div>
              {displayName && (
                <div className="mm-welcome-line">
                  Welcome back, {displayName}
                </div>
              )}
              <h1 className="mm-workspace-heading mb-0">Workspace</h1>
              <p className="mm-workspace-sub mb-0">
                Upload a video, audio file, document, or YouTube link to explore intelligence reports.
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className="mm-status-pill">
              {activeAnalysis
                ? activeAnalysis.sourceType === 'document'
                  ? 'Document Loaded'
                  : 'Recording Loaded'
                : 'Ready for Input'}
            </span>
            {activeAnalysis && (
              <button
                type="button"
                className="mm-btn-outline-green mm-new-top-btn"
                onClick={handleNewAnalysis}
              >
                <PlusCircle size={16} />
                <span className="d-none d-sm-inline">New Analysis</span>
              </button>
            )}
          </div>
        </header>

        <motion.div
          className="mm-workspace-content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        >
          {saveError && (
            <div className="mm-auth-error mb-3" role="alert">
              <AlertCircle size={16} className="flex-shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {!activeAnalysis ? (
            <UploadPanel
              onStartAnalysis={handleStartAnalysis}
              saving={saving}
            />
          ) : (
            <div className="d-flex flex-column gap-4">
              {hasMediaPlayer && (
                <div className="mm-media-ad-grid">
                  {/* Left: Video / Audio Player */}
                  <div className="mm-media-col">
                    {activeAnalysis.youtubeVideoId ? (
                      <div className="mm-media-card">
                        <div className="mm-yt-wrapper">
                          <iframe
                            ref={ytContainerRef}
                            src={`https://www.youtube.com/embed/${activeAnalysis.youtubeVideoId}?enablejsapi=1&rel=0&modestbranding=1&origin=${encodeURIComponent(window.location.origin)}`}
                            title={activeAnalysis.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      </div>
                    ) : localMediaUrl && activeAnalysis.sourceType === 'video' ? (
                      <div className="mm-media-card">
                        <video
                          ref={mediaRef}
                          src={localMediaUrl}
                          controls
                          onLoadedMetadata={handleLoadedMetadata}
                          className="w-100 d-block"
                          style={{ maxHeight: '340px', backgroundColor: '#000' }}
                        />
                      </div>
                    ) : localMediaUrl && activeAnalysis.sourceType === 'audio' ? (
                      <div className="mm-media-card p-3">
                        <audio
                          ref={mediaRef}
                          src={localMediaUrl}
                          controls
                          onLoadedMetadata={handleLoadedMetadata}
                          className="w-100"
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* Right: Advertisement Placeholder */}
                  <aside className="mm-ad-card" aria-label="Advertisement placeholder">
                    <div className="mm-ad-badge">
                      <Sparkles size={12} />
                      <span>Sponsored Space</span>
                    </div>
                    <h2 className="mm-ad-title mt-3 mb-2">Advertisement</h2>
                    <p className="mm-ad-desc mb-3">
                      A dedicated space for relevant tools and resources.
                    </p>
                    <div className="mm-ad-footer">
                      Reserved for future sponsored placements
                    </div>
                  </aside>
                </div>
              )}

              {['queued', 'validating', 'extracting_audio', 'transcribing', 'analysing', 'validating_results', 'failed'].includes(
                activeAnalysis.status
              ) ? (
                <ProcessingPanel
                  recordingTitle={activeAnalysis.title}
                  sourceType={activeAnalysis.sourceType}
                  status={activeAnalysis.status}
                  stageText={activeAnalysis.processingStage}
                  progress={activeAnalysis.processingProgress}
                  error={activeAnalysis.processingError}
                  onRetry={handleRetryProcessing}
                  onCancel={handleCancelProcessing}
                />
              ) : (
                <ResultsPanel
                  analysis={activeAnalysis}
                  onSeekTimestamp={handleSeekTimestamp}
                  onRename={handleRenameRecording}
                  onDownloadReport={handleDownloadReport}
                  onDownloadOriginal={handleDownloadOriginal}
                  downloadingReport={downloadingReport}
                  downloadingOriginal={downloadingOriginal}
                />
              )}
            </div>
          )}
        </motion.div>
      </div>

      {/* Floating MindChat Button for Tablet/Mobile (<1200px) */}
      <button
        type="button"
        className="mm-floating-chat-btn d-xl-none"
        onClick={() => setChatOpen(true)}
        aria-label="Open MindChat Assistant"
      >
        <MessageSquareText size={19} />
        <span>MindChat</span>
      </button>

      <MindChat
        activeAnalysis={activeAnalysis}
        mobileOpen={chatOpen}
        onCloseMobile={() => setChatOpen(false)}
      />
    </div>
  );
}

export default Dashboard;
