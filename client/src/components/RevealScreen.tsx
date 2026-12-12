import React, { useEffect } from 'react';
import { ArrowRight, CheckCircle2, XCircle, Clock, Flame, Lightbulb, Trophy } from 'lucide-react';
import { RoomState, formatScore, pluralizePoints } from '../types';
import { soundEngine } from '../lib/soundEngine';

interface RevealScreenProps {
  room: RoomState;
  onNext: () => void;
}

const OPTION_SHAPES = ['▲', '◆', '●', '■'];

export const RevealScreen: React.FC<RevealScreenProps> = ({ room, onNext }) => {
  const isLastQuestion = room.currentQuestionIndex + 1 >= room.totalQuestions;

  useEffect(() => {
    if (room.myAnswer) {
      if (room.myAnswer.isCorrect) {
        soundEngine.playCorrect();
      } else {
        soundEngine.playWrong();
      }
    } else if (room.me) {
      soundEngine.playWrong();
    }
  }, [room.currentQuestionIndex]);

  if (!room.question) return null;

  const totalVotes = (room.optionCounts || []).reduce((acc, v) => acc + v, 0);

  return (
    <div className="min-h-screen px-4 py-6 sm:py-8 max-w-4xl mx-auto flex flex-col gap-5">
      {/* Personal Result Banner */}
      {room.me && (
        <div
          className={`rounded-3xl p-5 sm:p-6 border flex flex-wrap items-center justify-between gap-4 animate-banner-pop ${
            room.myAnswer?.isCorrect
              ? 'bg-gradient-to-r from-emerald-500/25 via-teal-500/20 to-cyan-500/25 border-emerald-400/50 shadow-xl shadow-emerald-500/15'
              : 'bg-gradient-to-r from-rose-500/20 to-purple-500/15 border-rose-400/35'
          }`}
        >
          <div className="flex items-center gap-3.5">
            {room.myAnswer?.isCorrect ? (
              <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/40">
                <CheckCircle2 className="w-7 h-7" />
              </div>
            ) : room.myAnswer ? (
              <div className="w-12 h-12 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-500/40">
                <XCircle className="w-7 h-7" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/40">
                <Clock className="w-7 h-7" />
              </div>
            )}

            <div>
              <div className="font-display text-xl sm:text-2xl font-black text-white">
                {room.myAnswer?.isCorrect
                  ? `Молниеносно! +${formatScore(room.myAnswer.points || 0)} ${pluralizePoints(room.myAnswer.points || 0)}`
                  : room.myAnswer
                  ? 'Мимо! +0 баллов'
                  : 'Время вышло! +0 баллов'}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white/75">
                {room.myAnswer
                  ? `Время ответа: ${room.myAnswer.elapsedSec} сек`
                  : 'Не успел нажать за 20 секунд'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {room.me.streak >= 2 && (
              <div className="px-3.5 py-2 rounded-2xl bg-orange-500/25 border border-orange-400/50 text-orange-200 font-display font-extrabold text-sm flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
                Серия x{room.me.streak}
              </div>
            )}
            <div className="glass-pill px-4 py-2 rounded-2xl text-right">
              <div className="text-[10px] uppercase font-bold text-white/55">Всего баллов</div>
              <div className="font-display text-xl font-black text-amber-300">
                {formatScore(room.me.score)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Question + Correct Answer Breakdown */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="text-xs uppercase font-extrabold tracking-wider text-cyan-300">
          Итоги вопроса {room.currentQuestionIndex + 1} / {room.totalQuestions}
        </div>
        <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white">
          {room.question.text}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {room.question.options.map((opt, idx) => {
            const isCorrect = idx === room.question?.correctIndex;
            const isMine = room.myAnswer?.optionIndex === idx;
            const count = room.optionCounts?.[idx] || 0;
            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

            return (
              <div
                key={idx}
                className={`relative rounded-2xl p-4 border overflow-hidden ${
                  isCorrect
                    ? 'bg-emerald-500/25 border-emerald-400 shadow-lg shadow-emerald-500/20'
                    : isMine
                    ? 'bg-rose-500/20 border-rose-400/60'
                    : 'bg-white/[0.04] border-white/10 opacity-70'
                }`}
              >
                <div
                  className={`absolute inset-y-0 left-0 opacity-20 ${
                    isCorrect ? 'bg-emerald-400' : 'bg-white'
                  }`}
                  style={{ width: `${pct}%` }}
                />
                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display font-black text-sm w-7 h-7 rounded-lg bg-black/25 flex items-center justify-center shrink-0">
                      {OPTION_SHAPES[idx]}
                    </span>
                    <span className="font-bold text-sm sm:text-base text-white truncate">{opt}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-300" />}
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-black/30 text-white">
                      {count}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {room.question.funFact && (
          <div className="rounded-2xl bg-indigo-500/15 border border-indigo-400/30 p-3.5 flex items-start gap-2.5 text-sm text-indigo-100">
            <Lightbulb className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <span>{room.question.funFact}</span>
          </div>
        )}
      </div>

      {/* Live Standings */}
      <div className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h3 className="font-display text-lg font-extrabold text-white">Таблица лидеров</h3>
          </div>
          <span className="text-xs font-bold text-white/55">Топ игроков</span>
        </div>

        <div className="space-y-2.5">
          {room.leaderboard.slice(0, 8).map((p, idx) => {
            const isMe = room.me?.id === p.id;
            const rankBadge =
              idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
            return (
              <div
                key={p.id}
                className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border transition ${
                  isMe
                    ? 'bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/20 border-cyan-300/60'
                    : 'bg-white/[0.05] border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 text-center font-display font-black text-lg shrink-0">
                    {rankBadge}
                  </span>
                  <span className="text-2xl shrink-0">{p.avatar}</span>
                  <div className="min-w-0">
                    <div className="font-bold text-sm sm:text-base text-white truncate flex items-center gap-1.5">
                      {p.name}
                      {p.streak >= 2 && (
                        <span className="text-xs text-orange-300 font-extrabold">🔥{p.streak}</span>
                      )}
                    </div>
                    {p.lastAnswer && (
                      <div className="text-[11px] font-bold text-white/60">
                        {p.lastAnswer.isCorrect
                          ? `+${formatScore(p.lastAnswer.points)} за ${p.lastAnswer.elapsedSec}с`
                          : `ошибка (${p.lastAnswer.elapsedSec}с)`}
                      </div>
                    )}
                  </div>
                </div>

                <div className="font-display text-lg sm:text-xl font-black text-amber-300 tabular-nums shrink-0">
                  {formatScore(p.score)}
                </div>
              </div>
            );
          })}

          {/* Show current player's own rank if outside top 8 at a big event */}
          {room.me &&
            (() => {
              const myRankIdx = room.leaderboard.findIndex((p) => p.id === room.me?.id);
              if (myRankIdx < 8) return null;
              const p = room.leaderboard[myRankIdx];
              return (
                <>
                  <div className="text-center text-xs text-white/40 font-bold py-0.5">• • •</div>
                  <div className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/20 border-cyan-300/60">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 text-center font-display font-black text-lg shrink-0">
                        #{myRankIdx + 1}
                      </span>
                      <span className="text-2xl shrink-0">{p.avatar}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-sm sm:text-base text-white truncate">
                          {p.name} (ты)
                        </div>
                      </div>
                    </div>
                    <div className="font-display text-lg sm:text-xl font-black text-amber-300 tabular-nums shrink-0">
                      {formatScore(p.score)}
                    </div>
                  </div>
                </>
              );
            })()}
        </div>

        {/* Next Step CTA */}
        <div className="mt-6 flex justify-center">
          {room.isHost ? (
            <button
              type="button"
              onClick={onNext}
              className="arcade-btn w-full sm:w-auto sm:min-w-[300px] px-8 py-4 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-500 text-white font-display font-black text-lg shadow-[0_6px_0_#581c87,0_14px_32px_rgba(168,85,247,0.45)] hover:brightness-110 flex items-center justify-center gap-2.5"
            >
              {isLastQuestion ? (
                <>
                  ПОКАЗАТЬ ПОБЕДИТЕЛЯ! 🏆
                </>
              ) : (
                <>
                  СЛЕДУЮЩИЙ ВОПРОС
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          ) : (
            <div className="glass-pill px-5 py-3 rounded-2xl text-sm font-bold text-cyan-200 flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-fuchsia-400 animate-ping" />
              Ждём, пока ведущий перейдёт {isLastQuestion ? 'к финалу 🏆' : 'к следующему вопросу...'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
