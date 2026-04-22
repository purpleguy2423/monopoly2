import {
  BOARD_SPACES,
  CHANCE_CARDS,
  COMMUNITY_CHEST_CARDS,
  COLOR_GROUPS,
  type BoardSpace,
} from "./monopolyBoard.js";

export interface Player {
  id: string;
  name: string;
  color: string;
  position: number;
  money: number;
  properties: number[];
  inJail: boolean;
  jailTurns: number;
  consecutiveDoubles: number;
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
  chanceIndex: number;
  communityChestIndex: number;
  freeParkingPool: number;
  pendingAction: PendingAction | null;
  pendingTrade: TradeOffer | null;
  lastDrawnCard: DrawnCard | null;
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

const PLAYER_COLORS = ["#e74c3c", "#3498db", "#2ecc71", "#f39c12", "#9b59b6", "#1abc9c"];
const STARTING_MONEY = 1500;

export function createGame(roomId: string): GameState {
  return {
    roomId,
    players: [],
    currentPlayerIndex: 0,
    phase: "waiting",
    ownership: {},
    lastDice: null,
    lastMessage: "Waiting for players...",
    winner: null,
    chanceIndex: 0,
    communityChestIndex: 0,
    freeParkingPool: 500,
    pendingAction: null,
    pendingTrade: null,
    lastDrawnCard: null,
  };
}

export function addPlayer(game: GameState, playerId: string, name: string, isAI = false): Player | null {
  if (game.players.length >= 6 || game.phase !== "waiting") return null;
  const color = PLAYER_COLORS[game.players.length];
  const player: Player = {
    id: playerId,
    name,
    color,
    position: 0,
    money: STARTING_MONEY,
    properties: [],
    inJail: false,
    jailTurns: 0,
    consecutiveDoubles: 0,
    getOutOfJailCards: 0,
    isActive: true,
    bankrupt: false,
    isAI,
  };
  game.players.push(player);
  return player;
}

const AI_NAME_POOL = [
  "Rich Bot", "Penny Hoarder", "Dice Roller", "Slum Lord", "Rail Baron",
  "Tax Evader", "Hotel Mogul", "Boardwalk Boss", "Go Getter", "Free Parker",
  "Chance Taker", "Deed Snatcher", "Rent Collector", "Top Hat Bot", "Iron Fist",
  "The Thimble", "Wheelie", "Boot Kicker", "Scottie Bot", "Battlebot",
  "Mortgage Mike", "Bankrupt Benny", "Double Dicer", "Jail Breaker", "Tycoon Tom",
  "Property Pete", "Money Bags", "Utility Bill", "Corner Crusher", "Color King",
];

export function addAIPlayer(game: GameState): Player | null {
  if (game.players.length >= 6 || game.phase !== "waiting") return null;
  const usedNames = new Set(game.players.map(p => p.name));
  const available = AI_NAME_POOL.filter(n => !usedNames.has(n));
  const shuffled = available.sort(() => Math.random() - 0.5);
  const name = shuffled[0] || `Bot ${game.players.length}`;
  const aiId = `ai_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  return addPlayer(game, aiId, name, true);
}

export function removePlayer(game: GameState, playerId: string): void {
  const idx = game.players.findIndex(p => p.id === playerId);
  if (idx !== -1) {
    game.players.splice(idx, 1);
    if (game.currentPlayerIndex >= game.players.length) {
      game.currentPlayerIndex = 0;
    }
  }
}

export function startGame(game: GameState): boolean {
  if (game.players.length < 2) return false;
  game.phase = "playing";
  game.lastMessage = `Game started! ${game.players[0].name}'s turn.`;
  return true;
}

export function rollDice(game: GameState, playerId: string): {
  dice: [number, number];
  events: string[];
} | null {
  // Defensively clear any stale card_drawn action — it should never block rolling
  if (game.pendingAction?.type === "card_drawn") {
    game.pendingAction = null;
  }
  if (game.phase !== "playing" || game.pendingAction) return null;
  const current = game.players[game.currentPlayerIndex];
  if (current.id !== playerId || current.bankrupt) return null;

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const total = d1 + d2;
  const isDoubles = d1 === d2;
  game.lastDice = [d1, d2];
  const events: string[] = [];

  // Track if this roll came from being in jail — escaping with doubles does NOT
  // grant another turn and does NOT count toward consecutive doubles.
  let escapedJailWithDoubles = false;

  if (current.inJail) {
    if (isDoubles) {
      current.inJail = false;
      current.jailTurns = 0;
      escapedJailWithDoubles = true;
      events.push(`${current.name} rolled doubles and escaped jail!`);
    } else {
      current.jailTurns++;
      if (current.jailTurns >= 3) {
        current.money -= 50;
        current.inJail = false;
        current.jailTurns = 0;
        events.push(`${current.name} paid $50 to get out of jail.`);
      } else {
        events.push(`${current.name} is in jail. Rolled ${d1}+${d2}.`);
        advanceTurn(game);
        return { dice: [d1, d2], events };
      }
    }
  }

  // Track consecutive doubles (only for non-jail-escape rolls).
  // Three doubles in a row = speeding to jail (no movement on the 3rd roll).
  if (isDoubles && !escapedJailWithDoubles) {
    current.consecutiveDoubles++;
    if (current.consecutiveDoubles >= 3) {
      current.position = 10;
      current.inJail = true;
      current.jailTurns = 0;
      current.consecutiveDoubles = 0;
      events.push(`${current.name} rolled three doubles in a row and was sent to jail for speeding!`);
      advanceTurn(game);
      game.lastMessage = events[events.length - 1];
      return { dice: [d1, d2], events };
    }
  } else if (!isDoubles) {
    current.consecutiveDoubles = 0;
  }

  const oldPos = current.position;
  current.position = (current.position + total) % 40;

  if (current.position < oldPos && oldPos !== current.position) {
    current.money += 200;
    events.push(`${current.name} passed GO! Collected $200.`);
  }

  const space = BOARD_SPACES[current.position];
  events.push(`${current.name} rolled ${d1}+${d2}=${total} and landed on ${space.name}.`);

  handleLanding(game, current, space, events);

  if (!game.pendingAction) {
    // Escaping jail with doubles does NOT grant another roll
    if (!isDoubles || escapedJailWithDoubles) {
      advanceTurn(game);
    } else {
      events.push(`${current.name} rolled doubles! Roll again.`);
    }
  }

  game.lastMessage = events[events.length - 1];
  return { dice: [d1, d2], events };
}

function handleLanding(game: GameState, player: Player, space: BoardSpace, events: string[]) {
  switch (space.type) {
    case "go":
      player.money += 200;
      events.push(`${player.name} landed on GO! Collect $200.`);
      break;

    case "go_to_jail":
      player.position = 10;
      player.inJail = true;
      player.jailTurns = 0;
      player.consecutiveDoubles = 0;
      events.push(`${player.name} is going to Jail!`);
      break;

    case "tax":
      const taxAmount = space.id === 4 ? 200 : 100;
      player.money -= taxAmount;
      game.freeParkingPool += taxAmount;
      events.push(`${player.name} paid $${taxAmount} in taxes.`);
      checkBankruptcy(game, player, events);
      break;

    case "free_parking":
      if (game.freeParkingPool > 0) {
        player.money += game.freeParkingPool;
        events.push(`${player.name} collected $${game.freeParkingPool} from Free Parking!`);
        game.freeParkingPool = 0;
      }
      break;

    case "chance":
      drawCard(game, player, "chance", events);
      break;

    case "community_chest":
      drawCard(game, player, "community_chest", events);
      break;

    case "property":
    case "railroad":
    case "utility":
      const ownership = game.ownership[space.id];
      if (!ownership) {
        game.pendingAction = { type: "buy_property", spaceId: space.id, amount: space.price };
        events.push(`${player.name} can buy ${space.name} for $${space.price}.`);
      } else if (ownership.ownerId === player.id) {
        events.push(`${player.name} owns ${space.name}.`);
      } else if (!ownership.mortgaged) {
        const rentAmount = calculateRent(game, space, ownership);
        player.money -= rentAmount;
        const owner = game.players.find(p => p.id === ownership.ownerId);
        if (owner) {
          owner.money += rentAmount;
          events.push(`${player.name} paid $${rentAmount} rent to ${owner.name} for ${space.name}.`);
        }
        checkBankruptcy(game, player, events);
      }
      break;
  }
}

function calculateRent(game: GameState, space: BoardSpace, ownership: PropertyOwnership): number {
  if (!space.rent) return 0;

  if (space.type === "railroad") {
    const ownedRailroads = Object.values(game.ownership).filter(
      o => o.ownerId === ownership.ownerId && BOARD_SPACES[o.spaceId].type === "railroad"
    ).length;
    return space.rent[ownedRailroads - 1] || space.rent[0];
  }

  if (space.type === "utility") {
    const ownedUtils = Object.values(game.ownership).filter(
      o => o.ownerId === ownership.ownerId && BOARD_SPACES[o.spaceId].type === "utility"
    ).length;
    const diceTotal = game.lastDice ? game.lastDice[0] + game.lastDice[1] : 7;
    return diceTotal * (ownedUtils === 2 ? 10 : 4);
  }

  if (ownership.hotel) return space.rent[5];
  if (ownership.houses > 0) return space.rent[ownership.houses];

  const colorGroup = COLOR_GROUPS[space.color || ""];
  if (colorGroup) {
    const ownsAll = colorGroup.every(id => game.ownership[id]?.ownerId === ownership.ownerId);
    if (ownsAll) return space.rent[0] * 2;
  }

  return space.rent[0];
}

function drawCard(game: GameState, player: Player, deck: "chance" | "community_chest", events: string[]) {
  let card: any;
  if (deck === "chance") {
    card = CHANCE_CARDS[game.chanceIndex % CHANCE_CARDS.length];
    game.chanceIndex++;
  } else {
    card = COMMUNITY_CHEST_CARDS[game.communityChestIndex % COMMUNITY_CHEST_CARDS.length];
    game.communityChestIndex++;
  }

  events.push(`${player.name} drew: "${card.text}"`);
  game.pendingAction = { type: "card_drawn", cardText: card.text };
  game.lastDrawnCard = {
    playerName: player.name,
    playerColor: player.color,
    cardText: card.text,
    isChance: deck === "chance",
    seq: (game.lastDrawnCard?.seq ?? 0) + 1,
  };

  switch (card.action) {
    case "advance_to_go":
      player.money += 200;
      player.position = 0;
      events.push(`${player.name} collected $200 and moved to GO.`);
      break;
    case "advance_to":
      if (card.target < player.position) {
        player.money += 200;
        events.push(`${player.name} passed GO and collected $200.`);
      }
      player.position = card.target;
      const targetSpace = BOARD_SPACES[card.target];
      handleLanding(game, player, targetSpace, events);
      // If handleLanding set a buy_property action keep it, otherwise fall through to clear pendingAction
      if (game.pendingAction?.type === "buy_property") return;
      break;
    case "collect":
      player.money += card.amount;
      events.push(`${player.name} collected $${card.amount}.`);
      break;
    case "pay":
      player.money -= card.amount;
      game.freeParkingPool += card.amount;
      events.push(`${player.name} paid $${card.amount}.`);
      checkBankruptcy(game, player, events);
      break;
    case "go_to_jail":
      player.position = 10;
      player.inJail = true;
      player.jailTurns = 0;
      player.consecutiveDoubles = 0;
      events.push(`${player.name} is going to Jail!`);
      break;
    case "pay_each":
      for (const other of game.players) {
        if (other.id !== player.id && !other.bankrupt) {
          player.money -= card.amount;
          other.money += card.amount;
        }
      }
      events.push(`${player.name} paid $${card.amount} to each player.`);
      break;
    case "collect_each":
      for (const other of game.players) {
        if (other.id !== player.id && !other.bankrupt) {
          other.money -= card.amount;
          player.money += card.amount;
        }
      }
      events.push(`${player.name} collected $${card.amount} from each player.`);
      break;
    case "get_out_of_jail":
      player.getOutOfJailCards++;
      events.push(`${player.name} got a Get Out of Jail Free card.`);
      break;
  }
  game.pendingAction = null;
}

function checkBankruptcy(game: GameState, player: Player, events: string[]) {
  if (player.money < 0) {
    player.bankrupt = true;
    player.isActive = false;
    events.push(`${player.name} is bankrupt!`);

    for (const propId of player.properties) {
      delete game.ownership[propId];
    }
    player.properties = [];

    const active = game.players.filter(p => !p.bankrupt);
    if (active.length === 1) {
      game.phase = "ended";
      game.winner = active[0].id;
      events.push(`${active[0].name} wins the game!`);
    }
  }
}

export function buyProperty(game: GameState, playerId: string): { success: boolean; events: string[] } {
  const events: string[] = [];
  if (!game.pendingAction || game.pendingAction.type !== "buy_property") {
    return { success: false, events: ["No property to buy."] };
  }
  const current = game.players[game.currentPlayerIndex];
  if (current.id !== playerId) return { success: false, events: ["Not your turn."] };

  const { spaceId, amount } = game.pendingAction;
  if (spaceId === undefined || amount === undefined) return { success: false, events };

  const space = BOARD_SPACES[spaceId];
  if (current.money < amount) {
    events.push(`${current.name} cannot afford ${space.name} ($${amount}).`);
    game.pendingAction = null;
    advanceTurn(game);
    return { success: false, events };
  }

  current.money -= amount;
  current.properties.push(spaceId);
  game.ownership[spaceId] = {
    spaceId,
    ownerId: playerId,
    houses: 0,
    hotel: false,
    mortgaged: false,
  };
  game.pendingAction = null;
  events.push(`${current.name} bought ${space.name} for $${amount}!`);
  advanceTurn(game);
  game.lastMessage = events[events.length - 1];
  return { success: true, events };
}

export function declineBuy(game: GameState, playerId: string): { events: string[] } {
  const events: string[] = [];
  if (!game.pendingAction || game.pendingAction.type !== "buy_property") {
    return { events: ["No pending buy."] };
  }
  const current = game.players[game.currentPlayerIndex];
  if (current.id !== playerId) return { events: ["Not your turn."] };

  const space = game.pendingAction.spaceId !== undefined ? BOARD_SPACES[game.pendingAction.spaceId] : null;
  game.pendingAction = null;
  events.push(`${current.name} declined to buy ${space?.name}.`);
  advanceTurn(game);
  game.lastMessage = events[events.length - 1];
  return { events };
}

export function useGetOutOfJailCard(game: GameState, playerId: string): { success: boolean; events: string[] } {
  const events: string[] = [];
  const player = game.players.find(p => p.id === playerId);
  if (!player || !player.inJail || player.getOutOfJailCards === 0) {
    return { success: false, events: ["Cannot use get out of jail card."] };
  }
  player.getOutOfJailCards--;
  player.inJail = false;
  player.jailTurns = 0;
  events.push(`${player.name} used a Get Out of Jail Free card!`);
  game.lastMessage = events[events.length - 1];
  return { success: true, events };
}

export function buildHouse(game: GameState, playerId: string, spaceId: number): { success: boolean; events: string[] } {
  const events: string[] = [];
  const player = game.players.find(p => p.id === playerId);
  if (!player) return { success: false, events: ["Player not found."] };

  const space = BOARD_SPACES[spaceId];
  if (!space.color || !space.houseCost) return { success: false, events: ["Cannot build on this space."] };

  const ownership = game.ownership[spaceId];
  if (!ownership || ownership.ownerId !== playerId) return { success: false, events: ["You don't own this property."] };

  const colorGroup = COLOR_GROUPS[space.color];
  if (!colorGroup) return { success: false, events: ["Invalid color group."] };

  const ownsAll = colorGroup.every(id => game.ownership[id]?.ownerId === playerId);
  if (!ownsAll) return { success: false, events: ["You need to own all properties in the color group."] };

  if (ownership.hotel) return { success: false, events: ["Already has a hotel."] };
  if (ownership.houses >= 4) {
    if (player.money < (space.hotelCost || 200)) return { success: false, events: ["Not enough money."] };
    player.money -= (space.hotelCost || 200);
    ownership.houses = 0;
    ownership.hotel = true;
    events.push(`${player.name} built a hotel on ${space.name}!`);
  } else {
    if (player.money < space.houseCost) return { success: false, events: ["Not enough money."] };
    player.money -= space.houseCost;
    ownership.houses++;
    events.push(`${player.name} built house #${ownership.houses} on ${space.name}!`);
  }

  game.lastMessage = events[events.length - 1];
  return { success: true, events };
}

function advanceTurn(game: GameState) {
  if (game.phase === "ended") return;
  let next = (game.currentPlayerIndex + 1) % game.players.length;
  let loops = 0;
  while (game.players[next].bankrupt && loops < game.players.length) {
    next = (next + 1) % game.players.length;
    loops++;
  }
  game.currentPlayerIndex = next;
  const current = game.players[game.currentPlayerIndex];
  game.lastMessage = `${current.name}'s turn.`;
}

export function getCurrentPlayer(game: GameState): Player | null {
  return game.players[game.currentPlayerIndex] || null;
}

export function proposeTrade(
  game: GameState,
  fromPlayerId: string,
  offer: Omit<TradeOffer, "fromPlayerId">
): { success: boolean; error?: string } {
  if (game.phase !== "playing") return { success: false, error: "Game not in progress." };
  if (game.pendingTrade) return { success: false, error: "A trade is already pending." };
  if (game.pendingAction) return { success: false, error: "Resolve the current action first." };

  const fromPlayer = game.players.find(p => p.id === fromPlayerId);
  if (!fromPlayer || fromPlayer.bankrupt) return { success: false, error: "Player not found." };
  if (fromPlayerId === offer.toPlayerId) return { success: false, error: "Cannot trade with yourself." };

  const toPlayer = game.players.find(p => p.id === offer.toPlayerId);
  if (!toPlayer || toPlayer.bankrupt) return { success: false, error: "Target player not found or bankrupt." };

  if (offer.offerMoney < 0 || offer.requestMoney < 0) return { success: false, error: "Money amounts cannot be negative." };
  if (fromPlayer.money < offer.offerMoney) return { success: false, error: "Not enough money to offer." };
  if (toPlayer.money < offer.requestMoney) return { success: false, error: "Target player doesn't have that much money." };

  for (const spaceId of offer.offerProperties) {
    if (!fromPlayer.properties.includes(spaceId)) return { success: false, error: `You don't own property ${spaceId}.` };
  }
  for (const spaceId of offer.requestProperties) {
    if (!toPlayer.properties.includes(spaceId)) return { success: false, error: `Target doesn't own property ${spaceId}.` };
  }

  game.pendingTrade = { fromPlayerId, ...offer };
  game.lastMessage = `${fromPlayer.name} proposed a trade to ${toPlayer.name}.`;
  return { success: true };
}

export function acceptTrade(game: GameState, playerId: string): { success: boolean; events: string[]; error?: string } {
  const events: string[] = [];
  if (!game.pendingTrade) return { success: false, events, error: "No pending trade." };
  if (game.pendingTrade.toPlayerId !== playerId) return { success: false, events, error: "Not your trade to accept." };

  const { fromPlayerId, toPlayerId, offerMoney, offerProperties, requestMoney, requestProperties } = game.pendingTrade;
  const fromPlayer = game.players.find(p => p.id === fromPlayerId);
  const toPlayer = game.players.find(p => p.id === toPlayerId);
  if (!fromPlayer || !toPlayer) return { success: false, events, error: "Player not found." };

  fromPlayer.money -= offerMoney;
  toPlayer.money += offerMoney;
  toPlayer.money -= requestMoney;
  fromPlayer.money += requestMoney;

  for (const spaceId of offerProperties) {
    fromPlayer.properties = fromPlayer.properties.filter(id => id !== spaceId);
    toPlayer.properties.push(spaceId);
    if (game.ownership[spaceId]) game.ownership[spaceId].ownerId = toPlayerId;
  }
  for (const spaceId of requestProperties) {
    toPlayer.properties = toPlayer.properties.filter(id => id !== spaceId);
    fromPlayer.properties.push(spaceId);
    if (game.ownership[spaceId]) game.ownership[spaceId].ownerId = fromPlayerId;
  }

  const summary: string[] = [];
  if (offerMoney > 0) summary.push(`$${offerMoney}`);
  if (offerProperties.length > 0) summary.push(`${offerProperties.length} property(ies)`);
  const reqSummary: string[] = [];
  if (requestMoney > 0) reqSummary.push(`$${requestMoney}`);
  if (requestProperties.length > 0) reqSummary.push(`${requestProperties.length} property(ies)`);

  events.push(`Trade complete! ${fromPlayer.name} gave ${summary.join(" + ") || "nothing"} for ${reqSummary.join(" + ") || "nothing"} from ${toPlayer.name}.`);
  game.lastMessage = events[0];
  game.pendingTrade = null;
  return { success: true, events };
}

export function rejectTrade(game: GameState, playerId: string): { success: boolean; error?: string } {
  if (!game.pendingTrade) return { success: false, error: "No pending trade." };
  if (game.pendingTrade.toPlayerId !== playerId && game.pendingTrade.fromPlayerId !== playerId) {
    return { success: false, error: "Not your trade." };
  }
  const fromPlayer = game.players.find(p => p.id === game.pendingTrade!.fromPlayerId);
  const toPlayer = game.players.find(p => p.id === game.pendingTrade!.toPlayerId);
  const isCancel = game.pendingTrade.fromPlayerId === playerId;
  game.lastMessage = isCancel
    ? `${fromPlayer?.name} cancelled the trade.`
    : `${toPlayer?.name} rejected ${fromPlayer?.name}'s trade offer.`;
  game.pendingTrade = null;
  return { success: true };
}
