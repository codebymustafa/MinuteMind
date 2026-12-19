import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Video,
  FileAudio,
  FileText,
  FileSpreadsheet,
  Presentation,
  Link2,
  Trash2,
  Clock,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Download,
  FileDown,
  Search,
  HardDrive,
} from 'lucide-react';
import api from '../services/api.js';
import Sidebar from '../components/dashboard/Sidebar.jsx';
import {
  downloadAiReportPdf,
  downloadOriginalMediaFile,
} from '../utils/downloadHelper.js';
import './RecentAnalyses.css';

function getSourceIcon(item) {
  if (item.sourceType === 'audio') return FileAudio;
  if (item.sourceType === 'link') return Link2;
  if (item.sourceType === 'document') {
    const ext = (item.fileExtension || '').toLowerCase();
    if (['.xls', '.xlsx', '.csv', '.ods'].includes(ext)) return FileSpreadsheet;
    if (['.ppt', '.pptx', '.odp'].includes(ext)) return Presentation;
    return FileText;
  }
  return Video;
}

function getSourceLabel(item) {
  if (item.youtubeVideoId) return 'YouTube';
  if (item.sourceType === 'document') {
    return (item.fileExtension || 'DOC').replace('.', '').toUpperCase();
  }
  return item.sourceType;
}

function formatDuration(seconds, fallbackStr) {
  if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  }
  if (fallbackStr && fallbackStr !== '—') {
    return fallbackStr;
  }
  return null;
}

function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return null;
  }
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatLocalDateTime(dateStr) {
  if (!dateStr) return 'Unknown date';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'audio', label: 'Audio' },
  { id: 'video', label: 'Video' },
  { id: 'document', label: 'Documents' },
];

