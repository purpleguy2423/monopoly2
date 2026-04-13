import {
  type GameState,
  rollDice,
  buyProperty,
  declineBuy,
  buildHouse,
  proposeTrade,
  acceptTrade,
  rejectTrade,
} from "./gameEngine.js";
import { BOARD_SPACES, COLOR_GROUPS } from "./monopolyBoard.js";

const AI_THINK_DELAY_MS = 1200;
const AI_ACTION_DELAY_MS = 800;
const AI_TRADE_DELAY_MS = 1500;

// Tracks which rooms have an AI turn actively scheduled to prevent double-scheduling
const aiTurnInProgress = new Map<string, string>(); // roomId -> playerId

// Call this from socketServer when a human action resolves an AI's pending trade
export function releaseAITurnLock(roomId: string): void {
  aiTurnInProgress.delete(roomId);
}

export function scheduleAITurn(
  game: GameState,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void,
  canProposeTrade = true
): void {
  const current = game.players[game.currentPlayerIndex];
  if (!current || !current.isAI || current.bankrupt || game.phase !== "playing") return;

  // Prevent double-scheduling the same player in the same room
  const inProgress = aiTurnInProgress.get(game.roomId);
  if (inProgress === current.id) return;
  aiTurnInProgress.set(game.roomId, current.id);

  setTimeout(() => {
    // Re-validate state hasn't changed while we waited
    if (game.phase !== "playing" || game.pendingAction) {
      aiTurnInProgress.delete(game.roomId);
      return;
    }
    const player = game.players[game.currentPlayerIndex];
    if (!player || !player.isAI || player.bankrupt || player.id !== current.id) {
      aiTurnInProgress.delete(game.roomId);
      return;
    }

    // Try to propose a trade (only if allowed and no trade active)
    if (canProposeTrade && !game.pendingTrade) {
      const tradeMade = tryAIProposeTrade(game, player.id, emit, onStateChange);
      if (tradeMade) {
        // Don't clear inProgress yet — trade resolution will clear it and resume
        return;
      }
    }

    // Roll dice
    aiTurnInProgress.delete(game.roomId);
    const result = rollDice(game, player.id);
    if (!result) return;

    emit("dice_rolled", { dice: result.dice, events: result.events, playerId: player.id });
    onStateChange();

    if (game.pendingAction) {
      setTimeout(() => {
        if (game.phase !== "playing" || !game.pendingAction) return;

        if (game.pendingAction.type === "buy_property") {
          const shouldBuy = decidePropertyPurchase(game, player.id);
          if (shouldBuy) {
            const buyResult = buyProperty(game, player.id);
            emit("property_bought", { events: buyResult.events, playerId: player.id });
          } else {
            declineBuy(game, player.id);
          }
          onStateChange();
        }

        setTimeout(() => {
          tryBuildHouses(game, player.id);
          onStateChange();
          chainNextAI(game, emit, onStateChange);
        }, AI_ACTION_DELAY_MS);
      }, AI_THINK_DELAY_MS);
    } else {
      setTimeout(() => {
        tryBuildHouses(game, player.id);
        onStateChange();
        chainNextAI(game, emit, onStateChange);
      }, AI_ACTION_DELAY_MS);
    }
  }, AI_THINK_DELAY_MS);
}

// Called when a trade offer targets an AI player — evaluates and auto-responds
export function scheduleAITradeResponse(
  game: GameState,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): void {
  const trade = game.pendingTrade;
  if (!trade) return;

  const aiPlayer = game.players.find(p => p.id === trade.toPlayerId && p.isAI);
  if (!aiPlayer) return;

  setTimeout(() => {
    if (!game.pendingTrade || game.pendingTrade.toPlayerId !== aiPlayer.id) return;

    const shouldAccept = decideTradeAccept(game, aiPlayer.id);
    if (shouldAccept) {
      const result = acceptTrade(game, aiPlayer.id);
      if (result.success) {
        emit("trade_accepted", { events: result.events });
      }
    } else {
      rejectTrade(game, aiPlayer.id);
    }
    onStateChange();
    // Let the watchdog or triggerAIIfNeeded resume the proposer's turn
  }, AI_TRADE_DELAY_MS);
}

// Chain to the next AI player's turn if applicable
function chainNextAI(
  game: GameState,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): void {
  const next = game.players[game.currentPlayerIndex];
  if (next && next.isAI && !next.bankrupt && game.phase === "playing" && !game.pendingTrade) {
    scheduleAITurn(game, emit, onStateChange);
  }
}

