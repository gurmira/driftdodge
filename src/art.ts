import Phaser from "phaser";
import type { BallStyle, PlanetTheme } from "./cosmetics";

export function drawBallDecoration(
  graphics: Phaser.GameObjects.Graphics,
  style: BallStyle,
  radius: number,
  primaryColor: number,
  secondaryColor: number,
): void {
  graphics.clear();
  const dark = 0x432d3a;

  switch (style) {
    case "candy":
      for (let index = -1; index <= 1; index += 1) {
        const offset = index * radius * 0.38;
        const halfWidth = Math.sqrt(radius * radius - offset * offset) * 0.72;
        graphics.lineStyle(Math.max(2, radius * 0.17), secondaryColor, 0.95);
        graphics.lineBetween(
          -halfWidth,
          offset + halfWidth * 0.34,
          halfWidth,
          offset - halfWidth * 0.34,
        );
      }
      graphics.fillStyle(0xffffff, 0.9);
      graphics.fillCircle(-radius * 0.35, -radius * 0.42, Math.max(1.5, radius * 0.1));
      break;
    case "flame":
      graphics.fillStyle(secondaryColor, 0.98);
      graphics.beginPath();
      graphics.moveTo(-radius * 0.62, radius * 0.48);
      graphics.lineTo(-radius * 0.36, -radius * 0.32);
      graphics.lineTo(-radius * 0.12, radius * 0.02);
      graphics.lineTo(radius * 0.14, -radius * 0.76);
      graphics.lineTo(radius * 0.33, -radius * 0.04);
      graphics.lineTo(radius * 0.57, -radius * 0.38);
      graphics.lineTo(radius * 0.64, radius * 0.48);
      graphics.closePath();
      graphics.fillPath();
      graphics.fillStyle(primaryColor, 1);
      graphics.beginPath();
      graphics.moveTo(-radius * 0.35, radius * 0.5);
      graphics.lineTo(-radius * 0.07, -radius * 0.16);
      graphics.lineTo(radius * 0.1, radius * 0.12);
      graphics.lineTo(radius * 0.34, -radius * 0.2);
      graphics.lineTo(radius * 0.39, radius * 0.5);
      graphics.closePath();
      graphics.fillPath();
      break;
    case "smiley":
      graphics.fillStyle(dark, 0.95);
      graphics.fillCircle(-radius * 0.32, -radius * 0.2, Math.max(1.5, radius * 0.11));
      graphics.fillCircle(radius * 0.32, -radius * 0.2, Math.max(1.5, radius * 0.11));
      graphics.lineStyle(Math.max(2, radius * 0.12), dark, 0.95);
      graphics.lineBetween(-radius * 0.38, radius * 0.18, -radius * 0.18, radius * 0.38);
      graphics.lineBetween(-radius * 0.18, radius * 0.38, radius * 0.18, radius * 0.38);
      graphics.lineBetween(radius * 0.18, radius * 0.38, radius * 0.38, radius * 0.18);
      break;
    case "prism":
      graphics.lineStyle(Math.max(1.5, radius * 0.11), secondaryColor, 0.95);
      graphics.beginPath();
      graphics.moveTo(0, -radius * 0.68);
      graphics.lineTo(radius * 0.54, 0);
      graphics.lineTo(0, radius * 0.68);
      graphics.lineTo(-radius * 0.54, 0);
      graphics.closePath();
      graphics.strokePath();
      graphics.lineBetween(-radius * 0.48, -radius * 0.2, radius * 0.48, radius * 0.2);
      graphics.fillStyle(0xffffff, 0.95);
      graphics.fillCircle(-radius * 0.3, -radius * 0.38, Math.max(1.3, radius * 0.08));
      break;
    case "classic":
      graphics.fillStyle(0xffffff, 0.95);
      graphics.fillCircle(-radius * 0.28, -radius * 0.32, Math.max(2, radius * 0.16));
      graphics.fillStyle(secondaryColor, 0.95);
      graphics.fillCircle(radius * 0.42, radius * 0.4, Math.max(1.5, radius * 0.1));
      break;
  }
}

