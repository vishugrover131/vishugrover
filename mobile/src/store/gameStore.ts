import { create } from "zustand";
import type { PublicProfile } from "@/types/database";

interface GameState {
  sessionId: string | null;
  opponentProfileId: string | null;
  /** Opponent's limited public profile, shown as a hint card during/after the game. */
  opponentPublicProfile: PublicProfile | null;
  myPosition: number;
  opponentPosition: number;
  isMyTurn: boolean;
  setActiveGame: (sessionId: string, opponentProfileId: string) => void;
  setOpponentPublicProfile: (profile: PublicProfile | null) => void;
  setPositions: (mine: number, opponent: number) => void;
  setIsMyTurn: (value: boolean) => void;
  clearGame: () => void;
}

/** Global game-in-progress state (current session/opponent/board positions). */
export const useGameStore = create<GameState>((set) => ({
  sessionId: null,
  opponentProfileId: null,
  opponentPublicProfile: null,
  myPosition: 0,
  opponentPosition: 0,
  isMyTurn: false,
  setActiveGame: (sessionId, opponentProfileId) => set({ sessionId, opponentProfileId }),
  setOpponentPublicProfile: (profile) => set({ opponentPublicProfile: profile }),
  setPositions: (mine, opponent) => set({ myPosition: mine, opponentPosition: opponent }),
  setIsMyTurn: (value) => set({ isMyTurn: value }),
  clearGame: () =>
    set({
      sessionId: null,
      opponentProfileId: null,
      opponentPublicProfile: null,
      myPosition: 0,
      opponentPosition: 0,
      isMyTurn: false,
    }),
}));
