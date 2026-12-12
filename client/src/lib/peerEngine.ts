import Peer, { DataConnection } from 'peerjs';
import { DEFAULT_QUIZZES } from '../data/defaultQuizzes';
import { PlayerRow, QuizQuestion, RoomPhase, RoomState } from '../types';

export const QUESTION_DURATION_MS = 20000;
export const MAX_POINTS = 10;
export const MIN_CORRECT_POINTS = 1;
export const GRACE_MS = 500;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'quizparty-v1-';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

interface InternalPlayer {
  token: string;
  id: string;
  name: string;
  avatar: string;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  totalResponseMs: number;
  answeredCount: number;
  connected: boolean;
  isHost: boolean;
}

interface InternalAnswer {
  optionIndex: number;
  elapsedMs: number;
  isCorrect: boolean;
  points: number;
}

interface InternalRoom {
  code: string;
  quizTitle: string;
  questions: QuizQuestion[];
  hostToken: string;
  hostPlays: boolean;
  phase: RoomPhase;
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  timer: number | null;
  earlyEndTimer: number | null;
  players: Map<string, InternalPlayer>;
  answers: Map<string, InternalAnswer>;
}

type StateListener = (state: RoomState) => void;
type ConnectionStatusListener = (status: 'connected' | 'reconnecting' | 'disconnected') => void;

function randomCode(): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

