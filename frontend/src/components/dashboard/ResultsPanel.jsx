import { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Clock,
  CheckCircle2,
  User,
  Calendar,
  AlertCircle,
  Pencil,
  Check,
  X,
  Download,
  FileDown,
  Lightbulb,
  BookOpen,
  ShieldAlert,
  HelpCircle,
  BarChart3,
  FileText,
  Sparkles,
} from 'lucide-react';
import './ResultsPanel.css';

function ResultsPanel({
  analysis,
  onSeekTimestamp,
  onRename,
  onDownloadReport,
  onDownloadOriginal,
  downloadingReport,
  downloadingOriginal,
}) {
  const isDocument = analysis.sourceType === 'document';
  const [activeTab, setActiveTab] = useState('Overview');
  const [mentionQuery, setMentionQuery] = useState('');
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [highlightedRef, setHighlightedRef] = useState(null);
  const [selectedTimestamp, setSelectedTimestamp] = useState(null);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(analysis.title || '');
  const [renameSaving, setRenameSaving] = useState(false);
  const [renameError, setRenameError] = useState('');
  const sectionRefs = useRef({});

  useEffect(() => {
    setActiveTab('Overview');
    setMentionQuery('');
    setTranscriptQuery('');
    setSourceQuery('');
    setHighlightedRef(null);
    setSelectedTimestamp(null);
    setIsEditingTitle(false);
    setDraftTitle(analysis.title || '');
    setRenameError('');
  }, [analysis.id]);

  // Dynamically build tabs so irrelevant/empty sections aren't forced onto the UI
  const tabs = useMemo(() => {
    const list = ['Overview'];
    if (analysis.keyPoints?.length) list.push('Key Points');
    if (analysis.concepts?.length) list.push('Concepts');
    if (analysis.topics?.length) list.push('Topics');
    if (analysis.problemsIdentified?.length || analysis.proposedSolutions?.length) {
      list.push('Problems & Solutions');
    }
    if (analysis.decisions?.length) list.push('Decisions');
    if (analysis.recommendations?.length) list.push('Recommendations');
    if (analysis.figuresAndStats?.length) list.push('Data & Figures');
    if (analysis.actionItems?.length) list.push('Action Items');
    if (analysis.mentions?.length) list.push(isDocument ? 'Entities' : 'Mentions');
    if (analysis.questionsAndAnswers?.length) list.push('Q&A');
    if (analysis.risksAndLimitations?.length) list.push('Risks');
    if (analysis.additionalInsights?.length) list.push('Insights');
    if (isDocument) {
      list.push('Source Content');
    } else {
      list.push('Transcript');
    }
    return list;
  }, [analysis, isDocument]);

  useEffect(() => {
    if (!tabs.includes(activeTab)) {
      setActiveTab('Overview');
    }
  }, [tabs, activeTab]);

  const handleSaveTitle = async (e) => {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setRenameError('Title cannot be empty.');
      return;
    }
    setRenameError('');
    setRenameSaving(true);
    try {
      await onRename(trimmed);
      setIsEditingTitle(false);
    } catch (err) {
      setRenameError(err?.response?.data?.message || 'Could not rename item.');
    } finally {
      setRenameSaving(false);
    }
  };

  const handleTimestampClick = (ts) => {
    if (!ts) return;
    setSelectedTimestamp(ts);
    if (onSeekTimestamp) {
      onSeekTimestamp(ts);
    }
  };

  const handleSourceRefClick = (refLabel) => {
    if (!refLabel) return;
    setActiveTab('Source Content');
    setHighlightedRef(refLabel);
    setTimeout(() => {
      const targetEl = sectionRefs.current[refLabel];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
  };

  const renderBadge = (item) => {
    if (isDocument && item.sourceRef) {
      return (
        <button
          type="button"
          className="mm-ts-btn mm-ref-btn"
          onClick={() => handleSourceRefClick(item.sourceRef)}
          title={`Jump to ${item.sourceRef}`}
        >
          {item.sourceRef}
        </button>
      );
    }
    if (item.timestamp) {
      return (
        <button
          type="button"
          className="mm-ts-btn"
          onClick={() => handleTimestampClick(item.timestamp)}
          title={`Seek to ${item.timestamp}`}
        >
          {item.timestamp}
        </button>
      );
    }
    if (item.sourceRef) {
      return (
        <button
          type="button"
          className="mm-ts-btn mm-ref-btn"
          onClick={() => handleSourceRefClick(item.sourceRef)}
        >
          {item.sourceRef}
        </button>
      );
    }
    return null;
  };

  const filteredMentions = (analysis.mentions || []).filter(
    (m) =>
      !mentionQuery.trim() ||
      m.person.toLowerCase().includes(mentionQuery.toLowerCase()) ||
      (m.context || '').toLowerCase().includes(mentionQuery.toLowerCase()) ||
      (m.entityType || '').toLowerCase().includes(mentionQuery.toLowerCase())
  );

  const filteredTranscript = (analysis.transcript || []).filter((seg) => {
    if (!transcriptQuery.trim()) return true;
    const q = transcriptQuery.toLowerCase();
    const display = (seg.displayText || seg.text || '').toLowerCase();
    const original = (seg.originalText || '').toLowerCase();
    const speaker = (seg.speaker || '').toLowerCase();
    return display.includes(q) || original.includes(q) || speaker.includes(q);
  });

  const filteredSections = (analysis.documentSections || []).filter((sec) => {
    if (!sourceQuery.trim()) return true;
    const q = sourceQuery.toLowerCase();
    return (
      (sec.refLabel || '').toLowerCase().includes(q) ||
      (sec.title || '').toLowerCase().includes(q) ||
      (sec.content || '').toLowerCase().includes(q)
    );
  });

  const meta = analysis.processingMetadata || analysis.documentMeta || {};
  const metaPills = [];
  if (isDocument && analysis.fileExtension) {
    metaPills.push(analysis.fileExtension.replace('.', '').toUpperCase());
  }
  if (isDocument && analysis.documentType && analysis.documentType !== 'general') {
    metaPills.push(analysis.documentType);
  }
  if (meta.pageCount) metaPills.push(`${meta.pageCount} page${meta.pageCount > 1 ? 's' : ''}`);
  if (meta.slideCount) metaPills.push(`${meta.slideCount} slide${meta.slideCount > 1 ? 's' : ''}`);
  if (meta.sheetCount) metaPills.push(`${meta.sheetCount} sheet${meta.sheetCount > 1 ? 's' : ''}`);
  if (meta.wordCount) metaPills.push(`${meta.wordCount.toLocaleString()} words`);

  return (
    <motion.div
      className="mm-results-card"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="mm-results-header">
        <div className="flex-grow-1 min-w-0">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="mm-results-eyebrow">
              {isDocument ? 'Document Intelligence Report' : 'Intelligence Report'}
            </span>
            {analysis.isDemo && (
              <span
                className="badge rounded-pill"
                style={{
                  backgroundColor: 'rgba(29, 74, 53, 0.1)',
                  color: 'var(--mm-green)',
                  fontSize: '0.7rem',
                }}
              >
                Sample
              </span>
            )}
            {metaPills.map((pill) => (
              <span key={pill} className="mm-meta-pill">
                {pill}
              </span>
            ))}
          </div>

          {isEditingTitle ? (
            <form
              onSubmit={handleSaveTitle}
              className="d-flex flex-wrap align-items-center gap-2 mt-2"
            >
              <input
                type="text"
                className="form-control form-control-sm"
                style={{ maxWidth: '320px' }}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={160}
                autoFocus
              />
              <button
                type="submit"
                className="btn btn-sm mm-btn-coral py-1 px-2"
                disabled={renameSaving}
                aria-label="Save title"
              >
                <Check size={14} />
                Save
              </button>
              <button
                type="button"
                className="btn btn-sm mm-btn-outline-green py-1 px-2"
                onClick={() => {
                  setIsEditingTitle(false);
                  setDraftTitle(analysis.title);
                  setRenameError('');
                }}
                aria-label="Cancel rename"
              >
                <X size={14} />
                Cancel
              </button>
              {renameError && (
                <span className="small text-danger w-100">{renameError}</span>
              )}
            </form>
          ) : (
            <div className="d-flex align-items-center gap-2 mt-1 min-w-0">
              <h2 className="mm-results-title mb-0 text-truncate" title={analysis.title}>
                {analysis.title}
              </h2>
              {onRename && (
                <button
                  type="button"
                  className="btn btn-sm p-1 border-0 flex-shrink-0"
                  style={{ color: 'var(--mm-text-muted)' }}
                  onClick={() => {
                    setDraftTitle(analysis.title);
                    setIsEditingTitle(true);
                  }}
                  aria-label="Rename item"
                  title="Rename"
                >
                  <Pencil size={15} />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="mm-report-actions">
          {selectedTimestamp && !isDocument && (
            <div className="mm-ts-toast">
              <Clock size={14} />
              <span>Jumped to {selectedTimestamp}</span>
            </div>
          )}
          {onDownloadReport && analysis.status === 'completed' && (
            <button
              type="button"
              className="mm-btn-coral mm-action-btn"
              onClick={onDownloadReport}
              disabled={downloadingReport}
            >
              <FileDown size={15} />
              <span>{downloadingReport ? 'Preparing PDF...' : 'Download AI Report'}</span>
            </button>
          )}
          {onDownloadOriginal && analysis.hasOriginalFile && (
            <button
              type="button"
              className="mm-btn-outline-green mm-action-btn"
              onClick={onDownloadOriginal}
              disabled={downloadingOriginal}
            >
              <Download size={15} />
              <span>{downloadingOriginal ? 'Downloading...' : 'Download Original'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Tabs */}
      <div className="mm-tabs-wrap" role="tablist" aria-label="Analysis sections">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={`mm-tab-btn ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="mm-tab-body">
        {activeTab === 'Overview' && (
          <div className="d-flex flex-column gap-3">
            <div className="mm-summary-box">
              <h3 className="mm-sub-heading mb-2">Executive Summary</h3>
              <p className="mm-body-text mb-0">{analysis.overview?.summary}</p>
            </div>

            {analysis.detailedSummary && (
              <div className="mm-summary-box">
                <h3 className="mm-sub-heading mb-2">Detailed Summary</h3>
                <p className="mm-body-text mb-0" style={{ whiteSpace: 'pre-line' }}>
                  {analysis.detailedSummary}
                </p>
              </div>
            )}

            {(analysis.overview?.problem || analysis.overview?.solution) && (
              <div className="row g-3">
                {analysis.overview?.problem && (
                  <div className="col-12 col-md-6">
                    <div className="mm-info-box h-100">
                      <div className="mm-info-label mb-2">
                        <AlertCircle size={15} />
                        <span>Problems Identified</span>
                      </div>
                      <p className="mm-body-text mb-0">
                        {analysis.overview.problem}
                      </p>
                    </div>
                  </div>
                )}
                {analysis.overview?.solution && (
                  <div className="col-12 col-md-6">
                    <div className="mm-info-box h-100">
                      <div className="mm-info-label mb-2">
                        <CheckCircle2 size={15} />
                        <span>Proposed Solution</span>
                      </div>
                      <p className="mm-body-text mb-0">
                        {analysis.overview.solution}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Topics' && (
          <div className="d-flex flex-column gap-2">
            {analysis.topics.map((topic, idx) => (
              <div key={`${topic.name}-${idx}`} className="mm-decision-card">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                  <span className="mm-topic-name">{topic.name}</span>
                  <div className="d-flex align-items-center gap-2">
                    {topic.range && <span className="mm-topic-time">{topic.range}</span>}
                    {renderBadge(topic)}
                  </div>
                </div>
                {topic.explanation && (
                  <p className="mm-body-text mb-0">{topic.explanation}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Concepts' && (
          <div className="d-flex flex-column gap-3">
            {analysis.concepts.map((c, idx) => (
              <div key={idx} className="mm-decision-card">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                  <span className="mm-decision-title d-inline-flex align-items-center gap-2">
                    <BookOpen size={15} style={{ color: 'var(--mm-coral)' }} />
                    {c.name}
                  </span>
                  {renderBadge(c)}
                </div>
                <p className="mm-body-text mb-0">{c.explanation}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Key Points' && (
          <div className="d-flex flex-column gap-2">
            {analysis.keyPoints.map((kp, idx) => (
              <div key={idx} className="mm-kp-row">
                {renderBadge(kp)}
                <div className="min-w-0">
                  {kp.title && (
                    <div className="fw-bold mb-1" style={{ color: 'var(--mm-green)', fontSize: '0.94rem' }}>
                      {kp.title}
                    </div>
                  )}
                  <span className="mm-body-text">{kp.text}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Problems & Solutions' && (
          <div className="row g-3">
            {analysis.problemsIdentified?.length > 0 && (
              <div className="col-12 col-lg-6">
                <h3 className="mm-sub-heading mb-2 d-flex align-items-center gap-2">
                  <AlertCircle size={16} style={{ color: 'var(--mm-coral)' }} />
                  Problems Identified
                </h3>
                <div className="d-flex flex-column gap-2">
                  {analysis.problemsIdentified.map((p, idx) => (
                    <div key={idx} className="mm-decision-card">
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                        <span className="mm-decision-title">{p.title}</span>
                        {renderBadge(p)}
                      </div>
                      <p className="mm-body-text mb-0">{p.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {analysis.proposedSolutions?.length > 0 && (
              <div className="col-12 col-lg-6">
                <h3 className="mm-sub-heading mb-2 d-flex align-items-center gap-2">
                  <CheckCircle2 size={16} style={{ color: 'var(--mm-green)' }} />
                  Proposed Solutions
                </h3>
                <div className="d-flex flex-column gap-2">
                  {analysis.proposedSolutions.map((s, idx) => (
                    <div key={idx} className="mm-decision-card">
                      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                        <span className="mm-decision-title">{s.title}</span>
                        {renderBadge(s)}
                      </div>
                      <p className="mm-body-text mb-0">{s.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'Decisions' && (
          <div className="d-flex flex-column gap-3">
            {analysis.decisions.map((dec, idx) => (
              <div key={idx} className="mm-decision-card">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                  <span className="mm-decision-title">{dec.title}</span>
                  {renderBadge(dec)}
                </div>
                <p className="mm-body-text mb-0">{dec.detail}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Recommendations' && (
          <div className="d-flex flex-column gap-3">
            {analysis.recommendations.map((rec, idx) => (
              <div key={idx} className="mm-decision-card">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                  <span className="mm-decision-title d-inline-flex align-items-center gap-2">
                    <Sparkles size={15} style={{ color: 'var(--mm-coral)' }} />
                    {rec.title}
                  </span>
                  {renderBadge(rec)}
                </div>
                <p className="mm-body-text mb-0">{rec.detail}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Data & Figures' && (
          <div className="row g-3">
            {analysis.figuresAndStats.map((stat, idx) => (
              <div key={idx} className="col-12 col-md-6">
                <div className="mm-decision-card h-100">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                    <span className="mm-info-label">
                      <BarChart3 size={14} />
                      <span>{stat.label}</span>
                    </span>
                    {renderBadge(stat)}
                  </div>
                  <div className="mm-stat-value mb-1">{stat.value}</div>
                  {stat.context && (
                    <p className="mm-body-text mb-0 small">{stat.context}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Action Items' && (
          <div className="d-flex flex-column gap-3">
            {analysis.actionItems.map((item, idx) => (
              <div key={idx} className="mm-task-card">
                <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
                  <div className="fw-bold" style={{ color: 'var(--mm-green)' }}>
                    {item.task}
                  </div>
                  {renderBadge(item)}
                </div>
                <div className="d-flex flex-wrap gap-3 mm-task-meta">
                  <span>
                    <User size={14} className="me-1" />
                    {item.owner}
                  </span>
                  <span>
                    <Calendar size={14} className="me-1" />
                    {item.deadline}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {(activeTab === 'Mentions' || activeTab === 'Entities') && (
          <div>
            <div className="mm-search-wrap mb-3">
              <Search size={16} className="mm-search-icon" />
              <input
                type="text"
                className="form-control mm-search-input"
                placeholder="Search names, organizations, or tools..."
                value={mentionQuery}
                onChange={(e) => setMentionQuery(e.target.value)}
              />
            </div>

            {filteredMentions.length === 0 ? (
              <p className="mm-body-text mb-0">No matching entries found.</p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {filteredMentions.map((m, idx) => (
                  <div key={idx} className="mm-mention-card">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                      <span className="fw-bold" style={{ color: 'var(--mm-green)' }}>
                        @{m.person}
                        {m.entityType && (
                          <span className="mm-meta-pill ms-2">{m.entityType}</span>
                        )}
                      </span>
                      {renderBadge(m)}
                    </div>
                    <p className="mm-body-text mb-0">{m.context}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Q&A' && (
          <div className="d-flex flex-column gap-3">
            {analysis.questionsAndAnswers.map((qa, idx) => (
              <div key={idx} className="mm-decision-card">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                  <span className="mm-decision-title d-inline-flex align-items-center gap-2">
                    <HelpCircle size={15} style={{ color: 'var(--mm-coral)' }} />
                    {qa.question}
                  </span>
                  {renderBadge(qa)}
                </div>
                <p className="mm-body-text mb-0">{qa.answer}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Risks' && (
          <div className="d-flex flex-column gap-3">
            {analysis.risksAndLimitations.map((risk, idx) => (
              <div key={idx} className="mm-decision-card">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                  <span className="mm-decision-title d-inline-flex align-items-center gap-2">
                    <ShieldAlert size={15} style={{ color: 'var(--mm-coral)' }} />
                    {risk.title}
                  </span>
                  {renderBadge(risk)}
                </div>
                <p className="mm-body-text mb-0">{risk.detail}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Insights' && (
          <div className="d-flex flex-column gap-2">
            {analysis.additionalInsights.map((insight, idx) => (
              <div key={idx} className="mm-kp-row">
                <Lightbulb size={16} className="flex-shrink-0 mt-1" style={{ color: 'var(--mm-coral)' }} />
                <span className="mm-body-text">{insight}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'Source Content' && (
          <div>
            <div className="mm-search-wrap mb-3">
              <Search size={16} className="mm-search-icon" />
              <input
                type="text"
                className="form-control mm-search-input"
                placeholder="Search pages, slides, sheets, or text..."
                value={sourceQuery}
                onChange={(e) => setSourceQuery(e.target.value)}
              />
            </div>

            {filteredSections.length === 0 ? (
              <p className="mm-body-text mb-0">
                No extracted document sections match your search.
              </p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {filteredSections.map((sec, idx) => (
                  <div
                    key={`${sec.refLabel}-${idx}`}
                    ref={(el) => {
                      sectionRefs.current[sec.refLabel] = el;
                    }}
                    className={`mm-doc-section-card ${
                      highlightedRef === sec.refLabel ? 'highlighted' : ''
                    }`}
                  >
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                      <span className="mm-ts-btn mm-ref-btn d-inline-flex align-items-center gap-1">
                        <FileText size={11} />
                        {sec.refLabel}
                      </span>
                      {sec.title && (
                        <span className="fw-bold small" style={{ color: 'var(--mm-green)' }}>
                          {sec.title}
                        </span>
                      )}
                    </div>
                    <div className="mm-doc-content-scroll">
                      <pre className="mm-doc-pre mb-0">{sec.content}</pre>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'Transcript' && (
          <div>
            <div className="mm-search-wrap mb-3">
              <Search size={16} className="mm-search-icon" />
              <input
                type="text"
                className="form-control mm-search-input"
                placeholder="Search transcript keywords or speaker..."
                value={transcriptQuery}
                onChange={(e) => setTranscriptQuery(e.target.value)}
              />
            </div>

            {filteredTranscript.length === 0 ? (
              <p className="mm-body-text mb-0">No matching transcript segments found.</p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {filteredTranscript.map((seg, idx) => (
                  <div key={idx} className="mm-transcript-row">
                    <button
                      type="button"
                      className="mm-ts-btn"
                      onClick={() => handleTimestampClick(seg.timestamp)}
                    >
                      {seg.timestamp}
                    </button>
                    <div className="min-w-0">
                      {seg.speaker && (
                        <div className="mm-speaker-name">{seg.speaker}</div>
                      )}
                      <p className="mm-body-text mb-0" style={{ overflowWrap: 'anywhere' }}>
                        {seg.displayText || seg.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default ResultsPanel;
