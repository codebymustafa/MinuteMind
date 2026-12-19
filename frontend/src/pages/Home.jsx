import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  FileText,
  Clock,
  Users,
  AtSign,
  MessageSquareText,
  Search,
  Upload,
  Cpu,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import './Home.css';

const FEATURES = [
  {
    icon: FileText,
    title: 'Intelligent Summaries',
    description:
      'Turn hours of lectures, meetings, or interviews into clear, structured summaries with key takeaways.',
  },
  {
    icon: Clock,
    title: 'Timestamp Intelligence',
    description:
      'Jump directly to the moments that matter with clickable timestamps linked to every key insight.',
  },
  {
    icon: Users,
    title: 'Meeting Insights',
    description:
      'Automatically surface decisions made, assigned tasks, responsible owners, and mentioned deadlines.',
  },
  {
    icon: AtSign,
    title: 'Personal Mention Finder',
    description:
      'Enter your name to locate every relevant mention, surrounding context, and potential action items.',
  },
  {
    icon: MessageSquareText,
    title: 'AI Chat Assistant',
    description:
      'Ask questions about any recording and receive grounded answers backed by exact transcript timestamps.',
  },
  {
    icon: Search,
    title: 'Searchable Transcripts',
    description:
      'Browse clean, timestamped transcript segments and search across every spoken word effortlessly.',
  },
];

const STEPS = [
  {
    number: '01',
    icon: Upload,
    title: 'Upload a recording.',
    description:
      'Drop in any supported video or audio file from a meeting, lecture, or interview.',
  },
  {
    number: '02',
    icon: Cpu,
    title: 'Let MinuteMind analyse it.',
    description:
      'Our AI pipeline transcribes, structures, and extracts key moments automatically.',
  },
  {
    number: '03',
    icon: Sparkles,
    title: 'Explore summaries, timestamps and insights.',
    description:
      'Review actionable takeaways, search transcripts, and chat with your recording.',
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: 'easeOut' },
  },
};

