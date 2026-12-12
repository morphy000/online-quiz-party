import React, { useEffect, useRef, useState } from 'react';
import { Zap, Users, SkipForward, CheckCircle2 } from 'lucide-react';
import { RoomState, formatScore } from '../types';
import { soundEngine } from '../lib/soundEngine';

interface QuestionScreenProps {
  room: RoomState;
  clockOffsetMs: number;
  onSubmitAnswer: (optionIndex: number) => void;
  onForceFinish: () => void;
}

const OPTION_STYLES = [
  {
    bg: 'from-rose-500 to-pink-600',
    shadow: 'shadow-[0_6px_0_#9f1239,0_14px_28px_rgba(244,63,94,0.35)]',
    shape: '▲',
    label: 'A'
  },
  {
    bg: 'from-sky-500 to-blue-600',
    shadow: 'shadow-[0_6px_0_#1e40af,0_14px_28px_rgba(59,130,246,0.35)]',
    shape: '◆',
    label: 'B'
  },
  {
    bg: 'from-amber-400 to-orange-500',
    shadow: 'shadow-[0_6px_0_#b45309,0_14px_28px_rgba(245,158,11,0.35)]',
    shape: '●',
    label: 'C'
  },
  {
    bg: 'from-emerald-400 to-teal-600',
    shadow: 'shadow-[0_6px_0_#065f46,0_14px_28px_rgba(16,185,129,0.35)]',
    shape: '■',
    label: 'D'
  }
];

