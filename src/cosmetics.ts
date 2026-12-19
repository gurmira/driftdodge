export type CosmeticSlot = "ball" | "background" | "bars";
export type BallStyle = "classic" | "candy" | "flame" | "smiley" | "prism";
export type PlanetTheme = "earth" | "mars" | "jupiter" | "saturn" | "sun";

export interface CosmeticDefinition {
  id: string;
  slot: CosmeticSlot;
  name: string;
  price: number;
  primaryColor: number;
  secondaryColor: number;
  ballStyle?: BallStyle;
  planetTheme?: PlanetTheme;
  unlockAtBestScore?: number;
}

export const COSMETICS: readonly CosmeticDefinition[] = [
  { id: "ball-classic", slot: "ball", name: "Golden Glow", price: 0, primaryColor: 0xffcf5a, secondaryColor: 0xfff0a8, ballStyle: "classic" },
  { id: "ball-mint", slot: "ball", name: "Candy Swirl", price: 500, primaryColor: 0xf45c90, secondaryColor: 0xffe6a8, ballStyle: "candy" },
  { id: "ball-rose", slot: "ball", name: "Fireball", price: 750, primaryColor: 0xe84a35, secondaryColor: 0xffd25a, ballStyle: "flame" },
  { id: "ball-violet", slot: "ball", name: "Prism Pop", price: 1000, primaryColor: 0x8e66ed, secondaryColor: 0xd8ceff, ballStyle: "prism" },
  { id: "ball-smiley", slot: "ball", name: "Happy Face", price: 1250, primaryColor: 0xffd943, secondaryColor: 0x543b2d, ballStyle: "smiley" },
  { id: "background-midnight", slot: "background", name: "Earth", price: 0, primaryColor: 0x071b31, secondaryColor: 0x67d9a1, planetTheme: "earth", unlockAtBestScore: 0 },
  { id: "background-aurora", slot: "background", name: "Mars", price: 0, primaryColor: 0x241322, secondaryColor: 0xff8a65, planetTheme: "mars", unlockAtBestScore: 250 },
  { id: "background-ember", slot: "background", name: "Jupiter", price: 0, primaryColor: 0x171629, secondaryColor: 0xf2bc76, planetTheme: "jupiter", unlockAtBestScore: 600 },
  { id: "background-ocean", slot: "background", name: "Saturn", price: 0, primaryColor: 0x101c38, secondaryColor: 0x98b9ff, planetTheme: "saturn", unlockAtBestScore: 1200 },
  { id: "background-sun", slot: "background", name: "Sun", price: 0, primaryColor: 0x29121d, secondaryColor: 0xffb348, planetTheme: "sun", unlockAtBestScore: 2000 },
  { id: "bars-coral", slot: "bars", name: "Coral", price: 0, primaryColor: 0xff6d82, secondaryColor: 0xffcf5a },
  { id: "bars-mint", slot: "bars", name: "Mint", price: 500, primaryColor: 0x27e5c1, secondaryColor: 0xc3fff3 },
  { id: "bars-gold", slot: "bars", name: "Gold", price: 750, primaryColor: 0xffcf5a, secondaryColor: 0xfff0a8 },
  { id: "bars-violet", slot: "bars", name: "Violet", price: 1000, primaryColor: 0xb48cff, secondaryColor: 0xe7d8ff },
];

export const DEFAULT_EQUIPPED: Record<CosmeticSlot, string> = {
  ball: "ball-classic",
  background: "background-midnight",
  bars: "bars-coral",
};

export const DEFAULT_OWNED = Object.values(DEFAULT_EQUIPPED);

export function getCosmetic(id: string): CosmeticDefinition | undefined {
  return COSMETICS.find((cosmetic) => cosmetic.id === id);
}
