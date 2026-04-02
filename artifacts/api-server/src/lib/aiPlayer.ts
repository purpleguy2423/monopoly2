import { type GameState, rollDice, buyProperty, declineBuy, buildHouse } from "./gameEngine.js";
import { BOARD_SPACES, COLOR_GROUPS } from "./monopolyBoard.js";

const AI_THINK_DELAY_MS = 1200;
const AI_ACTION_DELAY_MS = 800;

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

          // If the next player is also AI, schedule their turn
          const next = game.players[game.currentPlayerIndex];
          if (next && next.isAI && !next.bankrupt && game.phase === "playing") {
            scheduleAITurn(game, emit, onStateChange);
          }
        }, AI_ACTION_DELAY_MS);
      }, AI_THINK_DELAY_MS);
    } else {
      // No pending action, try building, then advance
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

function decidePropertyPurchase(game: GameState, playerId: string): boolean {
  if (!game.pendingAction || game.pendingAction.spaceId === undefined) return false;

  const player = game.players.find(p => p.id === playerId);
  if (!player) return false;

  const { spaceId, amount } = game.pendingAction;
  if (amount === undefined) return false;

  // Keep a cash reserve of $200 — don't go below it
  if (player.money - amount < 200) return false;

  const space = BOARD_SPACES[spaceId];

  // Always buy railroads if we can afford
  if (space.type === "railroad") return true;

  // Always buy utilities if we can afford
  if (space.type === "utility") return true;

  // For properties, buy if we can complete a color group or it's cheap
  if (space.color) {
    const colorGroup = COLOR_GROUPS[space.color];
    const ownedInGroup = colorGroup.filter(id => game.ownership[id]?.ownerId === playerId).length;
    // Higher priority if we already have some in this group
    if (ownedInGroup > 0) return true;
    // Buy cheap properties freely
    if (amount <= 200) return true;
    // Buy mid-range if we have plenty of money
    if (amount <= 300 && player.money > 800) return true;
    // Buy expensive ones only if rich
    if (amount > 300 && player.money > 1200) return true;
  }

  return false;
}

function tryBuildHouses(game: GameState, playerId: string): void {
  const player = game.players.find(p => p.id === playerId);
  if (!player) return;

  // Keep a reserve — don't build if cash is low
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
    break; // Build one house per turn
  }
}