function Home() {
  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Hero Section */}
      <section className="mm-hero">
        <div className="container">
          <div className="row align-items-center gy-5">
            <div className="col-12 col-lg-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              >
                <span className="mm-hero-badge">
                  AI Video &amp; Audio Intelligence
                </span>
                <h1 className="mm-hero-title mt-3 mb-3">MinuteMind</h1>
                <p className="mm-hero-quote mb-3">
                  Don&apos;t watch the whole thing. Understand everything that
                  matters.
                </p>
                <p className="mm-hero-subtitle mb-4">
                  Transform lengthy recordings, lectures, and team meetings into
                  structured summaries, clickable timestamps, and actionable
                  insights in minutes.
                </p>
                <div className="d-flex flex-wrap gap-3">
                  <Link to="/dashboard" className="mm-btn-coral">
                    Explore MinuteMind
                    <ArrowRight size={18} />
                  </Link>
                  <button
                    type="button"
                    onClick={scrollToFeatures}
                    className="mm-btn-outline-green"
                  >
                    Discover Features
                  </button>
                </div>
              </motion.div>
            </div>

            <div className="col-12 col-lg-6">
              <motion.div
                className="mm-hero-visual"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.1, ease: 'easeOut' }}
              >
                <div className="mm-visual-card">
                  <div className="mm-visual-header">
                    <div className="d-flex align-items-center gap-2">
                      <span className="mm-dot mm-dot-coral" />
                      <span className="mm-dot mm-dot-green" />
                      <span className="mm-visual-filename">
                        product-sync-q4.mp4
                      </span>
                    </div>
                    <span className="mm-visual-duration">42:18</span>
                  </div>

                  {/* Waveform */}
                  <div className="mm-waveform" aria-hidden="true">
                    {[38, 65, 45, 85, 55, 92, 48, 74, 60, 88, 42, 70, 52, 80, 46, 68].map(
                      (height, idx) => (
                        <motion.span
                          key={idx}
                          className={`mm-wave-bar ${
                            idx === 5 || idx === 9 ? 'active' : ''
                          }`}
                          style={{ height: `${height}%` }}
                          animate={{ scaleY: [1, 0.72, 1] }}
                          transition={{
                            duration: 2.2,
                            repeat: Infinity,
                            delay: idx * 0.1,
                            ease: 'easeInOut',
                          }}
                        />
                      )
                    )}
                  </div>

                  {/* Transcript + Summary Cards */}
                  <div className="row g-3 mt-2">
                    <div className="col-12 col-sm-6">
                      <div className="mm-mini-panel">
                        <div className="mm-mini-label">
                          <Clock size={14} />
                          <span>Timestamped Insight</span>
                        </div>
                        <div className="mm-timestamp-row mt-2">
                          <span className="mm-ts-badge">14:22</span>
                          <span className="mm-ts-text">
                            Finalized Q4 launch timeline &amp; scope.
                          </span>
                        </div>
                        <div className="mm-timestamp-row mt-2">
                          <span className="mm-ts-badge">28:05</span>
                          <span className="mm-ts-text">
                            Assigned API review to design lead.
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-12 col-sm-6">
                      <div className="mm-mini-panel mm-mini-panel-green">
                        <div className="mm-mini-label">
                          <CheckCircle2 size={14} />
                          <span>Action Items</span>
                        </div>
                        <ul className="mm-task-list mt-2 mb-0">
                          <li>Finalize onboarding copy</li>
                          <li>Share prototype by Friday</li>
                          <li>Review transcript mentions</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="mm-section">
        <div className="container">
          <motion.div
            className="text-center mx-auto mm-section-header"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45 }}
          >
            <span className="mm-eyebrow">Capabilities</span>
            <h2 className="mm-section-title mt-2">
              Everything you need to extract clarity
            </h2>
            <p className="mm-section-subtitle mt-2">
              Designed to turn passive recordings into structured, searchable
              knowledge.
            </p>
          </motion.div>

          <motion.div
            className="row g-4 mt-3"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
          >
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="col-12 col-md-6 col-lg-4">
                  <motion.div
                    className="mm-feature-card h-100"
                    variants={itemVariants}
                    whileHover={{ y: -4 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="mm-feature-icon">
                      <Icon size={22} strokeWidth={2} />
                    </div>
                    <h3 className="mm-feature-title mt-3 mb-2">
                      {feature.title}
                    </h3>
                    <p className="mm-feature-desc mb-0">
                      {feature.description}
                    </p>
                  </motion.div>
                </div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="mm-section mm-how-section">
        <div className="container">
          <motion.div
            className="text-center mx-auto mm-section-header"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45 }}
          >
            <span className="mm-eyebrow">Workflow</span>
            <h2 className="mm-section-title mt-2">How MinuteMind works</h2>
            <p className="mm-section-subtitle mt-2">
              Three simple steps from raw recording to actionable understanding.
            </p>
          </motion.div>

          <div className="row g-4 mt-3">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={step.number} className="col-12 col-md-4">
                  <motion.div
                    className="mm-step-card h-100"
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.45, delay: index * 0.1 }}
                  >
                    <div className="d-flex align-items-center justify-content-between mb-3">
                      <span className="mm-step-number">{step.number}</span>
                      <span className="mm-step-icon">
                        <Icon size={20} />
                      </span>
                    </div>
                    <h3 className="mm-step-title mb-2">{step.title}</h3>
                    <p className="mm-step-desc mb-0">{step.description}</p>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="mm-cta-section">
        <div className="container">
          <motion.div
            className="mm-cta-box text-center"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="mm-cta-title mb-3">
              Ready to reclaim your time?
            </h2>
            <p className="mm-cta-subtitle mx-auto mb-4">
              Explore the MinuteMind demo experience and see how effortless
              recording intelligence can be.
            </p>
            <Link to="/dashboard" className="mm-btn-coral">
              Try Demo Access
              <ArrowRight size={18} />
            </Link>
          </motion.div>
        </div>
      </section>
    </motion.div>
  );
}

export default Home;
