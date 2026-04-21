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

// Strategic property weights — orange/red/yellow have the best ROI in Monopoly,
// dark blue is the highest rent. Light blue and brown are cheap completers.
const COLOR_PRIORITY: Record<string, number> = {
  orange: 1.6,
  red: 1.5,
  yellow: 1.4,
  darkblue: 1.45,
  green: 1.2,
  pink: 1.25,
  lightblue: 1.15,
  brown: 1.1,
};

const aiTurnInProgress = new Map<string, string>();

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

  const inProgress = aiTurnInProgress.get(game.roomId);
  if (inProgress === current.id) return;
  aiTurnInProgress.set(game.roomId, current.id);

  setTimeout(() => {
    if (game.phase !== "playing" || game.pendingAction) {
      aiTurnInProgress.delete(game.roomId);
      return;
    }
    const player = game.players[game.currentPlayerIndex];
    if (!player || !player.isAI || player.bankrupt || player.id !== current.id) {
      aiTurnInProgress.delete(game.roomId);
      return;
    }

    if (canProposeTrade && !game.pendingTrade) {
      const tradeMade = tryAIProposeTrade(game, player.id, emit, onStateChange);
      if (tradeMade) return;
    }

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
          tryBuildHouses(game, player.id, emit);
          onStateChange();
          chainNextAI(game, emit, onStateChange);
        }, AI_ACTION_DELAY_MS);
      }, AI_THINK_DELAY_MS);
    } else {
      setTimeout(() => {
        tryBuildHouses(game, player.id, emit);
        onStateChange();
        chainNextAI(game, emit, onStateChange);
      }, AI_ACTION_DELAY_MS);
    }
  }, AI_THINK_DELAY_MS);
}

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
      if (result.success) emit("trade_accepted", { events: result.events });
    } else {
      rejectTrade(game, aiPlayer.id);
    }
    onStateChange();
  }, AI_TRADE_DELAY_MS);
}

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

// ------------------------------------------------------------------
// PROPERTY PURCHASE — aggressive, prioritises monopolies
// ------------------------------------------------------------------
function decidePropertyPurchase(game: GameState, playerId: string): boolean {
  if (!game.pendingAction || game.pendingAction.spaceId === undefined) return false;
  const player = game.players.find(p => p.id === playerId);
  if (!player) return false;

  const { spaceId, amount } = game.pendingAction;
  if (amount === undefined) return false;

  // Cash reserve scales with game progress: keep less in early game, more late game
  const totalProps = Object.keys(game.ownership).length;
  const earlyGame = totalProps < 12;
  const minReserve = earlyGame ? 80 : player.money > 1500 ? 250 : 150;
  if (player.money - amount < minReserve) return false;

  const space = BOARD_SPACES[spaceId];

  // Railroads — value increases with how many we already own
  if (space.type === "railroad") {
    const owned = countOwnedByType(game, playerId, "railroad");
    // Always buy 1st & 2nd; buy 3rd/4th if reasonable cash
    if (owned >= 1) return true;
    return player.money - amount >= minReserve;
  }

  // Utilities — only worth grabbing if it completes the pair or cheap
  if (space.type === "utility") {
    const owned = countOwnedByType(game, playerId, "utility");
    if (owned >= 1) return true;
    return amount <= 150 && player.money > 400;
  }

  if (space.color) {
    const group = COLOR_GROUPS[space.color];
    const ownedInGroup = group.filter(id => game.ownership[id]?.ownerId === playerId).length;
    const blockedByOpponent = group.some(
      id => game.ownership[id] && game.ownership[id].ownerId !== playerId
    );

    // Completes a monopoly — buy at almost any cost
    if (ownedInGroup === group.length - 1) {
      return player.money - amount >= 50;
    }

    // Already own 1+ in the group — strong buy
    if (ownedInGroup > 0) return true;

    // Opponent already started this group and blocks our monopoly potential
    if (blockedByOpponent && group.length === 2) return false; // 2-prop groups are useless if blocked

    // Fresh property: weigh by color priority
    const priority = COLOR_PRIORITY[space.color] || 1.0;
    const affordabilityScore = player.money / Math.max(amount, 1);

    // Premium properties (orange/red/dark blue) — buy if we can afford
    if (priority >= 1.4 && affordabilityScore >= 1.8) return true;
    // Mid properties — need a bit more buffer
    if (priority >= 1.2 && affordabilityScore >= 2.5) return true;
    // Cheap completers — easy buy
    if (amount <= 120) return true;
    // Default: buy if we have plenty of cash
    return affordabilityScore >= 3.5;
  }

  return false;
}