function RecentAnalyses() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [recordings, setRecordings] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyDownloadId, setBusyDownloadId] = useState(null);

  const loadRecordings = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/recordings');
      setRecordings(res.data.recordings || []);
    } catch {
      setError('Unable to load your recent analyses. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecordings();
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setStatusMsg('');
    try {
      await api.delete(`/recordings/${deleteTarget.id}`);
      setRecordings((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setStatusMsg(`"${deleteTarget.title}" was deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete item.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleCardReportDownload = async (e, item) => {
    e.stopPropagation();
    setError('');
    setBusyDownloadId(`pdf-${item.id}`);
    try {
      await downloadAiReportPdf(item.id, item.title);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate PDF report.');
    } finally {
      setBusyDownloadId(null);
    }
  };

  const handleCardOriginalDownload = async (e, item) => {
    e.stopPropagation();
    setError('');
    setBusyDownloadId(`orig-${item.id}`);
    try {
      await downloadOriginalMediaFile(
        item.id,
        item.originalFilename,
        item.title,
        item.fileExtension
      );
    } catch (err) {
      setError(
        err.response?.data?.message || 'Original file is no longer available.'
      );
    } finally {
      setBusyDownloadId(null);
    }
  };

  const filteredRecordings = recordings.filter((item) => {
    if (filterType === 'audio' && item.sourceType !== 'audio') return false;
    if (
      filterType === 'video' &&
      !(item.sourceType === 'video' || Boolean(item.youtubeVideoId))
    ) {
      return false;
    }
    if (filterType === 'document' && item.sourceType !== 'document') {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.originalFilename || '').toLowerCase().includes(q) ||
        (item.fileExtension || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mm-dashboard">
      {sidebarOpen && (
        <div
          className="mm-sidebar-backdrop d-lg-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <div className="mm-workspace-main">
        <header className="mm-workspace-topbar">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="mm-mobile-menu-btn d-lg-none"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="mm-workspace-heading mb-0">Recent Analyses</h1>
              <p className="mm-workspace-sub mb-0">
                Revisit your saved media, documents, and intelligence reports.
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap mm-ra-filters">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`btn btn-sm ${
                  filterType === opt.id ? 'mm-btn-coral' : 'mm-btn-outline-green'
                } py-1 px-3`}
                onClick={() => setFilterType(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </header>

        <div className="mm-workspace-content">
          {recordings.length > 0 && (
            <div className="mm-ra-search-wrap mb-4">
              <Search size={16} className="mm-ra-search-icon" />
              <input
                type="text"
                className="form-control mm-ra-search-input"
                placeholder="Search by title, filename, or extension..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}

          {statusMsg && (
            <div className="mm-ra-success mb-3" role="status">
              <CheckCircle2 size={16} />
              <span>{statusMsg}</span>
            </div>
          )}

          {error && (
            <div
              className="mm-auth-error mb-3 justify-content-between"
              role="alert"
            >
              <div className="d-flex align-items-center gap-2">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
              <button
                type="button"
                className="btn btn-sm mm-btn-outline-green py-1 px-2"
                onClick={loadRecordings}
              >
                <RefreshCw size={14} />
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="row g-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="col-12 col-md-6 col-xl-4">
                  <div className="mm-ra-skeleton" />
                </div>
              ))}
            </div>
          ) : recordings.length === 0 ? (
            <div className="mm-ra-empty text-center">
              <FolderOpen
                size={36}
                className="mb-3"
                style={{ color: 'var(--mm-coral)' }}
              />
              <h2 className="h5 fw-bold mb-2">No saved analyses yet</h2>
              <p className="text-muted mb-4">
                Upload a video, audio file, document, or YouTube link in your
                Workspace to get started.
              </p>
              <button
                type="button"
                className="mm-btn-coral"
                onClick={() => navigate('/dashboard')}
              >
                Go to Workspace
              </button>
            </div>
          ) : filteredRecordings.length === 0 ? (
            <div className="mm-ra-empty text-center">
              <FolderOpen
                size={32}
                className="mb-2"
                style={{ color: 'var(--mm-coral)' }}
              />
              <h2 className="h6 fw-bold mb-1">
                No matching{' '}
                {filterType === 'all'
                  ? 'items'
                  : filterType === 'document'
                  ? 'documents'
                  : `${filterType} recordings`}{' '}
                found
              </h2>
              <p className="text-muted small mb-0">
                Try switching the filter to All or clearing your search.
              </p>
            </div>
          ) : (
            <div className="row g-4">
              {filteredRecordings.map((item) => {
                const Icon = getSourceIcon(item);
                const thumbUrl = item.youtubeVideoId
                  ? `https://img.youtube.com/vi/${item.youtubeVideoId}/hqdefault.jpg`
                  : item.thumbnailDataUrl || null;
                const durationLabel = formatDuration(
                  item.durationSeconds,
                  item.duration
                );
                const sizeLabel = formatFileSize(item.fileSize);
                const docMeta = item.documentMeta || {};
                const docCountLabel = docMeta.pageCount
                  ? `${docMeta.pageCount}p`
                  : docMeta.slideCount
                  ? `${docMeta.slideCount} slides`
                  : docMeta.sheetCount
                  ? `${docMeta.sheetCount} sheets`
                  : null;

                return (
                  <div key={item.id} className="col-12 col-md-6 col-xl-4">
                    <div
                      className="mm-ra-card h-100"
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        navigate(`/dashboard?recording=${item.id}`)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/dashboard?recording=${item.id}`);
                        }
                      }}
                    >
                      <div className="mm-ra-thumb">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={item.title}
                            className="mm-ra-thumb-img"
                          />
                        ) : (
                          <div className="mm-ra-thumb-fallback">
                            <Icon size={34} />
                          </div>
                        )}
                        <span className="mm-ra-source-badge">
                          <Icon size={12} />
                          {getSourceLabel(item)}
                        </span>
                      </div>

                      <div className="mm-ra-body">
                        <div className="d-flex align-items-start justify-content-between gap-2">
                          <h3
                            className="mm-ra-title mb-1 text-truncate"
                            title={item.title}
                          >
                            {item.title}
                          </h3>
                          <button
                            type="button"
                            className="mm-ra-delete-btn"
                            aria-label={`Delete ${item.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(item);
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {item.originalFilename && (
                          <div
                            className="mm-ra-filename text-truncate mb-1"
                            title={item.originalFilename}
                          >
                            {item.originalFilename}
                          </div>
                        )}

                        <div className="mm-ra-meta mt-2">
                          {durationLabel && (
                            <span>
                              <Clock size={12} className="me-1" />
                              {durationLabel}
                            </span>
                          )}
                          {docCountLabel && <span>{docCountLabel}</span>}
                          {sizeLabel && (
                            <span>
                              <HardDrive size={12} className="me-1" />
                              {sizeLabel}
                            </span>
                          )}
                          <span>{formatLocalDateTime(item.createdAt)}</span>
                        </div>

                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-auto pt-3">
                          <span className="mm-ra-status-tag">
                            {item.status}
                          </span>
                          <div className="d-flex align-items-center gap-1">
                            {item.canDownloadReport && (
                              <button
                                type="button"
                                className="mm-ra-dl-btn"
                                title="Download AI Report (PDF)"
                                aria-label={`Download AI report for ${item.title}`}
                                disabled={busyDownloadId === `pdf-${item.id}`}
                                onClick={(e) => handleCardReportDownload(e, item)}
                              >
                                <FileDown size={15} />
                                <span>PDF</span>
                              </button>
                            )}
                            {item.hasOriginalFile && (
                              <button
                                type="button"
                                className="mm-ra-dl-btn"
                                title="Download Original File"
                                aria-label={`Download original file for ${item.title}`}
                                disabled={busyDownloadId === `orig-${item.id}`}
                                onClick={(e) =>
                                  handleCardOriginalDownload(e, item)
                                }
                              >
                                <Download size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="mm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deleteModalTitle"
        >
          <div className="mm-modal-card">
            <h2 id="deleteModalTitle" className="h5 fw-bold mb-2">
              Delete Item?
            </h2>
            <p
              className="mb-4"
              style={{ color: 'var(--mm-text-muted)', fontSize: '0.94rem' }}
            >
              Deleting <strong>{deleteTarget.title}</strong> will permanently
              remove the original stored file, its saved analysis, and any
              associated chat history.
            </p>
            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="mm-btn-outline-green py-2 px-3"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mm-btn-coral py-2 px-3"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RecentAnalyses;
