import React, { useEffect, useRef, useState } from 'react';
import { getSocket } from './lib/socket';
import { soundEngine } from './lib/soundEngine';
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
  const [quizzes, setQuizzes] = useState<QuizPack[]>([]);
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

  // Load default quiz packs
  useEffect(() => {
    fetch('/api/quizzes')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.quizzes)) {
          setQuizzes(data.quizzes);
        }
      })
      .catch(() => {});
  }, []);

  // Connect socket & listen for room state updates
  useEffect(() => {
    const socket = getSocket();

    const handleRoomState = (nextState: RoomState) => {
      setClockOffsetMs(nextState.serverTime - Date.now());
      setRoom(nextState);
      setError('');
      setLoading(false);
    };

    const handleConnect = () => {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved: SavedSession = JSON.parse(raw);
        if (saved?.code && saved?.token) {
          socket.emit('room:join', { code: saved.code, token: saved.token }, (res: { error?: string }) => {
            if (res?.error) {
              sessionStorage.removeItem(SESSION_KEY);
            }
          });
        }
      } catch {
        // ignore invalid storage
      }
    };

    socket.on('room:state', handleRoomState);
    socket.on('connect', handleConnect);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('room:state', handleRoomState);
      socket.off('connect', handleConnect);
    };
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

  const handleJoinRoom = (code: string, name: string, avatar: string) => {
    soundEngine.unlock();
    setLoading(true);
    setError('');
    const socket = getSocket();
    socket.emit(
      'room:join',
      { code, name, avatar },
      (res: { error?: string; code?: string; token?: string }) => {
        setLoading(false);
        if (res?.error) {
          setError(res.error);
          return;
        }
        if (res?.code && res?.token) {
          saveSession(res.code, res.token);
        }
      }
    );
  };

  const handleCreateRoom = (payload: {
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
    const socket = getSocket();
    socket.emit(
      'room:create',
      payload,
      (res: { error?: string; code?: string; token?: string }) => {
        setLoading(false);
        if (res?.error) {
          setError(res.error);
          return;
        }
        if (res?.code && res?.token) {
          saveSession(res.code, res.token);
        }
      }
    );
  };

  const handleStartGame = () => {
    soundEngine.unlock();
    const socket = getSocket();
    socket.emit('game:start', {}, (res: { error?: string }) => {
      if (res?.error) setError(res.error);
    });
  };

  const handleUpdateQuiz = (payload: {
    quizId?: string;
    quizTitle?: string;
    customQuestions?: QuizQuestion[];
  }) => {
    const socket = getSocket();
    socket.emit('room:updateQuiz', payload);
  };

  const handleSubmitAnswer = (optionIndex: number) => {
    const socket = getSocket();
    socket.emit('game:answer', { optionIndex });
  };

  const handleForceFinish = () => {
    const socket = getSocket();
    socket.emit('game:finishQuestion', {});
  };

  const handleNext = () => {
    const socket = getSocket();
    socket.emit('game:next', {});
  };

  const handlePlayAgain = () => {
    soundEngine.stopWinnerMusic();
    const socket = getSocket();
    socket.emit('game:playAgain', {});
  };

  const handleLeave = () => {
    soundEngine.stopWinnerMusic();
    clearSession();
    setRoom(null);
    window.location.href = '/';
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
