// Sunset Strikers — config.js
// Every tunable number for the match lives here, so balance passes touch one file.

export const PITCH = {
  width: 1050,
  height: 640,
  margin: 46,          // space around the pitch for the stands
  goalWidth: 150,      // mouth of the goal, in pitch units
  goalDepth: 34,
  lineWidth: 3,
};

export const MATCH = {
  realSeconds: 180,    // a full match lasts 3 real minutes
  displayMinutes: 90,  // shown on the clock as a 90-minute game
  goalLimit: 5,        // first to 5 ends the match early
  halves: 2,
};

export const BALL = {
  radius: 9,
  friction: 0.985,     // per-frame velocity retention on grass
  maxSpeed: 15,
  kickPower: 11.5,     // shot power
  passPower: 8.5,
  dribblePush: 0.9,    // how strongly a dribbling player nudges the ball
};

export const PLAYER = {
  radius: 15,
  accel: 0.55,
  maxSpeed: 4.6,
  sprintMultiplier: 1.55,
  staminaMax: 100,
  staminaDrain: 0.55,  // per frame while sprinting
  staminaRegen: 0.28,
  tackleRange: 26,
  shootRange: 300,     // AI shoots inside this distance to goal
};

export const TEAMS = {
  home: {
    name: 'SUNSET STRIKERS',
    short: 'SUN',
    shirt: '#ff5a3c',
    trim: '#ffd166',
    shorts: '#1c2733',
    attackRight: true,
  },
  away: {
    name: 'HARBOR BLUES',
    short: 'HAR',
    shirt: '#2e7de8',
    trim: '#eaf2ff',
    shorts: '#101820',
    attackRight: false,
  },
};

// Formation: five-a-side. x/y are fractions of the pitch (0..1), from the
// team's own goal. The keeper is index 0 in each squad.
export const FORMATION = [
  { x: 0.06, y: 0.50, role: 'keeper' },
  { x: 0.26, y: 0.22, role: 'defender' },
  { x: 0.26, y: 0.78, role: 'defender' },
  { x: 0.52, y: 0.38, role: 'midfield' },
  { x: 0.52, y: 0.62, role: 'forward' },
];

export const PLAYER_NAMES = {
  home: ['M. SOLANO', 'K. ADEYEMI', 'R. OKAFOR', 'J. MARINO', 'T. VOSS'],
  away: ['L. COSTA', 'D. HALE', 'S. NORD', 'P. IVANOV', 'A. REYES'],
};

export const COLORS = {
  grassA: '#3da33f',
  grassB: '#37973a',
  line: 'rgba(255,255,255,0.92)',
  stand: '#1d2b3a',
  standRoof: '#22384f',
  crowd: ['#ffd166', '#ef476f', '#8ecae6', '#f8f9fa', '#ff9f1c', '#90be6d'],
  ball: '#ffffff',
  ballPanel: '#1c2733',
  shadow: 'rgba(0,0,0,0.28)',
  hudBg: '#0a121c',
  hudText: '#f4f7fa',
  accent: '#ffd166',
  goalFlash: '#ffd166',
};