export function drawPlanetArtwork(
  graphics: Phaser.GameObjects.Graphics,
  theme: PlanetTheme,
  x: number,
  y: number,
  radius: number,
  primaryColor: number,
  accentColor: number,
  alpha = 1,
): void {
  graphics.clear();

  if (theme === "saturn") {
    graphics.lineStyle(Math.max(2, radius * 0.18), accentColor, alpha * 0.5);
    graphics.strokeEllipse(x, y, radius * 2.8, radius * 0.9);
  }

  if (theme === "sun") {
    graphics.fillStyle(accentColor, alpha * 0.1);
    graphics.fillCircle(x, y, radius * 1.28);
    graphics.lineStyle(Math.max(2, radius * 0.04), accentColor, alpha * 0.55);
    for (let index = 0; index < 12; index += 1) {
      const angle = (Math.PI * 2 * index) / 12;
      graphics.lineBetween(
        x + Math.cos(angle) * radius * 1.08,
        y + Math.sin(angle) * radius * 1.08,
        x + Math.cos(angle) * radius * 1.24,
        y + Math.sin(angle) * radius * 1.24,
      );
    }
  }

  graphics.fillStyle(primaryColor, alpha * 0.78);
  graphics.fillCircle(x, y, radius);
  graphics.lineStyle(Math.max(2, radius * 0.035), accentColor, alpha * 0.8);
  graphics.strokeCircle(x, y, radius);

  if (theme === "earth") {
    graphics.fillStyle(0x56c77a, alpha * 0.88);
    graphics.beginPath();
    graphics.moveTo(x - radius * 0.78, y - radius * 0.18);
    graphics.lineTo(x - radius * 0.43, y - radius * 0.62);
    graphics.lineTo(x - radius * 0.12, y - radius * 0.48);
    graphics.lineTo(x - radius * 0.18, y - radius * 0.12);
    graphics.lineTo(x - radius * 0.48, y + radius * 0.02);
    graphics.lineTo(x - radius * 0.3, y + radius * 0.42);
    graphics.lineTo(x - radius * 0.62, y + radius * 0.55);
    graphics.closePath();
    graphics.fillPath();
    graphics.beginPath();
    graphics.moveTo(x + radius * 0.08, y - radius * 0.3);
    graphics.lineTo(x + radius * 0.55, y - radius * 0.44);
    graphics.lineTo(x + radius * 0.76, y - radius * 0.04);
    graphics.lineTo(x + radius * 0.42, y + radius * 0.16);
    graphics.lineTo(x + radius * 0.5, y + radius * 0.55);
    graphics.lineTo(x + radius * 0.17, y + radius * 0.46);
    graphics.closePath();
    graphics.fillPath();
  } else if (theme === "mars") {
    graphics.lineStyle(Math.max(2, radius * 0.045), 0x572b32, alpha * 0.7);
    graphics.strokeCircle(x - radius * 0.32, y - radius * 0.22, radius * 0.15);
    graphics.strokeCircle(x + radius * 0.38, y + radius * 0.26, radius * 0.11);
    graphics.fillStyle(0xffbb79, alpha * 0.58);
    graphics.fillCircle(x + radius * 0.2, y - radius * 0.48, radius * 0.07);
  } else if (theme === "jupiter") {
    for (let index = -2; index <= 2; index += 1) {
      const bandY = y + index * radius * 0.32;
      const halfWidth = Math.sqrt(Math.max(0, radius * radius - (index * radius * 0.32) ** 2));
      graphics.lineStyle(Math.max(2, radius * 0.15), index % 2 === 0 ? 0xf3cb8b : 0x986557, alpha * 0.8);
      graphics.lineBetween(x - halfWidth, bandY, x + halfWidth, bandY);
    }
    graphics.fillStyle(0xb8674b, alpha * 0.85);
    graphics.fillEllipse(x + radius * 0.28, y + radius * 0.2, radius * 0.42, radius * 0.2);
  } else if (theme === "saturn") {
    graphics.fillStyle(0xe4c896, alpha * 0.7);
    graphics.fillCircle(x - radius * 0.22, y - radius * 0.22, radius * 0.13);
    graphics.lineStyle(Math.max(1.5, radius * 0.04), accentColor, alpha * 0.95);
    graphics.strokeEllipse(x, y, radius * 2.8, radius * 0.9);
  } else if (theme === "sun") {
    graphics.fillStyle(0xffd66b, alpha * 0.8);
    graphics.fillCircle(x - radius * 0.22, y - radius * 0.24, radius * 0.14);
    graphics.lineStyle(Math.max(1.5, radius * 0.035), 0xffe6a3, alpha * 0.7);
    graphics.strokeCircle(x, y, radius * 0.72);
  }
}

export function drawCollectibleDecoration(
  graphics: Phaser.GameObjects.Graphics,
  theme: PlanetTheme,
): void {
  graphics.clear();
  const color =
    theme === "earth" ? 0x22844e
    : theme === "mars" ? 0x943f32
    : theme === "jupiter" ? 0x8e552b
    : theme === "saturn" ? 0x465b91
    : 0xa84b1e;
  graphics.lineStyle(2, color, 0.95);
  graphics.fillStyle(color, 0.95);

  if (theme === "earth") {
    graphics.beginPath();
    graphics.moveTo(-6, -2);
    graphics.lineTo(-2, -7);
    graphics.lineTo(5, -4);
    graphics.lineTo(3, 3);
    graphics.lineTo(-1, 7);
    graphics.lineTo(-5, 3);
    graphics.closePath();
    graphics.fillPath();
    graphics.lineStyle(1.5, 0xb5f1c0, 0.9);
    graphics.lineBetween(-1, -4, 1, 3);
  } else if (theme === "mars") {
    graphics.lineBetween(-8, 6, 4, -4);
    graphics.fillCircle(5, -5, 3.5);
    graphics.fillStyle(0xffe2a2, 0.9);
    graphics.fillCircle(5, -5, 1.5);
  } else if (theme === "jupiter") {
    graphics.lineStyle(2, color, 0.95);
    graphics.strokeCircle(0, 0, 7);
    graphics.lineBetween(-6, -3, 6, -3);
    graphics.lineBetween(-7, 1, 7, 1);
    graphics.lineBetween(-4, 5, 4, 5);
  } else if (theme === "saturn") {
    graphics.lineStyle(2, color, 0.95);
    graphics.strokeEllipse(0, 0, 19, 7);
    graphics.fillStyle(0x5e73a8, 0.95);
    graphics.fillCircle(0, 0, 4.5);
  } else {
    graphics.lineStyle(2, color, 0.95);
    for (let index = 0; index < 8; index += 1) {
      const angle = (Math.PI * 2 * index) / 8;
      graphics.lineBetween(
        Math.cos(angle) * 3,
        Math.sin(angle) * 3,
        Math.cos(angle) * 8,
        Math.sin(angle) * 8,
      );
    }
    graphics.fillStyle(0xfff0a8, 0.95);
    graphics.fillCircle(0, 0, 3);
  }
}
