import React, { useState } from 'react';
import { Sparkles, Users, Zap, Timer, Trophy, Pencil, Play } from 'lucide-react';
import { AVATARS, QuizPack, QuizQuestion } from '../types';
import { QuizEditorModal } from './QuizEditorModal';

interface HomeScreenProps {
  initialRoomCode: string;
  quizzes: QuizPack[];
  error: string;
  loading: boolean;
  onClearError?: () => void;
  onJoinRoom: (code: string, name: string, avatar: string) => void;
  onCreateRoom: (payload: {
    quizId?: string;
    quizTitle?: string;
    customQuestions?: QuizQuestion[];
    hostName: string;
    hostAvatar: string;
    hostPlays: boolean;
  }) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  initialRoomCode,
  quizzes,
  error,
  loading,
  onClearError,
  onJoinRoom,
  onCreateRoom
}) => {
  const [tab, setTab] = useState<'join' | 'create'>('join');
  const [roomCode, setRoomCode] = useState(initialRoomCode.toUpperCase());
  const [playerName, setPlayerName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);

  const [selectedQuizId, setSelectedQuizId] = useState(quizzes[0]?.id || 'evening-mix');
  const [customQuiz, setCustomQuiz] = useState<{ title: string; questions: QuizQuestion[] } | null>(
    null
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [hostPlays, setHostPlays] = useState(true);

  const selectedPack = quizzes.find((q) => q.id === selectedQuizId) || quizzes[0];

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim() || !playerName.trim()) return;
    onJoinRoom(roomCode.trim().toUpperCase(), playerName.trim(), avatar);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom({
      quizId: customQuiz ? undefined : selectedQuizId,
      quizTitle: customQuiz ? customQuiz.title : selectedPack?.title,
      customQuestions: customQuiz ? customQuiz.questions : undefined,
      hostName: playerName.trim() || 'Ведущий',
      hostAvatar: avatar,
      hostPlays
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 relative">
      {/* Hero Title */}
      <div className="text-center max-w-2xl mb-7">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass-pill text-xs sm:text-sm font-bold text-cyan-200 mb-4">
          <Sparkles className="w-4 h-4 text-amber-300" />
          Онлайн-квиз с друзьями в реальном времени
        </div>
        <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-fuchsia-200 to-cyan-300 drop-shadow-[0_6px_25px_rgba(192,132,252,0.4)]">
          КВИЗ ПАТИ ⚡
        </h1>
        <p className="mt-3 text-white/70 text-sm sm:text-base font-medium">
          Создай комнату, скинь ссылку друзьям и проверьте, кто отвечает быстрее и точнее!
        </p>

        {/* Feature pills */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold">
          <span className="glass-pill px-3.5 py-1.5 rounded-full flex items-center gap-1.5 text-cyan-200">
            <Timer className="w-3.5 h-3.5 text-cyan-400" /> 20 сек на вопрос
          </span>
          <span className="glass-pill px-3.5 py-1.5 rounded-full flex items-center gap-1.5 text-amber-200">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> До 10 баллов за скорость
          </span>
          <span className="glass-pill px-3.5 py-1.5 rounded-full flex items-center gap-1.5 text-pink-200">
            <Trophy className="w-3.5 h-3.5 text-pink-400" /> Фанфары и тортик победителю 🎂
          </span>
        </div>
      </div>

      {/* Main Liquid-Glass Card */}
      <div className="glass-card w-full max-w-xl rounded-[2rem] p-5 sm:p-7">
        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-black/30 border border-white/10 mb-6">
          <button
            type="button"
            onClick={() => {
              setTab('join');
              onClearError?.();
            }}
            className={`py-3 rounded-xl font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition ${
              tab === 'join'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30'
                : 'text-white/65 hover:text-white hover:bg-white/5'
            }`}
          >
            <Users className="w-4 h-4" />
            Войти в игру
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('create');
              onClearError?.();
            }}
            className={`py-3 rounded-xl font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition ${
              tab === 'create'
                ? 'bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white shadow-lg shadow-fuchsia-500/30'
                : 'text-white/65 hover:text-white hover:bg-white/5'
            }`}
          >
            <Play className="w-4 h-4" />
            Создать квиз
          </button>
        </div>

        {tab === 'join' ? (
          <form onSubmit={handleJoinSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-white/60 mb-2">
                Код комнаты
              </label>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                maxLength={6}
                placeholder="НАПРИМЕР: K7M4P"
                className="w-full px-5 py-4 rounded-2xl bg-black/30 border-2 border-white/15 focus:border-cyan-400 text-center font-display text-2xl sm:text-3xl font-black tracking-[0.25em] text-white placeholder-white/25 focus:outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-white/60 mb-2">
                Твоё имя
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={20}
                placeholder="Как тебя подписать?"
                className="w-full px-4 py-3.5 rounded-2xl bg-black/30 border border-white/15 focus:border-cyan-400 text-white placeholder-white/35 font-bold text-base focus:outline-none transition"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-white/60 mb-2">
                Выбери аватар
              </label>
              <div className="grid grid-cols-6 gap-2">
                {AVATARS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setAvatar(em)}
                    className={`h-11 rounded-xl text-2xl flex items-center justify-center transition ${
                      avatar === em
                        ? 'bg-gradient-to-br from-cyan-400/35 to-fuchsia-500/35 border-2 border-cyan-300 scale-110 shadow-lg shadow-cyan-500/20'
                        : 'bg-white/5 border border-white/10 hover:bg-white/15'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-sm font-bold text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !roomCode.trim() || !playerName.trim()}
              className="arcade-btn w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 text-white font-display font-black text-lg tracking-wide shadow-[0_6px_0_#1e3a8a,0_14px_30px_rgba(59,130,246,0.4)] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Подключаемся...' : 'ВОЙТИ В КОМНАТУ 🚀'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleCreateSubmit} className="space-y-5">
            {/* Pack picker */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                  Набор вопросов
                </label>
                <button
                  type="button"
                  onClick={() => setEditorOpen(true)}
                  className="text-xs font-bold text-fuchsia-300 hover:text-fuchsia-200 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/30 transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {customQuiz ? 'Редактировать свой' : 'Создать / изменить вопросы'}
                </button>
              </div>

              <div className="space-y-2">
                {customQuiz && (
                  <button
                    type="button"
                    onClick={() => setSelectedQuizId('__custom__')}
                    className={`w-full text-left p-3.5 rounded-2xl border transition flex items-center gap-3 ${
                      selectedQuizId === '__custom__' || customQuiz
                        ? 'bg-fuchsia-500/25 border-fuchsia-400 shadow-lg shadow-fuchsia-500/20'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-2xl">✏️</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white truncate">{customQuiz.title}</div>
                      <div className="text-xs text-fuchsia-200">
                        Твой авторский квиз • {customQuiz.questions.length} вопр.
                      </div>
                    </div>
                  </button>
                )}

                {quizzes.map((pack) => {
                  const active = !customQuiz && selectedQuizId === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => {
                        setCustomQuiz(null);
                        setSelectedQuizId(pack.id);
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition flex items-center gap-3 ${
                        active
                          ? 'bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/20 border-fuchsia-400 shadow-lg shadow-fuchsia-500/15'
                          : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <span className="text-2xl">{pack.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white truncate">{pack.title}</span>
                          <span className="shrink-0 text-xs font-extrabold px-2 py-0.5 rounded-full bg-white/10 text-cyan-200">
                            {pack.questions.length} вопр.
                          </span>
                        </div>
                        <p className="text-xs text-white/60 truncate mt-0.5">{pack.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Host participation toggle */}
            <div className="rounded-2xl bg-black/25 border border-white/10 p-4 space-y-3.5">
              <label className="flex items-center justify-between cursor-pointer select-none">
                <div>
                  <div className="font-bold text-sm text-white">Я тоже участвую как игрок</div>
                  <div className="text-xs text-white/55">
                    Выключи, если хочешь только вести игру на общем экране
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={hostPlays}
                  onChange={(e) => setHostPlays(e.target.checked)}
                  className="w-5 h-5 accent-fuchsia-500 rounded cursor-pointer"
                />
              </label>

              {hostPlays && (
                <div className="pt-2 border-t border-white/10 space-y-3">
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    maxLength={20}
                    placeholder="Твоё имя в игре (например, Макс)"
                    className="w-full px-4 py-3 rounded-xl bg-black/30 border border-white/15 focus:border-fuchsia-400 text-white placeholder-white/35 font-bold text-sm focus:outline-none"
                  />
                  <div className="grid grid-cols-6 gap-1.5">
                    {AVATARS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setAvatar(em)}
                        className={`h-10 rounded-xl text-xl flex items-center justify-center transition ${
                          avatar === em
                            ? 'bg-fuchsia-500/35 border-2 border-fuchsia-300 scale-105'
                            : 'bg-white/5 border border-white/10 hover:bg-white/15'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-sm font-bold text-center">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="arcade-btn w-full py-4 rounded-2xl bg-gradient-to-r from-fuchsia-500 via-pink-500 to-amber-500 text-white font-display font-black text-lg tracking-wide shadow-[0_6px_0_#9d174d,0_14px_30px_rgba(236,72,153,0.4)] hover:brightness-110 disabled:opacity-50"
            >
              {loading ? 'Создаём комнату...' : 'СОЗДАТЬ КОМНАТУ ✨'}
            </button>
          </form>
        )}
      </div>

      {editorOpen && (
        <QuizEditorModal
          initialTitle={customQuiz?.title || selectedPack?.title || 'Мой квиз'}
          initialQuestions={customQuiz?.questions || selectedPack?.questions || []}
          onSave={(title, questions) => {
            setCustomQuiz({ title, questions });
            setEditorOpen(false);
          }}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </div>
  );
};
