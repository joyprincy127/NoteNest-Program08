# NoteNest — AI-Assisted Note Taking App

**Program 08 | Full-Stack Real-Time Markdown Workspace**

## Project Objective

To design, build, and test a full-stack, real-time note-taking web application (**NoteNest**) that supports complete CRUD operations, pastel colour customization, pinning, searching, tag-based filtering, safe XSS-protected Markdown preview, persistent file storage, PDF/Markdown export, and instant multi-tab synchronization via WebSockets (Socket.IO).

## Introduction

NoteNest is a modern productivity tool inspired by clean card-based workspaces. Notes are stored persistently on the backend server in a JSON file using atomic writes so data survives server restarts. Every create, edit, pin toggle, and delete operation is broadcast immediately to all connected browser tabs using Socket.IO—eliminating the need for manual refreshes.

## Technologies Used

### Backend
- **Node.js** & **Express.js** (`^4.21.2`) — REST API server & validation
- **Socket.IO** (`^4.8.1`) — Real-time bidirectional event broadcasting
- **CORS** (`^2.8.5`) — Cross-origin resource sharing
- **File System (`fs`) & `crypto`** — Persistent atomic JSON storage and UUID generation

### Frontend
- **React 18** (`^18.3.1`) & **Vite 6** (`^6.0.5`) — Fast UI rendering and dev/build tooling
- **Socket.IO Client** (`^4.8.1`) — Real-time client synchronization
- **react-markdown** (`^9.0.1`) & **remark-gfm** (`^4.0.0`) — Safe Markdown rendering with GitHub Flavored Markdown (GFM) support and XSS protection
- **jsPDF** (`^2.5.2`) — Client-side PDF generation for individual notes
- **DOMPurify** (`^3.2.4`) — Sanitization library dependency
- **lucide-react** (`^0.468.0`) — Clean SVG icon system

## Features

- **Full CRUD Operations:** Create, view, edit, and delete notes with confirmation dialog.
- **Persistent Local Storage:** Notes are saved to `backend/data/notes.json` using atomic temp-file writes and survive local server restarts (starter notes are auto-created on first launch). *Note: On Render's free tier, this filesystem is temporary—see the Render deployment section below.*
- **Real-Time Synchronization:** Live Socket.IO updates across multiple browser tabs for creating, editing, pinning, and deleting notes—plus an online/offline status pill and automatic handling if a note being edited is deleted in another tab.
- **Input Validation & Error Handling:** Empty title validation, UUID format checking, tag normalization, colour validation, malformed JSON handling, and proper HTTP status codes (`200`, `201`, `400`, `404`, `500`).
- **Pastel Note Colours:** Choose from 7 curated pastel colours (Butter, Sky, Blossom, Mint, Lavender, Peach, White).
- **Pinning:** Pin important notes so they always appear first in a dedicated **Pinned** section.
- **Search & Tag Filtering:** Live search across titles, contents, and tags, plus dynamic tag filter chips with note counts and quick-add tag suggestions inside the modal.
- **Safe Markdown Editor & Preview:** Switch between **Edit** mode (with formatting helper buttons for heading, bold, italic, bullet list, and inline code) and **Preview** mode. Raw HTML is escaped by `react-markdown`, and dangerous URL schemes (`javascript:`, `vbscript:`, `data:`, protocol-relative `//`) are stripped by `safeUrlTransform`.
- **Export Functionality:**
  - Export any individual note as a formatted **PDF** file (`.pdf`).
  - Export all notes into a single downloadable **Markdown** file (`.md`).
- **Responsive Dashboard:** Modern glassmorphic sticky header, responsive CSS Grid layout, skeleton loading states, empty states, smooth hover animations, and toast notifications.

## Project Folder Structure

```text
program_8/
├── .gitignore
├── README.md
├── backend/
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js            # Express REST API, Socket.IO server & JSON persistence
│   ├── test.js              # Automated REST API test suite
│   └── data/
│       └── notes.json       # Auto-created persistent note storage
└── frontend/
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js       # Vite config & proxy (/notes, /health, /socket.io)
    └── src/
        ├── main.jsx
        ├── index.css        # Design tokens & global typography
        ├── App.css          # Layout, cards, modal, Markdown & responsive styles
        ├── App.jsx          # Main dashboard, API calls & Socket.IO listeners
        ├── components/
        │   ├── Header.jsx          # Brand, Live Sync badge, search, export & new note
        │   ├── TagFilter.jsx       # Tag filter chips & note statistics
        │   ├── NoteCard.jsx        # Pastel note card with quick actions
        │   ├── NoteModal.jsx       # Add/Edit popup modal with editor & tag picker
        │   └── MarkdownPreview.jsx # Safe XSS-protected Markdown renderer
        └── utils/
            └── exportUtils.js      # Individual PDF & bulk Markdown (.md) export
```

## Installation Instructions

### Prerequisites
- **Node.js** v18+ (tested with v24.11.0)
- **npm** v9+

### Install Dependencies

```bash
# 1. Install backend dependencies
cd backend
npm install

# 2. Install frontend dependencies
cd ../frontend
npm install
```

## Commands to Run the Application

Open **two terminals** from the `program_8` folder.

