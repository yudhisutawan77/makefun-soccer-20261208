// Storm Strikers — Lightning Cup: every number that shapes the match lives here, so the
// other files read like rules, not magic constants. The pitch is a night ground in a
// thunderstorm: two stands of fans, floodlights, rain, and lightning that charges the ball.

export const CANVAS = { width: 1280, height: 720 };

// The pitch itself, inside the stands. Goals sit on the left and right edges.
export const PITCH = {
  x: 70,
  y: 100,
  width: 1140,
  height: 520,
  goalDepth: 30,
  goalMouth: 150,
  centerX: 640,
  centerY: 360,
};

export const MATCH = {
  // A full match lasts two minutes of play; a draw at the whistle goes to golden goal.
  durationSeconds: 120,
  goldenGoalSeconds: 60,
  goalFreezeSeconds: 2.4,
  kickoffFreezeSeconds: 0.8,
  playersPerTeam: 5,
};

// How the ball rolls, flies and fades: a shot keeps most of its pace, a rolling ball dies out.
export const BALL = {
  radius: 7,
  friction: 0.55,
  maxSpeed: 780,
  dribbleSpeed: 1.06,
  controlRadius: 30,
  stealRadius: 14,
  stealEverySeconds: 0.5,
  stealChance: 0.12,
};

// A player runs, sprints on stamina, and tires: sprint drains, rest refills, empty legs are slow.
export const PLAYER = {
  radius: 13,
  keeperRadius: 15,
  runSpeed: 168,
  sprintSpeed: 238,
  carrySpeed: 152,
  carrySprintSpeed: 214,
  staminaMax: 100,
  sprintDrain: 30,
  staminaRegen: 17,
  tiredBelow: 25,
};

// A shot is charged by holding the key: a tap is a placed finish, a full hold is a thunderbolt.
export const SHOOT = {
  minPower: 0.3,
  maxPower: 1.0,
  chargeSeconds: 0.9,
  minSpeed: 380,
  maxSpeed: 760,
  passSpeed: 380,
};

// Lightning: a strike lands, the patch it leaves glows for a few seconds, and a ball that
// rolls through it comes out electrified — faster, bending toward goal, worth a THUNDER GOAL.
export const STORM = {
  strikeEveryMinSeconds: 14,
  strikeEveryMaxSeconds: 22,
  patchRadius: 54,
  patchLifetimeSeconds: 6,
  chargeSeconds: 5,
  chargedSpeedBonus: 1.35,
  bendStrength: 90,
};

// The two clubs. Ember attacks right, Tide attacks left; kits must read at a glance.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'EMBER FC',
    short: 'EMB',
    shirt: '#e8442e',
    shirtDark: '#a8231a',
    shorts: '#1c1c22',
    socks: '#e8442e',
    number: '#ffffff',
    attacks: 1,
  },
  away: {
    key: 'away',
    name: 'TIDE FC',
    short: 'TID',
    shirt: '#1f8fff',
    shirtDark: '#0d5cb8',
    shorts: '#f2f2f2',
    socks: '#1f8fff',
    number: '#ffffff',
    attacks: -1,
  },
};

// Kickoff shape, in pitch fractions (x from the team's own goal, y from the top touchline).
export const FORMATION = [
  { role: 'keeper', x: 0.05, y: 0.5 },
  { role: 'defender', x: 0.26, y: 0.28 },
  { role: 'defender', x: 0.26, y: 0.72 },
  { role: 'forward', x: 0.48, y: 0.32 },
  { role: 'forward', x: 0.48, y: 0.68 },
];

export const SHIRT_NUMBERS = [1, 2, 4, 9, 11];