function countOwnedByType(game: GameState, playerId: string, type: string): number {
  const player = game.players.find(p => p.id === playerId);
  if (!player) return 0;
  return player.properties.filter(id => BOARD_SPACES[id].type === type).length;
}

// ------------------------------------------------------------------
// HOUSE BUILDING — build multiple houses per turn, prioritise 3-house sweet spot
// ------------------------------------------------------------------
function tryBuildHouses(
  game: GameState,
  playerId: string,
  emit: (event: string, data: unknown) => void
): void {
  const player = game.players.find(p => p.id === playerId);
  if (!player) return;

  // Find all monopolies the player owns, sorted by build priority
  const monopolies = findOwnedMonopolies(game, playerId);
  if (monopolies.length === 0) return;

  // Loop: keep building while we can afford it and have room
  let safetyCounter = 20;
  while (safetyCounter-- > 0) {
    const target = pickBestBuildTarget(game, playerId, monopolies);
    if (!target) break;

    const space = BOARD_SPACES[target];
    const ownership = game.ownership[target];
    if (!space.houseCost || !ownership) break;

    // Cash reserve: more conservative for hotels
    const cost = ownership.houses >= 4 ? (space.hotelCost || 200) : space.houseCost;
    const minReserve = ownership.houses >= 4 ? 250 : 150;
    if (player.money - cost < minReserve) break;

    const result = buildHouse(game, playerId, target);
    if (!result.success) break;
    if (result.events.length) {
      emit("house_built", { events: result.events, playerId });
    }
  }
}

function findOwnedMonopolies(game: GameState, playerId: string): string[] {
  const monopolies: string[] = [];
  for (const color of Object.keys(COLOR_GROUPS)) {
    const group = COLOR_GROUPS[color];
    if (group.every(id => game.ownership[id]?.ownerId === playerId)) {
      monopolies.push(color);
    }
  }
  // Sort by ROI priority — highest priority first
  monopolies.sort((a, b) => (COLOR_PRIORITY[b] || 1) - (COLOR_PRIORITY[a] || 1));
  return monopolies;
}

function pickBestBuildTarget(
  game: GameState,
  playerId: string,
  monopolies: string[]
): number | null {
  // Phase 1: bring every monopoly up to 3 houses (the best ROI level)
  for (const color of monopolies) {
    const group = COLOR_GROUPS[color];
    // Even-build rule: build on the property with the fewest houses in the group
    const candidates = group
      .filter(id => {
        const o = game.ownership[id];
        return o && !o.hotel && o.houses < 3;
      })
      .sort((a, b) => (game.ownership[a]!.houses) - (game.ownership[b]!.houses));
    if (candidates.length > 0) return candidates[0];
  }
  // Phase 2: bring monopolies from 3 → 4 houses
  for (const color of monopolies) {
    const group = COLOR_GROUPS[color];
    const candidates = group
      .filter(id => {
        const o = game.ownership[id];
        return o && !o.hotel && o.houses === 3;
      });
    if (candidates.length > 0) return candidates[0];
  }
  // Phase 3: 4 → hotel
  for (const color of monopolies) {
    const group = COLOR_GROUPS[color];
    const candidates = group
      .filter(id => {
        const o = game.ownership[id];
        return o && !o.hotel && o.houses === 4;
      });
    if (candidates.length > 0) return candidates[0];
  }
  return null;
}

