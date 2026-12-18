const express = require('express');
const http = require('http');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 5000;
const HOST = '0.0.0.0';
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'notes.json');
const FRONTEND_DIST = path.join(__dirname, '..', 'frontend', 'dist');
const FRONTEND_INDEX = path.join(FRONTEND_DIST, 'index.html');

const ALLOWED_COLOURS = [
  '#FEF3C7', // Butter Yellow
  '#DBEAFE', // Sky Blue
  '#FCE7F3', // Blossom Pink
  '#D1FAE5', // Mint Green
  '#EDE9FE', // Lavender
  '#FFEDD5', // Peach
  '#FFFFFF', // Crisp White
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidId(id) {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

function normalizeTags(tags) {
  if (tags === undefined) return [];
  if (typeof tags === 'string') {
    return Array.from(
      new Set(
        tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      )
    );
  }
  if (!Array.isArray(tags)) {
    return null;
  }
  const cleaned = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') return null;
    const trimmed = tag.trim();
    if (trimmed && !cleaned.includes(trimmed)) {
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

function isValidColour(colour) {
  if (typeof colour !== 'string') return false;
  const trimmed = colour.trim();
  return (
    ALLOWED_COLOURS.includes(trimmed.toUpperCase()) ||
    ALLOWED_COLOURS.includes(trimmed) ||
    /^#[0-9a-f]{6}$/i.test(trimmed)
  );
}

function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const now = Date.now();
    const starterNotes = [
      {
        id: crypto.randomUUID(),
        title: 'Welcome to NoteNest',
        content:
          '# Smart, Synced Notes\n\nWrite in **Markdown**, organize with **tags**, and pin your most important ideas.\n\n- Real-time sync across tabs via Socket.IO\n- Safe Markdown preview (XSS protected)\n- One-click **PDF** & **Markdown** export',
        tags: ['welcome', 'guide'],
        colour: '#DBEAFE',
        pinned: true,
        createdAt: new Date(now).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        title: 'Groceries',
        content: '# Groceries\n- Milk\n- Bread\n- Eggs\n- Fresh Berries\n- Coffee Beans',
        tags: ['personal', 'shopping'],
        colour: '#FEF3C7',
        pinned: false,
        createdAt: new Date(now - 60000).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        title: 'Sprint Planning Checklist',
        content:
          '## Q4 Release Goals\n1. Finalize REST API validation\n2. Verify multi-tab Socket.IO sync\n3. Run security check on Markdown renderer\n\n> Ship clean, tested code.',
        tags: ['work', 'dev'],
        colour: '#D1FAE5',
        pinned: false,
        createdAt: new Date(now - 120000).toISOString(),
      },
    ];
    fs.writeFileSync(DATA_FILE, JSON.stringify(starterNotes, null, 2), 'utf8');
  }
}

function readNotes() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Failed to read notes file:', err);
    return [];
  }
}

function writeNotes(notes) {
  ensureDataFile();
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(notes, null, 2), 'utf8');
  fs.renameSync(tempFile, DATA_FILE);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Handle malformed JSON payloads gracefully
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload in request body.' });
  }
  return next(err);
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// GET /notes - Retrieve all notes (pinned first, newest first)
app.get('/notes', (req, res) => {
  const notes = sortNotes(readNotes());
  res.status(200).json(notes);
});

// POST /notes - Create a new note
app.post('/notes', (req, res) => {
  const { title, content, tags, colour, pinned } = req.body || {};

  if (typeof title !== 'string' || title.trim().length === 0) {
    return res
      .status(400)
      .json({ error: 'Note title is required and cannot be empty.' });
  }

  if (content !== undefined && typeof content !== 'string') {
    return res.status(400).json({ error: 'Note content must be a string.' });
  }

  const normalizedTags = normalizeTags(tags);
  if (normalizedTags === null) {
    return res
      .status(400)
      .json({ error: 'Tags must be an array of strings or a comma-separated string.' });
  }

  const noteColour =
    colour !== undefined ? String(colour).trim().toUpperCase() : '#FEF3C7';
  if (!isValidColour(noteColour)) {
    return res.status(400).json({ error: 'Invalid colour value provided.' });
  }

  if (pinned !== undefined && typeof pinned !== 'boolean') {
    return res.status(400).json({ error: 'Pinned must be a boolean value.' });
  }

  const newNote = {
    id: crypto.randomUUID(),
    title: title.trim(),
    content: content !== undefined ? content : '',
    tags: normalizedTags,
    colour: noteColour,
    pinned: pinned !== undefined ? pinned : false,
    createdAt: new Date().toISOString(),
  };

  const notes = readNotes();
  notes.push(newNote);
  writeNotes(notes);

  io.emit('note:created', newNote);
  return res.status(201).json(newNote);
});

