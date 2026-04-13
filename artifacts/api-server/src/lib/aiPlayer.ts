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

export function scheduleAITurn(
  game: GameState,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): void {
  const current = game.players[game.currentPlayerIndex];
  if (!current || !current.isAI || current.bankrupt || game.phase !== "playing") return;

  setTimeout(() => {
    if (game.phase !== "playing") return;
    const player = game.players[game.currentPlayerIndex];
    if (!player || !player.isAI || player.bankrupt) return;

    // Try to propose a trade before rolling (only when AI has properties and sees opportunity)
    const tradeMade = tryAIProposeTrade(game, player.id, emit, onStateChange);
    if (tradeMade) return; // Trade was proposed; the flow continues after it resolves

    // Roll dice
    const result = rollDice(game, player.id);
    if (!result) return;

    emit("dice_rolled", { dice: result.dice, events: result.events, playerId: player.id });
    onStateChange();

    // Handle pending action after a short delay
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

        // After resolving pending action, check if we should build houses
        setTimeout(() => {
          tryBuildHouses(game, player.id);
          onStateChange();

          const next = game.players[game.currentPlayerIndex];
          if (next && next.isAI && !next.bankrupt && game.phase === "playing") {
            scheduleAITurn(game, emit, onStateChange);
          }
        }, AI_ACTION_DELAY_MS);
      }, AI_THINK_DELAY_MS);
    } else {
      setTimeout(() => {
        tryBuildHouses(game, player.id);
        onStateChange();

        const next = game.players[game.currentPlayerIndex];
        if (next && next.isAI && !next.bankrupt && game.phase === "playing") {
          scheduleAITurn(game, emit, onStateChange);
        }
      }, AI_ACTION_DELAY_MS);
    }
  }, AI_THINK_DELAY_MS);
}

// Called when a trade offer targets an AI player — AI evaluates and auto-responds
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
        onStateChange();
      }
    } else {
      rejectTrade(game, aiPlayer.id);
      onStateChange();
    }
  }, AI_TRADE_DELAY_MS);
}

// AI attempts to propose a trade at the start of its turn
// Returns true if a trade was proposed (caller should not roll yet)
function tryAIProposeTrade(
  game: GameState,
  aiPlayerId: string,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): boolean {
  // Only trade occasionally (30% chance per turn) to keep the game flowing
  if (Math.random() > 0.30) return false;
  if (game.pendingTrade || game.pendingAction) return false;

  const aiPlayer = game.players.find(p => p.id === aiPlayerId);
  if (!aiPlayer || aiPlayer.properties.length === 0) return false;

  const activePlayers = game.players.filter(
    p => p.id !== aiPlayerId && !p.bankrupt && p.properties.length > 0
  );
  if (activePlayers.length === 0) return false;

  // Look for a trade that would complete a color group for the AI
  for (const color of Object.keys(COLOR_GROUPS)) {
    const group = COLOR_GROUPS[color];
    const aiOwned = group.filter(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwned.length === 0 || aiOwned.length === group.length) continue;

    const missing = group.filter(id => game.ownership[id] && game.ownership[id].ownerId !== aiPlayerId);
    if (missing.length !== 1) continue; // Only when one property away from completing a group

    const targetSpaceId = missing[0];
    const targetOwner = game.players.find(p => p.id === game.ownership[targetSpaceId]?.ownerId && !p.bankrupt);
    if (!targetOwner) continue;

    // Find something to offer: a property the AI owns that isn't critical to another group
    const offerSpaceId = findOfferableProperty(game, aiPlayerId, color);
    if (offerSpaceId === null) continue;

    const targetSpace = BOARD_SPACES[targetSpaceId];
    const offerSpace = BOARD_SPACES[offerSpaceId];

    // Make sure AI has enough money for any cash component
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

      // If the target is also an AI, schedule their response immediately
      if (targetOwner.isAI) {
        scheduleAITradeResponseAndContinue(game, aiPlayerId, emit, onStateChange);
      } else {
        // Human target — wait for them to respond, then continue turn with a timeout
        scheduleAITradeTimeout(game, aiPlayerId, emit, onStateChange);
      }
      return true;
    }
  }

  return false;
}

// After proposing to another AI, wait for their response then continue this AI's turn
function scheduleAITradeResponseAndContinue(
  game: GameState,
  proposerAIId: string,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): void {
  const trade = game.pendingTrade;
  if (!trade) return;

  const targetAI = game.players.find(p => p.id === trade.toPlayerId && p.isAI);
  if (!targetAI) return;

  setTimeout(() => {
    if (!game.pendingTrade) return; // Already resolved somehow

    const shouldAccept = decideTradeAccept(game, targetAI.id);
    if (shouldAccept) {
      const result = acceptTrade(game, targetAI.id);
      if (result.success) {
        emit("trade_accepted", { events: result.events });
        onStateChange();
      }
    } else {
      rejectTrade(game, targetAI.id);
      onStateChange();
    }

    // Continue the proposer AI's turn (roll dice)
    setTimeout(() => {
      const proposer = game.players[game.currentPlayerIndex];
      if (proposer && proposer.id === proposerAIId && proposer.isAI && game.phase === "playing") {
        scheduleAITurnRoll(game, proposer.id, emit, onStateChange);
      }
    }, AI_ACTION_DELAY_MS);
  }, AI_TRADE_DELAY_MS);
}