### Terminal 1 — Start the Backend Server
```bash
cd backend
npm start
```
Backend runs at: `http://localhost:5000`  
*(Optional dev mode with auto-reload: `npm run dev`)*

### Terminal 2 — Start the Frontend Dev Server
```bash
cd frontend
npm run dev
```
Open the app in your browser at: `http://localhost:5173`

### Production Frontend Build
```bash
cd frontend
npm run build
```
Preview the production build with `npm run preview`, or serve it directly from Express by starting the backend after building:
```bash
cd backend
npm start
```
Then open `http://localhost:5000` (Express serves `frontend/dist` and handles `/notes`, `/health`, and Socket.IO on the same origin).

## Deploying on Render (Single Web Service)

NoteNest is configured to deploy the React frontend and Express + Socket.IO backend together as **one Render Web Service**.

### 1. Push Project to GitHub
Make sure your repository includes `backend/`, `frontend/`, `README.md`, and `.gitignore` (do **not** commit `node_modules/` or `frontend/dist/`).

### 2. Create a Web Service on Render
1. In the Render Dashboard, click **New +** → **Web Service** and connect your GitHub repository.
2. Leave **Root Directory** empty (repository root).
3. Configure these settings:
   - **Runtime:** `Node`
   - **Build Command:**
     ```bash
     npm install --prefix backend && npm install --prefix frontend && npm run build --prefix frontend
     ```
   - **Start Command:**
     ```bash
     npm start --prefix backend
     ```
   - **Health Check Path:** `/health`
4. Do **not** set `VITE_API_URL` so the frontend uses same-origin paths for REST requests (`/notes`) and Socket.IO. Render automatically provides `PORT`, and `backend/server.js` binds to `0.0.0.0` on `process.env.PORT || 5000`.
5. Click **Create Web Service**. Once deployed, open your generated `https://<your-service>.onrender.com` URL.

### Important Limitation: Ephemeral Storage on Render Free Tier
> **Warning:** NoteNest currently stores notes in a local JSON file (`backend/data/notes.json`). On Render's free tier, the filesystem is **temporary (ephemeral)**—any notes created, edited, or deleted can be lost whenever the service restarts, sleeps/spins down, or redeploys (and starter notes will be regenerated).
>
> For **permanent production persistence**, replace JSON file storage with an external database (such as PostgreSQL or MongoDB) or attach a Render Persistent Disk on a paid plan.

### Local Development Note
Local development still uses the Vite proxy in `frontend/vite.config.js` (`/notes`, `/health`, and `/socket.io` proxied from `http://localhost:5173` to `http://localhost:5000`).

## API Endpoints

| Method | Endpoint | Description | Success Status | Error Statuses |
| ------ | -------- | ----------- | -------------- | -------------- |
| `GET` | `/health` | Health check endpoint | `200 OK` | — |
| `GET` | `/notes` | Get all notes (pinned first, newest first) | `200 OK` | `500` |
| `POST` | `/notes` | Create a new note | `201 Created` | `400`, `500` |
| `PUT` | `/notes/:id` | Update an existing note (partial or full) | `200 OK` | `400`, `404`, `500` |
| `DELETE` | `/notes/:id` | Delete a note by UUID | `200 OK` | `400`, `404`, `500` |

### Request Body Schema (`POST /notes` / `PUT /notes/:id`)
```json
{
  "title": "Project Ideas",
  "content": "# Next Sprint\n- **Real-time sync**\n- Export to PDF",
  "tags": ["work", "ideas"],
  "colour": "#DBEAFE",
  "pinned": true
}
```

### Socket.IO Events
- `note:created` — Emitted with the newly created note object.
- `note:updated` — Emitted with the updated note object.
- `note:deleted` — Emitted with `{ id }` of the deleted note.

## Testing Instructions

### 1. Run Automated Backend REST API Tests
```bash
cd backend
npm test
```
Verifies `GET /notes`, empty title validation (`400`), `POST /notes` (`201`), `PUT /notes/:id` (`200`), invalid UUID handling (`400`), missing note ID (`404`), `DELETE /notes/:id` (`200`), duplicate delete safety (`404`), and invalid delete ID (`400`).

### 2. Build Frontend
```bash
cd frontend
npm run build
```

### 3. Manual / End-to-End Verification Checklist
1. Open `http://localhost:5173` in **two browser tabs**. Confirm both show **Live Sync**.
2. Create a note in Tab 1 → verify it appears immediately in Tab 2 without refreshing.
3. Edit the note's title, content, tags, colour, or pin status in Tab 2 → verify Tab 1 updates immediately and pinned notes appear at the top.
4. Test **Search** and **Tag Filter** chips.
5. In the modal, switch to **Preview** mode with headings (`#`), bold (`**text**`), italic (`*text*`), bullet lists (`- item`), and unsafe HTML like `<script>alert('xss')</script>` or `[x](javascript:alert(1))` → confirm HTML renders harmlessly as plain text and unsafe links are stripped.
6. Click the **PDF** icon on a note card (or inside the modal) to verify PDF download.
7. Click **Export All (.md)** in the header to verify `.md` file download containing all note titles and contents.
8. Delete a note in Tab 1 → verify it disappears immediately in Tab 2.
9. Restart the backend server (`Ctrl+C`, then `npm start`) and refresh the browser → confirm saved notes persist.