// ------------------------------------------------------------------
// TRADE PROPOSALS — more frequent, smarter offers, willing to pay extra
// ------------------------------------------------------------------
function tryAIProposeTrade(
  game: GameState,
  aiPlayerId: string,
  emit: (event: string, data: unknown) => void,
  onStateChange: () => void
): boolean {
  // 50% chance to consider a trade each turn (was 25%)
  if (Math.random() > 0.5) return false;
  if (game.pendingTrade || game.pendingAction) return false;

  const aiPlayer = game.players.find(p => p.id === aiPlayerId);
  if (!aiPlayer || aiPlayer.properties.length === 0) return false;

  // Look for groups where AI is missing exactly one property to complete a monopoly
  const candidates: Array<{
    color: string;
    targetSpaceId: number;
    targetOwnerId: string;
  }> = [];

  for (const color of Object.keys(COLOR_GROUPS)) {
    const group = COLOR_GROUPS[color];
    const aiOwned = group.filter(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (aiOwned.length === 0) continue;
    if (aiOwned.length !== group.length - 1) continue;

    const missing = group.filter(id => game.ownership[id]?.ownerId !== aiPlayerId);
    if (missing.length !== 1) continue;
    const targetSpaceId = missing[0];
    const targetOwn = game.ownership[targetSpaceId];
    if (!targetOwn) continue;
    const targetOwner = game.players.find(p => p.id === targetOwn.ownerId && !p.bankrupt);
    if (!targetOwner) continue;

    candidates.push({ color, targetSpaceId, targetOwnerId: targetOwner.id });
  }

  if (candidates.length === 0) return false;

  // Pick the highest-priority color first
  candidates.sort((a, b) => (COLOR_PRIORITY[b.color] || 1) - (COLOR_PRIORITY[a.color] || 1));

  for (const { color, targetSpaceId, targetOwnerId } of candidates) {
    const targetOwner = game.players.find(p => p.id === targetOwnerId)!;
    const targetSpace = BOARD_SPACES[targetSpaceId];

    // Pick a property that's actually USEFUL to the recipient (or skip prop offer)
    const offerSpaceId = findOfferableProperty(game, aiPlayerId, color, targetOwner.id);

    // Value the target from the RECIPIENT's perspective: it completes our monopoly,
    // so to them it's worth the full price PLUS a premium for what they're enabling.
    const targetValueToRecipient = (targetSpace.price || 0) * 1.6;

    // Value the offered property from the RECIPIENT's perspective — a lone property
    // they can't use is worth roughly its sticker price, less if the group is "dead".
    let offerValueToRecipient = 0;
    if (offerSpaceId !== null) {
      const offerSpace = BOARD_SPACES[offerSpaceId];
      offerValueToRecipient = calcPropertyValue(game, 0, [offerSpaceId], targetOwner.id);
      // If the recipient owns nothing else in that color, the property is isolated —
      // its real value to them is below sticker. calcPropertyValue already handles
      // monopoly-completion bonuses, so trust it. But if it returns < sticker, that's fine.
      if (!offerSpace.color || COLOR_GROUPS[offerSpace.color]?.every(
        id => id === offerSpaceId || game.ownership[id]?.ownerId !== targetOwner.id
      )) {
        // Fully isolated for the recipient — discount it heavily
        offerValueToRecipient = (offerSpace.price || 0) * 0.7;
      }
    }

    // Cash needed to make this fair from the recipient's POV
    let offerMoney = Math.max(0, Math.round(targetValueToRecipient - offerValueToRecipient));
    const maxAffordable = Math.max(0, aiPlayer.money - 300);
    offerMoney = Math.min(offerMoney, maxAffordable);

    // If we can't afford a fair offer, skip rather than make a bad one
    const totalOfferValue = offerMoney + offerValueToRecipient;
    if (totalOfferValue < targetValueToRecipient * 0.9) continue;
    if (aiPlayer.money - offerMoney < 200) continue;

    const result = proposeTrade(game, aiPlayerId, {
      toPlayerId: targetOwner.id,
      offerMoney,
      offerProperties: offerSpaceId !== null ? [offerSpaceId] : [],
      requestMoney: 0,
      requestProperties: [targetSpaceId],
    });

    if (!result.success) continue;

    onStateChange();

    if (targetOwner.isAI) {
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

        aiTurnInProgress.delete(game.roomId);
        setTimeout(() => {
          scheduleAITurn(game, emit, onStateChange, false);
        }, AI_ACTION_DELAY_MS);
      }, AI_TRADE_DELAY_MS);
    }
    return true;
  }

  return false;
}

