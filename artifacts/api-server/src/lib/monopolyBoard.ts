export type SpaceType =
  | "go"
  | "property"
  | "railroad"
  | "utility"
  | "tax"
  | "chance"
  | "community_chest"
  | "jail_visit"
  | "go_to_jail"
  | "free_parking";

export interface BoardSpace {
  id: number;
  name: string;
  type: SpaceType;
  color?: string;
  price?: number;
  rent?: number[];
  houseCost?: number;
  hotelCost?: number;
  mortgageValue?: number;
}

export const BOARD_SPACES: BoardSpace[] = [
  { id: 0, name: "GO", type: "go" },
  { id: 1, name: "Mediterranean Ave", type: "property", color: "brown", price: 60, rent: [2, 10, 30, 90, 160, 250], houseCost: 50, hotelCost: 50, mortgageValue: 30 },
  { id: 2, name: "Community Chest", type: "community_chest" },
  { id: 3, name: "Baltic Ave", type: "property", color: "brown", price: 60, rent: [4, 20, 60, 180, 320, 450], houseCost: 50, hotelCost: 50, mortgageValue: 30 },
  { id: 4, name: "Income Tax", type: "tax" },
  { id: 5, name: "Reading Railroad", type: "railroad", price: 200, rent: [25, 50, 100, 200], mortgageValue: 100 },
  { id: 6, name: "Oriental Ave", type: "property", color: "lightblue", price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, hotelCost: 50, mortgageValue: 50 },
  { id: 7, name: "Chance", type: "chance" },
  { id: 8, name: "Vermont Ave", type: "property", color: "lightblue", price: 100, rent: [6, 30, 90, 270, 400, 550], houseCost: 50, hotelCost: 50, mortgageValue: 50 },
  { id: 9, name: "Connecticut Ave", type: "property", color: "lightblue", price: 120, rent: [8, 40, 100, 300, 450, 600], houseCost: 50, hotelCost: 50, mortgageValue: 60 },
  { id: 10, name: "Jail / Just Visiting", type: "jail_visit" },
  { id: 11, name: "St. Charles Place", type: "property", color: "pink", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, hotelCost: 100, mortgageValue: 70 },
  { id: 12, name: "Electric Company", type: "utility", price: 150, rent: [4, 10], mortgageValue: 75 },
  { id: 13, name: "States Ave", type: "property", color: "pink", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, hotelCost: 100, mortgageValue: 70 },
  { id: 14, name: "Virginia Ave", type: "property", color: "pink", price: 160, rent: [12, 60, 180, 500, 700, 900], houseCost: 100, hotelCost: 100, mortgageValue: 80 },
  { id: 15, name: "Pennsylvania Railroad", type: "railroad", price: 200, rent: [25, 50, 100, 200], mortgageValue: 100 },
  { id: 16, name: "St. James Place", type: "property", color: "orange", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, hotelCost: 100, mortgageValue: 90 },
  { id: 17, name: "Community Chest", type: "community_chest" },
  { id: 18, name: "Tennessee Ave", type: "property", color: "orange", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, hotelCost: 100, mortgageValue: 90 },
  { id: 19, name: "New York Ave", type: "property", color: "orange", price: 200, rent: [16, 80, 220, 600, 800, 1000], houseCost: 100, hotelCost: 100, mortgageValue: 100 },
  { id: 20, name: "Free Parking", type: "free_parking" },
  { id: 21, name: "Kentucky Ave", type: "property", color: "red", price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, hotelCost: 150, mortgageValue: 110 },
  { id: 22, name: "Chance", type: "chance" },
  { id: 23, name: "Indiana Ave", type: "property", color: "red", price: 220, rent: [18, 90, 250, 700, 875, 1050], houseCost: 150, hotelCost: 150, mortgageValue: 110 },
  { id: 24, name: "Illinois Ave", type: "property", color: "red", price: 240, rent: [20, 100, 300, 750, 925, 1100], houseCost: 150, hotelCost: 150, mortgageValue: 120 },
  { id: 25, name: "B&O Railroad", type: "railroad", price: 200, rent: [25, 50, 100, 200], mortgageValue: 100 },
  { id: 26, name: "Atlantic Ave", type: "property", color: "yellow", price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, hotelCost: 150, mortgageValue: 130 },
  { id: 27, name: "Ventnor Ave", type: "property", color: "yellow", price: 260, rent: [22, 110, 330, 800, 975, 1150], houseCost: 150, hotelCost: 150, mortgageValue: 130 },
  { id: 28, name: "Water Works", type: "utility", price: 150, rent: [4, 10], mortgageValue: 75 },
  { id: 29, name: "Marvin Gardens", type: "property", color: "yellow", price: 280, rent: [24, 120, 360, 850, 1025, 1200], houseCost: 150, hotelCost: 150, mortgageValue: 140 },
  { id: 30, name: "Go To Jail", type: "go_to_jail" },
  { id: 31, name: "Pacific Ave", type: "property", color: "green", price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, hotelCost: 200, mortgageValue: 150 },
  { id: 32, name: "North Carolina Ave", type: "property", color: "green", price: 300, rent: [26, 130, 390, 900, 1100, 1275], houseCost: 200, hotelCost: 200, mortgageValue: 150 },
  { id: 33, name: "Community Chest", type: "community_chest" },
  { id: 34, name: "Pennsylvania Ave", type: "property", color: "green", price: 320, rent: [28, 150, 450, 1000, 1200, 1400], houseCost: 200, hotelCost: 200, mortgageValue: 160 },
  { id: 35, name: "Short Line Railroad", type: "railroad", price: 200, rent: [25, 50, 100, 200], mortgageValue: 100 },
  { id: 36, name: "Chance", type: "chance" },
  { id: 37, name: "Park Place", type: "property", color: "darkblue", price: 350, rent: [35, 175, 500, 1100, 1300, 1500], houseCost: 200, hotelCost: 200, mortgageValue: 175 },
  { id: 38, name: "Luxury Tax", type: "tax" },
  { id: 39, name: "Boardwalk", type: "property", color: "darkblue", price: 400, rent: [50, 200, 600, 1400, 1700, 2000], houseCost: 200, hotelCost: 200, mortgageValue: 200 },
];

