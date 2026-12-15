import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_UPGRADES, calibrate, exchangeRates, simulate } from '@/lib/combat';
describe('Combat calibration and rules', () => {
  it.each([0, .25, .5, 1])('reproduces independent reference survivors for R=%s', r => {
    const config = { ...DEFAULT_CONFIG, r, ourBaseline: 27, enemyBaseline: 63 };
    const rates = calibrate(config), result = simulate(config, rates, DEFAULT_UPGRADES);
    expect(rates.error).toBeLessThan(1e-7);
    expect(result.our).toBeCloseTo(27, 4); expect(result.enemy).toBeCloseTo(63, 4);
  });
  it('reproduces the default 40-second 40/40 reference', () => {
    const result = simulate(DEFAULT_CONFIG, calibrate(DEFAULT_CONFIG), DEFAULT_UPGRADES);
    expect(result.our).toBeCloseTo(40, 5); expect(result.enemy).toBeCloseTo(40, 5);
    expect(result.duration).toBeCloseTo(40, 5); expect(result.winner).toBe('Draw');
  });
  it('enemy strength multiplies outgoing damage without recalibration', () => {
    const rates = calibrate(DEFAULT_CONFIG);
    const base = simulate(DEFAULT_CONFIG, rates, DEFAULT_UPGRADES);
    const stronger = simulate({ ...DEFAULT_CONFIG, enemyStrength: 2 }, rates, DEFAULT_UPGRADES);
    expect(stronger.our).toBeLessThan(base.our); expect(stronger.enemy).toBeGreaterThan(base.enemy);
  });
  it('stops at elimination, never returns negative survivors, and conserves casualties', () => {
    const result = simulate({ ...DEFAULT_CONFIG, enemyStrength: 5 }, calibrate(DEFAULT_CONFIG), DEFAULT_UPGRADES, true);
    expect(result.our).toBe(0); expect(result.duration).toBeLessThan(40);
    expect(result.enemy).toBeGreaterThan(0);
    expect(result.our + result.ourCasualties).toBeCloseTo(100, 8);
    expect(result.enemy + result.enemyCasualties).toBeCloseTo(100, 8);
    expect(result.samples.every(s => s.our >= 0 && s.enemy >= 0)).toBe(true);
  });
  it('HP reduces our casualty rate and ATK increases our damage', () => {
    const c = calibrate(DEFAULT_CONFIG), base = simulate(DEFAULT_CONFIG, c, DEFAULT_UPGRADES);
    expect(simulate(DEFAULT_CONFIG, c, { hp: 20, atk: 0 }).our).toBeGreaterThan(base.our);
    expect(simulate(DEFAULT_CONFIG, c, { hp: 0, atk: 20 }).enemy).toBeLessThan(base.enemy);
  });
  it('protected firepower keeps our casualties independent of ATK before elimination', () => {
    const config = { ...DEFAULT_CONFIG, r: 0, ourBaseline: 70, enemyBaseline: 70 };
    const c = calibrate(config);
    const a = simulate(config, c, DEFAULT_UPGRADES), b = simulate(config, c, { hp: 0, atk: 20 });
    expect(b.duration).toBeCloseTo(40); expect(b.our).toBeCloseTo(a.our, 6); expect(b.enemy).toBeLessThan(a.enemy);
  });
  it('retaliatory firepower lets ATK also preserve our surviving troops', () => {
    const c = calibrate(DEFAULT_CONFIG);
    expect(simulate(DEFAULT_CONFIG, c, { hp: 0, atk: 20 }).our).toBeGreaterThan(simulate(DEFAULT_CONFIG, c, DEFAULT_UPGRADES).our);
  });
  it('numerical exchange matches victory margins in both directions', () => {
    const c = calibrate(DEFAULT_CONFIG), u = { hp: 20, atk: 15 }, rates = exchangeRates(DEFAULT_CONFIG, c, u);
    expect(rates.hpToAtk).not.toBeNull(); expect(rates.atkToHp).not.toBeNull();
    expect(simulate(DEFAULT_CONFIG, c, { ...u, hp: u.hp + 1 }).margin).toBeCloseTo(simulate(DEFAULT_CONFIG, c, { ...u, atk: u.atk + rates.hpToAtk! }).margin, 5);
    expect(simulate(DEFAULT_CONFIG, c, { ...u, atk: u.atk + 1 }).margin).toBeCloseTo(simulate(DEFAULT_CONFIG, c, { ...u, hp: u.hp + rates.atkToHp! }).margin, 5);
  });
  it('reports no unique equivalent for a flat objective or upgrade ceiling', () => {
    const flat = { ...DEFAULT_CONFIG, ourBaseline: 100, enemyBaseline: 100 };
    expect(exchangeRates(flat, calibrate(flat), DEFAULT_UPGRADES).hpToAtk).toBeNull();
    expect(exchangeRates(DEFAULT_CONFIG, calibrate(DEFAULT_CONFIG), { hp: 200, atk: 200 }).atkToHp).toBeNull();
  });
  it.each([[0, 40], [40, 0], [0.01, 99], [99, 0.01], [100, 50], [50, 100]])('handles edge reference %s/%s', (ourBaseline, enemyBaseline) => {
    const config = { ...DEFAULT_CONFIG, ourBaseline, enemyBaseline };
    const c = calibrate(config), result = simulate(config, c, DEFAULT_UPGRADES);
    expect(result.our).toBeCloseTo(ourBaseline, 3); expect(result.enemy).toBeCloseTo(enemyBaseline, 3);
  });
  it('mutual annihilation reference ends with both armies nearly destroyed', () => {
    const config = { ...DEFAULT_CONFIG, ourBaseline: 0, enemyBaseline: 0 };
    const result = simulate(config, calibrate(config), DEFAULT_UPGRADES);
    expect(result.our).toBeLessThan(2); expect(result.enemy).toBeLessThan(2);
  });
  it('is deterministic and remains finite at extreme upgrades', () => {
    const c = calibrate(DEFAULT_CONFIG), u = { hp: 200, atk: 200 };
    const result = simulate(DEFAULT_CONFIG, c, u);
    expect(simulate(DEFAULT_CONFIG, c, u)).toEqual(result); expect(Number.isFinite(result.margin)).toBe(true);
  });
});
