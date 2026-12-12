import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Play, Users, Sparkles, Timer, Zap, LogOut, Pencil } from 'lucide-react';
import { QuizPack, QuizQuestion, RoomState, pluralizeQuestions } from '../types';
import { QuizEditorModal } from './QuizEditorModal';

interface LobbyScreenProps {
  room: RoomState;
  quizzes: QuizPack[];
  currentCustomQuestions?: QuizQuestion[] | null;
  onStartGame: () => void;
  onUpdateQuiz: (payload: { quizId?: string; quizTitle?: string; customQuestions?: QuizQuestion[] }) => void;
  onLeave: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  quizzes,
  currentCustomQuestions,
  onStartGame,
  onUpdateQuiz,
  onLeave
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [editorOpen, setEditorOpen] = useState(false);

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;

  useEffect(() => {
    QRCode.toDataURL(inviteUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f102e', light: '#ffffff' }
    })
      .then(setQrUrl)
      .catch(() => {});
  }, [inviteUrl]);

  const copyText = async (text: string, which: 'code' | 'link') => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore
      }
    }
    if (which === 'code') {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } else {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  return (
    <div className="min-h-screen px-4 py-6 sm:py-10 flex flex-col items-center">
      <div className="w-full max-w-4xl space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xl sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-cyan-300">
              КВИЗ ПАТИ ⚡
            </span>
            <span className="glass-pill px-3 py-1 rounded-full text-xs font-bold text-fuchsia-200">
              {room.quizTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={onLeave}
            className="glass-pill px-3.5 py-2 rounded-xl text-xs font-bold text-white/75 hover:text-white hover:bg-white/15 flex items-center gap-1.5 transition"
          >
            <LogOut className="w-4 h-4" />
            Выйти
          </button>
        </div>

        {/* Invite & Code Hero Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-8 glass-card rounded-3xl p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs uppercase tracking-widest font-extrabold text-cyan-300 mb-1">
                Код комнаты для друзей
              </div>
              <div className="flex flex-wrap items-center gap-4 my-2">
                <div className="font-display text-4xl sm:text-6xl font-black tracking-[0.22em] text-white drop-shadow-[0_4px_20px_rgba(56,189,248,0.45)]">
                  {room.code}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(room.code, 'code')}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-bold flex items-center gap-2 transition"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" /> Скопировано
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Код
                    </>
                  )}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => copyText(inviteUrl, 'link')}
                  className="arcade-btn px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-cyan-500/25 hover:brightness-110"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4" /> Ссылка скопирована!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Скопировать ссылку-приглашение
                    </>
                  )}
                </button>
                <span className="text-xs text-white/50 break-all">{inviteUrl}</span>
              </div>
            </div>

            {/* Rules strip */}
            <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap gap-3 text-xs font-bold text-white/80">
              <span className="flex items-center gap-1.5 bg-white/5 px-3 py-1.5 rounded-xl">
                <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" /> {room.totalQuestions}{' '}
                {pluralizeQuestions(room.totalQuestions)}
              </span>
              <span className="flex items-center gap-1.5 bg-white/5 px-3 py-1.5 rounded-xl">
                <Timer className="w-3.5 h-3.5 text-cyan-400" /> 20 сек на каждый
              </span>
              <span className="flex items-center gap-1.5 bg-white/5 px-3 py-1.5 rounded-xl">
                <Zap className="w-3.5 h-3.5 text-amber-400" /> Макс. 10 баллов за скорость
              </span>
            </div>
          </div>

          {/* QR Code card */}
          <div className="md:col-span-4 glass-card rounded-3xl p-5 flex flex-col items-center justify-center text-center">
            {qrUrl ? (
              <div className="p-2.5 bg-white rounded-2xl shadow-xl">
                <img src={qrUrl} alt="QR-код комнаты" className="w-36 h-36 sm:w-40 sm:h-40 rounded-lg" />
              </div>
            ) : (
              <div className="w-40 h-40 rounded-2xl bg-white/10 animate-pulse" />
            )}
            <p className="mt-3 text-xs font-bold text-white/70">
              Отсканируй камерой телефона, чтобы мгновенно зайти
            </p>
          </div>
        </div>

        {/* Host Pack Switcher */}
        {room.isHost && (
          <div className="glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase font-extrabold tracking-wider text-white/55 mr-1">
                Набор:
              </span>
              {quizzes.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onUpdateQuiz({ quizId: q.id })}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                    room.quizTitle === q.title
                      ? 'bg-fuchsia-500/30 border-fuchsia-400 text-white'
                      : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/15'
                  }`}
                >
                  {q.emoji} {q.title}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 flex items-center gap-1.5 transition"
            >
              <Pencil className="w-3.5 h-3.5" />
              Свои вопросы
            </button>
          </div>
        )}

        {/* Players Grid */}
        <div className="glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-400" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                Игроки в комнате
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 font-extrabold text-sm">
              {room.leaderboard.length}
            </span>
          </div>

          {room.leaderboard.length === 0 ? (
            <div className="py-10 text-center text-white/55 font-semibold">
              Пока никого нет — отправь код <span className="text-white font-black">{room.code}</span>{' '}
              друзьям!
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {room.leaderboard.map((player) => {
                const isMe = room.me?.id === player.id;
                return (
                  <div
                    key={player.id}
                    className={`rounded-2xl p-3.5 border flex items-center gap-3 transition animate-banner-pop ${
                      isMe
                        ? 'bg-gradient-to-br from-fuchsia-500/25 to-cyan-500/20 border-cyan-300/60 shadow-lg shadow-cyan-500/10'
                        : 'bg-white/[0.06] border-white/10'
                    }`}
                  >
                    <span className="text-3xl shrink-0">{player.avatar}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate flex items-center gap-1">
                        {player.name}
                        {player.isHost && <span title="Ведущий">👑</span>}
                      </div>
                      <div className="text-[11px] font-bold text-emerald-300">
                        {isMe ? 'Это ты' : player.connected ? 'Готов!' : 'Переподкл...'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Start Game CTA */}
          <div className="mt-7 flex flex-col items-center">
            {room.isHost ? (
              <button
                type="button"
                onClick={onStartGame}
                disabled={room.leaderboard.length === 0}
                className="arcade-btn w-full sm:w-auto sm:min-w-[320px] px-10 py-4 rounded-2xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 text-[#071521] font-display font-black text-xl tracking-wide shadow-[0_6px_0_#0f766e,0_16px_36px_rgba(20,184,166,0.45)] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
              >
                <Play className="w-6 h-6 fill-current" />
                НАЧАТЬ КВИЗ!
              </button>
            ) : (
              <div className="glass-pill px-6 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-cyan-200 flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-cyan-400 animate-ping" />
                Ждём, пока ведущий запустит игру...
              </div>
            )}
          </div>
        </div>
      </div>

      {editorOpen && (
        <QuizEditorModal
          initialTitle={room.quizTitle}
          initialQuestions={
            currentCustomQuestions ||
            quizzes.find((q) => q.title === room.quizTitle)?.questions ||
            []
          }
          onSave={(title, questions) => {
            onUpdateQuiz({ quizTitle: title, customQuestions: questions });
            setEditorOpen(false);
          }}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </div>
  );
};