function tryAIProposeTrade(
  game: GameState,
  aiPlayerId: string,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): boolean {
  if (Math.random() > 0.25) return false;
  if (game.pendingTrade || game.pendingAction) return false;

  const aiPlayer = game.players.find(p => p.id === aiPlayerId);
  if (!aiPlayer || aiPlayer.properties.length === 0) return false;

  const activePlayers = game.players.filter(
    p => p.id !== aiPlayerId && !p.bankrupt && p.properties.length > 0
  );
  if (activePlayers.length === 0) return false;

  for (const color of Object.keys(COLOR_GROUPS)) {
    const group = COLOR_GROUPS[color];
    const aiOwned = group.filter(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwned.length === 0 || aiOwned.length === group.length) continue;

    const missing = group.filter(id => game.ownership[id] && game.ownership[id].ownerId !== aiPlayerId);
    if (missing.length !== 1) continue;

    const targetSpaceId = missing[0];
    const targetOwner = game.players.find(
      p => p.id === game.ownership[targetSpaceId]?.ownerId && !p.bankrupt
    );
    if (!targetOwner) continue;

    const offerSpaceId = findOfferableProperty(game, aiPlayerId, color);
    if (offerSpaceId === null) continue;

    const targetSpace = BOARD_SPACES[targetSpaceId];
    const offerSpace = BOARD_SPACES[offerSpaceId];
    const priceDiff = (targetSpace.price || 0) - (offerSpace.price || 0);
    const offerMoney = priceDiff > 0 ? Math.min(priceDiff, aiPlayer.money - 400) : 0;
    if (offerMoney < 0 || aiPlayer.money - offerMoney < 300) continue;

    const result = proposeTrade(game, aiPlayerId, {
      toPlayerId: targetOwner.id,
      offerMoney,
      offerProperties: [offerSpaceId],
      requestMoney: 0,
      requestProperties: [targetSpaceId],
    });

    if (result.success) {
      onStateChange();

      if (targetOwner.isAI) {
        // AI-to-AI: target responds, then resume proposer's turn
        setTimeout(() => {
          if (!game.pendingTrade || game.pendingTrade.fromPlayerId !== aiPlayerId) {
            aiTurnInProgress.delete(game.roomId);
            return;
          }
          const shouldAccept = decideTradeAccept(game, targetOwner.id);
          if (shouldAccept) {
            const r = acceptTrade(game, targetOwner.id);
            if (r.success) emit("trade_accepted", { events: r.events });
          } else {
            rejectTrade(game, targetOwner.id);
          }
          onStateChange();

          // Resume the proposer's turn (no trade proposal this time)
          aiTurnInProgress.delete(game.roomId);
          setTimeout(() => {
            scheduleAITurn(game, emit, onStateChange, false);
          }, AI_ACTION_DELAY_MS);
        }, AI_TRADE_DELAY_MS);
      }
      // Human target: the socket reject_trade/accept_trade handlers will resume via triggerAIIfNeeded
      // The inProgress lock will be released there too
      return true;
    }
  }

  return false;
}

function findOfferableProperty(game: GameState, aiPlayerId: string, excludeColor: string): number | null {
  const player = game.players.find(p => p.id === aiPlayerId);
  if (!player) return null;

  for (const spaceId of player.properties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color || space.color === excludeColor) continue;

    const group = COLOR_GROUPS[space.color];
    if (!group) continue;
    const aiOwnsAll = group.every(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwnsAll) continue;

    const ownership = game.ownership[spaceId];
    if (ownership && (ownership.houses > 0 || ownership.hotel)) continue;

    return spaceId;
  }
  return null;
}

function decideTradeAccept(game: GameState, aiPlayerId: string): boolean {
  const trade = game.pendingTrade;
  if (!trade) return false;

  const aiPlayer = game.players.find(p => p.id === aiPlayerId);
  if (!aiPlayer) return false;

  const receiveValue = calcPropertyValue(game, trade.offerMoney, trade.offerProperties, aiPlayerId);
  const giveValue = calcPropertyValue(game, trade.requestMoney, trade.requestProperties, aiPlayerId);

  if (receiveValue < giveValue * 0.85) return false;

  for (const spaceId of trade.requestProperties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color) continue;
    const group = COLOR_GROUPS[space.color];
    if (!group) continue;
    const aiOwnsAll = group.every(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwnsAll) return false;
  }

  if (aiPlayer.money - trade.requestMoney < 200) return false;

  return true;
}

function calcPropertyValue(game: GameState, money: number, properties: number[], forPlayerId: string): number {
  let value = money;
  for (const spaceId of properties) {
    const space = BOARD_SPACES[spaceId];
    let propValue = space.price || 0;

    if (space.color) {
      const group = COLOR_GROUPS[space.color];
      if (group) {
        const alreadyOwned = group.filter(id => game.ownership[id]?.ownerId === forPlayerId).length;
        if (alreadyOwned === group.length - 1) propValue *= 2.5;
        else if (alreadyOwned > 0) propValue *= 1.3;
      }
    }

    const ownership = game.ownership[spaceId];
    if (ownership) {
      propValue += (ownership.houses * (space.houseCost || 0)) * 0.5;
      if (ownership.hotel) propValue += (space.hotelCost || 0) * 0.5;
    }
    value += propValue;
  }
  return value;
}

function decidePropertyPurchase(game: GameState, playerId: string): boolean {
  if (!game.pendingAction || game.pendingAction.spaceId === undefined) return false;
  const player = game.players.find(p => p.id === playerId);
  if (!player) return false;

  const { spaceId, amount } = game.pendingAction;
  if (amount === undefined) return false;
  if (player.money - amount < 200) return false;

  const space = BOARD_SPACES[spaceId];
  if (space.type === "railroad") return true;
  if (space.type === "utility") return true;

  if (space.color) {
    const colorGroup = COLOR_GROUPS[space.color];
    const ownedInGroup = colorGroup.filter(id => game.ownership[id]?.ownerId === playerId).length;
    if (ownedInGroup > 0) return true;
    if (amount <= 200) return true;
    if (amount <= 300 && player.money > 800) return true;
    if (amount > 300 && player.money > 1200) return true;
  }

  return false;
}

function tryBuildHouses(game: GameState, playerId: string): void {
  const player = game.players.find(p => p.id === playerId);
  if (!player || player.money < 400) return;

  for (const spaceId of player.properties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color || !space.houseCost) continue;

    const colorGroup = COLOR_GROUPS[space.color];
    if (!colorGroup) continue;

    const ownsAll = colorGroup.every(id => game.ownership[id]?.ownerId === playerId);
    if (!ownsAll) continue;

    const ownership = game.ownership[spaceId];
    if (!ownership || ownership.hotel || ownership.houses >= 2) continue;
    if (player.money < space.houseCost + 300) continue;

    buildHouse(game, playerId, spaceId);
    break;
  }
}
