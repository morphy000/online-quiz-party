import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Crown, Music, Volume2, VolumeX, RotateCcw, Sparkles, PartyPopper, LogOut } from 'lucide-react';
import { RoomState, formatScore, pluralizePoints } from '../types';
import { soundEngine } from '../lib/soundEngine';
import { FlyingCake } from './FlyingCake';

interface WinnerScreenProps {
  room: RoomState;
  onPlayAgain: () => void;
  onLeave: () => void;
}

export const WinnerScreen: React.FC<WinnerScreenProps> = ({ room, onPlayAgain, onLeave }) => {
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [audioBlocked, setAudioBlocked] = useState(false);
  const top3 = room.leaderboard.slice(0, 3);
  const winners = room.leaderboard.filter((p) => room.winnerIds.includes(p.id));
  const primaryWinner = winners[0] || room.leaderboard[0];
  const isCurrentUserWinner = Boolean(room.me && room.winnerIds.includes(room.me.id));
  const winnerDisplayNames = winners.map((w) => w.name).join(' и ') || 'Чемпион';

  const fireCelebrationConfetti = () => {
    const colors = ['#fde047', '#f472b6', '#38bdf8', '#a855f7', '#4ade80', '#fb923c'];
    confetti({
      particleCount: 95,
      spread: 85,
      origin: { y: 0.58 },
      colors
    });
    window.setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 65,
        origin: { x: 0.05, y: 0.65 },
        colors
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 65,
        origin: { x: 0.95, y: 0.65 },
        colors
      });
    }, 350);
  };

  useEffect(() => {
    fireCelebrationConfetti();
    if (!soundEngine.isMuted()) {
      soundEngine.playWinnerMusic();
      window.setTimeout(() => {
        if (soundEngine.isAudioSuspended()) {
          setAudioBlocked(true);
        }
      }, 250);
    }
    const burst2 = window.setTimeout(fireCelebrationConfetti, 1900);
    return () => {
      window.clearTimeout(burst2);
      soundEngine.stopWinnerMusic();
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.playWinnerMusic();
    }
  };

  const replayFanfare = () => {
    soundEngine.unlock();
    setAudioBlocked(false);
    setMuted(false);
    soundEngine.setMuted(false);
    soundEngine.playWinnerMusic();
    fireCelebrationConfetti();
  };

  // Podium display order: 2nd (left), 1st (center), 3rd (right)
  const podiumOrder = [
    top3[1] ? { player: top3[1], place: 2, height: 'h-28 sm:h-32', grad: 'from-slate-300 to-slate-500', medal: '🥈' } : null,
    top3[0] ? { player: top3[0], place: 1, height: 'h-36 sm:h-44', grad: 'from-amber-300 via-yellow-400 to-amber-600', medal: '👑' } : null,
    top3[2] ? { player: top3[2], place: 3, height: 'h-24 sm:h-28', grad: 'from-orange-400 to-amber-800', medal: '🥉' } : null
  ].filter(Boolean) as Array<{
    player: (typeof top3)[number];
    place: number;
    height: string;
    grad: string;
    medal: string;
  }>;

  return (
    <div className="min-h-screen px-4 py-6 sm:py-10 max-w-4xl mx-auto flex flex-col items-center relative z-30">
      {/* Top audio & exit controls */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            className="glass-pill px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold text-white flex items-center gap-2 hover:bg-white/15 transition"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            {muted ? 'Музыка выкл' : 'Музыка играет 🎵'}
          </button>
          <button
            type="button"
            onClick={replayFanfare}
            className="glass-pill px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold text-amber-200 hover:bg-white/15 flex items-center gap-1.5 transition"
          >
            <Music className="w-4 h-4 text-amber-300" />
            Ещё фанфары!
          </button>
        </div>

        <button
          type="button"
          onClick={onLeave}
          className="glass-pill px-3.5 py-2 rounded-2xl text-xs font-bold text-white/75 hover:text-white hover:bg-white/15 flex items-center gap-1.5 transition"
        >
          <LogOut className="w-4 h-4" />
          На главную
        </button>
      </div>

      {audioBlocked && !muted && (
        <button
          type="button"
          onClick={replayFanfare}
          className="mb-4 px-5 py-2.5 rounded-2xl bg-amber-400 text-[#140e30] font-display font-black text-sm shadow-lg shadow-amber-400/40 animate-bounce flex items-center gap-2"
        >
          <Music className="w-4 h-4" />
          Нажми, чтобы включить победную музыку! 🔊
        </button>
      )}

      {/* WINNER PLAQUE / BANNER ("Плашка победителю") */}
      {primaryWinner && (
        <div className="w-full max-w-2xl animate-banner-pop mb-3">
          <div className="p-[3px] rounded-[2rem] winner-shimmer-bg shadow-[0_0_55px_rgba(250,204,21,0.45)]">
            <div className="rounded-[1.85rem] bg-[#140e30]/95 backdrop-blur-xl px-6 py-6 sm:px-8 sm:py-7 text-center relative overflow-hidden">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-xs sm:text-sm font-black uppercase tracking-widest mb-3">
                <Crown className="w-4 h-4 text-amber-300 fill-amber-300" />
                {isCurrentUserWinner
                  ? 'Победная плашка чемпиона!'
                  : winners.length > 1
                  ? 'Победители квиза!'
                  : 'Победитель квиза!'}
                <Sparkles className="w-4 h-4 text-pink-300" />
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-black break-words text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-pink-300 drop-shadow-[0_4px_18px_rgba(251,191,36,0.45)]">
                {isCurrentUserWinner
                  ? '🏆 ТЫ ПОБЕДИЛ! 🎉'
                  : `🏆 ${winnerDisplayNames.toUpperCase()}!`}
              </h1>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
                <span className="text-4xl">{primaryWinner.avatar}</span>
                <div className="text-left">
                  <div className="font-display text-lg sm:text-xl font-extrabold text-white">
                    {isCurrentUserWinner
                      ? `Браво, ${room.me?.name}! Ты главный чемпион!`
                      : `${winnerDisplayNames} забирает главный десерт!`}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-amber-200/90">
                    Итоговый счёт:{' '}
                    <span className="text-amber-300 font-black">{formatScore(primaryWinner.score)}</span>{' '}
                    {pluralizePoints(primaryWinner.score)} • Правильных ответов: {primaryWinner.correctCount} из {room.totalQuestions}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLYING CELEBRATION CAKE ("Вылетает тортик / десертик") */}
      {primaryWinner && (
        <FlyingCake
          winnerName={winnerDisplayNames}
          isCurrentUserWinner={isCurrentUserWinner}
        />
      )}

      {/* Animated Top 3 Podium */}
      {podiumOrder.length > 0 && (
        <div className="w-full max-w-2xl mt-6 mb-6 flex items-end justify-center gap-3 sm:gap-5 px-2">
          {podiumOrder.map((slot) => (
            <div
              key={slot.player.id}
              className="flex-1 max-w-[190px] flex flex-col items-center animate-podium-rise"
            >
              <div className="text-3xl sm:text-4xl mb-1">{slot.medal}</div>
              <div className="text-3xl sm:text-4xl mb-1.5">{slot.player.avatar}</div>
              <div className="font-display font-extrabold text-sm sm:text-base text-white truncate max-w-full px-1 text-center">
                {slot.player.name}
              </div>
              <div className="text-xs sm:text-sm font-black text-amber-300 mb-2">
                {formatScore(slot.player.score)} б.
              </div>
              <div
                className={`w-full ${slot.height} rounded-t-3xl bg-gradient-to-b ${slot.grad} shadow-2xl flex items-start justify-center pt-3 border-t-2 border-white/50`}
              >
                <span className="font-display text-3xl sm:text-4xl font-black text-black/40">
                  {slot.place}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Complete Scoreboard */}
      <div className="glass-card w-full rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
            <PartyPopper className="w-5 h-5 text-pink-400" />
            Финальный рейтинг
          </h2>
          <span className="text-xs font-bold text-white/55">{room.quizTitle}</span>
        </div>

        <div className="space-y-2.5">
          {room.leaderboard.map((p, idx) => {
            const isWin = room.winnerIds.includes(p.id);
            const isMe = room.me?.id === p.id;
            return (
              <div
                key={p.id}
                className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border ${
                  isWin
                    ? 'bg-gradient-to-r from-amber-500/25 via-pink-500/15 to-purple-500/20 border-amber-300/60'
                    : isMe
                    ? 'bg-cyan-500/15 border-cyan-400/50'
                    : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 text-center font-display font-black text-lg shrink-0">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                  </span>
                  <span className="text-2xl shrink-0">{p.avatar}</span>
                  <div className="min-w-0">
                    <div className="font-bold text-sm sm:text-base text-white truncate flex items-center gap-1.5">
                      {p.name}
                      {isWin && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-400 text-[#140e30] font-black">🎂 Чемпион</span>}
                    </div>
                    <div className="text-[11px] font-bold text-white/60">
                      Верно: {p.correctCount}/{room.totalQuestions}
                      {p.avgResponseSec !== null && ` • Среднее время: ${p.avgResponseSec}с`}
                      {p.bestStreak >= 2 && ` • Макс. серия: 🔥${p.bestStreak}`}
                    </div>
                  </div>
                </div>

                <div className="font-display text-xl font-black text-amber-300 tabular-nums shrink-0">
                  {formatScore(p.score)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Rematch Button */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {room.isHost ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="arcade-btn px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-[#071521] font-display font-black text-lg shadow-[0_6px_0_#0f766e,0_14px_32px_rgba(20,184,166,0.4)] hover:brightness-110 flex items-center gap-2.5"
            >
              <RotateCcw className="w-5 h-5" />
              СЫГРАТЬ ЕЩЁ РАЗ!
            </button>
          ) : (
            <div className="glass-pill px-5 py-3 rounded-2xl text-sm font-bold text-cyan-200">
              Ведущий может запустить реванш прямо в этой комнате 🔄
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
