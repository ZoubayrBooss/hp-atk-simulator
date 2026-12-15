# HP vs ATK — Combat Analyzer

An interactive, deterministic combat simulator for comparing **HP (durability)** and **ATK (damage)** upgrades. Calibrate a reference battle, explore upgrade trade-offs, and compare strategies using survivors and victory margin.

**Live app:** [hp-atk-simulator.lovable.app](https://hp-atk-simulator.lovable.app)

![The combat analyzer dashboard: battle configuration sidebar, survivor and victory-margin metrics, the HP/ATK optimization map, upgrade exchange rates, battle evolution chart, and strategy comparison](docs/screenshot.png)

## Features

- **Calibrated battles:** independently set expected baseline survivors for both armies.
- **Configurable combat:** adjust battle duration, enemy damage strength, and firepower dependency.
- **HP and ATK upgrades:** explore each upgrade independently from 0% to 200%.
- **Live outcomes:** see survivors, casualties, victory margin, winner, and battle duration.
- **Optimization map:** inspect a 35 × 35 simulation grid with HP-favored, ATK-favored, and equivalent zones, an equal-margin contour, hover details, click-to-select upgrades, zoom, and pan.
- **Local exchange rates:** find the ATK increase that produces the same victory-margin improvement as HP +1%, and vice versa.
- **Battle evolution:** toggle baseline and upgraded survivor curves for both armies.
- **Scenario comparison:** save up to eight configurations and compare any two side by side.
- **Private by design:** all calculations run in the browser; no account, backend, or API key is required.

## Quick start

### Requirements

- [Bun](https://bun.sh/) 1.4 or later

### Install and run

```sh
bun install
bun run dev
```

Open the local URL printed by Vite.

### Other commands

```sh
bun run test        # Run the Vitest suite once
bun run test:watch  # Run tests in watch mode
bun run build       # Create a production build
bun run preview     # Preview the production build
bun run lint        # Run ESLint
```

## Using the analyzer

1. **Set the reference battle.** Enter the battle duration and the expected survivor percentages for both armies without upgrades. The simulator calibrates its damage coefficients to reproduce those outcomes at enemy strength 1.0×.
2. **Choose the enemy model.** Set enemy strength and firepower dependency (`R`). Presets provide protected (`R = 0%`), mixed (`R = 50%`), and retaliatory (`R = 100%`) firepower.
3. **Apply upgrades.** Adjust HP and ATK with the number fields or sliders. Results and charts update immediately.
4. **Explore the optimization map.** Hover for local outcomes, click to select upgrades, scroll to zoom, and drag to pan. Use the range buttons to display 0–100% or 0–200% upgrades.
5. **Compare strategies.** Save configurations, then select two scenarios in the comparison section. Saved scenarios can be loaded or deleted and last only for the current page session.
6. **Reset when needed.** “Reset to defaults” restores a 40-second battle, 40% baseline survivors on both sides, 1.0× enemy strength, `R = 100%`, and no upgrades.

## Combat model

Both armies start at 100% strength. Let `X` be our surviving fraction and `Y` the enemy surviving fraction. The continuous model is:

```text
dX/dt = −C_our × EnemyStrength × [(1 − R) + R × Y] / OurHP
dY/dt = −C_enemy × OurATK × X / EnemyHP
```

Where:

```text
OurHP   = 1 + HP upgrade / 100
OurATK  = 1 + ATK upgrade / 100
EnemyHP = 1
R       = firepower dependency, from 0 to 1
```

- **HP** reduces incoming damage by increasing durability.
- **ATK** increases outgoing damage.
- **Enemy strength** multiplies enemy outgoing damage without changing enemy durability or recalibrating the reference battle.
- **Firepower dependency** controls how much enemy damage falls as enemy troops are lost. At `R = 0`, enemy firepower remains constant until elimination; at `R = 1`, it scales with surviving troops.

### Numerical integration

The engine uses fourth-order Runge–Kutta (RK4) integration with simultaneous army updates. Step counts adapt to extreme damage rates. When an elimination occurs inside a step, bisection locates the first elimination time; integration stops there and survivors never become negative.

Combat ends when either army is eliminated or the configured duration is reached.

### Baseline calibration

A damped Newton solver in log-coefficient space calibrates both damage rates against the independently selected baseline survivor percentages. Calibration always uses:

- enemy strength 1.0×;
- enemy durability 1.0×;
- no HP or ATK upgrades.

### Victory margin

```text
Victory margin = our survivors (%) − enemy survivors (%)
```

The margin is expressed in **percentage points (pp)**. Positive values favor our army, negative values favor the enemy, and values within 0.001 pp are shown as a draw.

### Upgrade exchange rates

Exchange rates are local numerical equivalents, not fixed conversion multipliers. Root-finding matches the victory-margin gain from a one-point source upgrade by adjusting the other stat within the remaining 0–200% range.

“No equivalent” is shown when the objective is flat or no match exists within that range. Rates change with battle conditions and the currently selected upgrades.

## Model limitations

This is a deterministic analytical model, not a prediction of real-world combat. It does not model armor, critical hits, healing, troop classes, morale, randomness, terrain, targeting, or discrete attacks. A reference of 0% survivors for both armies can end with a small surviving fraction on one side because the first elimination occurs a moment before the other.

## Project structure

```text
src/
├── components/combat/
│   ├── EvolutionChart.tsx      # Baseline and upgraded survivor curves
│   ├── NumberControl.tsx       # Numeric fields, sliders, and help tooltips
│   └── OptimizationChart.tsx   # D3 contours, zoom/pan, and upgrade selection
├── lib/
│   └── combat.ts               # Calibration, RK4 simulation, and exchange rates
├── routes/
│   ├── __root.tsx              # App shell and metadata
│   └── index.tsx               # Main simulator dashboard
├── test/
│   ├── app-routing.test.tsx    # Route rendering checks
│   └── combat.test.ts          # Numerical model and combat-rule tests
└── styles.css                  # Semantic design tokens and dashboard styling
```

## Technology

- React 19 and TypeScript
- TanStack Start and TanStack Router
- Vite
- D3 for contours and graph interaction
- SVG for battle-evolution charts
- Tailwind CSS v4 with semantic design tokens
- Vitest and Testing Library

## Testing

The test suite covers baseline calibration across firepower models, upgrade effects, elimination handling, non-negative survivors, casualty conservation, deterministic outcomes, numerical exchange-rate equivalence, and edge-case reference battles.

```sh
bun run test
```

## Data and persistence

There is no backend and no persistent browser storage. Scenario saves are held in React state and disappear when the page is reloaded or closed. The simulator sends no battle data to a server.
