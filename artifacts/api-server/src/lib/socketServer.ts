import { Server as SocketServer } from "socket.io";
import { type Server as HttpServer } from "http";
import {
  createGame,
  addPlayer,
  removePlayer,
  startGame,
  rollDice,
  buyProperty,
  declineBuy,
  buildHouse,
  useGetOutOfJailCard,
  type GameState,
} from "./gameEngine.js";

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
      io.to(roomId).emit("game_state", game);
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
      io.to(roomId).emit("game_state", game);
      io.to(roomId).emit("player_joined", { playerName: player.name, playerCount: game.players.length });
      console.log(`${playerName} joined room ${roomId}`);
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
      io.to(roomId).emit("game_state", game);
      io.to(roomId).emit("game_started", {});
    });

    socket.on("roll_dice", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = rollDice(game, socket.id);
      if (!result) { cb?.({ error: "Not your turn or game not active" }); return; }
      cb?.({ success: true, dice: result.dice, events: result.events });
      io.to(roomId).emit("game_state", game);
      io.to(roomId).emit("dice_rolled", { dice: result.dice, events: result.events, playerId: socket.id });
    });

    socket.on("buy_property", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = buyProperty(game, socket.id);
      cb?.({ success: result.success, events: result.events });
      io.to(roomId).emit("game_state", game);
      io.to(roomId).emit("property_bought", { events: result.events, playerId: socket.id });
    });

    socket.on("decline_buy", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = declineBuy(game, socket.id);
      cb?.({ success: true, events: result.events });
      io.to(roomId).emit("game_state", game);
    });

    socket.on("build_house", ({ spaceId }: { spaceId: number }, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = buildHouse(game, socket.id, spaceId);
      cb?.({ success: result.success, events: result.events });
      if (result.success) {
        io.to(roomId).emit("game_state", game);
      }
    });

    socket.on("use_jail_card", (_: any, cb: Function) => {
      const roomId = playerRooms.get(socket.id);
      if (!roomId) { cb?.({ error: "Not in a room" }); return; }
      const game = games.get(roomId);
      if (!game) { cb?.({ error: "Room not found" }); return; }
      const result = useGetOutOfJailCard(game, socket.id);
      cb?.({ success: result.success, events: result.events });
      if (result.success) {
        io.to(roomId).emit("game_state", game);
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
          io.to(roomId).emit("game_state", game);
          if (game.players.length === 0) {
            games.delete(roomId);
            console.log(`Room ${roomId} deleted (empty)`);
          }
        }
        playerRooms.delete(socket.id);
      }
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}
