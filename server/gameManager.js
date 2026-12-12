const crypto = require('crypto');
const { DEFAULT_QUIZZES } = require('./defaultQuizzes');

const QUESTION_DURATION_MS = 20000; // 20 seconds per question
const MAX_POINTS = 10; // Max 10 points per question based on speed
const MIN_CORRECT_POINTS = 1; // Minimum points for a correct answer
const GRACE_MS = 500; // Answering within first 0.5s awards full 10 points
const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours idle cleanup

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

class GameManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();

    // Periodic cleanup of abandoned rooms
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [code, room] of this.rooms.entries()) {
        if (now - room.lastActivityAt > ROOM_TTL_MS) {
          this.clearRoomTimer(room);
          this.rooms.delete(code);
        }
      }
    }, 5 * 60 * 1000);
  }

  generateRoomCode() {
    let code = '';
    do {
      code = '';
      for (let i = 0; i < 5; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
    } while (this.rooms.has(code));
    return code;
  }

  generateToken() {
    return crypto.randomBytes(12).toString('hex');
  }

  roundScore(value) {
    return Math.round(value * 10) / 10;
  }

  calculatePoints(elapsedMs, isCorrect) {
    if (!isCorrect) return 0;
    const clampedElapsed = Math.max(0, Math.min(QUESTION_DURATION_MS, elapsedMs));
    if (clampedElapsed <= GRACE_MS) {
      return MAX_POINTS;
    }
    const remainingRatio =
      (QUESTION_DURATION_MS - clampedElapsed) / (QUESTION_DURATION_MS - GRACE_MS);
    const rawPoints =
      MIN_CORRECT_POINTS + (MAX_POINTS - MIN_CORRECT_POINTS) * Math.max(0, remainingRatio);
    return Math.min(MAX_POINTS, Math.max(MIN_CORRECT_POINTS, this.roundScore(rawPoints)));
  }

  sanitizeQuestions(questions) {
    if (!Array.isArray(questions) || questions.length === 0) {
      return DEFAULT_QUIZZES[0].questions;
    }
    const cleaned = questions
      .filter((q) => q && typeof q.text === 'string' && q.text.trim().length > 0 && Array.isArray(q.options))
      .map((q, idx) => {
        const opts = q.options
          .slice(0, 4)
          .map((o) => String(o || '').trim())
          .filter(Boolean);
        while (opts.length < 2) {
          opts.push(`Вариант ${opts.length + 1}`);
        }
        const correctIndex =
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < opts.length
            ? q.correctIndex
            : 0;
        return {
          id: q.id || `custom-${idx + 1}`,
          text: q.text.trim().slice(0, 240),
          options: opts.map((o) => o.slice(0, 120)),
          correctIndex,
          funFact: typeof q.funFact === 'string' ? q.funFact.trim().slice(0, 280) : ''
        };
      });
    return cleaned.length > 0 ? cleaned : DEFAULT_QUIZZES[0].questions;
  }

  createRoom({ socket, quizTitle, quizId, customQuestions, hostName, hostAvatar, hostPlays }) {
    const code = this.generateRoomCode();
    const hostToken = this.generateToken();

    let questions = DEFAULT_QUIZZES[0].questions;
    let resolvedTitle = quizTitle || DEFAULT_QUIZZES[0].title;

    if (Array.isArray(customQuestions) && customQuestions.length > 0) {
      questions = this.sanitizeQuestions(customQuestions);
      resolvedTitle = (quizTitle && quizTitle.trim()) || 'Авторский квиз';
    } else if (quizId) {
      const preset = DEFAULT_QUIZZES.find((q) => q.id === quizId);
      if (preset) {
        questions = preset.questions;
        resolvedTitle = preset.title;
      }
    }

    const room = {
      code,
      quizTitle: resolvedTitle,
      questions,
      hostSocketId: socket.id,
      hostToken,
      hostPlays: Boolean(hostPlays),
      phase: 'LOBBY', // LOBBY | QUESTION | REVEAL | FINISHED
      currentQuestionIndex: -1,
      questionStartedAt: null,
      questionEndsAt: null,
      timer: null,
      earlyEndTimer: null,
      players: new Map(), // playerToken -> player object
      answers: new Map(), // playerToken -> { optionIndex, elapsedMs, isCorrect, points }
      lastActivityAt: Date.now()
    };

    if (room.hostPlays) {
      const cleanName = String(hostName || 'Ведущий').trim().slice(0, 20) || 'Ведущий';
      room.players.set(hostToken, {
        token: hostToken,
        id: hostToken.slice(0, 8),
        socketId: socket.id,
        name: cleanName,
        avatar: hostAvatar || '👑',
        score: 0,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        totalResponseMs: 0,
        answeredCount: 0,
        connected: true,
        isHost: true
      });
    }

    this.rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerToken = hostToken;
    socket.data.isHost = true;

    this.broadcastRoomState(room);
    return { code, token: hostToken };
  }

  joinRoom({ socket, code, name, avatar, token }) {
    const normalizedCode = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(normalizedCode);
    if (!room) {
      return { error: 'Комната не найдена. Проверьте код!' };
    }

    room.lastActivityAt = Date.now();

    // Check reconnection via token
    if (token && token === room.hostToken) {
      room.hostSocketId = socket.id;
      const hostPlayer = room.players.get(token);
      if (hostPlayer) {
        hostPlayer.socketId = socket.id;
        hostPlayer.connected = true;
      }
      socket.join(normalizedCode);
      socket.data.roomCode = normalizedCode;
      socket.data.playerToken = token;
      socket.data.isHost = true;
      this.broadcastRoomState(room);
      return { code: normalizedCode, token, isHost: true, reconnected: true };
    }

    if (token && room.players.has(token)) {
      const existing = room.players.get(token);
      existing.socketId = socket.id;
      existing.connected = true;
      socket.join(normalizedCode);
      socket.data.roomCode = normalizedCode;
      socket.data.playerToken = token;
      socket.data.isHost = Boolean(existing.isHost);
      this.broadcastRoomState(room);
      return { code: normalizedCode, token, isHost: Boolean(existing.isHost), reconnected: true };
    }

    const cleanName = String(name || '').trim().slice(0, 20);
    if (!cleanName) {
      return { error: 'Введите ваше имя!' };
    }

    if (room.phase === 'FINISHED') {
      return { error: 'Эта игра уже завершилась. Попросите ведущего начать новую!' };
    }

    // Prevent duplicate names in the same room; reclaim disconnected slot seamlessly
    const lowerName = cleanName.toLowerCase();
    for (const p of room.players.values()) {
      if (p.name.toLowerCase() === lowerName) {
        if (p.connected) {
          return { error: 'Игрок с таким именем уже в комнате. Выберите другое имя!' };
        }
        p.socketId = socket.id;
        p.connected = true;
        if (avatar) p.avatar = avatar;
        socket.join(normalizedCode);
        socket.data.roomCode = normalizedCode;
        socket.data.playerToken = p.token;
        socket.data.isHost = Boolean(p.isHost);
        this.broadcastRoomState(room);
        return { code: normalizedCode, token: p.token, isHost: Boolean(p.isHost), reconnected: true };
      }
    }

    const playerToken = this.generateToken();
    const player = {
      token: playerToken,
      id: playerToken.slice(0, 8),
      socketId: socket.id,
      name: cleanName,
      avatar: avatar || '🦊',
      score: 0,
      streak: 0,
      bestStreak: 0,
      correctCount: 0,
      totalResponseMs: 0,
      answeredCount: 0,
      connected: true,
      isHost: false
    };

    room.players.set(playerToken, player);
    socket.join(normalizedCode);
    socket.data.roomCode = normalizedCode;
    socket.data.playerToken = playerToken;
    socket.data.isHost = false;

    this.broadcastRoomState(room);
    return { code: normalizedCode, token: playerToken, isHost: false };
  }

  toggleHostPlays({ socket, hostPlays, hostName, hostAvatar }) {
    const room = this.getHostRoom(socket);
    if (!room || room.phase !== 'LOBBY') return { error: 'Можно менять только в лобби' };

    room.hostPlays = Boolean(hostPlays);
    room.lastActivityAt = Date.now();

    if (room.hostPlays) {
      const cleanName = String(hostName || 'Ведущий').trim().slice(0, 20) || 'Ведущий';
      room.players.set(room.hostToken, {
        token: room.hostToken,
        id: room.hostToken.slice(0, 8),
        socketId: socket.id,
        name: cleanName,
        avatar: hostAvatar || '👑',
        score: 0,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        totalResponseMs: 0,
        answeredCount: 0,
        connected: true,
        isHost: true
      });
    } else {
      room.players.delete(room.hostToken);
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  updateQuizInLobby({ socket, quizTitle, quizId, customQuestions }) {
    const room = this.getHostRoom(socket);
    if (!room || room.phase !== 'LOBBY') return { error: 'Можно менять только в лобби' };

    if (Array.isArray(customQuestions) && customQuestions.length > 0) {
      room.questions = this.sanitizeQuestions(customQuestions);
      room.quizTitle = (quizTitle && quizTitle.trim()) || 'Авторский квиз';
    } else if (quizId) {
      const preset = DEFAULT_QUIZZES.find((q) => q.id === quizId);
      if (preset) {
        room.questions = preset.questions;
        room.quizTitle = preset.title;
      }
    }

    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
    return { ok: true };
  }

  startGame({ socket }) {
    const room = this.getHostRoom(socket);
    if (!room) return { error: 'Только ведущий может запустить игру' };
    if (room.players.size === 0) {
      return { error: 'Нужен хотя бы один игрок, чтобы начать квиз!' };
    }

    room.lastActivityAt = Date.now();
    // Reset player stats
    for (const p of room.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.bestStreak = 0;
      p.correctCount = 0;
      p.totalResponseMs = 0;
      p.answeredCount = 0;
    }

    room.currentQuestionIndex = 0;
    this.startQuestion(room);
    return { ok: true };
  }

  startQuestion(room) {
    this.clearRoomTimer(room);
    room.phase = 'QUESTION';
    room.answers = new Map();
    room.questionStartedAt = Date.now();
    room.questionEndsAt = room.questionStartedAt + QUESTION_DURATION_MS;
    room.lastActivityAt = Date.now();

    this.broadcastRoomState(room);

    room.timer = setTimeout(() => {
      this.finishQuestion(room);
    }, QUESTION_DURATION_MS);
  }

  submitAnswer({ socket, optionIndex }) {
    const code = socket.data.roomCode;
    const token = socket.data.playerToken;
    const room = this.rooms.get(code);

    if (!room || room.phase !== 'QUESTION') {
      return { error: 'Сейчас нельзя ответить' };
    }

    const player = room.players.get(token);
    if (!player) {
      return { error: 'Вы в режиме зрителя/ведущего' };
    }

    if (room.answers.has(token)) {
      return { error: 'Ответ уже принят' };
    }

    const question = room.questions[room.currentQuestionIndex];
    if (!question || typeof optionIndex !== 'number' || optionIndex < 0 || optionIndex >= question.options.length) {
      return { error: 'Некорректный вариант ответа' };
    }

    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(QUESTION_DURATION_MS, now - room.questionStartedAt));
    const isCorrect = optionIndex === question.correctIndex;
    const points = this.calculatePoints(elapsedMs, isCorrect);

    room.answers.set(token, {
      optionIndex,
      elapsedMs,
      isCorrect,
      points
    });

    player.answeredCount += 1;
    player.totalResponseMs += elapsedMs;
    if (isCorrect) {
      player.score = this.roundScore(player.score + points);
      player.streak += 1;
      player.bestStreak = Math.max(player.bestStreak, player.streak);
      player.correctCount += 1;
    } else {
      player.streak = 0;
    }

    room.lastActivityAt = now;

    // Check if all connected players have answered
    const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
    const allAnswered =
      activePlayers.length > 0 && activePlayers.every((p) => room.answers.has(p.token));

    this.broadcastRoomState(room);

    if (allAnswered && !room.earlyEndTimer) {
      room.earlyEndTimer = setTimeout(() => {
        if (room.phase === 'QUESTION') {
          this.finishQuestion(room);
        }
      }, 650);
    }

    return { ok: true, accepted: true };
  }

  forceFinishQuestion({ socket }) {
    const room = this.getHostRoom(socket);
    if (!room || room.phase !== 'QUESTION') return { error: 'Нет активного вопроса' };
    this.finishQuestion(room);
    return { ok: true };
  }

  finishQuestion(room) {
    if (room.phase !== 'QUESTION') return;
    this.clearRoomTimer(room);

    // Reset streak for players who did not answer in time
    for (const player of room.players.values()) {
      if (!room.answers.has(player.token)) {
        player.streak = 0;
      }
    }

    room.phase = 'REVEAL';
    room.lastActivityAt = Date.now();
    this.broadcastRoomState(room);
  }

  nextStep({ socket }) {
    const room = this.getHostRoom(socket);
    if (!room) return { error: 'Только ведущий может продолжить' };

    if (room.phase === 'QUESTION') {
      this.finishQuestion(room);
      return { ok: true };
    }

    if (room.phase !== 'REVEAL') {
      return { error: 'Сейчас нельзя перейти дальше' };
    }

    room.lastActivityAt = Date.now();
    if (room.currentQuestionIndex + 1 < room.questions.length) {
      room.currentQuestionIndex += 1;
      this.startQuestion(room);
    } else {
      this.clearRoomTimer(room);
      room.phase = 'FINISHED';
      this.broadcastRoomState(room);
    }
    return { ok: true };
  }

  playAgain({ socket }) {
    const room = this.getHostRoom(socket);
    if (!room) return { error: 'Только ведущий может начать заново' };

    this.clearRoomTimer(room);
    room.phase = 'LOBBY';
    room.currentQuestionIndex = -1;
    room.answers = new Map();
    room.questionStartedAt = null;
    room.questionEndsAt = null;
    room.lastActivityAt = Date.now();

    for (const p of room.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.bestStreak = 0;
      p.correctCount = 0;
      p.totalResponseMs = 0;
      p.answeredCount = 0;
    }

    this.broadcastRoomState(room);
    return { ok: true };
  }

  handleDisconnect(socket) {
    const code = socket.data.roomCode;
    const token = socket.data.playerToken;
    if (!code) return;

    const room = this.rooms.get(code);
    if (!room) return;

    const player = room.players.get(token);
    if (player && player.socketId === socket.id) {
      player.connected = false;
      this.broadcastRoomState(room);

      // If in question phase, check if all remaining connected players answered
      if (room.phase === 'QUESTION') {
        const activePlayers = Array.from(room.players.values()).filter((p) => p.connected);
        if (activePlayers.length > 0 && activePlayers.every((p) => room.answers.has(p.token))) {
          if (!room.earlyEndTimer) {
            room.earlyEndTimer = setTimeout(() => {
              if (room.phase === 'QUESTION') this.finishQuestion(room);
            }, 650);
          }
        }
      }
    }
  }

  getHostRoom(socket) {
    const code = socket.data.roomCode;
    const token = socket.data.playerToken;
    const room = this.rooms.get(code);
    if (!room || room.hostToken !== token) return null;
    return room;
  }

  clearRoomTimer(room) {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
    if (room.earlyEndTimer) {
      clearTimeout(room.earlyEndTimer);
      room.earlyEndTimer = null;
    }
  }

  getSortedLeaderboard(room) {
    return Array.from(room.players.values())
      .map((p) => {
        const lastAnswer = room.answers.get(p.token);
        return {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          score: p.score,
          streak: p.streak,
          bestStreak: p.bestStreak,
          correctCount: p.correctCount,
          connected: p.connected,
          isHost: p.isHost,
          avgResponseSec:
            p.answeredCount > 0 ? Number((p.totalResponseMs / p.answeredCount / 1000).toFixed(2)) : null,
          lastAnswer: lastAnswer
            ? {
                optionIndex: lastAnswer.optionIndex,
                isCorrect: lastAnswer.isCorrect,
                points: lastAnswer.points,
                elapsedSec: Number((lastAnswer.elapsedMs / 1000).toFixed(2))
              }
            : null
        };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
        return (a.avgResponseSec ?? 999) - (b.avgResponseSec ?? 999);
      });
  }

  buildStateForSocket(room, token) {
    const leaderboard = this.getSortedLeaderboard(room);
    const question =
      room.currentQuestionIndex >= 0 ? room.questions[room.currentQuestionIndex] : null;
    const isHost = token === room.hostToken;
    const me = room.players.get(token) || null;
    const myAnswer = room.answers.get(token) || null;

    let optionCounts = null;
    if (question && (room.phase === 'REVEAL' || room.phase === 'FINISHED')) {
      optionCounts = question.options.map(() => 0);
      for (const ans of room.answers.values()) {
        if (ans.optionIndex >= 0 && ans.optionIndex < optionCounts.length) {
          optionCounts[ans.optionIndex] += 1;
        }
      }
    }

    let winnerIds = [];
    if (room.phase === 'FINISHED' && leaderboard.length > 0) {
      const topScore = leaderboard[0].score;
      winnerIds = leaderboard
        .filter((p) => p.score === topScore)
        .map((p) => p.id);
    }

    const activePlayersCount = Array.from(room.players.values()).filter((p) => p.connected).length;

    return {
      serverTime: Date.now(),
      code: room.code,
      quizTitle: room.quizTitle,
      totalQuestions: room.questions.length,
      questionDurationMs: QUESTION_DURATION_MS,
      maxPoints: MAX_POINTS,
      phase: room.phase,
      hostPlays: room.hostPlays,
      isHost,
      me: me
        ? {
            id: me.id,
            name: me.name,
            avatar: me.avatar,
            score: me.score,
            streak: me.streak
          }
        : null,
      myAnswer: myAnswer
        ? {
            optionIndex: myAnswer.optionIndex,
            isCorrect: room.phase === 'QUESTION' ? null : myAnswer.isCorrect,
            points: room.phase === 'QUESTION' ? null : myAnswer.points,
            elapsedSec: Number((myAnswer.elapsedMs / 1000).toFixed(2))
          }
        : null,
      answeredCount: room.answers.size,
      activePlayersCount,
      currentQuestionIndex: room.currentQuestionIndex,
      questionStartedAt: room.questionStartedAt,
      questionEndsAt: room.questionEndsAt,
      question: question
        ? {
            id: question.id,
            text: question.text,
            options: question.options,
            correctIndex: room.phase === 'QUESTION' ? null : question.correctIndex,
            funFact: room.phase === 'QUESTION' ? '' : question.funFact
          }
        : null,
      optionCounts,
      leaderboard,
      winnerIds
    };
  }

  broadcastRoomState(room) {
    const socketsInRoom = this.io.sockets.adapter.rooms.get(room.code);
    if (!socketsInRoom) return;

    for (const socketId of socketsInRoom) {
      const clientSocket = this.io.sockets.sockets.get(socketId);
      if (!clientSocket) continue;
      const state = this.buildStateForSocket(room, clientSocket.data.playerToken);
      clientSocket.emit('room:state', state);
    }
  }
}

module.exports = { GameManager, QUESTION_DURATION_MS, MAX_POINTS };