function randomToken(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function roundScore(val: number): number {
  return Math.round(val * 10) / 10;
}

export function calculatePoints(elapsedMs: number, isCorrect: boolean): number {
  if (!isCorrect) return 0;
  const clamped = Math.max(0, Math.min(QUESTION_DURATION_MS, elapsedMs));
  if (clamped <= GRACE_MS) return MAX_POINTS;
  const ratio = (QUESTION_DURATION_MS - clamped) / (QUESTION_DURATION_MS - GRACE_MS);
  const raw = MIN_CORRECT_POINTS + (MAX_POINTS - MIN_CORRECT_POINTS) * Math.max(0, ratio);
  return Math.min(MAX_POINTS, Math.max(MIN_CORRECT_POINTS, roundScore(raw)));
}

export function sanitizeQuestions(questions?: QuizQuestion[]): QuizQuestion[] {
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

/**
 * Serverless WebRTC multiplayer engine (PeerJS) with auto-reconnect for both
 * Host signaling and Guest DataChannels — built to survive real live-event conditions
 * (mobile screen locks, brief Wi-Fi drops, accidental refreshes).
 */
export class PeerMultiplayerEngine {
  private peer: Peer | null = null;
  private hostRoom: InternalRoom | null = null;
  private hostConnections = new Map<DataConnection, string>();
  private clientConn: DataConnection | null = null;
  private clientToken: string | null = null;
  private clientRoomCode: string | null = null;
  private pendingRequests = new Map<string, (res: Record<string, unknown>) => void>();
  private stateListeners = new Set<StateListener>();
  private statusListeners = new Set<ConnectionStatusListener>();
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private intentionalDestroy = false;

  onState(cb: StateListener): () => void {
    this.stateListeners.add(cb);
    return () => this.stateListeners.delete(cb);
  }

  onConnectionStatus(cb: ConnectionStatusListener): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  private emitStatus(status: 'connected' | 'reconnecting' | 'disconnected') {
    this.statusListeners.forEach((fn) => fn(status));
  }

  private emitLocalState(state: RoomState) {
    this.stateListeners.forEach((fn) => fn(state));
  }

  getHostQuestions(): QuizQuestion[] | null {
    return this.hostRoom ? this.hostRoom.questions : null;
  }

  destroy() {
    this.intentionalDestroy = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.hostRoom) {
      this.clearRoomTimers(this.hostRoom);
      this.hostRoom = null;
    }
    for (const conn of this.hostConnections.keys()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.hostConnections.clear();
    if (this.clientConn) {
      try {
        this.clientConn.close();
      } catch {
        // ignore
      }
      this.clientConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.pendingRequests.clear();
    this.clientRoomCode = null;
    this.clientToken = null;
    this.reconnectAttempts = 0;
  }

  private clearRoomTimers(room: InternalRoom) {
    if (room.timer) {
      window.clearTimeout(room.timer);
      room.timer = null;
    }
    if (room.earlyEndTimer) {
      window.clearTimeout(room.earlyEndTimer);
      room.earlyEndTimer = null;
    }
  }

  private getSortedLeaderboard(room: InternalRoom): PlayerRow[] {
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

  private buildStateForToken(room: InternalRoom, token: string): RoomState {
    const leaderboard = this.getSortedLeaderboard(room);
    const question =
      room.currentQuestionIndex >= 0 ? room.questions[room.currentQuestionIndex] : null;
    const isHost = token === room.hostToken;
    const me = room.players.get(token) || null;
    const myAnswer = room.answers.get(token) || null;

    let optionCounts: number[] | null = null;
    if (question && (room.phase === 'REVEAL' || room.phase === 'FINISHED')) {
      optionCounts = question.options.map(() => 0);
      for (const ans of room.answers.values()) {
        if (ans.optionIndex >= 0 && ans.optionIndex < optionCounts.length) {
          optionCounts[ans.optionIndex] += 1;
        }
      }
    }

    let winnerIds: string[] = [];
    if (room.phase === 'FINISHED' && leaderboard.length > 0) {
      const topScore = leaderboard[0].score;
      winnerIds = leaderboard.filter((p) => p.score === topScore).map((p) => p.id);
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
            funFact: room.phase === 'QUESTION' ? '' : question.funFact || ''
          }
        : null,
      optionCounts,
      leaderboard,
      winnerIds
    };
  }

  private broadcastHostState() {
    const room = this.hostRoom;
    if (!room) return;

    this.emitLocalState(this.buildStateForToken(room, room.hostToken));

    for (const [conn, token] of this.hostConnections.entries()) {
      if (conn.open && token) {
        try {
          conn.send({
            type: 'state',
            state: this.buildStateForToken(room, token)
          });
        } catch {
          // ignore
        }
      }
    }
  }

  async createRoom(
    payload: {
      quizId?: string;
      quizTitle?: string;
      customQuestions?: QuizQuestion[];
      hostName?: string;
      hostAvatar?: string;
      hostPlays?: boolean;
    },
    attempt = 0
  ): Promise<{ code?: string; token?: string; error?: string }> {
    this.destroy();
    this.intentionalDestroy = false;

    let questions = DEFAULT_QUIZZES[0].questions;
    let resolvedTitle = payload.quizTitle || DEFAULT_QUIZZES[0].title;
    if (Array.isArray(payload.customQuestions) && payload.customQuestions.length > 0) {
      questions = sanitizeQuestions(payload.customQuestions);
      resolvedTitle = (payload.quizTitle && payload.quizTitle.trim()) || 'Авторский квиз';
    } else if (payload.quizId) {
      const preset = DEFAULT_QUIZZES.find((q) => q.id === payload.quizId);
      if (preset) {
        questions = preset.questions;
        resolvedTitle = preset.title;
      }
    }

    const code = randomCode();
    const hostToken = randomToken();

    return new Promise((resolve) => {
      let settled = false;
      const peer = new Peer(`${PEER_PREFIX}${code}`, {
        debug: 0,
        config: { iceServers: ICE_SERVERS }
      });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.destroy();
          resolve({ error: 'Не удалось подключиться к сети для создания комнаты. Попробуйте ещё раз.' });
        }
      }, 12000);

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);

        const room: InternalRoom = {
          code,
          quizTitle: resolvedTitle,
          questions,
          hostToken,
          hostPlays: Boolean(payload.hostPlays),
          phase: 'LOBBY',
          currentQuestionIndex: -1,
          questionStartedAt: null,
          questionEndsAt: null,
          timer: null,
          earlyEndTimer: null,
          players: new Map(),
          answers: new Map()
        };

        if (room.hostPlays) {
          const cleanName = String(payload.hostName || 'Ведущий').trim().slice(0, 20) || 'Ведущий';
          room.players.set(hostToken, {
            token: hostToken,
            id: hostToken.slice(0, 8),
            name: cleanName,
            avatar: payload.hostAvatar || '👑',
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

        this.hostRoom = room;
        this.emitStatus('connected');
        this.bindHostPeerEvents(peer);
        this.broadcastHostState();
        resolve({ code, token: hostToken });
      });

      peer.on('error', (err) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          this.destroy();
          // Retry automatically if random code happened to collide
          if (err.type === 'unavailable-id' && attempt < 3) {
            void this.createRoom(payload, attempt + 1).then(resolve);
            return;
          }
          resolve({ error: `Ошибка сети (${err.type || 'peer'}). Попробуйте ещё раз.` });
        }
      });
    });
  }

  private bindHostPeerEvents(peer: Peer) {
    // Keep Host signaling socket alive so late-joining friends can ALWAYS connect
    peer.on('disconnected', () => {
      if (!this.intentionalDestroy && this.hostRoom && !peer.destroyed) {
        this.emitStatus('reconnecting');
        window.setTimeout(() => {
          if (!this.intentionalDestroy && this.peer === peer && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // ignore
            }
          }
        }, 1200);
      }
    });

    peer.on('open', () => {
      this.emitStatus('connected');
    });

    peer.on('connection', (conn) => {
      this.hostConnections.set(conn, '');

      conn.on('data', (raw) => {
        const msg = raw as {
          type?: string;
          reqId?: string;
          event?: string;
          payload?: Record<string, unknown>;
        };
        if (!msg || msg.type !== 'req') return;

        let result: Record<string, unknown> = { error: 'Неизвестная команда' };

        if (msg.event === 'room:join') {
          result = this.handleHostPlayerJoin(conn, msg.payload || {});
        } else if (msg.event === 'game:answer') {
          const token = this.hostConnections.get(conn) || '';
          result = this.handleHostSubmitAnswer(token, Number(msg.payload?.optionIndex));
        }

        if (conn.open) {
          try {
            conn.send({ type: 'res', reqId: msg.reqId, result });
          } catch {
            // ignore
          }
        }
      });

      const handleDisconnect = () => {
        const token = this.hostConnections.get(conn);
        this.hostConnections.delete(conn);
        if (!token || !this.hostRoom) return;
        // Only mark offline if no newer connection has already replaced this token
        const stillHasConn = Array.from(this.hostConnections.values()).includes(token);
        if (stillHasConn) return;
        const player = this.hostRoom.players.get(token);
        if (player) {
          player.connected = false;
          this.broadcastHostState();
          this.checkEarlyFinish(this.hostRoom);
        }
      };

      conn.on('close', handleDisconnect);
      conn.on('error', handleDisconnect);
    });

    // Heartbeat keeps mobile WebRTC DataChannels awake
    this.heartbeatTimer = window.setInterval(() => {
      for (const conn of this.hostConnections.keys()) {
        if (conn.open) {
          try {
            conn.send({ type: 'ping', ts: Date.now() });
          } catch {
            // ignore
          }
        }
      }
    }, 12000);
  }

  private handleHostPlayerJoin(
    conn: DataConnection,
    payload: Record<string, unknown>
  ): Record<string, unknown> {
    const room = this.hostRoom;
    if (!room) return { error: 'Комната закрыта' };

    const token = typeof payload.token === 'string' ? payload.token : '';
    if (token && room.players.has(token)) {
      const existing = room.players.get(token)!;
      existing.connected = true;
      this.hostConnections.set(conn, token);
      this.broadcastHostState();
      return { code: room.code, token, isHost: false, reconnected: true };
    }

    const cleanName = String(payload.name || '').trim().slice(0, 20);
    if (!cleanName) return { error: 'Введите ваше имя!' };
    if (room.phase === 'FINISHED') {
      return { error: 'Эта игра уже завершилась. Попросите ведущего начать новую!' };
    }

    const lower = cleanName.toLowerCase();
    for (const p of room.players.values()) {
      if (p.name.toLowerCase() === lower) {
        if (p.connected) {
          return { error: 'Игрок с таким именем уже в комнате. Выберите другое имя!' };
        }
        // Reclaim disconnected player's slot & score seamlessly if they reopen the page!
        p.connected = true;
        if (typeof payload.avatar === 'string' && payload.avatar) {
          p.avatar = payload.avatar;
        }
        this.hostConnections.set(conn, p.token);
        this.broadcastHostState();
        return { code: room.code, token: p.token, isHost: false, reconnected: true };
      }
    }

    const playerToken = randomToken();
    room.players.set(playerToken, {
      token: playerToken,
      id: playerToken.slice(0, 8),
      name: cleanName,
      avatar: typeof payload.avatar === 'string' && payload.avatar ? payload.avatar : '🦊',
      score: 0,
      streak: 0,
      bestStreak: 0,
      correctCount: 0,
      totalResponseMs: 0,
      answeredCount: 0,
      connected: true,
      isHost: false
    });
    this.hostConnections.set(conn, playerToken);
    this.broadcastHostState();
    return { code: room.code, token: playerToken, isHost: false };
  }

  private handleHostSubmitAnswer(token: string, optionIndex: number): Record<string, unknown> {
    const room = this.hostRoom;
    if (!room || room.phase !== 'QUESTION') return { error: 'Сейчас нельзя ответить' };
    const player = room.players.get(token);
    if (!player) return { error: 'Вы в режиме ведущего' };
    if (room.answers.has(token)) return { error: 'Ответ уже принят' };

    const question = room.questions[room.currentQuestionIndex];
    if (!question || optionIndex < 0 || optionIndex >= question.options.length) {
      return { error: 'Некорректный вариант ответа' };
    }

    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(QUESTION_DURATION_MS, now - (room.questionStartedAt || now)));
    const isCorrect = optionIndex === question.correctIndex;
    const points = calculatePoints(elapsedMs, isCorrect);

    room.answers.set(token, { optionIndex, elapsedMs, isCorrect, points });
    player.answeredCount += 1;
    player.totalResponseMs += elapsedMs;
    if (isCorrect) {
      player.score = roundScore(player.score + points);
      player.streak += 1;
      player.bestStreak = Math.max(player.bestStreak, player.streak);
      player.correctCount += 1;
    } else {
      player.streak = 0;
    }

    this.broadcastHostState();
    this.checkEarlyFinish(room);
    return { ok: true, accepted: true };
  }

  private checkEarlyFinish(room: InternalRoom) {
    if (room.phase !== 'QUESTION') return;
    const active = Array.from(room.players.values()).filter((p) => p.connected);
    const allAnswered = active.length > 0 && active.every((p) => room.answers.has(p.token));
    if (allAnswered && !room.earlyEndTimer) {
      room.earlyEndTimer = window.setTimeout(() => {
        if (this.hostRoom && this.hostRoom.phase === 'QUESTION') {
          this.finishQuestion(this.hostRoom);
        }
      }, 650);
    }
  }

  private startQuestion(room: InternalRoom) {
    this.clearRoomTimers(room);
    room.phase = 'QUESTION';
    room.answers = new Map();
    room.questionStartedAt = Date.now();
    room.questionEndsAt = room.questionStartedAt + QUESTION_DURATION_MS;
    this.broadcastHostState();

    room.timer = window.setTimeout(() => {
      this.finishQuestion(room);
    }, QUESTION_DURATION_MS);
  }

  private finishQuestion(room: InternalRoom) {
    if (room.phase !== 'QUESTION') return;
    this.clearRoomTimers(room);
    for (const p of room.players.values()) {
      if (!room.answers.has(p.token)) {
        p.streak = 0;
      }
    }
    room.phase = 'REVEAL';
    this.broadcastHostState();
  }

  // Host actions
  updateQuiz(payload: { quizId?: string; quizTitle?: string; customQuestions?: QuizQuestion[] }) {
    const room = this.hostRoom;
    if (!room || room.phase !== 'LOBBY') return;
    if (Array.isArray(payload.customQuestions) && payload.customQuestions.length > 0) {
      room.questions = sanitizeQuestions(payload.customQuestions);
      room.quizTitle = (payload.quizTitle && payload.quizTitle.trim()) || 'Авторский квиз';
    } else if (payload.quizId) {
      const preset = DEFAULT_QUIZZES.find((q) => q.id === payload.quizId);
      if (preset) {
        room.questions = preset.questions;
        room.quizTitle = preset.title;
      }
    }
    this.broadcastHostState();
  }

  startGame(): { ok?: boolean; error?: string } {
    const room = this.hostRoom;
    if (!room) return { error: 'Только ведущий может запустить игру' };
    if (room.players.size === 0) return { error: 'Нужен хотя бы один игрок, чтобы начать квиз!' };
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

  forceFinishQuestion() {
    if (this.hostRoom && this.hostRoom.phase === 'QUESTION') {
      this.finishQuestion(this.hostRoom);
    }
  }

  nextStep() {
    const room = this.hostRoom;
    if (!room) return;
    if (room.phase === 'QUESTION') {
      this.finishQuestion(room);
      return;
    }
    if (room.phase !== 'REVEAL') return;

    if (room.currentQuestionIndex + 1 < room.questions.length) {
      room.currentQuestionIndex += 1;
      this.startQuestion(room);
    } else {
      this.clearRoomTimers(room);
      room.phase = 'FINISHED';
      this.broadcastHostState();
    }
  }

  playAgain() {
    const room = this.hostRoom;
    if (!room) return;
    this.clearRoomTimers(room);
    room.phase = 'LOBBY';
    room.currentQuestionIndex = -1;
    room.answers = new Map();
    room.questionStartedAt = null;
    room.questionEndsAt = null;
    for (const p of room.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.bestStreak = 0;
      p.correctCount = 0;
      p.totalResponseMs = 0;
      p.answeredCount = 0;
    }
    this.broadcastHostState();
  }

  // Friend / Guest side with automatic reconnection on mobile wake/blip
  async joinRoom(payload: {
    code: string;
    name?: string;
    avatar?: string;
    token?: string;
  }): Promise<{ code?: string; token?: string; error?: string }> {
    this.destroy();
    this.intentionalDestroy = false;
    const normalizedCode = String(payload.code || '').trim().toUpperCase();
    if (!normalizedCode) return { error: 'Введите код комнаты!' };
    this.clientRoomCode = normalizedCode;

    return this.connectAsGuest(normalizedCode, payload);
  }

  private connectAsGuest(
    normalizedCode: string,
    payload: { name?: string; avatar?: string; token?: string }
  ): Promise<{ code?: string; token?: string; error?: string }> {
    return new Promise((resolve) => {
      let settled = false;
      const peer = new Peer({
        debug: 0,
        config: { iceServers: ICE_SERVERS }
      });
      this.peer = peer;

      const finish = (res: { code?: string; token?: string; error?: string }) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        if (res.error && !this.clientToken) {
          this.destroy();
        }
        resolve(res);
      };

      const timeout = window.setTimeout(() => {
        finish({
          error: 'Комната не найдена или ведущий закрыл вкладку. Проверьте код!'
        });
      }, 12000);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${normalizedCode}`, { reliable: true });
        this.clientConn = conn;

        conn.on('open', () => {
          this.reconnectAttempts = 0;
          this.emitStatus('connected');
          this.sendClientRequest('room:join', {
            name: payload.name,
            avatar: payload.avatar,
            token: payload.token || this.clientToken || undefined
          }).then((res) => {
            if (typeof res.token === 'string') {
              this.clientToken = res.token;
            }
            finish(res as { code?: string; token?: string; error?: string });
          });
        });

        conn.on('data', (raw) => {
          const msg = raw as {
            type?: string;
            reqId?: string;
            result?: Record<string, unknown>;
            state?: RoomState;
          };
          if (!msg) return;
          if (msg.type === 'res' && msg.reqId) {
            const resolver = this.pendingRequests.get(msg.reqId);
            if (resolver) {
              this.pendingRequests.delete(msg.reqId);
              resolver(msg.result || {});
            }
          } else if (msg.type === 'state' && msg.state) {
            this.emitLocalState(msg.state);
          }
        });

        conn.on('close', () => {
          if (!settled) {
            finish({ error: 'Соединение с комнатой было разорвано.' });
            return;
          }
          this.scheduleGuestReconnect();
        });

        conn.on('error', () => {
          if (!settled) {
            finish({ error: 'Не удалось соединиться с комнатой. Проверьте код!' });
          } else {
            this.scheduleGuestReconnect();
          }
        });
      });

      peer.on('error', (err) => {
        if (!settled) {
          if (err.type === 'peer-unavailable') {
            finish({ error: 'Комната с таким кодом не найдена. Проверьте код!' });
          } else {
            finish({ error: 'Не удалось подключиться к комнате. Попробуйте снова!' });
          }
        }
      });
    });
  }

  private scheduleGuestReconnect() {
    if (this.intentionalDestroy || !this.clientRoomCode || !this.clientToken) return;
    if (this.reconnectTimer) return;
    if (this.reconnectAttempts >= 6) {
      this.emitStatus('disconnected');
      return;
    }

    this.reconnectAttempts += 1;
    this.emitStatus('reconnecting');
    const delayMs = Math.min(8000, 1200 * this.reconnectAttempts);
    const code = this.clientRoomCode;
    const token = this.clientToken;

    this.reconnectTimer = window.setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.intentionalDestroy) return;
      if (this.peer) {
        try {
          this.peer.destroy();
        } catch {
          // ignore
        }
        this.peer = null;
      }
      const res = await this.connectAsGuest(code, { token });
      if (res.error && !this.intentionalDestroy) {
        this.scheduleGuestReconnect();
      }
    }, delayMs);
  }

  private sendClientRequest(
    event: string,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      if (!this.clientConn || !this.clientConn.open) {
        resolve({ error: 'Нет соединения с комнатой' });
        return;
      }
      const reqId = randomToken().slice(0, 12);
      this.pendingRequests.set(reqId, resolve);
      this.clientConn.send({ type: 'req', reqId, event, payload });
      window.setTimeout(() => {
        if (this.pendingRequests.has(reqId)) {
          this.pendingRequests.delete(reqId);
          resolve({ error: 'Таймаут ответа от ведущего' });
        }
      }, 8000);
    });
  }

  submitAnswer(optionIndex: number) {
    if (this.hostRoom) {
      this.handleHostSubmitAnswer(this.hostRoom.hostToken, optionIndex);
      return;
    }
    if (this.clientConn && this.clientConn.open) {
      void this.sendClientRequest('game:answer', { optionIndex, token: this.clientToken });
    }
  }
}