export const CHANCE_CARDS = [
  { id: 1, text: "Advance to GO. Collect $200.", action: "advance_to_go" },
  { id: 2, text: "Advance to Illinois Ave.", action: "advance_to", target: 24 },
  { id: 3, text: "Bank pays you dividend of $50.", action: "collect", amount: 50 },
  { id: 4, text: "Go to Jail. Do not pass GO.", action: "go_to_jail" },
  { id: 5, text: "Pay poor tax of $15.", action: "pay", amount: 15 },
  { id: 6, text: "Take a trip to Reading Railroad.", action: "advance_to", target: 5 },
  { id: 7, text: "Your building loan matures. Collect $150.", action: "collect", amount: 150 },
  { id: 8, text: "You have been elected Chairman. Pay each player $50.", action: "pay_each", amount: 50 },
  { id: 9, text: "Advance to Boardwalk.", action: "advance_to", target: 39 },
  { id: 10, text: "Get out of Jail Free.", action: "get_out_of_jail" },
];

export const COMMUNITY_CHEST_CARDS = [
  { id: 1, text: "Advance to GO. Collect $200.", action: "advance_to_go" },
  { id: 2, text: "Bank error in your favor. Collect $200.", action: "collect", amount: 200 },
  { id: 3, text: "Doctor's fees. Pay $50.", action: "pay", amount: 50 },
  { id: 4, text: "From sale of stock you get $50.", action: "collect", amount: 50 },
  { id: 5, text: "You have won second prize in a beauty contest. Collect $10.", action: "collect", amount: 10 },
  { id: 6, text: "Grand Opera Night. Collect $50 from each player.", action: "collect_each", amount: 50 },
  { id: 7, text: "Holiday Fund matures. Receive $100.", action: "collect", amount: 100 },
  { id: 8, text: "Income tax refund. Collect $20.", action: "collect", amount: 20 },
  { id: 9, text: "It is your birthday. Collect $10 from each player.", action: "collect_each", amount: 10 },
  { id: 10, text: "Life insurance matures. Collect $100.", action: "collect", amount: 100 },
  { id: 11, text: "Pay hospital fees of $100.", action: "pay", amount: 100 },
  { id: 12, text: "You inherit $100.", action: "collect", amount: 100 },
  { id: 13, text: "Get out of Jail Free.", action: "get_out_of_jail" },
];

export const COLOR_GROUPS: Record<string, number[]> = {
  brown: [1, 3],
  lightblue: [6, 8, 9],
  pink: [11, 13, 14],
  orange: [16, 18, 19],
  red: [21, 23, 24],
  yellow: [26, 27, 29],
  green: [31, 32, 34],
  darkblue: [37, 39],
};
