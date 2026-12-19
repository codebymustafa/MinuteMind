 <div align="center">

# 🧠 MinuteMind AI

### Clarity from Every Recording, Without the Time Sink

[![MERN Stack](https://img.shields.io/badge/MERN-Stack-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://www.mongodb.com/mern-stack)
[![React](https://img.shields.io/badge/React-Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-API-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Groq](https://img.shields.io/badge/Groq-AI-FF4F00?style=for-the-badge)](https://groq.com/)

**An AI-powered Universal Content Intelligence Platform designed to transform audio, video, YouTube content, and documents into structured insights, searchable information, and actionable knowledge.**

</div>

---

## 🌟 Overview

**MinuteMind AI** is a full-stack AI application built to solve a common problem: consuming lengthy content takes time, and finding the information that actually matters can be difficult.

Whether it is a lecture, meeting, interview, video, podcast, or document, MinuteMind helps users extract meaningful information without manually going through everything.

The platform combines **AI transcription, intelligent content analysis, document extraction, and context-aware AI conversations** into a single workspace.

Instead of simply generating transcripts, MinuteMind focuses on turning raw content into **understandable, searchable, and actionable intelligence.**

---

## 🚀 Key Highlights

### 🎧 Universal Content Processing

MinuteMind supports multiple content sources through a unified processing workflow:

- 🎙️ **Audio Files** — Upload and transcribe supported audio recordings.
- 🎬 **Video Files** — Extract audio and process video content.
- 🌐 **YouTube Links** — Generate transcripts and analyze supported YouTube videos.
- 📄 **Documents** — Extract and analyze information from supported document formats.

### 🧠 AI-Powered Content Intelligence

The platform converts processed content into structured intelligence, including:

- 📝 Summaries
- 💡 Key Points
- 🏷️ Topics & Important Concepts
- ⚠️ Problems & Challenges
- ✅ Solutions & Recommendations
- 📋 Decisions & Action Items
- 🔍 Important Information

### 💬 MindChat — Context-Aware AI Assistant

Users can interact with their processed content through an integrated AI chat experience.

MindChat allows users to:

- Ask questions about selected recordings and documents.
- Retrieve relevant information without manually searching.
- Understand complex topics through contextual explanations.
- Explore specific details from previously processed content.

### ⏱️ Timestamp-Based Navigation

For supported audio and video recordings, users can navigate directly to relevant moments using linked timestamps.

This connects AI-generated insights with their corresponding points in the original recording.

### 📊 Analysis Management

MinuteMind provides a centralized workspace for managing previous analyses.

Users can:

- Access recent analyses.
- Search through processed content.
- Rename and delete recordings.
- Revisit generated intelligence.
- Continue conversations associated with individual analyses.

### 📑 Exportable PDF Reports

Users can generate and download structured PDF reports containing their AI-generated analysis in a professionally formatted document.

### 🔐 Authentication & Session Management

MinuteMind includes user authentication and session management to maintain separate user workspaces and protect individual content and analysis data.

---

## 🎯 Project Objective

The objective of MinuteMind is to reduce the time and effort required to understand information from lengthy content.

By combining **transcription, document intelligence, AI reasoning, and contextual conversations**, the platform provides a unified solution for transforming content into knowledge.

**Upload → Process → Understand → Explore**

---

## 🛠️ Technology Stack

MinuteMind is built using a modern full-stack architecture, combining web technologies, AI services, and document-processing tools.

### 💻 Frontend

- **React.js** — Component-based user interface.
- **Vite** — Frontend development and build tooling.
- **JavaScript (ES6+)** — Application logic.
- **CSS** — Responsive styling and interface design.

### ⚙️ Backend

- **Node.js** — Server-side JavaScript runtime.
- **Express.js** — REST API and backend application framework.
- **MongoDB Atlas** — Cloud database for application data.
- **Mongoose** — MongoDB object modeling.
- **Multer** — File upload handling.
- **JWT & Session Management** — Authentication and user session handling.

### 🤖 Artificial Intelligence

- **Groq API** — AI inference and processing.
- **Whisper Large V3 Turbo** — Audio transcription.
- **GPT-OSS-20B** — Content analysis, summaries, and contextual AI conversations.
- **Transcript1 API** — YouTube video transcription.

### 🎬 Media & Document Processing

- **FFmpeg / ffmpeg-static** — Audio extraction from uploaded videos.
- **PDFKit** — Generation of downloadable PDF analysis reports.
- **Document Extraction Libraries** — Extraction of text and information from supported document formats.

---

## 🏗️ Application Architecture

MinuteMind follows a client-server architecture with dedicated services for media processing, document extraction, AI analysis, and data management.

### 🔹 Frontend Layer

The React frontend provides the user workspace, including authentication, content uploads, analysis results, recording management, and MindChat.

### 🔹 Backend Layer

The Express backend handles API requests, authentication, file uploads, processing workflows, and communication between the frontend, database, and external AI services.

### 🔹 Processing Layer

Dedicated backend services handle different content types:

- Audio transcription through Groq Whisper.
- Video audio extraction through FFmpeg.
- YouTube transcription through Transcript1.
- Document text extraction and analysis.
- AI-powered intelligence generation through Groq.

### 🔹 Database Layer

MongoDB Atlas stores user accounts, sessions, recordings, generated analyses, and content-specific chat conversations.

### 🔄 Processing Workflow

**Content Input → Extraction / Transcription → AI Analysis → Database Storage → Results & MindChat**

---

---

## 📥 Installation & Setup

Follow these steps to run MinuteMind locally.

### 1. Clone the Repository

```bash
git clone https://github.com/codebymustafa/MinuteMind.git
cd MinuteMind
```

### 2. Install Dependencies

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd ../frontend
npm install
```

### 3. Environment Configuration

Create a `.env` file inside the `backend` directory:

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret

GROQ_API_KEY=your_groq_api_key
GROQ_TRANSCRIPTION_MODEL=whisper-large-v3-turbo
GROQ_CHAT_MODEL=openai/gpt-oss-20b

TRANSCRIPT1_API_KEY=your_transcript1_api_key

FRONTEND_URL=http://localhost:5173
MAX_UPLOAD_MB=250
```

Create a `.env` file inside the `frontend` directory:

```env
VITE_API_URL=http://localhost:5000
```

**Note:** Replace placeholder values with your own credentials. Never commit environment files or expose API keys publicly.

### 4. Run the Application

Start the backend:

```bash
cd backend
npm run dev
```

Start the frontend in a separate terminal:

```bash
cd frontend
npm run dev
```

Open the local URL provided by Vite in your browser.

---

## 📖 How to Use

1. **Create an Account** — Register or log in to access your workspace.
2. **Upload Content** — Submit an audio file, video file, supported YouTube link, or document.
3. **Process Content** — Let MinuteMind extract, transcribe, and analyze your content.
4. **Explore Insights** — Review summaries, key points, topics, decisions, and other generated information.
5. **Ask Questions** — Use MindChat to interact with your selected content.
6. **Manage Analyses** — Search, revisit, rename, or delete previous analyses.
7. **Export Reports** — Download your generated analysis as a PDF report.

---

## 👨‍💻 Developer

**Professor**

Independent Full-Stack Developer

- **GitHub:** [codebymustafa](https://github.com/codebymustafa)
- **Project Repository:** [MinuteMind AI](https://github.com/codebymustafa/MinuteMind)

---

## 📄 License

MinuteMind is an independently developed academic competition project. All rights reserved unless otherwise specified.

---