function findOfferableProperty(
  game: GameState,
  aiPlayerId: string,
  excludeColor: string,
  recipientId?: string
): number | null {
  const player = game.players.find(p => p.id === aiPlayerId);
  if (!player) return null;

  // Score candidates: prefer properties USEFUL to the recipient (they own others
  // in the same group), and avoid breaking our own monopolies.
  const candidates: Array<{ id: number; score: number }> = [];

  for (const spaceId of player.properties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color || space.color === excludeColor) continue;

    const group = COLOR_GROUPS[space.color];
    if (!group) continue;

    const ownsAll = group.every(id => game.ownership[id]?.ownerId === aiPlayerId);
    if (ownsAll) continue;

    const ownership = game.ownership[spaceId];
    if (ownership && (ownership.houses > 0 || ownership.hotel)) continue;

    let usefulnessBonus = 0;
    if (recipientId) {
      const recipientOwnsInGroup = group.filter(
        id => id !== spaceId && game.ownership[id]?.ownerId === recipientId
      ).length;
      // Recipient is one short of monopoly — extremely useful to them
      if (recipientOwnsInGroup === group.length - 1) usefulnessBonus = -10000;
      else if (recipientOwnsInGroup > 0) usefulnessBonus = -5000;
    }

    const priority = COLOR_PRIORITY[space.color] || 1.0;
    const score = usefulnessBonus + priority * 1000 + (space.price || 0);
    candidates.push({ id: spaceId, score });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.score - b.score);

  // Only return a property offer if it's actually useful to recipient OR is cheap.
  // Otherwise return null so we offer cash-only — better than offering junk.
  const best = candidates[0];
  if (recipientId && best.score >= 0) {
    // Best candidate isn't useful to recipient — only offer if it's cheap filler
    const bestSpace = BOARD_SPACES[best.id];
    if ((bestSpace.price || 0) > 100) return null;
  }
  return best.id;
}

// ------------------------------------------------------------------
// TRADE ACCEPTANCE — accepts when fair, defends against opponent monopolies
// ------------------------------------------------------------------
function decideTradeAccept(game: GameState, aiPlayerId: string): boolean {
  const trade = game.pendingTrade;
  if (!trade) return false;

  const aiPlayer = game.players.find(p => p.id === aiPlayerId);
  if (!aiPlayer) return false;

  const receiveValue = calcPropertyValue(game, trade.offerMoney, trade.offerProperties, aiPlayerId);
  const giveValue = calcPropertyValue(game, trade.requestMoney, trade.requestProperties, aiPlayerId);

  // Check if accepting would complete OUR monopoly
  let completesOurMonopoly = false;
  for (const spaceId of trade.offerProperties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color) continue;
    const group = COLOR_GROUPS[space.color];
    const after = group.filter(
      id => id === spaceId || game.ownership[id]?.ownerId === aiPlayerId
    ).length;
    if (after === group.length) completesOurMonopoly = true;
  }

  // Check if accepting would COMPLETE an opponent's monopoly (defensive!)
  let completesTheirMonopoly = false;
  for (const spaceId of trade.requestProperties) {
    const space = BOARD_SPACES[spaceId];
    if (!space.color) continue;
    const group = COLOR_GROUPS[space.color];
    const others = group.filter(
      id => id !== spaceId && game.ownership[id]?.ownerId === trade.fromPlayerId
    ).length;
    if (others === group.length - 1) completesTheirMonopoly = true;
  }

  // Acceptance threshold:
  //   - completes our monopoly: very lenient (60%)
  //   - normal: 85%
  //   - completes their monopoly: must be a great deal (140%)
  let threshold = 0.85;
  if (completesOurMonopoly) threshold = 0.6;
  if (completesTheirMonopoly) threshold = 1.4;

  if (receiveValue < giveValue * threshold) return false;

  // Cash reserve check
  const reserveAfter = aiPlayer.money - trade.requestMoney + trade.offerMoney;
  if (reserveAfter < 200) return false;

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
    let propValue = (space.price || 0) * (space.color ? COLOR_PRIORITY[space.color] || 1 : 1);

    if (space.color) {
      const group = COLOR_GROUPS[space.color];
      if (group) {
        const alreadyOwned = group.filter(id => game.ownership[id]?.ownerId === forPlayerId).length;
        // Completes a monopoly — massive multiplier
        if (alreadyOwned === group.length - 1) propValue *= 3;
        else if (alreadyOwned > 0) propValue *= 1.4;
      }
    }

    if (space.type === "railroad") {
      const owned = countOwnedByType(game, forPlayerId, "railroad");
      propValue *= 1 + owned * 0.4; // each railroad owned makes the next one more valuable
    }

    const ownership = game.ownership[spaceId];
    if (ownership) {
      propValue += ownership.houses * (space.houseCost || 0) * 0.6;
      if (ownership.hotel) propValue += (space.hotelCost || 0) * 0.6;
    }
    value += propValue;
  }
  return value;
}
