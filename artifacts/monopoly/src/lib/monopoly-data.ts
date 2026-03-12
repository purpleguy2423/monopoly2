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
}

export const COLOR_HEX: Record<string, string> = {
  brown: "#8b4513",
  lightblue: "#87ceeb",
  pink: "#ff69b4",
  orange: "#ffa500",
  red: "#ff0000",
  yellow: "#ffd700",
  green: "#008000",
  darkblue: "#00008b",
};

export const BOARD_SPACES: BoardSpace[] = [
  { id: 0, name: "GO", type: "go" },
  { id: 1, name: "Mediterranean Ave", type: "property", color: "brown", price: 60 },
  { id: 2, name: "Community Chest", type: "community_chest" },
  { id: 3, name: "Baltic Ave", type: "property", color: "brown", price: 60 },
  { id: 4, name: "Income Tax", type: "tax", price: 200 },
  { id: 5, name: "Reading Railroad", type: "railroad", price: 200 },
  { id: 6, name: "Oriental Ave", type: "property", color: "lightblue", price: 100 },
  { id: 7, name: "Chance", type: "chance" },
  { id: 8, name: "Vermont Ave", type: "property", color: "lightblue", price: 100 },
  { id: 9, name: "Connecticut Ave", type: "property", color: "lightblue", price: 120 },
  { id: 10, name: "Jail / Just Visiting", type: "jail_visit" },
  { id: 11, name: "St. Charles Place", type: "property", color: "pink", price: 140 },
  { id: 12, name: "Electric Company", type: "utility", price: 150 },
  { id: 13, name: "States Ave", type: "property", color: "pink", price: 140 },
  { id: 14, name: "Virginia Ave", type: "property", color: "pink", price: 160 },
  { id: 15, name: "Pennsylvania Railroad", type: "railroad", price: 200 },
  { id: 16, name: "St. James Place", type: "property", color: "orange", price: 180 },
  { id: 17, name: "Community Chest", type: "community_chest" },
  { id: 18, name: "Tennessee Ave", type: "property", color: "orange", price: 180 },
  { id: 19, name: "New York Ave", type: "property", color: "orange", price: 200 },
  { id: 20, name: "Free Parking", type: "free_parking" },
  { id: 21, name: "Kentucky Ave", type: "property", color: "red", price: 220 },
  { id: 22, name: "Chance", type: "chance" },
  { id: 23, name: "Indiana Ave", type: "property", color: "red", price: 220 },
  { id: 24, name: "Illinois Ave", type: "property", color: "red", price: 240 },
  { id: 25, name: "B&O Railroad", type: "railroad", price: 200 },
  { id: 26, name: "Atlantic Ave", type: "property", color: "yellow", price: 260 },
  { id: 27, name: "Ventnor Ave", type: "property", color: "yellow", price: 260 },
  { id: 28, name: "Water Works", type: "utility", price: 150 },
  { id: 29, name: "Marvin Gardens", type: "property", color: "yellow", price: 280 },
  { id: 30, name: "Go To Jail", type: "go_to_jail" },
  { id: 31, name: "Pacific Ave", type: "property", color: "green", price: 300 },
  { id: 32, name: "North Carolina Ave", type: "property", color: "green", price: 300 },
  { id: 33, name: "Community Chest", type: "community_chest" },
  { id: 34, name: "Pennsylvania Ave", type: "property", color: "green", price: 320 },
  { id: 35, name: "Short Line Railroad", type: "railroad", price: 200 },
  { id: 36, name: "Chance", type: "chance" },
  { id: 37, name: "Park Place", type: "property", color: "darkblue", price: 350 },
  { id: 38, name: "Luxury Tax", type: "tax", price: 100 },
  { id: 39, name: "Boardwalk", type: "property", color: "darkblue", price: 400 },
];
