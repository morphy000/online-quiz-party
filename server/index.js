const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const { DEFAULT_QUIZZES } = require('./defaultQuizzes');
const { GameManager } = require('./gameManager');

const PORT = process.env.PORT || 3001;
const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// REST API
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: Date.now() });
});

app.get('/api/quizzes', (_req, res) => {
  res.json({ quizzes: DEFAULT_QUIZZES });
});

// Serve built React frontend if available
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const gameManager = new GameManager(io);

io.on('connection', (socket) => {
  socket.on('room:create', (payload, cb) => {
    const result = gameManager.createRoom({ socket, ...(payload || {}) });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('room:join', (payload, cb) => {
    const result = gameManager.joinRoom({ socket, ...(payload || {}) });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('room:toggleHostPlays', (payload, cb) => {
    const result = gameManager.toggleHostPlays({ socket, ...(payload || {}) });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('room:updateQuiz', (payload, cb) => {
    const result = gameManager.updateQuizInLobby({ socket, ...(payload || {}) });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('game:start', (_payload, cb) => {
    const result = gameManager.startGame({ socket });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('game:answer', (payload, cb) => {
    const result = gameManager.submitAnswer({ socket, ...(payload || {}) });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('game:finishQuestion', (_payload, cb) => {
    const result = gameManager.forceFinishQuestion({ socket });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('game:next', (_payload, cb) => {
    const result = gameManager.nextStep({ socket });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('game:playAgain', (_payload, cb) => {
    const result = gameManager.playAgain({ socket });
    if (typeof cb === 'function') cb(result);
  });

  socket.on('disconnect', () => {
    gameManager.handleDisconnect(socket);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`QuizParty server listening on http://localhost:${PORT}`);
});
