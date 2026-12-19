import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Bot, Send, Sparkles, AlertCircle, X } from 'lucide-react';
import api from '../../services/api.js';
import './MindChat.css';

const GENERAL_SUGGESTIONS = [
  'What is MinuteMind?',
  'Which file formats does MinuteMind support?',
  'How does transcription work?',
  'What is the difference between MP3 and WAV?',
];

const MEDIA_SUGGESTIONS = [
  'What are the main takeaways from this recording?',
  'What decisions or action items were mentioned?',
  'What problems and solutions were discussed?',
  'Summarize this recording clearly.',
];

const DOCUMENT_SUGGESTIONS = [
  'Summarize the key findings of this document.',
  'What problems and solutions are identified?',
  'Explain the important figures, dates, or stats.',
  'What are the main recommendations or risks?',
];

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function MindChat({ activeAnalysis, mobileOpen = false, onCloseMobile }) {
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [chatError, setChatError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    setMessages([]);
    setConversationId(null);
    setChatError('');

    const recId = activeAnalysis?.id;
    if (!recId || String(recId).startsWith('demo-')) {
      setLoadingHistory(false);
      return () => {
        mounted = false;
      };
    }

    async function loadRecordingChat() {
      setLoadingHistory(true);
      try {
        const res = await api.get(`/chat/history?recordingId=${recId}`);
        if (mounted) {
          setConversationId(res.data.conversationId || null);
          setMessages(res.data.messages || []);
        }
      } catch {
        // Ignore history load error
      } finally {
        if (mounted) {
          setLoadingHistory(false);
        }
      }
    }

    loadRecordingChat();
    return () => {
      mounted = false;
    };
  }, [activeAnalysis?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const focusInput = () => {
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        const len = el.value.length;
        el.setSelectionRange(len, len);
      }
    });
  };

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isThinking) return;

    setChatError('');
    const optimisticUserMsg = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInputValue('');
    setIsThinking(true);
    focusInput();

    try {
      const res = await api.post('/chat/message', {
        message: trimmed,
        conversationId,
        recordingId: activeAnalysis?.id || null,
      });

      setConversationId(res.data.conversationId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMsg.id),
        res.data.userMessage,
        res.data.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
      setChatError(
        err.response?.data?.message ||
          'Unable to reach MindChat. Please try again.'
      );
    } finally {
      setIsThinking(false);
      focusInput();
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  };

  return (
    <aside className={`mm-mindchat ${mobileOpen ? 'open' : ''}`}>
      {/* Header */}
      <div className="mm-chat-header">
        <div className="d-flex align-items-center gap-2">
          <div className="mm-chat-avatar">
            <Bot size={19} />
          </div>
          <div>
            <h2 className="mm-chat-title mb-0">MindChat</h2>
            <div className="mm-chat-subtitle">Your Recording Assistant</div>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="mm-chat-status">
            <span className="mm-status-dot" />
            MinuteMind AI
          </span>
          {onCloseMobile && (
            <button
              type="button"
              className="mm-chat-close-btn d-xl-none"
              onClick={onCloseMobile}
              aria-label="Close MindChat"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Connected File Indicator */}
      <div className="mm-chat-context">
        {activeAnalysis ? (
          <span className="text-truncate">
            Context: <strong>{activeAnalysis.title}</strong>
          </span>
        ) : (
          <span>Ask about MinuteMind, recordings, or documents</span>
        )}
      </div>

      {/* Body */}
      <div className="mm-chat-body">
        {chatError && (
          <div className="mm-auth-error mb-3" role="alert">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{chatError}</span>
          </div>
        )}

        {loadingHistory ? (
          <div className="text-center py-4 small" style={{ color: 'var(--mm-text-muted)' }}>
            Loading conversation...
          </div>
        ) : messages.length === 0 && !isThinking ? (
          <div className="mm-chat-suggestions">
            <div className="text-center py-3 mb-2">
              <Sparkles size={24} className="mm-chat-empty-icon mb-2" />
              <p className="fw-bold mb-1" style={{ color: 'var(--mm-green)' }}>
                MindChat is ready
              </p>
              <p className="small mb-0" style={{ color: 'var(--mm-text-muted)' }}>
                {activeAnalysis?.sourceType === 'document'
                  ? 'Ask about sections, pages, slides, sheets, figures, or insights from this document.'
                  : activeAnalysis
                  ? 'Ask about the transcript, timestamps, decisions, or insights from this recording.'
                  : 'Ask about MinuteMind, audio/video formats, documents, or transcription.'}
              </p>
            </div>
            <p className="mm-suggestions-label mb-2">Suggested questions</p>
            <div className="d-flex flex-column gap-2">
              {(activeAnalysis?.sourceType === 'document'
                ? DOCUMENT_SUGGESTIONS
                : activeAnalysis
                ? MEDIA_SUGGESTIONS
                : GENERAL_SUGGESTIONS
              ).map((q) => (
                <button
                  key={q}
                  type="button"
                  className="mm-suggestion-chip"
                  onClick={() => sendMessage(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mm-chat-messages">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`mm-msg-row ${
                  msg.role === 'user' ? 'user' : 'ai'
                }`}
              >
                <div
                  className={`mm-msg-bubble ${
                    msg.role === 'user' ? 'user' : 'ai'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="mm-markdown">
                      <ReactMarkdown
                        components={{
                          a: ({ node, ...props }) => (
                            <a
                              {...props}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
                          ),
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="mb-1" style={{ whiteSpace: 'pre-wrap' }}>
                      {msg.content}
                    </p>
                  )}
                  <div className="mm-msg-meta">
                    <span>{formatTime(msg.createdAt)}</span>
                  </div>
                </div>
              </motion.div>
            ))}

            {isThinking && (
              <div className="mm-msg-row ai">
                <div className="mm-msg-bubble ai mm-thinking">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <form className="mm-chat-input-wrap" onSubmit={handleSubmit}>
        <textarea
          ref={inputRef}
          rows={1}
          className="form-control mm-chat-input"
          placeholder="Ask MindChat..."
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isThinking}
          style={{ resize: 'none' }}
        />
        <button
          type="submit"
          className="mm-chat-send-btn"
          disabled={!inputValue.trim() || isThinking}
          aria-label="Send message"
        >
          <Send size={16} />
        </button>
      </form>
    </aside>
  );
}

export default MindChat;
