# DocuSense — AI-Powered Document Intelligence

DocuSense is a full-stack web application that lets you upload any document or image, extracts its text using Tesseract OCR, polishes and structures the output with Groq's compound LLM, then presents everything in a clean dashboard with an interactive document chat.

---

## Table of Contents

- [Idea & Motivation](#idea--motivation)
- [Tech Stack](#tech-stack)
- [Architecture & Approach](#architecture--approach)
- [Project Structure](#project-structure)
- [Backend Components](#backend-components)
- [Frontend Components](#frontend-components)
- [API Endpoints](#api-endpoints)
- [Setup & Installation](#setup--installation)
- [Running the App](#running-the-app)
- [Environment Variables](#environment-variables)
- [Supported File Types](#supported-file-types)
- [Pipeline Flow](#pipeline-flow)

---

## Idea & Motivation

Documents come in many forms — scanned PDFs, photographed receipts, exported Word files, images of whiteboards. Extracting clean, usable text from these has historically required either expensive cloud OCR services or brittle scripts.

DocuSense combines:
- **Tesseract** (open-source, runs locally, no API cost) for raw text extraction
- **PyMuPDF** for poppler-free PDF rendering
- **Groq's compound model** (`groq/compound`) for instant LLM text polishing and summarisation
- A **React dashboard** with tabs for raw OCR, polished text, structured summary, and a document chat panel

The goal is a fast, self-hostable pipeline that makes any document queryable in seconds.

---

## Tech Stack

| Layer     | Technology                                      |
|-----------|-------------------------------------------------|
| Backend   | Python 3.12, FastAPI, Uvicorn                   |
| OCR       | Tesseract 5.x via pytesseract, PyMuPDF          |
| LLM       | Groq API — `groq/compound` model                |
| Frontend  | React 18, Vite, Tailwind CSS 3                  |
| HTTP      | Axios (frontend), python-multipart (backend)    |
| Icons     | Lucide React                                    |
| Markdown  | react-markdown                                  |

---

## Architecture & Approach

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (React)                       │
│                                                              │
│  UploadZone → ProgressBar → ResultsDashboard → ChatPanel    │
└──────────────────────────┬──────────────────────────────────┘
                           │  HTTP via Vite proxy → /api
┌──────────────────────────▼──────────────────────────────────┐
│                     FastAPI Backend                          │
│                                                              │
│  POST /api/upload                 POST /api/chat             │
│       │                                │                     │
│  file_validator                   llm_service                │
│       │                          chat_with_document()        │
│  ocr_service                                                 │
│  ├── image  → pytesseract                                    │
│  ├── pdf    → PyMuPDF → pytesseract                         │
│  └── docx   → python-docx (direct text extraction)          │
│       │                                                      │
│  llm_service                                                 │
│  ├── polish_text()    (fix OCR errors, restore formatting)   │
│  └── summarise_text() (structured markdown summary)          │
└─────────────────────────────────────────────────────────────┘
```

**Key design decisions:**

- **PyMuPDF over pdf2image** — pdf2image requires Poppler (external binary). PyMuPDF ships its own renderer, zero extra dependencies.
- **Tesseract preprocessing** — each image is converted to grayscale and contrast-enhanced before OCR to maximise accuracy on scanned documents.
- **Groq compound model** — `groq/compound` uses Llama 4 Scout for reasoning and Llama 3.3 70B for routing, giving high-quality responses at very low latency.
- **Markdown-first LLM output** — all prompts explicitly request markdown so the frontend can render structured headings, lists, and emphasis natively.
- **Vite proxy** — the dev server proxies `/api/*` to `localhost:8000`, so there are no CORS issues during development and no hardcoded backend URLs in the frontend.
- **lastFile state** — the frontend persists the last uploaded file in state, so if processing fails the user gets a dialog to retry the same file without re-selecting.

---

## Project Structure

```
OCR-Mercor/
├── README.md
├── .gitignore
│
├── backend/
│   ├── .env                        # secrets (not committed)
│   ├── .env.example                # template — commit this
│   ├── requirements.txt
│   ├── run.bat                     # Windows start script
│   ├── uploads/                    # runtime file storage (gitignored)
│   │   └── .gitkeep
│   ├── venv/                       # Python virtual env (gitignored)
│   └── app/
│       ├── __init__.py
│       ├── main.py                 # FastAPI app, CORS, router registration
│       ├── config.py               # env vars, constants
│       ├── routes/
│       │   ├── upload.py           # POST /api/upload
│       │   └── chat.py             # POST /api/chat
│       ├── services/
│       │   ├── ocr_service.py      # Tesseract + PyMuPDF + python-docx
│       │   └── llm_service.py      # Groq polish, summarise, chat
│       └── utils/
│           └── file_validator.py   # size + extension checks
│
└── frontend/
    ├── package.json
    ├── vite.config.js              # dev server + /api proxy
    ├── tailwind.config.js          # brand colours, font
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.jsx                # React root
        ├── App.jsx                 # app shell, state machine, retry dialog
        ├── App.css
        ├── index.css               # Tailwind base + scrollbar styles
        ├── components/
        │   ├── UploadZone.jsx      # drag-and-drop file input
        │   ├── ProgressBar.jsx     # animated pipeline progress
        │   ├── ResultsDashboard.jsx# tabbed results (summary/polished/raw)
        │   ├── TabPanel.jsx        # reusable tab switcher
        │   └── ChatPanel.jsx       # document chat with markdown bubbles
        └── services/
            └── api.js              # uploadDocument(), sendChatMessage()
```

---

## Backend Components

### `app/main.py`
FastAPI application entry point. Registers CORS middleware (reads allowed origins from `.env`), mounts the upload and chat routers under `/api`, and exposes a `/api/health` check.

### `app/config.py`
Centralised configuration loaded from `.env`. Exposes:
- `GROQ_API_KEY` — Groq API key
- `TESSERACT_CMD` — path to the Tesseract binary
- `GROQ_MODEL` — currently `groq/compound`
- `MAX_FILE_SIZE_BYTES` — enforced at upload time
- `ALLOWED_EXTENSIONS` — set of accepted file extensions

### `app/routes/upload.py`
Handles `POST /api/upload`. Orchestrates the full pipeline:
1. Reads the uploaded file into memory
2. Calls `file_validator.validate_file()` — raises HTTP 413 / 415 on failure
3. Calls `ocr_service.extract_text()` — raises HTTP 422 on OCR failure
4. Calls `llm_service.polish_text()` — falls back to raw text if LLM fails
5. Calls `llm_service.summarise_text()` — falls back to an error message if LLM fails
6. Returns `{ filename, raw_text, polished_text, summary }`

### `app/routes/chat.py`
Handles `POST /api/chat`. Accepts `document_text`, `conversation_history` (list of role/content dicts), and `message`. Calls `llm_service.chat_with_document()` and returns the reply plus the updated history array.

### `app/services/ocr_service.py`
Dispatches to the right extractor based on file extension:
- **Images** (PNG/JPG/BMP/TIFF/WEBP/GIF) — opens with Pillow, converts to grayscale, enhances contrast, sharpens, then passes to pytesseract with `--oem 3 --psm 3`
- **PDF** — renders each page to a grayscale PIL image at 300 DPI using PyMuPDF (`fitz`), then OCRs each page; pages joined with `--- Page Break ---`
- **DOCX/DOC** — uses `python-docx` to extract paragraph text directly (no OCR needed for Word files)

### `app/services/llm_service.py`
Lazy-initialises the Groq client (avoids import errors when no key is set). Three public functions:
- `polish_text(raw)` — fixes OCR misreads, restores punctuation and markdown structure
- `summarise_text(polished)` — returns a structured markdown summary with bold overview, `## Key Points`, and `## Conclusion`
- `chat_with_document(doc, history, message)` — multi-turn chat grounded to document content, responds in markdown

### `app/utils/file_validator.py`
Raises `HTTPException` if the file exceeds `MAX_FILE_SIZE_BYTES` or has an unsupported extension.

---

## Frontend Components

### `App.jsx`
The application shell. Manages a state machine with stages: `null → upload → ocr → polish → summary → done`. Also holds:
- `lastFile` — persists the last selected file across errors
- `showRetryDialog` — controls the retry dialog visibility

On error, clicking "Try again" opens a dialog offering to retry the current file or pick a new one.

### `components/UploadZone.jsx`
Drag-and-drop file input built on `react-dropzone`. Accepts images, PDFs, and Word documents up to 10 MB. Shows animated feedback for drag-over and drag-reject states.

### `components/ProgressBar.jsx`
Displays a labelled, animated gradient progress bar. Used during upload and processing to show which pipeline stage is active.

### `components/ResultsDashboard.jsx`
Tabbed panel with three views:
- **Summary** — rendered as structured markdown in a gradient card
- **Polished Text** — LLM-corrected text rendered as markdown in a scrollable block
- **Raw OCR** — original Tesseract output in a monospace `<pre>` block

All blocks have a copy-to-clipboard button that appears on hover.

### `components/TabPanel.jsx`
Generic tab switcher. Accepts an array of `{ label, icon, content }` and renders the active tab's content.

### `components/ChatPanel.jsx`
Full chat interface:
- User messages in right-aligned brand-coloured bubbles
- Assistant replies in left-aligned dark bubbles with full `ReactMarkdown` rendering (headings, lists, bold, code blocks, tables)
- Animated three-dot typing indicator while waiting
- Suggestion chips on the empty state
- Auto-scrolls to the latest message

### `services/api.js`
Two functions over an Axios instance pointed at `/api`:
- `uploadDocument(file, onProgress)` — posts to `/upload` with upload progress callback
- `sendChatMessage(documentText, history, message)` — posts to `/chat`

---

## API Endpoints

### `POST /api/upload`
Upload a document for OCR and LLM processing.

**Request:** `multipart/form-data` with field `file`

**Response:**
```json
{
  "filename": "invoice.pdf",
  "raw_text": "Inv oice #1 23...",
  "polished_text": "Invoice #123...",
  "summary": "**Invoice document** from Acme Corp...\n\n## Key Points\n- ..."
}
```

**Errors:**
- `413` — file exceeds size limit
- `415` — unsupported file type
- `422` — OCR produced no text

### `POST /api/chat`
Ask a question about the document.

**Request:**
```json
{
  "document_text": "...",
  "conversation_history": [
    { "role": "user", "content": "What is this about?" },
    { "role": "assistant", "content": "This document is..." }
  ],
  "message": "List the key dates mentioned."
}
```

**Response:**
```json
{
  "reply": "The key dates mentioned are:\n\n- **March 5, 2024** — ...",
  "conversation_history": [...]
}
```

### `GET /api/health`
Returns `{ "status": "ok" }`. Use for readiness checks.

---

## Setup & Installation

### Prerequisites

| Requirement | Version  | Notes |
|-------------|----------|-------|
| Python      | 3.10+    | 3.12 recommended |
| Node.js     | 18+      | 22 recommended |
| Tesseract   | 5.x      | Windows installer from [UB Mannheim](https://github.com/UB-Mannheim/tesseract/wiki) |
| Groq API key | —       | Free tier at [console.groq.com](https://console.groq.com) |

---

### 1. Clone the repository

```bash
git clone https://github.com/your-username/OCR-Mercor.git
cd OCR-Mercor
```

### 2. Backend setup

```bash
cd backend

# Create and activate virtual environment
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Configure environment variables

```bash
# Copy the example file
copy .env.example .env      # Windows
cp .env.example .env        # macOS/Linux
```

Edit `backend/.env`:

```env
GROQ_API_KEY=gsk_your_key_here
TESSERACT_CMD=C:/Program Files/Tesseract-OCR/tesseract.exe
MAX_FILE_SIZE_MB=50
ALLOWED_ORIGINS=http://localhost:5173
```

### 4. Frontend setup

```bash
cd frontend
npm install
```

---

## Running the App

### Backend

```bash
# From the backend/ directory with venv active
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Or use the Windows convenience script
run.bat
```

The API will be available at `http://localhost:8000`.
Interactive API docs at `http://localhost:8000/docs`.

### Frontend

```bash
# From the frontend/ directory
npm run dev
```

Open `http://localhost:5173` in your browser.

> The Vite dev server automatically proxies all `/api/*` requests to `http://localhost:8000` — no CORS configuration needed.

### Production build

```bash
# Build the frontend
cd frontend
npm run build
# Output in frontend/dist/ — serve with any static file host or nginx
```

---

## Environment Variables

| Variable           | Default                                       | Description                        |
|--------------------|-----------------------------------------------|------------------------------------|
| `GROQ_API_KEY`     | *(required)*                                  | Your Groq API key                  |
| `TESSERACT_CMD`    | `C:/Program Files/Tesseract-OCR/tesseract.exe`| Full path to Tesseract binary      |
| `MAX_FILE_SIZE_MB` | `10`                                          | Maximum upload size in MB          |
| `ALLOWED_ORIGINS`  | `http://localhost:5173`                       | Comma-separated CORS allowed origins|

---

## Supported File Types

| Format | Extension       | Extraction method          |
|--------|-----------------|----------------------------|
| Images | `.png` `.jpg` `.jpeg` `.bmp` `.tiff` `.webp` `.gif` | Tesseract OCR |
| PDF    | `.pdf`          | PyMuPDF render → Tesseract OCR |
| Word   | `.docx` `.doc`  | python-docx direct text extraction |

---

## Pipeline Flow

```
User selects file
       │
       ▼
  Validate (size + type)
       │
       ▼
  Extract text
  ├── Image → preprocess (grayscale, contrast, sharpen) → Tesseract
  ├── PDF   → PyMuPDF render @ 300 DPI → Tesseract per page
  └── DOCX  → python-docx paragraph extraction
       │
       ▼
  Polish text  (groq/compound — fix OCR errors, restore markdown structure)
       │
       ▼
  Summarise    (groq/compound — bold overview + Key Points + Conclusion)
       │
       ▼
  Return { raw_text, polished_text, summary } to frontend
       │
       ▼
  Dashboard renders Summary / Polished / Raw tabs
       │
       ▼
  User asks questions → Chat endpoint → groq/compound → markdown reply
```
