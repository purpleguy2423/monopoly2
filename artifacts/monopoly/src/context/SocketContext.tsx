import React, { createContext, useContext, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useToast } from "@/hooks/use-toast";

export interface Player {
  id: string;
  name: string;
  color: string;
  position: number;
  money: number;
  properties: number[];
  inJail: boolean;
  jailTurns: number;
  getOutOfJailCards: number;
  isActive: boolean;
  bankrupt: boolean;
  isAI: boolean;
}

export interface PropertyOwnership {
  spaceId: number;
  ownerId: string;
  houses: number;
  hotel: boolean;
  mortgaged: boolean;
}

export interface PendingAction {
  type: "buy_property" | "pay_rent" | "card_drawn";
  spaceId?: number;
  amount?: number;
  cardText?: string;
}

export interface TradeOffer {
  fromPlayerId: string;
  toPlayerId: string;
  offerMoney: number;
  offerProperties: number[];
  requestMoney: number;
  requestProperties: number[];
}

export interface DrawnCard {
  playerName: string;
  playerColor: string;
  cardText: string;
  isChance: boolean;
  seq: number;
}

export interface GameState {
  roomId: string;
  players: Player[];
  currentPlayerIndex: number;
  phase: "waiting" | "playing" | "ended";
  ownership: Record<number, PropertyOwnership>;
  lastDice: [number, number] | null;
  lastMessage: string;
  winner: string | null;
  pendingAction: PendingAction | null;
  pendingTrade: TradeOffer | null;
  lastDrawnCard: DrawnCard | null;
}

interface SocketContextType {
  socket: Socket | null;
  gameState: GameState | null;
  connected: boolean;
  createRoom: (playerName: string) => Promise<string>;
  joinRoom: (roomId: string, playerName: string) => Promise<void>;
  startGame: () => void;
  rollDice: () => void;
  buyProperty: () => void;
  declineBuy: () => void;
  buildHouse: (spaceId: number) => void;
  useJailCard: () => void;
  addAI: () => Promise<void>;
  removeAI: (playerId: string) => void;
  proposeTrade: (offer: Omit<TradeOffer, "fromPlayerId">) => void;
  acceptTrade: () => void;
  rejectTrade: () => void;
  myPlayer: Player | null;
}

const SocketContext = createContext<SocketContextType | null>(null);

// Singleton socket instance
const socket = io(window.location.origin, {
  path: "/socket.io",
  autoConnect: true,
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const { toast } = useToast();

  useEffect(() => {
    function onConnect() {
      setConnected(true);
    }
    function onDisconnect() {
      setConnected(false);
      toast({
        title: "Disconnected",
        description: "Lost connection to the game server.",
        variant: "destructive",
      });
    }

    function onGameState(state: GameState) {
      setGameState(state);
    }

    function onDiceRolled({ dice, events, playerId }: { dice: number[], events: string[], playerId: string }) {
      if (playerId !== socket.id) {
        toast({
          title: "Dice Rolled",
          description: `Rolled ${dice[0]} + ${dice[1]} = ${dice[0] + dice[1]}`,
        });
      }
    }

    function onPropertyBought({ events, playerId }: { events: string[], playerId: string }) {
      if (playerId !== socket.id && events.length > 0) {
        toast({
          title: "Property Purchased",
          description: events[events.length - 1],
        });
      }
    }

    function onPlayerJoined({ playerName }: { playerName: string }) {
      toast({
        title: "Player Joined",
        description: `${playerName} has joined the room.`,
      });
    }

    function onPlayerLeft({ playerId }: { playerId: string }) {
      toast({
        title: "Player Left",
        description: "A player disconnected.",
        variant: "destructive",
      });
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("game_state", onGameState);
    socket.on("dice_rolled", onDiceRolled);
    socket.on("property_bought", onPropertyBought);
    socket.on("player_joined", onPlayerJoined);
    socket.on("player_left", onPlayerLeft);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("game_state", onGameState);
      socket.off("dice_rolled", onDiceRolled);
      socket.off("property_bought", onPropertyBought);
      socket.off("player_joined", onPlayerJoined);
      socket.off("player_left", onPlayerLeft);
    };
  }, [toast]);

  const createRoom = (playerName: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      socket.emit("create_room", { playerName }, (res: any) => {
        if (res.error) return reject(res.error);
        setGameState(res.game);
        resolve(res.roomId);
      });
    });
  };

  const joinRoom = (roomId: string, playerName: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      socket.emit("join_room", { roomId, playerName }, (res: any) => {
        if (res.error) return reject(res.error);
        setGameState(res.game);
        resolve();
      });
    });
  };

  const startGame = () => {
    socket.emit("start_game", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
    });
  };

  const rollDice = () => {
    socket.emit("roll_dice", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
    });
  };

  const buyProperty = () => {
    socket.emit("buy_property", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
      else if (res?.success && res.events.length > 0) {
        toast({ title: "Purchased!", description: res.events[res.events.length - 1] });
      }
    });
  };

  const declineBuy = () => {
    socket.emit("decline_buy", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
    });
  };

  const buildHouse = (spaceId: number) => {
    socket.emit("build_house", { spaceId }, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
      else if (res?.events.length > 0) toast({ title: "Built!", description: res.events[res.events.length - 1] });
    });
  };

  const useJailCard = () => {
    socket.emit("use_jail_card", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
    });
  };

  const addAI = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      socket.emit("add_ai", {}, (res: any) => {
        if (res?.error) { toast({ title: "Error", description: res.error, variant: "destructive" }); reject(res.error); return; }
        resolve();
      });
    });
  };

  const removeAI = (playerId: string) => {
    socket.emit("remove_ai", { playerId }, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
    });
  };

  const proposeTrade = (offer: Omit<TradeOffer, "fromPlayerId">) => {
    socket.emit("propose_trade", offer, (res: any) => {
      if (res?.error) toast({ title: "Trade Error", description: res.error, variant: "destructive" });
      else toast({ title: "Trade Proposed", description: "Waiting for the other player to respond." });
    });
  };

  const acceptTrade = () => {
    socket.emit("accept_trade", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
      else if (res?.events?.length > 0) toast({ title: "Trade Complete!", description: res.events[0] });
    });
  };

  const rejectTrade = () => {
    socket.emit("reject_trade", {}, (res: any) => {
      if (res?.error) toast({ title: "Error", description: res.error, variant: "destructive" });
    });
  };

  const myPlayer = gameState?.players.find(p => p.id === socket.id) || null;

  return (
    <SocketContext.Provider
      value={{
        socket,
        gameState,
        connected,
        createRoom,
        joinRoom,
        startGame,
        rollDice,
        buyProperty,
        declineBuy,
        buildHouse,
        useJailCard,
        addAI,
        removeAI,
        proposeTrade,
        acceptTrade,
        rejectTrade,
        myPlayer,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within a SocketProvider");
  return ctx;
};
