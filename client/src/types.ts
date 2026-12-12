export interface QuizQuestion {
  id: string;
  text: string;
  options: string[];
  correctIndex: number;
  funFact?: string;
}

export interface QuizPack {
  id: string;
  title: string;
  emoji: string;
  description: string;
  questions: QuizQuestion[];
}

export interface LastAnswerInfo {
  optionIndex: number;
  isCorrect: boolean;
  points: number;
  elapsedSec: number;
}

export interface PlayerRow {
  id: string;
  name: string;
  avatar: string;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  connected: boolean;
  isHost: boolean;
  avgResponseSec: number | null;
  lastAnswer: LastAnswerInfo | null;
}

export type RoomPhase = 'LOBBY' | 'QUESTION' | 'REVEAL' | 'FINISHED';

export interface ActiveQuestion {
  id: string;
  text: string;
  options: string[];
  correctIndex: number | null;
  funFact: string;
}

export interface RoomState {
  serverTime: number;
  code: string;
  quizTitle: string;
  totalQuestions: number;
  questionDurationMs: number;
  maxPoints: number;
  phase: RoomPhase;
  hostPlays: boolean;
  isHost: boolean;
  me: {
    id: string;
    name: string;
    avatar: string;
    score: number;
    streak: number;
  } | null;
  myAnswer: {
    optionIndex: number;
    isCorrect: boolean | null;
    points: number | null;
    elapsedSec: number;
  } | null;
  answeredCount: number;
  activePlayersCount: number;
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  question: ActiveQuestion | null;
  optionCounts: number[] | null;
  leaderboard: PlayerRow[];
  winnerIds: string[];
}

export const AVATARS = [
  '🦊', '🐼', '🐸', '🦄', '🐙', '🦁',
  '🐯', '🦖', '🚀', '👾', '🍓', '🍩'
];

export function formatScore(score: number): string {
  const rounded = Math.round(score * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function pluralizePoints(score: number): string {
  const rounded = Math.round(score * 10) / 10;
  if (!Number.isInteger(rounded)) return 'балла';
  const abs = Math.abs(rounded);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'баллов';
  if (mod10 === 1) return 'балл';
  if (mod10 >= 2 && mod10 <= 4) return 'балла';
  return 'баллов';
}

export function pluralizeQuestions(count: number): string {
  const abs = Math.abs(count);
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'вопросов';
  if (mod10 === 1) return 'вопрос';
  if (mod10 >= 2 && mod10 <= 4) return 'вопроса';
  return 'вопросов';
}