// PUT /notes/:id - Update an existing note
app.put('/notes/:id', (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!isValidId(id)) {
    return res.status(400).json({ error: 'Invalid note ID format.' });
  }

  const notes = readNotes();
  const index = notes.findIndex((n) => n.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Note not found.' });
  }

  const { title, content, tags, colour, pinned } = req.body || {};
  const existing = notes[index];

  let nextTitle = existing.title;
  if (title !== undefined) {
    if (typeof title !== 'string' || title.trim().length === 0) {
      return res
        .status(400)
        .json({ error: 'Note title is required and cannot be empty.' });
    }
    nextTitle = title.trim();
  }

  let nextContent = existing.content;
  if (content !== undefined) {
    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'Note content must be a string.' });
    }
    nextContent = content;
  }

  let nextTags = existing.tags;
  if (tags !== undefined) {
    const normalizedTags = normalizeTags(tags);
    if (normalizedTags === null) {
      return res
        .status(400)
        .json({ error: 'Tags must be an array of strings or a comma-separated string.' });
    }
    nextTags = normalizedTags;
  }

  let nextColour = existing.colour;
  if (colour !== undefined) {
    const trimmedColour = String(colour).trim().toUpperCase();
    if (!isValidColour(trimmedColour)) {
      return res.status(400).json({ error: 'Invalid colour value provided.' });
    }
    nextColour = trimmedColour;
  }

  let nextPinned = existing.pinned;
  if (pinned !== undefined) {
    if (typeof pinned !== 'boolean') {
      return res.status(400).json({ error: 'Pinned must be a boolean value.' });
    }
    nextPinned = pinned;
  }

  const updatedNote = {
    ...existing,
    title: nextTitle,
    content: nextContent,
    tags: nextTags,
    colour: nextColour,
    pinned: nextPinned,
  };

  notes[index] = updatedNote;
  writeNotes(notes);

  io.emit('note:updated', updatedNote);
  return res.status(200).json(updatedNote);
});

// DELETE /notes/:id - Delete a note safely
app.delete('/notes/:id', (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  if (!isValidId(id)) {
    return res.status(400).json({ error: 'Invalid note ID format.' });
  }

  const notes = readNotes();
  const index = notes.findIndex((n) => n.id === id);
  if (index === -1) {
    return res
      .status(404)
      .json({ error: 'Note not found. It may have already been deleted.' });
  }

  const [deletedNote] = notes.splice(index, 1);
  writeNotes(notes);

  io.emit('note:deleted', { id: deletedNote.id });
  return res.status(200).json({
    message: 'Note deleted successfully.',
    id: deletedNote.id,
  });
});

function isReservedPath(reqPath) {
  return (
    reqPath === '/notes' ||
    reqPath.startsWith('/notes/') ||
    reqPath === '/health' ||
    reqPath.startsWith('/health/') ||
    reqPath === '/socket.io' ||
    reqPath.startsWith('/socket.io/')
  );
}

// Serve production React build when frontend/dist exists
if (fs.existsSync(FRONTEND_INDEX)) {
  app.use(express.static(FRONTEND_DIST));

  // SPA fallback for client-side routes (never intercepts API or Socket.IO paths)
  app.get('*', (req, res, next) => {
    if (isReservedPath(req.path)) {
      return next();
    }
    return res.sendFile(FRONTEND_INDEX);
  });
}

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found.` });
});

// Global error handler for unexpected server errors
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  if (res.headersSent) {
    return next(err);
  }
  return res.status(500).json({ error: 'Internal server error.' });
});

io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

ensureDataFile();

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`NoteNest server running on http://${HOST}:${PORT}`);
  });
}

module.exports = { app, server, io };
