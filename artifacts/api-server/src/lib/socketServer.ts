import { Server as SocketServer } from "socket.io";
import { type Server as HttpServer } from "http";
import {
  createGame,
  addPlayer,
  addAIPlayer,
  removePlayer,
  startGame,
  rollDice,
  buyProperty,
  declineBuy,
  buildHouse,
  useGetOutOfJailCard,
  proposeTrade,
  acceptTrade,
  rejectTrade,
  type GameState,
} from "./gameEngine.js";
import { scheduleAITurn, scheduleAITradeResponse, releaseAITurnLock } from "./aiPlayer.js";

const games = new Map<string, GameState>();
const playerRooms = new Map<string, string>();

function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export function initSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
    path: "/socket.io",
  });

  const broadcastState = (roomId: string) => {
    const game = games.get(roomId);
    if (game) io.to(roomId).emit("game_state", game);
  };

  // Track when each room's AI turn was last triggered
  const aiLastTriggered = new Map<string, number>();

  const triggerAIIfNeeded = (game: GameState, roomId: string) => {
    const current = game.players[game.currentPlayerIndex];
    if (current && current.isAI && !current.bankrupt && game.phase === "playing" && !game.pendingAction && !game.pendingTrade) {
      aiLastTriggered.set(roomId, Date.now());
      scheduleAITurn(
        game,
        (event, data) => io.to(roomId).emit(event as string, data),
        () => broadcastState(roomId)
      );
    }
  };

  // Watchdog: every 3s, rescue any AI player whose turn has stalled for >7s
  setInterval(() => {
    const now = Date.now();
    for (const [roomId, game] of games) {
      if (game.phase !== "playing" || game.pendingAction || game.pendingTrade) continue;
      const current = game.players[game.currentPlayerIndex];
      if (!current || !current.isAI || current.bankrupt) continue;
      const lastTriggered = aiLastTriggered.get(roomId) || 0;
      if (now - lastTriggered > 7000) {
        console.log(`Watchdog rescuing stuck AI ${current.name} in room ${roomId}`);
        releaseAITurnLock(roomId);
        triggerAIIfNeeded(game, roomId);
      }
    }
  }, 3000);

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on("create_room", ({ playerName }: { playerName: string }, cb: Function) => {
      const roomId = generateRoomId();
      const game = createGame(roomId);
      games.set(roomId, game);
      const player = addPlayer(game, socket.id, playerName || "Player 1");
      if (!player) { cb({ error: "Could not create room" }); return; }
      playerRooms.set(socket.id, roomId);
      socket.join(roomId);
      cb({ roomId, player, game });
      broadcastState(roomId);
      console.log(`Room ${roomId} created by ${playerName}`);
    });

    socket.on("join_room", ({ roomId, playerName }: { roomId: string; playerName: string }, cb: Function) => {
      const game = games.get(roomId);
      if (!game) { cb({ error: "Room not found" }); return; }
      if (game.phase !== "waiting") { cb({ error: "Game already started" }); return; }
      if (game.players.length >= 6) { cb({ error: "Room is full" }); return; }
      const player = addPlayer(game, socket.id, playerName || `Player ${game.players.length + 1}`);
      if (!player) { cb({ error: "Could not join" }); return; }
      playerRooms.set(socket.id, roomId);
      socket.join(roomId);
      cb({ roomId, player, game });
      broadcastState(roomId);
      io.to(roomId).emit("player_joined", { playerName: player.name, playerCount: game.players.length });
      console.log(`${playerName} joined room ${roomId}`);
    });

    socket.on("add_ai", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      if (game.players[0]?.id !== socket.id) { cb?.({ error: "Only the host can add AI" }); return; }
      if (game.phase !== "waiting") { cb?.({ error: "Game already started" }); return; }
      const aiPlayer = addAIPlayer(game);
      if (!aiPlayer) { cb?.({ error: "Cannot add more players" }); return; }
      cb?.({ success: true, player: aiPlayer });
      broadcastState(roomId);
      io.to(roomId).emit("player_joined", { playerName: aiPlayer.name, playerCount: game.players.length });
      console.log(`AI player ${aiPlayer.name} added to room ${roomId}`);
    });

    socket.on("remove_ai", ({ playerId }: { playerId: string }, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      if (game.players[0]?.id !== socket.id) { cb?.({ error: "Only the host can remove AI" }); return; }
      const aiPlayer = game.players.find(p => p.id === playerId && p.isAI);
      if (!aiPlayer) { cb?.({ error: "AI player not found" }); return; }
      removePlayer(game, playerId);
      cb?.({ success: true });
      broadcastState(roomId);
    });

    socket.on("start_game", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      if (game.players[0]?.id !== socket.id) { cb?.({ error: "Only the host can start the game" }); return; }
      const started = startGame(game);
      if (!started) { cb?.({ error: "Need at least 2 players" }); return; }
      cb?.({ success: true });
      broadcastState(roomId);
      io.to(roomId).emit("game_started", {});
      // If first player is AI, schedule their turn
      triggerAIIfNeeded(game, roomId);
    });

    socket.on("roll_dice", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = rollDice(game, socket.id);
      if (!result) { cb?.({ error: "Not your turn or game not active" }); return; }
      cb?.({ success: true, dice: result.dice, events: result.events });
      broadcastState(roomId);
      io.to(roomId).emit("dice_rolled", { dice: result.dice, events: result.events, playerId: socket.id });
      // If no pending action and next player is AI, trigger them
      if (!game.pendingAction) triggerAIIfNeeded(game, roomId);
    });

    socket.on("buy_property", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = buyProperty(game, socket.id);
      cb?.({ success: result.success, events: result.events });
      broadcastState(roomId);
      io.to(roomId).emit("property_bought", { events: result.events, playerId: socket.id });
      triggerAIIfNeeded(game, roomId);
    });

    socket.on("decline_buy", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = declineBuy(game, socket.id);
      cb?.({ success: true, events: result.events });
      broadcastState(roomId);
      triggerAIIfNeeded(game, roomId);
    });

    socket.on("build_house", ({ spaceId }: { spaceId: number }, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = buildHouse(game, socket.id, spaceId);
      cb?.({ success: result.success, events: result.events });
      if (result.success) broadcastState(roomId);
    });

    socket.on("use_jail_card", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = useGetOutOfJailCard(game, socket.id);
      cb?.({ success: result.success, events: result.events });
      if (result.success) broadcastState(roomId);
    });

    socket.on("propose_trade", (offer: { toPlayerId: string; offerMoney: number; offerProperties: number[]; requestMoney: number; requestProperties: number[] }, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = proposeTrade(game, socket.id, offer);
      cb?.({ success: result.success, error: result.error });
      if (result.success) {
        broadcastState(roomId);
        // If the trade target is an AI, schedule their auto-response
        const targetPlayer = game.players.find(p => p.id === offer.toPlayerId);
        if (targetPlayer?.isAI) {
          scheduleAITradeResponse(
            game,
            (event, data) => io.to(roomId).emit(event as string, data),
            () => broadcastState(roomId)
          );
        }
      }
    });

    socket.on("accept_trade", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = acceptTrade(game, socket.id);
      cb?.({ success: result.success, error: result.error, events: result.events });
      if (result.success) {
        broadcastState(roomId);
        io.to(roomId).emit("trade_accepted", { events: result.events });
        releaseAITurnLock(roomId);
        triggerAIIfNeeded(game, roomId);
      }
    });

    socket.on("reject_trade", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = rejectTrade(game, socket.id);
      cb?.({ success: result.success, error: result.error });
      if (result.success) {
        broadcastState(roomId);
        releaseAITurnLock(roomId);
        triggerAIIfNeeded(game, roomId);
      }
    });

    socket.on("get_state", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      cb?.({ game });
    });

    socket.on("disconnect", () => {
      const roomId = playerRooms.get(socket.id);
      if (roomId) {
        const game = games.get(roomId);
        if (game) {
          removePlayer(game, socket.id);
          io.to(roomId).emit("player_left", { playerId: socket.id });
          broadcastState(roomId);
          if (game.players.filter(p => !p.isAI).length === 0) {
            games.delete(roomId);
            console.log(`Room ${roomId} deleted (no human players)`);
          }
        }
        playerRooms.delete(socket.id);
      }
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}
