import { motion } from 'framer-motion';
import {
  FileText,
  Clock,
  Users,
  AtSign,
  MessageSquareText,
  Download,
  GraduationCap,
  Briefcase,
  Laptop,
  Microscope,
  Building2,
  Mail,
  Globe,
  MapPin,
} from 'lucide-react';
import './About.css';

const OFFERINGS = [
  {
    icon: FileText,
    title: 'Intelligent Summary',
    description:
      'Overall summaries, main topics discussed, key takeaways, problems identified, and proposed solutions.',
  },
  {
    icon: Clock,
    title: 'Timestamp Intelligence',
    description:
      'Important points linked to clickable timestamps so you can jump straight to the relevant moment.',
  },
  {
    icon: Users,
    title: 'Meeting Intelligence',
    description:
      'Structured extraction of decisions, assigned tasks, responsible people, and mentioned deadlines.',
  },
  {
    icon: AtSign,
    title: 'Personal Mention Finder',
    description:
      'Search for your name to review surrounding context, timestamps, and possible assigned tasks.',
  },
  {
    icon: MessageSquareText,
    title: 'Grounded AI Chatbot',
    description:
      'Ask questions about your recording and get answers grounded in the transcript with timestamp evidence.',
  },
  {
    icon: Download,
    title: 'Searchable Transcript & Export',
    description:
      'Full timestamped transcripts with search and easy export for your generated summaries and findings.',
  },
];

const AUDIENCE = [
  {
    icon: GraduationCap,
    title: 'Students',
    description:
      'Turn long recorded lectures and study sessions into concise revision notes.',
  },
  {
    icon: Briefcase,
    title: 'Professionals',
    description:
      'Catch up on missed meetings and review decisions without rewatching full calls.',
  },
  {
    icon: Laptop,
    title: 'Freelancers',
    description:
      'Extract client requirements, deliverables, and deadlines from discovery calls.',
  },
  {
    icon: Microscope,
    title: 'Researchers',
    description:
      'Search across lengthy interviews and qualitative recordings in seconds.',
  },
  {
    icon: Building2,
    title: 'Teams',
    description:
      'Keep everyone aligned with shared summaries, action items, and clear ownership.',
  },
];

function About() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* About MinuteMind */}
      <section className="mm-about-hero">
        <div className="container">

          <motion.div
            className="mm-about-intro"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <span className="mm-about-eyebrow">About MinuteMind</span>

            <h1 className="mm-about-title mt-2 mb-4">
              Clarity from every recording, without the time sink.
            </h1>

            <p className="mm-about-lead mb-3">
              People regularly have to consume lengthy videos, lectures,
              meetings, interviews, and documents, yet rarely have enough
              time to watch, listen, or read everything from start to finish.
            </p>

            <p className="mm-about-body mb-0">
              MinuteMind is an AI-powered universal content intelligence
              platform designed to transform supported audio, video,
              YouTube links, and documents into structured, searchable,
              and actionable information. Instead of spending hours
              consuming content, you get clear summaries, timestamped
              insights, key information, and grounded AI-powered answers
              in one place.
            </p>
          </motion.div>

        </div>
      </section>

      {/* What MinuteMind Offers */}
      <section className="mm-about-section mm-about-alt">
        <div className="container">
          <div className="mb-4">
            <span className="mm-about-eyebrow">Core Capabilities</span>
            <h2 className="mm-about-heading mt-2">What MinuteMind Offers</h2>
          </div>

          <div className="row g-4">
            {OFFERINGS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="col-12 col-md-6 col-lg-4">
                  <motion.div
                    className="mm-about-card h-100"
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: idx * 0.05 }}
                  >
                    <div className="mm-about-icon">
                      <Icon size={20} />
                    </div>
                    <h3 className="mm-about-card-title mt-3 mb-2">
                      {item.title}
                    </h3>
                    <p className="mm-about-card-text mb-0">
                      {item.description}
                    </p>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Who It Is For */}
      <section className="mm-about-section">
        <div className="container">
          <div className="mb-4">
            <span className="mm-about-eyebrow">Built For Everyone</span>
            <h2 className="mm-about-heading mt-2">Who It Is For</h2>
          </div>

          <div className="row g-3">
            {AUDIENCE.map((group) => {
              const Icon = group.icon;
              return (
                <div key={group.title} className="col-12 col-sm-6 col-lg">
                  <div className="mm-audience-card h-100">
                    <Icon size={22} className="mm-audience-icon mb-3" />
                    <h3 className="mm-audience-title mb-2">{group.title}</h3>
                    <p className="mm-audience-text mb-0">{group.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About the Developer */}
      <section className="mm-about-section pb-5">
        <div className="container">
          <div className="mm-dev-box">
            <div className="row gy-4 align-items-center">
              <div className="col-12 col-lg-7">
                <span className="mm-dev-badge">Developer</span>
                <h2 className="mm-dev-name mt-3 mb-2">Professor</h2>
                <p className="mm-dev-tagline mb-3">
                  Every detail planned ten steps ahead.
                </p>
                <p className="mm-dev-bio mb-0">
                  MinuteMind is crafted by Professor as a focused, competition-grade
                  AI productivity product—built with clean architecture,
                  thoughtful design, and practical utility at its core.
                </p>
              </div>

              <div className="col-12 col-lg-5">
                <div className="mm-dev-contact">
                  <h3 className="mm-dev-contact-title mb-3">
                    Developer Contact
                  </h3>

                  <div className="mm-contact-item">
                    <Mail size={16} />
                    <span>mustafaazeem270@gmail.com</span>
                  </div>

                  <div className="mm-contact-item">
                    <Globe size={16} />
                    <span>github.com/codebymustafa</span>
                  </div>

                  <div className="mm-contact-item mb-0">
                    <MapPin size={16} />
                    <span>Karachi, Pakistan</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </motion.div>
  );
}

export default About;
