export interface BattleConfig {
  duration: number;
  ourBaseline: number;
  enemyBaseline: number;
  enemyStrength: number;
  r: number;
  enemyHP: number;
}
export interface Upgrades { hp: number; atk: number }
export interface Coefficients { our: number; enemy: number; error: number }
export interface Sample { time: number; our: number; enemy: number }
export interface BattleResult {
  our: number; enemy: number; ourCasualties: number; enemyCasualties: number;
  margin: number; duration: number; winner: 'Our army' | 'Enemy army' | 'Draw'; samples: Sample[];
}
export const DEFAULT_CONFIG: BattleConfig = { duration: 40, ourBaseline: 40, enemyBaseline: 40, enemyStrength: 1, r: 1, enemyHP: 1 };
export const DEFAULT_UPGRADES: Upgrades = { hp: 0, atk: 0 };
export const MAX_UPGRADE = 200;
export const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

// Fourth-order Runge–Kutta: all stages update the two armies simultaneously.
function step(x: number, y: number, dt: number, a: number, b: number, r: number): [number, number] {
  const f = (v: number) => -a * (1 - r + r * v);
  const g = (v: number) => -b * v;
  const k1x = f(y), k1y = g(x);
  const k2x = f(y + dt * k1y / 2), k2y = g(x + dt * k1x / 2);
  const k3x = f(y + dt * k2y / 2), k3y = g(x + dt * k2x / 2);
  const k4x = f(y + dt * k3y), k4y = g(x + dt * k3x);
  return [x + dt * (k1x + 2 * k2x + 2 * k3x + k4x) / 6, y + dt * (k1y + 2 * k2y + 2 * k3y + k4y) / 6];
}
function endpoint(a: number, b: number, r: number): [number, number] {
  let x = 1, y = 1;
  for (let i = 0; i < 160; i++) [x, y] = step(x, y, 1 / 160, a, b, r);
  return [x, y];
}
// Damped Newton solve in log-coefficient space keeps both rates positive.
// Calibration always uses strength=1, durability=1 and no upgrades.
export function calibrate(config: BattleConfig): Coefficients {
  const tx = clamp(config.ourBaseline / 100, 0, 1), ty = clamp(config.enemyBaseline / 100, 0, 1);
  if (tx === 1 && ty === 1) return { our: 0, enemy: 0, error: 0 };
  if (tx === 1) return { our: 0, enemy: (1 - ty) / config.duration, error: 0 };
  if (ty === 1) return { our: (1 - tx) / config.duration, enemy: 0, error: 0 };
  let u = Math.log((1 - tx) / (1 - config.r + config.r * (1 + ty) / 2));
  let v = Math.log((1 - ty) / ((1 + tx) / 2));
  let error = Infinity;
  for (let iteration = 0; iteration < 45; iteration++) {
    const [x, y] = endpoint(Math.exp(u), Math.exp(v), config.r);
    const ex = x - tx, ey = y - ty;
    error = Math.hypot(ex, ey);
    if (error < 1e-9) break;
    const epsilon = 1e-4;
    const [xu, yu] = endpoint(Math.exp(u + epsilon), Math.exp(v), config.r);
    const [xv, yv] = endpoint(Math.exp(u), Math.exp(v + epsilon), config.r);
    const j11 = (xu - x) / epsilon, j21 = (yu - y) / epsilon;
    const j12 = (xv - x) / epsilon, j22 = (yv - y) / epsilon;
    const determinant = j11 * j22 - j12 * j21;
    if (Math.abs(determinant) < 1e-14) break;
    const du = clamp((j22 * ex - j12 * ey) / determinant, -3, 3);
    const dv = clamp((-j21 * ex + j11 * ey) / determinant, -3, 3);
    let improved = false;
    for (let damping = 1; damping >= 1 / 1024; damping /= 2) {
      const [nx, ny] = endpoint(Math.exp(u - du * damping), Math.exp(v - dv * damping), config.r);
      if (Math.hypot(nx - tx, ny - ty) < error) { u -= du * damping; v -= dv * damping; improved = true; break; }
    }
    if (!improved) break;
  }
  return { our: Math.exp(u) / config.duration, enemy: Math.exp(v) / config.duration, error };
}
export function simulate(config: BattleConfig, coefficients: Coefficients, upgrades: Upgrades, record = false): BattleResult {
  const a = coefficients.our * config.enemyStrength / (1 + upgrades.hp / 100);
  const b = coefficients.enemy * (1 + upgrades.atk / 100) / config.enemyHP;
  // Adaptive step count also limits rate * dt under extreme damage ratios.
  const steps = Math.max(record ? 400 : 160, Math.ceil(config.duration * Math.max(a, b) * 20));
  const dt = config.duration / steps;
  let x = 1, y = 1, elapsed = 0;
  const samples: Sample[] = record ? [{ time: 0, our: 100, enemy: 100 }] : [];
  for (let i = 0; i < steps; i++) {
    let [nx, ny] = step(x, y, dt, a, b, config.r);
    let used = dt;
    if (nx <= 0 || ny <= 0) {
      // Locate the first elimination inside this step; never integrate after death.
      let low = 0, high = dt;
      for (let j = 0; j < 24; j++) {
        const middle = (low + high) / 2;
        const [mx, my] = step(x, y, middle, a, b, config.r);
        if (mx <= 0 || my <= 0) high = middle; else low = middle;
      }
      used = high;
      [nx, ny] = step(x, y, used, a, b, config.r);
    }
    x = clamp(nx, 0, 1); y = clamp(ny, 0, 1); elapsed += used;
    if (record) samples.push({ time: elapsed, our: x * 100, enemy: y * 100 });
    if (used < dt || x === 0 || y === 0) break;
  }
  const our = x * 100, enemy = y * 100, margin = our - enemy;
  return { our, enemy, margin, ourCasualties: 100 - our, enemyCasualties: 100 - enemy, duration: elapsed, winner: Math.abs(margin) < 0.001 ? 'Draw' : margin > 0 ? 'Our army' : 'Enemy army', samples };
}
export function marginalValues(config: BattleConfig, coefficients: Coefficients, upgrades: Upgrades) {
  const base = simulate(config, coefficients, upgrades).margin;
  const hp = simulate(config, coefficients, { ...upgrades, hp: upgrades.hp + 1 }).margin - base;
  const atk = simulate(config, coefficients, { ...upgrades, atk: upgrades.atk + 1 }).margin - base;
  const scale = Math.max(Math.abs(hp), Math.abs(atk), 1e-8);
  return { hp, atk, relative: (hp - atk) / scale, favored: Math.abs(hp - atk) <= scale * 0.01 ? 'Equivalent' : hp > atk ? 'HP' : 'ATK' };
}
export function exchangeRates(config: BattleConfig, coefficients: Coefficients, upgrades: Upgrades) {
  const base = simulate(config, coefficients, upgrades).margin;
  function equivalent(source: 'hp' | 'atk', destination: 'hp' | 'atk'): number | null {
    if (upgrades[source] + 1 > MAX_UPGRADE) return null;
    const target = simulate(config, coefficients, { ...upgrades, [source]: upgrades[source] + 1 }).margin;
    if (target - base < 1e-7) return null; // Flat objective: no unique equivalent.
    let low = 0, high = MAX_UPGRADE - upgrades[destination];
    const maxMargin = simulate(config, coefficients, { ...upgrades, [destination]: MAX_UPGRADE }).margin;
    if (maxMargin < target - 1e-7) return null;
    for (let i = 0; i < 34; i++) {
      const middle = (low + high) / 2;
      const margin = simulate(config, coefficients, { ...upgrades, [destination]: upgrades[destination] + middle }).margin;
      if (margin < target) low = middle; else high = middle;
    }
    return (low + high) / 2;
  }
  return { hpToAtk: equivalent('hp', 'atk'), atkToHp: equivalent('atk', 'hp'), ...marginalValues(config, coefficients, upgrades) };
}
