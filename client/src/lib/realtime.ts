import { getSocket } from './socket';
import { PeerMultiplayerEngine } from './peerEngine';
import { QuizQuestion, RoomState } from '../types';

export function isStaticPeerMode(): boolean {
  if (import.meta.env.VITE_STATIC_MODE === 'true') return true;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    return true;
  }
  return false;
}

export interface CreateRoomPayload {
  quizId?: string;
  quizTitle?: string;
  customQuestions?: QuizQuestion[];
  hostName: string;
  hostAvatar: string;
  hostPlays: boolean;
}

export interface JoinRoomPayload {
  code: string;
  name?: string;
  avatar?: string;
  token?: string;
}

export type ConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

class RealtimeTransport {
  private peerEngine: PeerMultiplayerEngine | null = null;
  private readonly staticMode = isStaticPeerMode();

  private ensurePeer(): PeerMultiplayerEngine {
    if (!this.peerEngine) {
      this.peerEngine = new PeerMultiplayerEngine();
    }
    return this.peerEngine;
  }

  isPeerMode(): boolean {
    return this.staticMode;
  }

  getHostQuestions(): QuizQuestion[] | null {
    return this.staticMode && this.peerEngine ? this.peerEngine.getHostQuestions() : null;
  }

  subscribeState(
    onState: (state: RoomState) => void,
    onSocketConnect?: () => void
  ): () => void {
    if (this.staticMode) {
      const engine = this.ensurePeer();
      return engine.onState(onState);
    }

    const socket = getSocket();
    socket.on('room:state', onState);
    if (onSocketConnect) {
      socket.on('connect', onSocketConnect);
      if (socket.connected) onSocketConnect();
    }

    return () => {
      socket.off('room:state', onState);
      if (onSocketConnect) socket.off('connect', onSocketConnect);
    };
  }

  subscribeConnectionStatus(onStatus: (status: ConnectionStatus) => void): () => void {
    if (this.staticMode) {
      return this.ensurePeer().onConnectionStatus(onStatus);
    }
    const socket = getSocket();
    const handleConnect = () => onStatus('connected');
    const handleDisconnect = () => onStatus('reconnecting');
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }

  createRoom(
    payload: CreateRoomPayload
  ): Promise<{ code?: string; token?: string; error?: string }> {
    if (this.staticMode) {
      return this.ensurePeer().createRoom(payload);
    }
    return new Promise((resolve) => {
      getSocket().emit('room:create', payload, resolve);
    });
  }

  joinRoom(
    payload: JoinRoomPayload
  ): Promise<{ code?: string; token?: string; error?: string }> {
    if (this.staticMode) {
      return this.ensurePeer().joinRoom(payload);
    }
    return new Promise((resolve) => {
      getSocket().emit('room:join', payload, resolve);
    });
  }

  startGame(): Promise<{ ok?: boolean; error?: string }> {
    if (this.staticMode) {
      return Promise.resolve(this.ensurePeer().startGame());
    }
    return new Promise((resolve) => {
      getSocket().emit('game:start', {}, resolve);
    });
  }

  updateQuiz(payload: {
    quizId?: string;
    quizTitle?: string;
    customQuestions?: QuizQuestion[];
  }) {
    if (this.staticMode) {
      this.ensurePeer().updateQuiz(payload);
      return;
    }
    getSocket().emit('room:updateQuiz', payload);
  }

  submitAnswer(optionIndex: number) {
    if (this.staticMode) {
      this.ensurePeer().submitAnswer(optionIndex);
      return;
    }
    getSocket().emit('game:answer', { optionIndex });
  }

  forceFinishQuestion() {
    if (this.staticMode) {
      this.ensurePeer().forceFinishQuestion();
      return;
    }
    getSocket().emit('game:finishQuestion', {});
  }

  nextStep() {
    if (this.staticMode) {
      this.ensurePeer().nextStep();
      return;
    }
    getSocket().emit('game:next', {});
  }

  playAgain() {
    if (this.staticMode) {
      this.ensurePeer().playAgain();
      return;
    }
    getSocket().emit('game:playAgain', {});
  }

  leave() {
    if (this.staticMode && this.peerEngine) {
      this.peerEngine.destroy();
    }
  }
}

export const realtime = new RealtimeTransport();