export const QuestionScreen: React.FC<QuestionScreenProps> = ({
  room,
  clockOffsetMs,
  onSubmitAnswer,
  onForceFinish
}) => {
  const durationMs = room.questionDurationMs || 20000;
  const [remainingMs, setRemainingMs] = useState<number>(durationMs);
  const [localPickedOption, setLocalPickedOption] = useState<number | null>(null);
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    setLocalPickedOption(null);
  }, [room.currentQuestionIndex]);

  useEffect(() => {
    lastTickSecRef.current = null;
    const updateTimer = () => {
      if (!room.questionEndsAt) return;
      const estimatedServerNow = Date.now() + clockOffsetMs;
      const left = Math.max(0, Math.min(durationMs, room.questionEndsAt - estimatedServerNow));
      setRemainingMs(left);

      const sec = Math.ceil(left / 1000);
      if (sec <= 5 && sec > 0 && lastTickSecRef.current !== sec) {
        lastTickSecRef.current = sec;
        soundEngine.playTick(sec <= 3);
      }
    };

    updateTimer();
    const interval = window.setInterval(updateTimer, 60);
    return () => window.clearInterval(interval);
  }, [room.questionEndsAt, room.currentQuestionIndex, clockOffsetMs, durationMs]);

  const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
  const secondsLeft = Math.ceil(remainingMs / 1000);

  // Live speed-based potential score (1..10)
  const elapsedMs = Math.max(0, durationMs - remainingMs);
  const livePotential =
    elapsedMs <= 500
      ? 10
      : Math.min(10, Math.max(1, Math.round((1 + 9 * ((durationMs - elapsedMs) / (durationMs - 500))) * 10) / 10));

  const ringRadius = 34;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - progress);

  const timerColor =
    secondsLeft <= 5 ? '#fb7185' : secondsLeft <= 10 ? '#fbbf24' : '#38bdf8';

  const pickedIndex = room.myAnswer ? room.myAnswer.optionIndex : localPickedOption;
  const hasAnswered = pickedIndex !== null;
  const isSpectator = !room.me;

  const handleChoose = (idx: number) => {
    if (hasAnswered || isSpectator || remainingMs <= 0) return;
    setLocalPickedOption(idx);
    soundEngine.playSelect();
    onSubmitAnswer(idx);
  };

  if (!room.question) return null;

  return (
    <div className="min-h-screen flex flex-col px-4 py-5 sm:py-7 max-w-4xl mx-auto">
      {/* Top Neon Countdown Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden mb-5 shadow-inner">
        <div
          className="h-full rounded-full transition-[width] duration-75 ease-linear"
          style={{
            width: `${progress * 100}%`,
            background:
              secondsLeft <= 5
                ? 'linear-gradient(90deg, #f43f5e, #fb7185)'
                : secondsLeft <= 10
                ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                : 'linear-gradient(90deg, #06b6d4, #a855f7, #ec4899)'
          }}
        />
      </div>

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="glass-pill px-4 py-2 rounded-2xl font-display font-extrabold text-sm text-white">
            Вопрос {room.currentQuestionIndex + 1} / {room.totalQuestions}
          </span>
          <span className="glass-pill px-3.5 py-2 rounded-2xl font-bold text-xs sm:text-sm text-cyan-200 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-cyan-400" />
            {room.answeredCount} / {Math.max(room.activePlayersCount, room.answeredCount)}
          </span>
        </div>

        {/* Speed Bonus Live Meter */}
        <div className="flex items-center gap-2.5">
          <div className="glass-pill px-4 py-2 rounded-2xl flex items-center gap-2 border-amber-400/30 bg-amber-400/10">
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
            <span className="text-xs text-amber-100/80 font-bold hidden sm:inline">За скорость:</span>
            <span className="font-display font-black text-base text-amber-300 tabular-nums">
              +{formatScore(livePotential)}
            </span>
          </div>

          {room.me && (
            <div className="glass-pill px-3.5 py-2 rounded-2xl font-display font-black text-sm text-white flex items-center gap-1.5">
              <span>{room.me.avatar}</span>
              <span>{formatScore(room.me.score)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Question Card + Circular Countdown */}
      <div className="glass-card rounded-[2rem] p-6 sm:p-8 mb-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          {/* Circular SVG Countdown Timer */}
          <div className={`relative shrink-0 ${secondsLeft <= 5 ? 'animate-pulse scale-105' : ''}`}>
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 84 84">
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="rgba(0,0,0,0.25)"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="7"
              />
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke={timerColor}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className="font-display text-3xl font-black tabular-nums leading-none"
                style={{ color: timerColor }}
              >
                {secondsLeft}
              </span>
              <span className="text-[10px] font-bold uppercase text-white/50 mt-0.5">сек</span>
            </div>
          </div>

          <h2 className="font-display text-xl sm:text-3xl font-extrabold text-white text-center sm:text-left leading-snug">
            {room.question.text}
          </h2>
        </div>
      </div>

      {/* Answer Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 content-start">
        {room.question.options.map((opt, idx) => {
          const style = OPTION_STYLES[idx % OPTION_STYLES.length];
          const isPicked = pickedIndex === idx;
          const dimmed = hasAnswered && !isPicked;

          return (
            <button
              key={idx}
              type="button"
              disabled={hasAnswered || isSpectator || remainingMs <= 0}
              onClick={() => handleChoose(idx)}
              className={`arcade-btn relative rounded-3xl p-5 sm:p-6 bg-gradient-to-br ${style.bg} ${style.shadow} text-left flex items-center gap-4 min-h-[88px] sm:min-h-[112px] transition-all ${
                isPicked
                  ? 'ring-4 ring-white scale-[1.02] brightness-110'
                  : dimmed
                  ? 'opacity-35 grayscale-[35%] scale-[0.98]'
                  : 'hover:brightness-110 hover:-translate-y-0.5'
              } ${isSpectator ? 'cursor-default' : 'cursor-pointer'}`}
            >
              <span className="shrink-0 w-12 h-12 rounded-2xl bg-black/25 backdrop-blur-sm flex items-center justify-center font-display text-2xl font-black text-white shadow-inner">
                {style.shape}
              </span>
              <span className="font-display text-lg sm:text-xl font-extrabold text-white leading-tight drop-shadow-sm pr-6">
                {opt}
              </span>
              {isPicked && (
                <CheckCircle2 className="w-7 h-7 text-white absolute top-4 right-4 drop-shadow" />
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom status / Host early finish */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          {hasAnswered && (
            <div className="glass-pill px-5 py-3 rounded-2xl inline-flex items-center gap-2.5 text-sm font-bold text-emerald-200 border-emerald-400/35 bg-emerald-500/15 animate-banner-pop">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              {room.myAnswer
                ? `Ответ принят за ${room.myAnswer.elapsedSec} сек! Ждём остальных...`
                : 'Отправляем ответ...'}
            </div>
          )}
          {isSpectator && (
            <div className="glass-pill px-5 py-3 rounded-2xl inline-flex items-center gap-2 text-sm font-bold text-cyan-200">
              📺 Режим ведущего — игроки отвечают со своих устройств
            </div>
          )}
        </div>

        {room.isHost && (
          <button
            type="button"
            onClick={onForceFinish}
            className="glass-pill px-4 py-2.5 rounded-xl text-xs font-bold text-white/75 hover:text-white hover:bg-white/15 flex items-center gap-1.5 transition"
          >
            <SkipForward className="w-4 h-4" />
            Завершить таймер
          </button>
        )}
      </div>
    </div>
  );
};
