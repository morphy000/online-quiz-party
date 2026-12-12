import React, { useEffect, useRef, useState } from 'react';
import { realtime } from './lib/realtime';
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
}

export default function App() {
  const [quizzes, setQuizzes] = useState<QuizPack[]>(DEFAULT_QUIZZES);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const initialRoomCode = useRef<string>(
    new URLSearchParams(window.location.search).get('room')?.toUpperCase() || ''
  );

  // Unlock Web Audio on first user interaction anywhere in the app
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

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

  // Subscribe to room state updates (Socket.IO in server mode, PeerJS WebRTC in GitHub Pages mode)
  useEffect(() => {
    const handleRoomState = (nextState: RoomState) => {
      setClockOffsetMs(nextState.serverTime - Date.now());
      setRoom(nextState);
      setError('');
      setLoading(false);
    };

    const handleSocketReconnect = () => {
      if (realtime.isPeerMode()) return;
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved: SavedSession = JSON.parse(raw);
        if (saved?.code && saved?.token) {
          realtime.joinRoom({ code: saved.code, token: saved.token }).then((res) => {
            if (res?.error) {
              sessionStorage.removeItem(SESSION_KEY);
            }
          });
        }
      } catch {
        // ignore invalid storage
      }
    };

    return realtime.subscribeState(handleRoomState, handleSocketReconnect);
  }, []);

  const saveSession = (code: string, token: string) => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, token }));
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
      saveSession(res.code, res.token);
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
    const res = await realtime.createRoom(payload);
    setLoading(false);
    if (res?.error) {
      setError(res.error);
      return;
    }
    if (res?.code && res?.token) {
      saveSession(res.code, res.token);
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

      {!room && (
        <HomeScreen
          initialRoomCode={initialRoomCode.current}
          quizzes={quizzes}
          error={error}
          loading={loading}
          onJoinRoom={handleJoinRoom}
          onCreateRoom={handleCreateRoom}
        />
      )}

      {room?.phase === 'LOBBY' && (
        <LobbyScreen
          room={room}
          quizzes={quizzes}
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