// If the AI proposed to a human and they don't respond quickly, cancel and roll anyway
function scheduleAITradeTimeout(
  game: GameState,
  aiPlayerId: string,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): void {
  const TIMEOUT_MS = 15000; // Give human 15 seconds to respond
  setTimeout(() => {
    if (game.pendingTrade?.fromPlayerId === aiPlayerId) {
      // Human didn't respond — AI cancels and rolls
      rejectTrade(game, aiPlayerId);
      onStateChange();
      const player = game.players.find(p => p.id === aiPlayerId);
      if (player && !player.bankrupt && game.phase === "playing") {
        const idx = game.players.indexOf(player);
        if (game.currentPlayerIndex === idx) {
          scheduleAITurnRoll(game, aiPlayerId, emit, onStateChange);
        }
      }
    }
  }, TIMEOUT_MS);
}

// Roll dice and continue the AI turn (used after trade resolution)
function scheduleAITurnRoll(
  game: GameState,
  aiPlayerId: string,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): void {
  setTimeout(() => {
    if (game.phase !== "playing" || game.pendingAction || game.pendingTrade) return;
    const player = game.players.find(p => p.id === aiPlayerId);
    if (!player || player.bankrupt) return;

    const result = rollDice(game, aiPlayerId);
    if (!result) return;

    emit("dice_rolled", { dice: result.dice, events: result.events, playerId: aiPlayerId });
    onStateChange();

    if (game.pendingAction) {
      setTimeout(() => {
        if (game.phase !== "playing" || !game.pendingAction) return;
        if (game.pendingAction.type === "buy_property") {
          if (decidePropertyPurchase(game, aiPlayerId)) {
            const buyResult = buyProperty(game, aiPlayerId);
            emit("property_bought", { events: buyResult.events, playerId: aiPlayerId });
          } else {
            declineBuy(game, aiPlayerId);
          }
          onStateChange();
        }
        setTimeout(() => {
          tryBuildHouses(game, aiPlayerId);
          onStateChange();
          const next = game.players[game.currentPlayerIndex];
          if (next && next.isAI && !next.bankrupt && game.phase === "playing") {
            scheduleAITurn(game, emit, onStateChange);
          }
        }, AI_ACTION_DELAY_MS);
      }, AI_THINK_DELAY_MS);
    } else {
      setTimeout(() => {
        tryBuildHouses(game, aiPlayerId);
        onStateChange();
        const next = game.players[game.currentPlayerIndex];
        if (next && next.isAI && !next.bankrupt && game.phase === "playing") {
          scheduleAITurn(game, emit, onStateChange);
        }
      }, AI_ACTION_DELAY_MS);
    }
  }, AI_THINK_DELAY_MS);
}

// Find a property the AI can offer that isn't critical to completing another group
function findOfferableProperty(game: GameState, aiPlayerId: string, excludeColor: string): number | null {
  const player = game.players.find(p => p.id === aiPlayerId);
  if (!player) return null;

  for (const spaceId of player.properties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color || space.color === excludeColor) continue;

    // Don't offer properties where we own all in the color group (monopoly)
    const group = COLOR_GROUPS[space.color];
    if (!group) continue;
    const aiOwnsAll = group.every(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwnsAll) continue; // Keep monopoly properties

    // Don't offer properties with houses/hotels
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

  // Accept if receiving at least 85% of what we give away
  if (receiveValue < giveValue * 0.85) return false;

  // Don't give away properties if it breaks a monopoly we have
  for (const spaceId of trade.requestProperties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color) continue;
    const group = COLOR_GROUPS[space.color];
    if (!group) continue;
    const aiOwnsAll = group.every(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwnsAll) return false; // Never break a monopoly
  }

  // Don't accept if we'd drop too low on cash
  if (aiPlayer.money - trade.requestMoney < 200) return false;

  return true;
}

function calcPropertyValue(
  game: GameState,
  money: number,
  properties: number[],
  forPlayerId: string
): number {
  let value = money;
  for (const spaceId of properties) {
    const space = BOARD_SPACES[spaceId];
    let propValue = space.price || 0;

    // Bonus multiplier if receiving this property completes a group
    if (space.color) {
      const group = COLOR_GROUPS[space.color];
      if (group) {
        const alreadyOwned = group.filter(id => game.ownership[id]?.ownerId === forPlayerId).length;
        if (alreadyOwned === group.length - 1) propValue *= 2.5; // Completing a group is very valuable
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
  if (!player) return;

  if (player.money < 400) return;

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
