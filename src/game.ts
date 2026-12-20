import Phaser from "phaser";
import {
  drawBallDecoration,
  drawCollectibleDecoration,
  drawPlanetArtwork,
} from "./art";
import {
  isMusicMuted,
  pauseGameAudio,
  playTone,
  resumeGameAudio,
  setMusicMuted,
  startBackgroundMusic,
} from "./audio";
import {
  COSMETICS,
  getCosmetic,
  type BallStyle,
  type CosmeticDefinition,
  type CosmeticSlot,
  type PlanetTheme,
} from "./cosmetics";
import {
  connectPlayables,
  createDefaultProgress,
  notifyPlayableGameReady,
  savePlayerProgress,
  submitScore,
  type PlayerProgress,
} from "./playables";

const WIDTH = 480;
const HEIGHT = 800;
const PLAYER_Y = 650;
const PLAYER_RADIUS = 19;
const GATE_HEIGHT = 24;
const MIN_GATE_GAP_WIDTH = 100;
const PLAYER_GAP_CLEARANCE = 8;
const MOVING_GATES_SCORE = 400;
const GOLD_RUSH_THRESHOLD = 100;
const GOLD_RUSH_DURATION = 12;
const GHOST_DURATION = 3;
const BALL_SHRINK_START_SCORE = 300;
const BALL_SHRINK_END_SCORE = 600;
const MIN_DIFFICULTY_BALL_SCALE = 0.78;
const MIN_COIN_GATE_INTERVAL = 2;
const MAX_COIN_GATE_INTERVAL = 5;
const MIN_MOVING_GATE_SPEED = 35;
const MAX_MOVING_GATE_SPEED = 65;
const COLORS = {
  background: 0x080a18,
  mint: 0x27e5c1,
  mintDim: 0x137c75,
  gold: 0xffcf5a,
  coral: 0xff6d82,
  text: "#f5f7ff",
  muted: "#9aa6c4",
};

interface Gate {
  y: number;
  gapCenter: number;
  gapWidth: number;
  speed: number;
  horizontalVelocity: number;
  left: Phaser.GameObjects.Rectangle;
  right: Phaser.GameObjects.Rectangle;
  leftEdge: Phaser.GameObjects.Rectangle;
  rightEdge: Phaser.GameObjects.Rectangle;
  coin?: CoinPickup;
}

interface CoinPickup {
  sprite: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  value: number;
}

type GameState = "loading" | "ready" | "playing" | "revive" | "over" | "shop" | "leaderboard";
type MenuState = "ready" | "over";

export class DriftDodgeScene extends Phaser.Scene {
  private state: GameState = "loading";
  private player!: Phaser.GameObjects.Container;
  private playerBody!: Phaser.GameObjects.Arc;
  private playerDecoration!: Phaser.GameObjects.Graphics;
  private playerRing!: Phaser.GameObjects.Arc;
  private scoreText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private paceText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private bankText!: Phaser.GameObjects.Text;
  private runCoinText!: Phaser.GameObjects.Text;
  private goldRushText!: Phaser.GameObjects.Text;
  private planetUnlockText!: Phaser.GameObjects.Text;
  private musicToggleText!: Phaser.GameObjects.Text;
  private ghostText!: Phaser.GameObjects.Text;
  private startButtonText!: Phaser.GameObjects.Text;
  private dangerWash!: Phaser.GameObjects.Rectangle;
  private backdropBase!: Phaser.GameObjects.Rectangle;
  private gridArtwork!: Phaser.GameObjects.Graphics;
  private horizonArtwork!: Phaser.GameObjects.Graphics;
  private planetArtwork!: Phaser.GameObjects.Graphics;
  private stars: Phaser.GameObjects.Arc[] = [];
  private menuObjects: Array<Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text> = [];
  private gameOverObjects: Array<Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text> = [];
  private overlayObjects: Phaser.GameObjects.GameObject[] = [];
  private progress: PlayerProgress = createDefaultProgress();
  private uiReturnState: MenuState = "ready";
  private shopSlot: CosmeticSlot = "ball";
  private shopMessage?: Phaser.GameObjects.Text;
  private gates: Gate[] = [];
  private leftKey?: Phaser.Input.Keyboard.Key;
  private rightKey?: Phaser.Input.Keyboard.Key;
  private aKey?: Phaser.Input.Keyboard.Key;
  private dKey?: Phaser.Input.Keyboard.Key;
  private score = 0;
  private runCoins = 0;
  private paceTier = 1;
  private elapsed = 0;
  private spawnElapsed = 0;
  private lastGapCenter = WIDTH / 2;
  private playerSizeScale = 1;
  private difficultyBallScale = 1;
  private goldRushBallScale = 1;
  private invulnerabilityRemaining = 0;
  private goldRushRemaining = 0;
  private goldRushGapModifier = 0;
  private spawnedGateCount = 0;
  private nextCoinGate = 0;
  private nextGoldRushAt = GOLD_RUSH_THRESHOLD;
  private pointerDown = false;
  private dragPointerStartX = 0;
  private dragPlayerStartX = WIDTH / 2;
  private readonly visibilityHandler = (): void => {
    if (document.hidden && this.state === "playing") this.scene.pause();
    if (!document.hidden && this.scene.isPaused()) this.scene.resume();
  };

  constructor() {
    super("drift-dodge");
  }

