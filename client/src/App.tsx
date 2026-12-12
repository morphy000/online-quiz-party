import React, { useEffect, useRef, useState } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { ConnectionStatus, realtime } from './lib/realtime';
import { soundEngine } from './lib/soundEngine';
import { DEFAULT_QUIZZES } from './data/defaultQuizzes';
import { QuizPack, QuizQuestion, RoomState } from './types';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { QuestionScreen } from './components/QuestionScreen';
import { RevealScreen } from './components/RevealScreen';
import { WinnerScreen } from './components/WinnerScreen';

const SESSION_KEY = 'quizparty_session_v1';

interface SavedSession {
  code: string;
  token: string;
  isHost?: boolean;
}

export default function App() {
  const [quizzes, setQuizzes] = useState<QuizPack[]>(DEFAULT_QUIZZES);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [customQuestionsCache, setCustomQuestionsCache] = useState<QuizQuestion[] | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connected');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const initialRoomCode = useRef<string>(
    new URLSearchParams(window.location.search).get('room')?.toUpperCase() || ''
  );

  // Unlock Web Audio on pointer/touch/key interactions (resumes cleanly after mobile screen lock too)
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Prevent Host from accidentally refreshing or closing the room mid-event
  useEffect(() => {
    if (!room?.isHost) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [room?.isHost]);

  // Load quizzes from server API if running with backend (fallback is already bundled DEFAULT_QUIZZES)
  useEffect(() => {
    if (realtime.isPeerMode()) return;
    fetch('/api/quizzes')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.quizzes) && data.quizzes.length > 0) {
          setQuizzes(data.quizzes);
        }
      })
      .catch(() => {});
  }, []);

  // Subscribe to room state and connection status updates
  useEffect(() => {
    const handleRoomState = (nextState: RoomState) => {
      setClockOffsetMs(nextState.serverTime - Date.now());
      setRoom(nextState);
      setConnectionStatus('connected');
      setError('');
      setLoading(false);
    };

    const attemptSessionRestore = () => {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved: SavedSession = JSON.parse(raw);
        if (!saved?.code || !saved?.token) return;
        // In PeerJS static mode, a refreshed Host cannot restore an old closed peer room,
        // but a refreshed Guest CAN automatically rejoin the Host's live room!
        if (realtime.isPeerMode() && saved.isHost) {
          sessionStorage.removeItem(SESSION_KEY);
          return;
        }
        setLoading(true);
        realtime.joinRoom({ code: saved.code, token: saved.token }).then((res) => {
          setLoading(false);
          if (res?.error) {
            sessionStorage.removeItem(SESSION_KEY);
          }
        });
      } catch {
        // ignore invalid storage
      }
    };

    const unsubState = realtime.subscribeState(handleRoomState, attemptSessionRestore);
    const unsubStatus = realtime.subscribeConnectionStatus(setConnectionStatus);

    if (realtime.isPeerMode()) {
      attemptSessionRestore();
    }

    return () => {
      unsubState();
      unsubStatus();
    };
  }, []);

  const saveSession = (code: string, token: string, isHost: boolean) => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, token, isHost }));
    } catch {
      // ignore
    }
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  };

  const clearSession = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const handleJoinRoom = async (code: string, name: string, avatar: string) => {
    soundEngine.unlock();
    setLoading(true);
    setError('');
    const res = await realtime.joinRoom({ code, name, avatar });
    setLoading(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    if (res?.code && res?.token) {
      saveSession(res.code, res.token, false);
    }
  };

  const handleCreateRoom = async (payload: {
    quizId?: string;
    quizTitle?: string;
    customQuestions?: QuizQuestion[];
    hostName: string;
    hostAvatar: string;
    hostPlays: boolean;
  }) => {
    soundEngine.unlock();
    setLoading(true);
    setError('');
    setCustomQuestionsCache(payload.customQuestions || null);
    const res = await realtime.createRoom(payload);
    setLoading(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    if (res?.code && res?.token) {
      saveSession(res.code, res.token, true);
    }
  };

  const handleStartGame = async () => {
    soundEngine.unlock();
    const res = await realtime.startGame();
    if (res?.error) setError(res.error);
  };

  const handleUpdateQuiz = (payload: {
    quizId?: string;
    quizTitle?: string;
    customQuestions?: QuizQuestion[];
  }) => {
    setCustomQuestionsCache(payload.customQuestions || null);
    realtime.updateQuiz(payload);
  };

  const handleSubmitAnswer = (optionIndex: number) => {
    realtime.submitAnswer(optionIndex);
  };

  const handleForceFinish = () => {
    realtime.forceFinishQuestion();
  };

  const handleNext = () => {
    realtime.nextStep();
  };

  const handlePlayAgain = () => {
    soundEngine.stopWinnerMusic();
    realtime.playAgain();
  };

  const handleLeave = () => {
    soundEngine.stopWinnerMusic();
    realtime.leave();
    clearSession();
    setRoom(null);
    setConnectionStatus('connected');
    setError('');
    initialRoomCode.current = '';
  };

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Ambient Glowing Background Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10" aria-hidden="true">
        <div className="absolute -top-32 -left-24 w-96 h-96 rounded-full bg-fuchsia-600/25 blur-[120px] animate-float-slow" />
        <div
          className="absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-cyan-500/20 blur-[130px] animate-float-slow"
          style={{ animationDelay: '1.8s' }}
        />
        <div
          className="absolute -bottom-32 left-1/3 w-96 h-96 rounded-full bg-purple-600/25 blur-[120px] animate-float-slow"
          style={{ animationDelay: '3.2s' }}
        />
      </div>

      {/* Live Reconnection Toast Banner */}
      {room && connectionStatus !== 'connected' && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-amber-500/95 text-[#140e30] font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2">
          {connectionStatus === 'reconnecting' ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Восстанавливаем связь с комнатой...
            </>
          ) : (
            <>
              <WifiOff className="w-4 h-4" />
              Связь потеряна. Обнови страницу, чтобы переподключиться!
            </>
          )}
        </div>
      )}

      {!room && (
        <HomeScreen
          initialRoomCode={initialRoomCode.current}
          quizzes={quizzes}
          error={error}
          loading={loading}
          onClearError={() => setError('')}
          onJoinRoom={handleJoinRoom}
          onCreateRoom={handleCreateRoom}
        />
      )}

      {room?.phase === 'LOBBY' && (
        <LobbyScreen
          room={room}
          quizzes={quizzes}
          currentCustomQuestions={realtime.getHostQuestions() || customQuestionsCache}
          onStartGame={handleStartGame}
          onUpdateQuiz={handleUpdateQuiz}
          onLeave={handleLeave}
        />
      )}

      {room?.phase === 'QUESTION' && (
        <QuestionScreen
          room={room}
          clockOffsetMs={clockOffsetMs}
          onSubmitAnswer={handleSubmitAnswer}
          onForceFinish={handleForceFinish}
        />
      )}

      {room?.phase === 'REVEAL' && <RevealScreen room={room} onNext={handleNext} />}

      {room?.phase === 'FINISHED' && (
        <WinnerScreen room={room} onPlayAgain={handlePlayAgain} onLeave={handleLeave} />
      )}
    </div>
  );
}
