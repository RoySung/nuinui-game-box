export const GAME_CONSTANTS = {
  // Time and Countdown settings
  DURATION: 30, // seconds
  COUNTDOWN_DURATION: 3, // seconds

  // Spawn parameters
  BASE_SPAWN_DELAY: 1000, // ms (reduced from 2000 to increase pace)
  SPAWN_MIN_DELAY_FACTOR: 0.6, // progress multiplier (1 - progress * 0.6 => min delay 400ms)
  BALL_SPAWN_DELAY_OFFSET: 150, // ms, aligned with striker kick contact frame

  // Ball physics & scaling
  BALL_MIN_SCALE: 0.025,
  BALL_MAX_SCALE_FACTOR: 0.18,
  BALL_HITBOX_SCALE: 0.75,
  BALL_BASE_DURATION: 2000, // ms
  BALL_MIN_DURATION_FACTOR: 0.5, // progress multiplier (1 - progress * 0.5 => min duration 1000ms)
  BALL_ROTATION_SPEED: 0.3, // radians per frame (increased from 0.15 for faster spin)

  // Lob ball settings
  LOB_BALL_CHANCE: 0.25, // 25% chance to spawn a lob ball
  LOB_BALL_BASE_DURATION: 2500, // ms (longer arc = more time for player to react)
  LOB_BALL_ARC_HEIGHT_FACTOR: 0.35, // arc peak as fraction of screen height above kicker

  // Layout & Save Zone
  SAVE_ZONE_HEIGHT_PERCENT: 0.38,
  SAVE_ZONE_BOTTOM_PADDING: 12, // pixels

  // Goalkeeper dive and jump settings
  GK_DIVE_THRESHOLD: 220,
  GK_DIVE_DISTANCE: 360,
  GK_DIVE_HEIGHT_OFFSET: 70,
  GK_JUMP_HEIGHT: 270,
  GK_DIVE_DURATION: 250, // ms
  GK_DIVE_HOLD: 80, // ms
  GK_JUMP_DURATION: 180, // ms
  GK_BREATH_DURATION: 1200, // ms (single direction: inhale/exhale)
  GK_BREATH_SCALE_Y: 1.03, // Y-axis max scale factor (inhale)
  GK_BREATH_SCALE_X: 0.98, // X-axis min scale factor (inhale)

  // Success floating text (+1 text)
  SCORE_EFFECT_FONT_SIZE: "36px",
  SCORE_EFFECT_FONT_COLOR: "#FFF9C4",
  SCORE_EFFECT_STROKE_COLOR: "#4E342E",
  SCORE_EFFECT_STROKE_THICKNESS: 6,
  SCORE_EFFECT_FLOAT_DISTANCE: 120, // pixels
  SCORE_EFFECT_DURATION: 800, // ms

  // Logo interactions
  LOGO_ANGRY_THRESHOLD: 5,
  LOGO_ANGRY_TIMEOUT: 3000, // ms
  LOGO_SHOCKED_TIMEOUT: 1000, // ms

  // Leaderboard settings
  LEADERBOARD_LIMIT: 10,
  LEADERBOARD_MAX_NAME_LENGTH: 12,
  LEADERBOARD_MIN_SCORE: 1,
  LEADERBOARD_MAX_SCORE: 100,
  LEADERBOARD_COLLECTION: "leaderboard",

  // Game Feedback thresholds
  FEEDBACK_AMAZING: 15,
  FEEDBACK_GREAT: 10,
  FEEDBACK_GOOD: 5,

  // Button delay on game over screen
  GAME_OVER_BUTTONS_DELAY: 1200, // ms

  // High-tension settings (last 10 seconds)
  TENSION_TIME_THRESHOLD: 10, // seconds
  TENSION_ANIM_SPEED_FACTOR: 1.6, // multiplier for anim and movement speed
  TENSION_SPAWN_SPEED_FACTOR: 2.2, // multiplier for spawn rate (increases kicking frequency)
  TENSION_SHAKE_BASE_INTENSITY: 0.008, // base for shake scaling (intensity dynamic: base - remaining * 0.001)
} as const;