  create(): void {
    this.drawBackdrop();
    this.scheduleMeteor();
    this.createHud();
    this.createPlayer();
    this.createReadyScreen();

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.leftKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
      this.rightKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
      this.aKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.dKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      keyboard.on("keydown-ENTER", () => {
        if (this.state === "ready" || this.state === "over") this.startRun();
      });
    }
    this.input.on("pointerdown", this.onPointerDown, this);
    this.input.on("pointermove", this.onPointerMove, this);
    this.input.on("pointerup", () => {
      this.pointerDown = false;
    });
    this.input.on("gameout", () => {
      this.pointerDown = false;
    });
    document.addEventListener("visibilitychange", this.visibilityHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
    });

    void Promise.resolve()
      .then(() =>
        connectPlayables({
          pause: () => {
            pauseGameAudio();
            this.scene.pause();
          },
          resume: () => {
            resumeGameAudio();
            this.scene.resume();
          },
        }),
      )
      .then((progress) => {
        this.progress = progress;
        const unlockedThemes = this.unlockPlanetsForScore(this.progress.bestScore);
        if (unlockedThemes.length > 0) this.saveProgress();
        this.applyCosmetics();
        this.updateProgressHud();
        this.state = "ready";
        this.startButtonText.setText("START RUN");
        notifyPlayableGameReady();
      })
      .catch((error: unknown) => {
        console.error("Player progress could not be initialized.", error);
        this.state = "ready";
        this.startButtonText.setText("START RUN");
      });

    const canvas = this.game.canvas;
    canvas.tabIndex = 0;
    canvas.style.touchAction = "none";
    canvas.style.userSelect = "none";
    canvas.setAttribute("aria-label", "Drift / Dodge arcade game. Move through the gaps and avoid the gates.");
  }

  update(_time: number, delta: number): void {
    if (this.state !== "playing") return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    const previousScore = this.score;
    this.score = Math.floor(this.elapsed * 10);
    const shrinkProgress = Phaser.Math.Clamp(
      (this.score - BALL_SHRINK_START_SCORE) / (BALL_SHRINK_END_SCORE - BALL_SHRINK_START_SCORE),
      0,
      1,
    );
    const difficultyBallScale = Phaser.Math.Linear(1, MIN_DIFFICULTY_BALL_SCALE, shrinkProgress);
    if (difficultyBallScale !== this.difficultyBallScale) {
      this.difficultyBallScale = difficultyBallScale;
      this.applyPlayerSize();
    }
    this.scoreText.setText(this.formatScore(this.score));
    this.dangerWash.setAlpha(Math.min(0.18, this.score / 2200));
    if (this.score > previousScore && this.score > this.progress.bestScore) {
      this.progress.bestScore = this.score;
      this.bestText.setText(`BEST ${this.formatScore(this.progress.bestScore)}`);
      const unlockedThemes = this.unlockPlanetsForScore(this.progress.bestScore);
      if (unlockedThemes.length > 0) this.celebratePlanetUnlock(unlockedThemes);
    }

    if (this.goldRushRemaining > 0) {
      this.goldRushRemaining = Math.max(0, this.goldRushRemaining - dt);
      if (this.goldRushRemaining === 0) this.endGoldRush();
    }

    if (this.invulnerabilityRemaining > 0) {
      this.invulnerabilityRemaining = Math.max(0, this.invulnerabilityRemaining - dt);
      if (this.invulnerabilityRemaining > 0) {
        this.player.setAlpha(0.38 + (Math.sin(this.elapsed * 24) + 1) * 0.16);
        this.ghostText
          .setText(`GHOST MODE ${this.invulnerabilityRemaining.toFixed(1)}s`)
          .setVisible(true);
      } else {
        this.player.setAlpha(1);
        this.ghostText.setVisible(false);
      }
    }

    const paceTier = Math.floor(this.score / 100) + 1;
    if (paceTier !== this.paceTier) {
      this.paceTier = paceTier;
      this.paceText.setText(`PACE ${String(paceTier).padStart(2, "0")}`);
      this.paceText.setColor(paceTier >= 6 ? "#ff6d82" : paceTier >= 3 ? "#ffcf5a" : "#27e5c1");
    }

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const movingLeft =
        (this.leftKey !== undefined && keyboard.checkDown(this.leftKey)) ||
        (this.aKey !== undefined && keyboard.checkDown(this.aKey));
      const movingRight =
        (this.rightKey !== undefined && keyboard.checkDown(this.rightKey)) ||
        (this.dKey !== undefined && keyboard.checkDown(this.dKey));
      if (movingLeft !== movingRight) {
        this.player.x += (movingRight ? 1 : -1) * (360 + Math.min(this.score * 0.25, 150)) * dt;
      }
    }
    const playerRadius = PLAYER_RADIUS * this.playerSizeScale;
    this.player.x = Phaser.Math.Clamp(this.player.x, playerRadius + 8, WIDTH - playerRadius - 8);

    this.spawnElapsed += dt;
    const spawnInterval = Math.max(0.52, 1.12 - this.score * 0.0015);
    if (this.spawnElapsed >= spawnInterval) {
      this.spawnElapsed -= spawnInterval;
      this.spawnGate();
    }

    for (let index = this.gates.length - 1; index >= 0; index -= 1) {
      const gate = this.gates[index];
      gate.y += gate.speed * dt;
      if (gate.horizontalVelocity !== 0) {
        const minGapCenter = gate.gapWidth / 2 + 24;
        const maxGapCenter = WIDTH - gate.gapWidth / 2 - 24;
        const nextGapCenter = gate.gapCenter + gate.horizontalVelocity * dt;
        if (nextGapCenter <= minGapCenter || nextGapCenter >= maxGapCenter) {
          gate.horizontalVelocity *= -1;
        }
        gate.gapCenter = Phaser.Math.Clamp(nextGapCenter, minGapCenter, maxGapCenter);
        const gapLeft = gate.gapCenter - gate.gapWidth / 2;
        const gapRight = gate.gapCenter + gate.gapWidth / 2;
        const leftWidth = gapLeft;
        const rightWidth = WIDTH - gapRight;
        gate.left.setSize(leftWidth, GATE_HEIGHT).setPosition(leftWidth / 2, gate.y);
        gate.right
          .setSize(rightWidth, GATE_HEIGHT)
          .setPosition(gapRight + rightWidth / 2, gate.y);
        gate.leftEdge.setPosition(gapLeft, gate.y);
        gate.rightEdge.setPosition(gapRight, gate.y);
      }
      gate.left.setY(gate.y);
      gate.right.setY(gate.y);
      gate.leftEdge.setY(gate.y);
      gate.rightEdge.setY(gate.y);
      gate.coin?.sprite.setPosition(gate.gapCenter, gate.y);
      gate.coin?.label.setPosition(gate.gapCenter, gate.y);

      const verticalDistance = Math.abs(gate.y - this.player.y);
      if (
        gate.coin &&
        verticalDistance <= playerRadius + 12 &&
        Math.abs(this.player.x - gate.gapCenter) <= playerRadius + 12
      ) {
        const coin = gate.coin;
        coin.sprite.destroy();
        coin.label.destroy();
        gate.coin = undefined;
        this.collectCoin(coin.value);
      }

      const insideGap =
        this.player.x - playerRadius > gate.gapCenter - gate.gapWidth / 2 &&
        this.player.x + playerRadius < gate.gapCenter + gate.gapWidth / 2;
      if (
        this.invulnerabilityRemaining <= 0 &&
        verticalDistance < (GATE_HEIGHT + playerRadius * 2) / 2 &&
        !insideGap
      ) {
        if (this.runCoins > 0) this.showRevivePrompt();
        else this.endRun();
        return;
      }

      if (gate.y > HEIGHT + GATE_HEIGHT) {
        this.destroyGate(gate);
        this.gates.splice(index, 1);
      }
    }
  }

  private drawBackdrop(): void {
    this.backdropBase = this.add
      .rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.background)
      .setDepth(-20);

    this.gridArtwork = this.add.graphics().setDepth(-19);

    for (let index = 0; index < 38; index += 1) {
      const x = Phaser.Math.Between(10, WIDTH - 10);
      const y = Phaser.Math.Between(10, HEIGHT - 10);
      const radius = Phaser.Math.FloatBetween(0.8, 2.1);
      const star = this.add.circle(x, y, radius, index % 5 === 0 ? COLORS.mint : 0xa2b4d7, 0.42);
      star.setDepth(-18);
      this.stars.push(star);
      this.tweens.add({
        targets: star,
        alpha: 0.12,
        duration: Phaser.Math.Between(900, 2200),
        yoyo: true,
        repeat: -1,
        delay: Phaser.Math.Between(0, 1600),
      });
    }

    this.planetArtwork = this.add.graphics().setDepth(-18.5);
    this.horizonArtwork = this.add.graphics().setDepth(-17);
    this.dangerWash = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.coral, 0);
    this.dangerWash.setDepth(-16);
    this.dangerWash.setAlpha(0);
    const defaultBackground = getCosmetic(this.progress.equippedCosmetics.background);
    if (!defaultBackground) throw new Error("The default planet theme is missing from the cosmetic catalog.");
    this.drawThemeBackdrop(defaultBackground);
  }

  private drawThemeBackdrop(background: CosmeticDefinition): void {
    const theme = background.planetTheme ?? "earth";
    const accent = background.secondaryColor;
    this.backdropBase.setFillStyle(background.primaryColor);
    this.stars.forEach((star, index) =>
      star.setFillStyle(index % 5 === 0 ? accent : 0xa2b4d7, 0.42),
    );
    this.gridArtwork.clear();
    this.gridArtwork.lineStyle(1, accent, 0.09);
    for (let x = 28; x < WIDTH; x += 42) this.gridArtwork.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 42) this.gridArtwork.lineBetween(0, y, WIDTH, y);

    drawPlanetArtwork(
      this.planetArtwork,
      theme,
      WIDTH - 85,
      240,
      78,
      background.primaryColor,
      accent,
      0.42,
    );
    this.horizonArtwork.clear();
    this.horizonArtwork.lineStyle(1, accent, 0.15);
    this.horizonArtwork.lineBetween(28, 118, WIDTH - 28, 118);
    this.horizonArtwork.lineBetween(28, HEIGHT - 92, WIDTH - 28, HEIGHT - 92);
    this.dangerWash.setFillStyle(accent);
  }

  private scheduleMeteor(): void {
    const meteor = this.add.graphics().setDepth(-15).setAlpha(0.38);
    const background = getCosmetic(this.progress.equippedCosmetics.background);
    const accent = background?.secondaryColor ?? COLORS.mint;
    meteor.lineStyle(2, accent, 0.75);
    meteor.lineBetween(-13, -7, 5, 3);
    meteor.fillStyle(0xffffff, 0.7);
    meteor.fillCircle(6, 3, 1.8);
    meteor.setPosition(Phaser.Math.Between(30, WIDTH - 40), Phaser.Math.Between(150, HEIGHT - 180));
    const travel = Phaser.Math.Between(70, 130);
    this.tweens.add({
      targets: meteor,
      x: meteor.x + travel,
      y: meteor.y + travel * 0.62,
      alpha: 0,
      duration: Phaser.Math.Between(850, 1300),
      onComplete: () => {
        meteor.destroy();
        this.time.delayedCall(Phaser.Math.Between(2400, 4800), () => this.scheduleMeteor());
      },
    });
  }

  private createHud(): void {
    const displayScale = this.scale.displaySize.width / WIDTH;
    const runCoinTextX = displayScale < 0.9 ? WIDTH / 2 - 32 : WIDTH / 2;
    this.scoreText = this.add
      .text(28, 24, "00000", {
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: this.readableFontSize(30),
        fontStyle: "bold",
        color: COLORS.text,
      })
      .setDepth(10);
    this.add
      .text(30, 59, "SCORE", {
        fontSize: this.readableFontSize(10),
        fontStyle: "bold",
        letterSpacing: 3,
        color: COLORS.muted,
      })
      .setDepth(10);
    this.bestText = this.add
      .text(WIDTH - 28, 34, "BEST 00000", {
        fontSize: this.readableFontSize(11),
        fontStyle: "bold",
        letterSpacing: 1,
        color: COLORS.muted,
      })
      .setOrigin(1, 0)
      .setDepth(10);
    this.coinText = this.add
      .text(WIDTH - 28, 58, "COINS 000", {
        fontSize: this.readableFontSize(9),
        fontStyle: "bold",
        letterSpacing: 1,
        color: "#ffcf5a",
      })
      .setOrigin(1, 0)
      .setDepth(10);
    this.bankText = this.add
      .text(WIDTH - 28, 76, "BANK 000", {
        fontSize: this.readableFontSize(8),
        fontStyle: "bold",
        letterSpacing: 0.8,
        color: COLORS.muted,
      })
      .setOrigin(1, 0)
      .setDepth(10)
      .setVisible(false);
    this.runCoinText = this.add
      .text(runCoinTextX, 58, `GOLD ${String(0).padStart(3, "0")}/${GOLD_RUSH_THRESHOLD}`, {
        fontSize: this.readableFontSize(9, 12),
        fontStyle: "bold",
        letterSpacing: 0.8,
        color: "#ffcf5a",
      })
      .setOrigin(0.5, 0)
      .setDepth(10)
      .setVisible(false);
    const musicToggle = this.add
      .rectangle(WIDTH - 67, 102, 94, 24, 0x17213a)
      .setStrokeStyle(1, 0x445271, 0.8)
      .setDepth(23)
      .setInteractive({ useHandCursor: true });
    this.musicToggleText = this.add
      .text(WIDTH - 67, 102, "", {
        fontSize: this.readableFontSize(9),
        fontStyle: "bold",
        letterSpacing: 0.7,
        color: COLORS.text,
      })
      .setOrigin(0.5)
      .setDepth(24);
    musicToggle.on("pointerdown", () => {
      setMusicMuted(!isMusicMuted());
      this.updateMusicToggle();
    });
    this.updateMusicToggle();
    this.paceText = this.add
      .text(WIDTH / 2, 34, "PACE 01", {
        fontSize: this.readableFontSize(10),
        fontStyle: "bold",
        letterSpacing: 1.5,
        color: "#27e5c1",
      })
      .setOrigin(0.5, 0)
      .setDepth(10);
    this.goldRushText = this.add
      .text(WIDTH / 2, 91, "GOLD RUSH!", {
        fontSize: this.readableFontSize(12),
        fontStyle: "bold",
        letterSpacing: 1.5,
        color: "#ffcf5a",
      })
      .setOrigin(0.5)
      .setDepth(10)
      .setVisible(false);
    this.planetUnlockText = this.add
      .text(WIDTH / 2, 137, "", {
        fontSize: this.readableFontSize(11),
        fontStyle: "bold",
        letterSpacing: 0.8,
        color: "#ffe6a3",
        stroke: "#080a18",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(12)
      .setVisible(false);
    this.ghostText = this.add
      .text(WIDTH / 2, 164, "", {
        fontSize: this.readableFontSize(12),
        fontStyle: "bold",
        letterSpacing: 1,
        color: "#b9f4ff",
        stroke: "#080a18",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(12)
      .setVisible(false);
  }

  private readableFontSize(size: number, minimumDisplaySize = 14): string {
    const displayScale = this.scale.displaySize.width / WIDTH;
    const minimumSize = displayScale > 0 ? Math.ceil(minimumDisplaySize / displayScale) : size;
    return `${Math.max(size, minimumSize)}px`;
  }

  private createPlayer(): void {
    this.playerRing = this.add
      .circle(0, 0, 27, COLORS.mint, 0.12)
      .setStrokeStyle(2, COLORS.mint, 0.48);
    this.playerBody = this.add
      .circle(0, 0, PLAYER_RADIUS, COLORS.gold)
      .setStrokeStyle(3, 0xfff0a8);
    this.playerDecoration = this.add.graphics();
    drawBallDecoration(this.playerDecoration, "classic", PLAYER_RADIUS, COLORS.gold, 0xfff0a8);
    this.player = this.add
      .container(WIDTH / 2, PLAYER_Y, [this.playerRing, this.playerBody, this.playerDecoration])
      .setDepth(4);
    this.tweens.add({
      targets: this.playerRing,
      scale: 1.12,
      alpha: 0.55,
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private updateProgressHud(): void {
    this.bestText.setText(`BEST ${this.formatScore(this.progress.bestScore)}`);
    this.coinText.setText(`COINS ${String(this.progress.coins).padStart(3, "0")}`);
    this.bankText.setVisible(false);
  }

  private updateRunCoinHud(): void {
    const count = String(this.runCoins).padStart(3, "0");
    const goldRushProgress = String(this.runCoins % GOLD_RUSH_THRESHOLD).padStart(3, "0");
    this.coinText.setText(`COINS ${count}`);
    this.bankText.setText(`BANK ${String(this.progress.coins).padStart(3, "0")}`).setVisible(true);
    this.runCoinText
      .setText(`GOLD ${goldRushProgress}/${GOLD_RUSH_THRESHOLD}`)
      .setVisible(true);
  }

  private updateMusicToggle(): void {
    const muted = isMusicMuted();
    this.musicToggleText.setText(muted ? "MUSIC OFF" : "MUSIC ON");
    this.musicToggleText.setColor(muted ? COLORS.muted : COLORS.text);
  }

  private unlockPlanetsForScore(score: number): CosmeticDefinition[] {
    const newlyUnlocked: CosmeticDefinition[] = [];
    for (const cosmetic of COSMETICS) {
      if (
        cosmetic.slot !== "background" ||
        cosmetic.unlockAtBestScore === undefined ||
        score < cosmetic.unlockAtBestScore ||
        this.progress.ownedCosmetics.includes(cosmetic.id)
      ) {
        continue;
      }

      this.progress.ownedCosmetics.push(cosmetic.id);
      newlyUnlocked.push(cosmetic);
    }
    return newlyUnlocked;
  }

  private celebratePlanetUnlock(unlockedThemes: CosmeticDefinition[]): void {
    const names = unlockedThemes.map((theme) => theme.name).join(", ");
    this.planetUnlockText
      .setText(`NEW PLANET${unlockedThemes.length > 1 ? "S" : ""}: ${names.toUpperCase()}!`)
      .setAlpha(1)
      .setVisible(true);
    this.tweens.killTweensOf(this.planetUnlockText);
    this.tweens.add({
      targets: this.planetUnlockText,
      alpha: 0,
      delay: 1500,
      duration: 700,
      onComplete: () => this.planetUnlockText.setVisible(false),
    });
    this.cameras.main.flash(220, 96, 182, 255);
    playTone(740, 0.18, "triangle");
  }

  private applyCosmetics(): void {
    const ball = getCosmetic(this.progress.equippedCosmetics.ball);
    const background = getCosmetic(this.progress.equippedCosmetics.background);
    const bars = getCosmetic(this.progress.equippedCosmetics.bars);
    if (!ball || !background || !bars) {
      console.error("Saved cosmetic selection is invalid; default looks will be used.");
      return;
    }

    this.playerBody.setFillStyle(ball.primaryColor).setStrokeStyle(3, ball.secondaryColor);
    this.playerRing
      .setFillStyle(ball.primaryColor, 0.12)
      .setStrokeStyle(2, ball.primaryColor, 0.48);
    drawBallDecoration(
      this.playerDecoration,
      ball.ballStyle ?? "classic",
      PLAYER_RADIUS,
      ball.primaryColor,
      ball.secondaryColor,
    );
    this.drawThemeBackdrop(background);
    this.gates.forEach((gate) => {
      gate.left.setFillStyle(bars.primaryColor);
      gate.right.setFillStyle(bars.primaryColor);
      gate.leftEdge.setFillStyle(bars.secondaryColor);
      gate.rightEdge.setFillStyle(bars.secondaryColor);
    });
  }

  private saveProgress(): void {
    savePlayerProgress({
      ...this.progress,
      ownedCosmetics: [...this.progress.ownedCosmetics],
      equippedCosmetics: { ...this.progress.equippedCosmetics },
    });
  }

  private createReadyScreen(): void {
    const shade = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH - 36, 600, 0x0d1226, 0.94);
    shade.setStrokeStyle(1, 0x344163, 0.8).setDepth(20);
    const eyebrow = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 139, "A QUICK REFLEX ARCADE", {
        fontSize: this.readableFontSize(10),
        fontStyle: "bold",
        letterSpacing: 3,
        color: "#77edd5",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const title = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 87, "DRIFT", {
        fontSize: this.readableFontSize(58),
        fontStyle: "900",
        letterSpacing: 2,
        color: COLORS.text,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const titleAccent = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 30, "/ DODGE", {
        fontSize: this.readableFontSize(30),
        fontStyle: "bold",
        letterSpacing: 2,
        color: "#27e5c1",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const instructions = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 41, "SLIP THROUGH THE GAPS.\nDON'T TOUCH RED.", {
        fontSize: this.readableFontSize(12),
        fontStyle: "bold",
        align: "center",
        lineSpacing: 9,
        letterSpacing: 1.2,
        color: COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const [startButton, startButtonText] = this.createActionButton(
      WIDTH / 2,
      HEIGHT / 2 + 126,
      220,
      68,
      "LOADING SAVE",
      () => {
        if (this.state === "ready") this.startRun();
      },
    );
    this.startButtonText = startButtonText;
    const hint = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 179, "TOUCH & DRAG  ·  MOUSE / KEYS", {
        fontSize: this.readableFontSize(9),
        fontStyle: "bold",
        letterSpacing: 1.1,
        color: "#74809d",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const [shopButton, shopText] = this.createActionButton(
      WIDTH / 2,
      HEIGHT / 2 + 224,
      178,
      44,
      "STYLE SHOP",
      () => this.openShop(),
      0x17213a,
      COLORS.text,
    );
    const [rankingButton, rankingText] = this.createActionButton(
      WIDTH / 2,
      HEIGHT / 2 + 276,
      178,
      42,
      "RANKING INFO",
      () => this.openLeaderboard(),
      0x17213a,
      COLORS.text,
    );
    this.menuObjects = [
      shade,
      eyebrow,
      title,
      titleAccent,
      instructions,
      startButton,
      startButtonText,
      hint,
      shopButton,
      shopText,
      rankingButton,
      rankingText,
    ];
    this.add
      .text(WIDTH / 2, HEIGHT - 34, "ONE MORE RUN?", {
        fontSize: this.readableFontSize(9),
        letterSpacing: 2,
        color: "#697590",
      })
      .setOrigin(0.5)
      .setDepth(10);
  }

  private createActionButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    onPress: () => void,
    fillColor = COLORS.mint,
    textColor = "#08151c",
  ): [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Text] {
    const background = this.add
      .rectangle(x, y, width, height, fillColor)
      .setStrokeStyle(1, fillColor === COLORS.mint ? 0xfff0a8 : 0x445271, 0.8)
      .setDepth(21)
      .setInteractive({ useHandCursor: true });
    background.on("pointerdown", () => {
      startBackgroundMusic();
      onPress();
    });
    const text = this.add
      .text(x, y, label, {
        fontSize: this.readableFontSize(12),
        fontStyle: "bold",
        letterSpacing: 1.5,
        color: textColor,
      })
      .setOrigin(0.5)
      .setDepth(22);
    return [background, text];
  }

  private openShop(): void {
    if (this.state !== "ready" && this.state !== "over") return;
    this.uiReturnState = this.state;
    this.state = "shop";
    this.menuObjects.forEach((object) => object.setVisible(false));
    this.gameOverObjects.forEach((object) => object.setVisible(false));
    this.drawShop();
  }

  private drawShop(): void {
    this.overlayObjects.forEach((object) => object.destroy());
    this.overlayObjects = [];
    this.shopMessage = undefined;

    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH - 40, 620, 0x0d1226, 0.98);
    panel.setStrokeStyle(1, 0x344163, 0.9).setDepth(20);
    const title = this.add
      .text(WIDTH / 2, 112, "STYLE SHOP", {
        fontSize: this.readableFontSize(25),
        fontStyle: "bold",
        letterSpacing: 2,
        color: COLORS.text,
      })
      .setOrigin(0.5)
      .setDepth(23);
    const balance = this.add
      .text(WIDTH / 2, 150, `YOUR COINS  ${this.progress.coins}`, {
        fontSize: this.readableFontSize(12),
        fontStyle: "bold",
        letterSpacing: 1,
        color: "#ffcf5a",
      })
      .setOrigin(0.5)
      .setDepth(23);
    this.overlayObjects.push(panel, title, balance);

    const slots: Array<{ slot: CosmeticSlot; label: string }> = [
      { slot: "ball", label: "BALL" },
      { slot: "background", label: "BACKDROP" },
      { slot: "bars", label: "GATES" },
    ];
    slots.forEach(({ slot, label }, index) => {
      const x = 98 + index * 142;
      const selected = this.shopSlot === slot;
      const [tab, tabText] = this.createActionButton(
        x,
        202,
        126,
        42,
        label,
        () => {
          this.shopSlot = slot;
          this.drawShop();
        },
        selected ? 0x24413f : 0x17213a,
        selected ? "#77edd5" : COLORS.text,
      );
      this.overlayObjects.push(tab, tabText);
    });

    const items = COSMETICS.filter((cosmetic) => cosmetic.slot === this.shopSlot);
    items.forEach((cosmetic, index) => {
      const y = 274 + index * 72;
      const owned = this.progress.ownedCosmetics.includes(cosmetic.id);
      const locked =
        cosmetic.unlockAtBestScore !== undefined &&
        this.progress.bestScore < cosmetic.unlockAtBestScore &&
        !owned;
      const equipped = this.progress.equippedCosmetics[this.shopSlot] === cosmetic.id;
      const row = this.add
        .rectangle(WIDTH / 2, y, WIDTH - 76, 62, equipped ? 0x172b32 : locked ? 0x101525 : 0x121a2f)
        .setStrokeStyle(1, equipped ? COLORS.mint : locked ? 0x26304a : 0x293653, 0.85)
        .setDepth(21)
        .setInteractive({ useHandCursor: true });
      const previewObjects: Phaser.GameObjects.GameObject[] = [];
      if (cosmetic.ballStyle) {
        previewObjects.push(this.add.circle(66, y, 14, cosmetic.primaryColor).setDepth(23));
        const preview = this.add.graphics().setPosition(66, y).setDepth(24);
        drawBallDecoration(preview, cosmetic.ballStyle, 14, cosmetic.primaryColor, cosmetic.secondaryColor);
        previewObjects.push(preview);
      } else if (cosmetic.planetTheme) {
        const preview = this.add.graphics().setPosition(66, y).setDepth(23);
        drawPlanetArtwork(
          preview,
          cosmetic.planetTheme,
          0,
          0,
          14,
          cosmetic.primaryColor,
          cosmetic.secondaryColor,
          locked ? 0.45 : 1,
        );
        previewObjects.push(preview);
      } else {
        previewObjects.push(
          this.add.circle(66, y, 14, cosmetic.primaryColor).setStrokeStyle(2, cosmetic.secondaryColor).setDepth(23),
        );
      }
      const name = this.add
        .text(94, y - 10, cosmetic.name, {
          fontSize: this.readableFontSize(13),
          fontStyle: "bold",
          color: COLORS.text,
        })
        .setOrigin(0, 0.5)
        .setDepth(23);
      const detail = this.add
        .text(
          94,
          y + 11,
          cosmetic.unlockAtBestScore !== undefined
            ? locked
              ? `REACH SCORE ${cosmetic.unlockAtBestScore}`
              : "PLANET THEME"
            : this.shopSlot.toUpperCase(),
          {
          fontSize: this.readableFontSize(8),
          fontStyle: "bold",
          letterSpacing: 1,
            color: locked ? "#78839c" : COLORS.muted,
          },
        )
        .setOrigin(0, 0.5)
        .setDepth(23);
      const actionLabel = locked
        ? `SCORE ${cosmetic.unlockAtBestScore}`
        : equipped
          ? "EQUIPPED"
          : owned
            ? "EQUIP"
            : this.progress.coins >= cosmetic.price
              ? `BUY ${cosmetic.price}`
              : `NEED ${cosmetic.price}`;
      const action = this.add
        .text(WIDTH - 58, y, actionLabel, {
          fontSize: this.readableFontSize(9),
          fontStyle: "bold",
          letterSpacing: 0.6,
          color: locked ? "#78839c" : equipped ? "#77edd5" : owned ? "#ffcf5a" : COLORS.text,
        })
        .setOrigin(1, 0.5)
        .setDepth(23);
      row.on("pointerdown", () => this.selectCosmetic(cosmetic));
      this.overlayObjects.push(row, ...previewObjects, name, detail, action);
    });

    this.shopMessage = this.add
      .text(WIDTH / 2, 600, this.shopSlot === "background" ? `BEST SCORE  ${this.progress.bestScore}` : "EARN COINS BY PLAYING RUNS", {
        fontSize: this.readableFontSize(9),
        fontStyle: "bold",
        letterSpacing: 1,
        color: COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(23);
    const [back, backText] = this.createActionButton(
      WIDTH / 2,
      660,
      190,
      50,
      "BACK",
      () => this.closeOverlay(),
      0x17213a,
      COLORS.text,
    );
    this.overlayObjects.push(this.shopMessage, back, backText);
  }

  private selectCosmetic(cosmetic: CosmeticDefinition): void {
    const owned = this.progress.ownedCosmetics.includes(cosmetic.id);
    if (
      cosmetic.unlockAtBestScore !== undefined &&
      this.progress.bestScore < cosmetic.unlockAtBestScore &&
      !owned
    ) {
      this.shopMessage?.setText(`REACH SCORE ${cosmetic.unlockAtBestScore} TO UNLOCK`);
      return;
    }

    if (!owned) {
      if (cosmetic.unlockAtBestScore === undefined) {
        if (this.progress.coins < cosmetic.price) {
          this.shopMessage?.setText(`NOT ENOUGH COINS  ·  NEED ${cosmetic.price}`);
          return;
        }
        this.progress.coins -= cosmetic.price;
      }
      this.progress.ownedCosmetics.push(cosmetic.id);
    }

    this.progress.equippedCosmetics[cosmetic.slot] = cosmetic.id;
    this.applyCosmetics();
    this.updateProgressHud();
    this.saveProgress();
    this.drawShop();
  }

  private openLeaderboard(): void {
    if (this.state !== "ready") return;
    this.uiReturnState = "ready";
    this.state = "leaderboard";
    this.menuObjects.forEach((object) => object.setVisible(false));

    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH - 44, 560, 0x0d1226, 0.98);
    panel.setStrokeStyle(1, 0x344163, 0.9).setDepth(20);
    const title = this.add
      .text(WIDTH / 2, 205, "GLOBAL RANKING", {
        fontSize: this.readableFontSize(25),
        fontStyle: "bold",
        letterSpacing: 1.5,
        color: COLORS.text,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const details = this.add
      .text(
        WIDTH / 2,
        385,
        "YOUR SCORE IS SENT TO YOUTUBE\nAFTER EACH RUN.\n\nYOUTUBE HANDLES THE OFFICIAL\nPLAYABLES RANKING IN ITS UI.\n\nTHE SDK DOES NOT LET THE GAME\nDOWNLOAD A LIST OF ALL PLAYERS.\nA LOCAL BROWSER PREVIEW HAS NO\nGLOBAL PLAYER RANKING.",
        {
          fontSize: this.readableFontSize(13),
          fontStyle: "bold",
          align: "center",
          lineSpacing: 8,
          letterSpacing: 0.5,
          color: COLORS.muted,
        },
      )
      .setOrigin(0.5)
      .setDepth(21);
    const [back, backText] = this.createActionButton(
      WIDTH / 2,
      592,
      190,
      54,
      "BACK",
      () => this.closeOverlay(),
      0x17213a,
      COLORS.text,
    );
    this.overlayObjects = [panel, title, details, back, backText];
  }

  private closeOverlay(): void {
    this.overlayObjects.forEach((object) => object.destroy());
    this.overlayObjects = [];
    this.shopMessage = undefined;
    this.state = this.uiReturnState;
    const objects = this.state === "ready" ? this.menuObjects : this.gameOverObjects;
    objects.forEach((object) => object.setVisible(true));
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.state !== "playing") return;
    this.pointerDown = true;
    this.dragPointerStartX = pointer.x;
    this.dragPlayerStartX = this.player.x;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.state !== "playing" || !this.pointerDown) return;
    const playerRadius = PLAYER_RADIUS * this.playerSizeScale;
    this.player.x = Phaser.Math.Clamp(
      this.dragPlayerStartX + pointer.x - this.dragPointerStartX,
      playerRadius + 8,
      WIDTH - playerRadius - 8,
    );
  }

  private startRun(): void {
    this.state = "playing";
    this.score = 0;
    this.runCoins = 0;
    this.paceTier = 1;
    this.elapsed = 0;
    this.spawnElapsed = 0;
    this.spawnedGateCount = 0;
    this.nextCoinGate = Phaser.Math.Between(MIN_COIN_GATE_INTERVAL, MAX_COIN_GATE_INTERVAL);
    this.lastGapCenter = WIDTH / 2;
    this.nextGoldRushAt = GOLD_RUSH_THRESHOLD;
    this.goldRushGapModifier = 0;
    this.difficultyBallScale = 1;
    this.goldRushBallScale = 1;
    this.playerSizeScale = 1;
    this.player.setScale(1);
    this.player.setAlpha(1);
    this.invulnerabilityRemaining = 0;
    this.ghostText.setVisible(false);
    this.goldRushRemaining = 0;
    this.goldRushText.setVisible(false);
    this.scoreText.setText("00000");
    this.runCoins = 0;
    this.updateRunCoinHud();
    this.paceText.setText("PACE 01").setColor("#27e5c1");
    this.dangerWash.setAlpha(0);
    this.player.setPosition(WIDTH / 2, PLAYER_Y);
    this.menuObjects.forEach((object) => object.setVisible(false));
    this.clearGameOverObjects();
    this.gates.forEach((gate) => this.destroyGate(gate));
    this.gates = [];
    startBackgroundMusic();
    playTone(520, 0.12, "triangle");
  }

  private collectCoin(value: number): void {
    this.runCoins += value;
    this.updateRunCoinHud();
    playTone(1046, 0.07, "triangle");
    if (this.runCoins >= this.nextGoldRushAt) {
      this.nextGoldRushAt += GOLD_RUSH_THRESHOLD;
      this.startGoldRush();
    }
  }

  private startGoldRush(): void {
    this.goldRushRemaining = GOLD_RUSH_DURATION;
    const smallBall = Phaser.Math.Between(0, 1) === 0;
    const widerGaps = Phaser.Math.Between(0, 1) === 0;
    this.goldRushBallScale = smallBall ? 0.68 : 1.32;
    this.applyPlayerSize();
    this.goldRushGapModifier = widerGaps ? 56 : -36;
    this.goldRushText.setText(
      `GOLD RUSH! ${smallBall ? "SMALL" : "BIG"} BALL · ${widerGaps ? "WIDE" : "NARROW"} GAPS`,
    );
    this.goldRushText.setVisible(true);
    this.cameras.main.flash(260, 255, 207, 90);
    playTone(880, 0.22, "triangle");
  }

  private endGoldRush(): void {
    this.goldRushRemaining = 0;
    this.goldRushGapModifier = 0;
    this.goldRushBallScale = 1;
    this.applyPlayerSize();
    this.goldRushText.setVisible(false);
  }

  private applyPlayerSize(): void {
    const maxPassableScale =
      (MIN_GATE_GAP_WIDTH - PLAYER_GAP_CLEARANCE) / (PLAYER_RADIUS * 2);
    this.playerSizeScale = Math.min(
      this.difficultyBallScale * this.goldRushBallScale,
      maxPassableScale,
    );
    this.player.setScale(this.playerSizeScale);
  }

  private spawnGate(): void {
    const gapTightening = Math.min(48, Math.floor(this.score * 0.08));
    const minGapWidth = Math.max(
      MIN_GATE_GAP_WIDTH,
      164 - gapTightening + this.goldRushGapModifier,
    );
    const maxGapWidth = Math.max(minGapWidth + 12, 176 - gapTightening + this.goldRushGapModifier);
    const gapWidth = Phaser.Math.Between(minGapWidth, maxGapWidth);
    const minCenter = gapWidth / 2 + 24;
    const maxCenter = WIDTH - gapWidth / 2 - 24;
    const maxGapShift = 80 + Math.min(80, Math.floor(this.score * 0.15));
    const gapCenter = Phaser.Math.Clamp(
      this.lastGapCenter + Phaser.Math.Between(-maxGapShift, maxGapShift),
      minCenter,
      maxCenter,
    );
    const leftWidth = gapCenter - gapWidth / 2;
    const rightX = gapCenter + gapWidth / 2;
    const rightWidth = WIDTH - rightX;
    const y = -GATE_HEIGHT;
    const barSkin = getCosmetic(this.progress.equippedCosmetics.bars);
    if (!barSkin) throw new Error("The equipped gate skin is missing from the cosmetic catalog.");
    const color = barSkin.primaryColor;
    const left = this.add.rectangle(leftWidth / 2, y, leftWidth, GATE_HEIGHT, color).setDepth(2);
    const right = this.add
      .rectangle(rightX + rightWidth / 2, y, rightWidth, GATE_HEIGHT, color)
      .setDepth(2);
    const leftEdge = this.add
      .rectangle(gapCenter - gapWidth / 2, y, 3, GATE_HEIGHT + 8, barSkin.secondaryColor)
      .setDepth(2);
    const rightEdge = this.add
      .rectangle(gapCenter + gapWidth / 2, y, 3, GATE_HEIGHT + 8, barSkin.secondaryColor)
      .setDepth(2);
    const horizontalVelocity =
      this.score >= MOVING_GATES_SCORE && Phaser.Math.Between(0, 1) === 0
        ? Phaser.Math.Between(MIN_MOVING_GATE_SPEED, MAX_MOVING_GATE_SPEED) *
          (Phaser.Math.Between(0, 1) === 0 ? -1 : 1)
        : 0;
    this.spawnedGateCount += 1;
    let coin: CoinPickup | undefined;
    if (this.spawnedGateCount >= this.nextCoinGate) {
      const value = Phaser.Math.Between(1, 10);
      const background = getCosmetic(this.progress.equippedCosmetics.background);
      const planetTheme = background?.planetTheme ?? "earth";
      const sprite = this.add.container(gapCenter, y).setDepth(4);
      const coinFace = this.add
        .circle(0, 0, 12, 0xffcf5a)
        .setStrokeStyle(3, 0xfff0a8);
      const decoration = this.add.graphics();
      drawCollectibleDecoration(decoration, planetTheme);
      sprite.add([coinFace, decoration]);
      const label = this.add
        .text(gapCenter, y, String(value), {
          fontSize: this.readableFontSize(10),
          fontStyle: "bold",
          color: "#3a2a05",
        })
        .setOrigin(0.5)
        .setDepth(5);
      this.tweens.add({
        targets: sprite,
        scale: 1.18,
        alpha: 0.8,
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
      coin = { sprite, label, value };
      this.nextCoinGate =
        this.spawnedGateCount + Phaser.Math.Between(MIN_COIN_GATE_INTERVAL, MAX_COIN_GATE_INTERVAL);
    }

    this.gates.push({
      y,
      gapCenter,
      gapWidth,
      speed: 250 + Math.min(this.score * 0.45, 270),
      horizontalVelocity,
      left,
      right,
      leftEdge,
      rightEdge,
      coin,
    });
    this.lastGapCenter = gapCenter;
  }

  private showRevivePrompt(): void {
    const reviveCost = Math.max(1, Math.ceil(this.runCoins / 4));
    this.state = "revive";
    this.pointerDown = false;

    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH - 40, 340, 0x0d1226, 0.97);
    panel.setStrokeStyle(1, 0x344163, 0.9).setDepth(20);
    const heading = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 112, "KEEP GOING?", {
        fontSize: this.readableFontSize(28),
        fontStyle: "bold",
        letterSpacing: 2,
        color: COLORS.text,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const details = this.add
      .text(
        WIDTH / 2,
        HEIGHT / 2 - 48,
        "Spend a quarter of this run's coins\n(rounded up) for 3 seconds of ghost mode.",
        {
          fontSize: this.readableFontSize(13),
          fontStyle: "bold",
          color: COLORS.muted,
          align: "center",
          lineSpacing: 5,
          wordWrap: { width: WIDTH - 90 },
        },
      )
      .setOrigin(0.5)
      .setDepth(21);
    const balance = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 12, `RUN COINS ${this.runCoins}  ·  COST ${reviveCost}`, {
        fontSize: this.readableFontSize(14),
        fontStyle: "bold",
        color: "#ffcf5a",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const [revive, reviveText] = this.createActionButton(
      WIDTH / 2 - 94,
      HEIGHT / 2 + 76,
      176,
      58,
      `REVIVE · ${reviveCost}`,
      () => {
        if (this.state !== "revive") return;
        this.runCoins -= reviveCost;
        this.updateRunCoinHud();
        this.clearGameOverObjects();
        this.state = "playing";
        this.invulnerabilityRemaining = GHOST_DURATION;
        this.ghostText.setText("GHOST MODE 3.0s").setVisible(true);
        this.player.setAlpha(0.54);
      },
    );
    const [end, endText] = this.createActionButton(
      WIDTH / 2 + 94,
      HEIGHT / 2 + 76,
      176,
      58,
      "END RUN",
      () => {
        if (this.state !== "revive") return;
        this.clearGameOverObjects();
        this.endRun();
      },
      0x17213a,
      COLORS.text,
    );
    const hint = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 128, "END RUN TO KEEP THE REST", {
        fontSize: this.readableFontSize(10),
        fontStyle: "bold",
        letterSpacing: 0.5,
        color: COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(21);
    this.gameOverObjects = [panel, heading, details, balance, revive, reviveText, end, endText, hint];
  }

  private clearGameOverObjects(): void {
    this.gameOverObjects.forEach((object) => object.destroy());
    this.gameOverObjects = [];
  }

  private endRun(): void {
    this.state = "over";
    this.endGoldRush();
    this.invulnerabilityRemaining = 0;
    this.player.setAlpha(1);
    this.ghostText.setVisible(false);
    this.cameras.main.shake(120, 0.008);
    playTone(130, 0.22, "sawtooth");
    const coinsEarned = this.runCoins;
    this.progress.coins = Math.min(999999, this.progress.coins + coinsEarned);
    if (this.score > this.progress.bestScore) {
      this.progress.bestScore = this.score;
    }
    this.updateProgressHud();
    this.saveProgress();
    submitScore(this.score);

    const panel = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH - 36, 390, 0x0d1226, 0.96);
    panel.setStrokeStyle(1, 0x344163, 0.9).setDepth(20);
    const heading = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 98, "RUN OVER", {
        fontSize: this.readableFontSize(32),
        fontStyle: "bold",
        letterSpacing: 3,
        color: COLORS.text,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const result = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 48, `SCORE  ${this.formatScore(this.score)}`, {
        fontSize: this.readableFontSize(14),
        fontStyle: "bold",
        letterSpacing: 1,
        color: "#ffcf5a",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const reward = this.add
      .text(WIDTH / 2, HEIGHT / 2 - 10, `+${coinsEarned} COINS`, {
        fontSize: this.readableFontSize(13),
        fontStyle: "bold",
        letterSpacing: 1.5,
        color: "#ffcf5a",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const [retry, retryText] = this.createActionButton(
      WIDTH / 2,
      HEIGHT / 2 + 48,
      220,
      60,
      "TRY AGAIN",
      () => {
        if (this.state === "over") this.startRun();
      },
    );
    const hint = this.add
      .text(WIDTH / 2, HEIGHT / 2 + 91, "PRESS ENTER TO RETRY", {
        fontSize: this.readableFontSize(9),
        fontStyle: "bold",
        letterSpacing: 1,
        color: COLORS.muted,
      })
      .setOrigin(0.5)
      .setDepth(21);
    const [shopButton, shopText] = this.createActionButton(
      WIDTH / 2,
      HEIGHT / 2 + 148,
      176,
      46,
      "STYLE SHOP",
      () => this.openShop(),
      0x17213a,
      COLORS.text,
    );
    this.gameOverObjects = [panel, heading, result, reward, retry, retryText, hint, shopButton, shopText];
  }

  private destroyGate(gate: Gate): void {
    gate.left.destroy();
    gate.right.destroy();
    gate.leftEdge.destroy();
    gate.rightEdge.destroy();
    gate.coin?.sprite.destroy();
    gate.coin?.label.destroy();
  }

  private formatScore(score: number): string {
    return String(score).padStart(5, "0");
  }
}

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: COLORS.background,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    expandParent: false,
  },
  input: {
    activePointers: 1,
    smoothFactor: 0,
  },
  render: {
    antialias: true,
    roundPixels: true,
    powerPreference: "high-performance",
  },
  scene: [DriftDodgeScene],
};
