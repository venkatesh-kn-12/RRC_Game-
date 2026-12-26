# Changelog

## 0.1.0 · Standalone racing milestone

- Added a race menu, garage, six teams, three driving views, an in-engine intro, start lights, timing tower, tyres, replay and podium.
- Added Quick Race, Time Trial, a local Physics Lab and server-authoritative invite rooms.
- Added 26 real-world route approximations, nine original circuits, three banked ovals, map previews and a local circuit editor. Included a separated Suzuka crossover, banked Zandvoort bends and a Monaco tunnel.
- Added temperature, wear, slip, tyre load, braking, suspension and aerodynamic models, with a shared Python-callable TypeScript core.
- Added tests for driving behaviour, calibration, repeatability, track traversal, browser controls and multiplayer. Remaining work is listed in the [phase report](docs/phase-1.md).

## Phase 2 · Interactive driving academy

The Academy uses a bounded numeric assignment language shared by sliders and the code editor. Classroom assignments and anonymous progress travel as codes and local files.

## Phase 3 · Policy training and evaluation

Use one TypeScript residual PPO implementation for browser and Python workers to preserve identical model features and avoid duplicating a training stack. The ONNX graph contains the linear adjustment layer. Metadata identifies the required base driver. Import checks the weights and graph bytes before use.

## Phase 4 · Model races and room records

Store rankings in memory for server-verified one-lap ghost rooms. Verify with an independent state advanced from the same server inputs. The opt-in extension only supports the project's linear ONNX policy and collaborating pages.

## Phase 5 · RC Studio and bench guidance

Keep hardware examples disarmed by default with no physical output mapping. The RC model is an educational approximation for bench planning. Hardware integration requires measured calibration and an independent stop.

## Phase 6 · Platform checks and local release

Keep progress in a local guest profile with export and deletion. Add a driver guide, quality checks, container configuration and a client loading signal for shared race starts.

### Docker verification

Fixed production delivery of the Three.js module and training worker. Checked both Compose services, browser training and a two-player race through the published ports.

## Phase 7A · Independent policies

Add two trained actors, Python PPO, a bounded local queue, comparison tables, worker inference, held-out laps and runtime parity checks.

## Phase 7B · Race presentation

Add an editable opening, reactive original audio, crowd events, podium animation, ceremony controls and timed scene captures.

## Phase 7 · Independent drivers, live presentation and verification

- Added bounded observations, imitation learning, CPU PPO, two independent actor exports, an optional assist, browser and server workers, and held-out evaluation and parity reports.
- Added a live opening sequence, adjustable original music and spatial sound, event-driven spectator animation, finish and replay effects and shareable results.
- Packaged a local extension with a consent screen, worker inference, a visible indicator, time limit, emergency stop and two cooperating test pages.
- Added the browser matrix, multiplayer soak, production compression, health and Docker smoke checks, hardware benchmark, controller monitor and a private playtest guide. The [phase report](docs/phase-7.md) separates measured outcomes from checks that need other machines or people.
