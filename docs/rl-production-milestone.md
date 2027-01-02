# RL production-readiness milestones

Updated 2027-01-02 · ApexLab · audit of the current repository

## Decision

ApexLab already has a working reinforcement-learning prototype, a deterministic simulator bridge, shipped ONNX actors, browser and Node inference, a local training queue, and focused verification. It is not production-ready yet. The shipped policies are short hybrid BC+PPO experiments with one training seed and 2,048 PPO steps. The current evidence shows that the pipeline works and that the mixed policy completed the recorded held-out sample. It does not establish robustness across seeds, long training budgets, all circuits, weather, hardware, human drivers or networked production load.

The production target is a versioned, reproducible driver package that can be trained again from documented inputs, pass deterministic evaluation gates, run within a measured inference budget, fail safely, and be rolled back without changing the game simulation.

## Current implementation audit

| Area | Current state | Evidence | Production status |
| --- | --- | --- | --- |
| Fixed-step simulator | Shared TypeScript vehicle transition with a 240 Hz room path. The Gym bridge advances eight 120 Hz steps per 15 Hz action. | `sim/physics.ts`, `sim/neural.ts`, `sim/gym-worker.ts`, `tests/determinism.ts`, `docs/phase-7.md` | Implemented. Reconfirm the two rates as an explicit contract before release. |
| Observation contract | Versioned `apex-observation-2`, 23 values with seven rays, bounded observations, frozen mean and standard deviation in model metadata. | `sim/graph.ts`, `sim/neural.ts`, `public/models/*.json`, `tests/neural.test.ts` | Implemented. Add a schema registry and migration rejection test for future versions. |
| Action contract | Two bounded outputs, steering and signed pedal, converted to mutually exclusive gas and brake. | `sim/neural.ts`, `sim/policy.ts`, `tests/neural.test.ts` | Implemented. Add saturation and emergency-recovery metrics to evaluation. |
| Reward and termination | Progress, speed, edge, contact, smoothness, finish and personal-best terms. Contact and lap terminate. Time limits truncate. | `sim/neural.ts`, `sim/learn.ts`, `tests/learn.test.ts`, `tests/neural.test.ts` | Implemented. Requires reward-ablation and exploit checks. |
| Environment randomization | Track pools, generated layouts, wet surface, compound, offset, yaw and curriculum controls exist. | `training/environment.py`, `sim/neural.ts`, `training/ppo.py` | Partial. Coverage and distributions are not yet frozen in a training manifest. |
| Behaviour cloning | Demonstration generation, bounded recording import, balancing, mirroring and BC warm start exist. | `training/demos.ts`, `training/ppo.py`, `docs/phase-7-a.md` | Implemented as an experiment. Demonstration provenance and quality thresholds need release rules. |
| PPO training | Stable-Baselines3 PPO, CPU workers, curriculum, cancellation, resume, curves and ONNX export exist. | `training/ppo.py`, `training/ppo.json`, `training/queue_ppo.py` | Partial. Current shipped budget is 2,048 steps and one seed. |
| Evaluation | Five seeded starts on three held-out circuits compare pilot, BC, PPO and BC+PPO. | `training/evaluate.py`, `docs/measurements/evaluation.csv`, `docs/phase-7.md` | Partial. The sample is too small for a production claim. |
| Model validation | ONNX graph inspection, metadata checks, dimension checks, hashes, operation allow-list and size limits exist. | `sim/graph.ts`, `tests/neural.test.ts` | Implemented for the supported graph format. Add signed artifacts and a release manifest. |
| Inference parity | Python, Node WASM, Chrome WASM and extension comparisons are recorded within `2.98e-7` on 1,000 observations. | `tests/parity.ts`, `docs/measurements/parity.json`, `docs/phase-7.md` | Implemented for the recorded build. Repeat on the final release artifact. |
| Runtime deadline | Node driver worker has a per-step timeout and the browser uses a worker. | `server/driver.ts`, `src/trainer.worker.ts`, `tests/neural.test.ts` | Partial. Define the measured p50, p95 and hard-failure policy under race load. |
| Training queue | Loopback-only queue supports bounded jobs, cancellation, checkpoint resume and a 180-second process deadline. | `training/service.py`, `training/queue_ppo.py`, `tests/queue.ts` | Implemented for trusted local use. It is not a hosted multi-tenant service. |
| Game integration | Academy, models, local duels, records and model selection are integrated. Neural drivers can run independently or with optional pilot blending. | `src/training.ts`, `src/models.ts`, `src/race.ts`, `src/lobby.ts`, `docs/phase-7.md` | Implemented. Production policy rollout still needs a feature flag and rollback path. |
| Determinism | State hashes, Python bridge checks and closed-loop parity checks are present. | `tests/determinism.ts`, `tests/neural_env.py`, `docs/phase-7.md` | Implemented for tested configurations. Add a cross-platform release matrix. |
| CI and containers | Workflow, Docker configuration and smoke tests exist. | `.github/workflows/checks.yml`, `Dockerfile`, `compose.yaml`, `tests/docker.mjs` | Partial. The repository records no remote Actions result for this release. |
| Operations | No model registry, signed promotion process, telemetry, alerting, rollback automation or durable training store is implemented. | `docs/architecture.md`, repository audit | Missing. Required before a production deployment claim. |
| Real-world validation | No validated wheel telemetry, physical-device benchmark, human-driver comparison or external-network soak is claimed. | `docs/phase-7.md`, `docs/phase-7-d.md` | Missing. Keep these as explicit release blockers. |

## Milestones and exit gates

### M0 · Contract freeze

Status: **mostly complete**.

Freeze the simulator version, observation order, action semantics, reward terms, termination rules, control frequency and model metadata. Publish a machine-readable manifest containing the Git commit, physics version, observation version, track split, randomization seed policy, Python and Node versions, dependency lockfiles and model hashes.

Exit gate:

- A clean checkout reproduces the observation and action dimensions.
- A seeded reset and 240 Hz replay produce identical state hashes on the supported CI matrix.
- Any incompatible model, metadata version or physics version is rejected before a race starts.

### M1 · Reproducible training package

Status: **partial**.

Make training a documented, hermetic job. Store the exact configuration, demonstration digest, environment distribution, seed list, dependency lock, normalizer, checkpoint and exported model together. Separate training, validation and held-out tracks before any fitting begins.

Exit gate:

- The same manifest can recreate a run from a clean environment.
- Resume produces the same final policy as an uninterrupted run within the declared floating-point tolerance.
- Cancellation never publishes a partial model as a release candidate.

### M2 · Robust policy training

Status: **not complete**.

Train substantially longer than the current 2,048-step experiment and run at least five independent seeds. Compare BC, PPO and BC+PPO with the same environment budget. Include dry, wet, compound, starting offset, heading, generated-layout and opponent variations. Record learning curves, episode outcomes, contact causes, edge excursions, lap time, progress, action saturation and inference failures.

Exit gate:

- Every release candidate completes the defined held-out suite for every seed threshold.
- No policy is promoted because of a single successful run.
- Scratch PPO failure and single-track Monza failure are either resolved or explicitly excluded by a documented product decision.

### M3 · Evaluation and safety gate

Status: **partial**.

Add a fixed evaluation harness with separate training, validation and final test sets. Compare against the rule-based pilot, previous release, scripted opponents and human or recorded driver traces. Add reward ablations and adversarial starts to detect reward exploits. Define safety behaviour for NaN, stale observation, timeout, out-of-range output, repeated contact and worker death.

Exit gate:

- The candidate beats or matches the declared baseline on completion, contact, excursion and lap-time metrics with confidence intervals.
- The fallback driver and race termination behaviour are tested for every failure mode.
- Evaluation artifacts are immutable and linked to the candidate hash.

### M4 · Serving and game rollout

Status: **partial**.

Keep model loading fail-closed, retain the bounded ONNX subset and preserve the existing deterministic physics. Add a versioned model registry, signed manifest, staged rollout flag, per-policy compatibility checks, rollback to the previous known-good actor and runtime counters for deadline misses, fallbacks, saturation, contacts and disconnects.

Exit gate:

- A bad model cannot enter a race or replace the active model.
- Rollback is one configuration change and is tested in a running room.
- p50, p95 and maximum inference latency remain within the declared budget at the target player and bot counts.

### M5 · Production operations

Status: **not started**.

Choose the deployment boundary. The current queue is loopback-only and trusted. A hosted service requires authentication, authorization, TLS, request quotas, tenant isolation, process and memory limits, durable job state, artifact retention, audit logs, secret handling and incident procedures. A client-only release needs a signed model bundle and local-only training policy.

Exit gate:

- Threat model and abuse controls are reviewed.
- Training jobs and model artifacts survive process restart according to the retention policy.
- Alerts, dashboards, rollback and incident runbooks are exercised.

### M6 · Release certification

Status: **not started**.

Run the full CI, container, browser, hardware and network matrix on the exact release commit. Include a long soak with bots, reconnects, model worker restarts, slow devices and low-memory conditions. Publish the release report with commands, machine details, raw artifacts, limitations and approval signatures.

Exit gate:

- All required checks pass on the final commit.
- Every known limitation has an owner and a mitigation.
- The release report contains no estimated metric presented as a measurement.

## Immediate next work

1. Freeze M0 in `docs/rl-manifest.json` with the current model hashes and environment versions.
2. Build the five-seed, long-budget evaluation runner before changing the reward.
3. Add release-candidate thresholds for completion, contacts, excursions, lap time and inference deadlines.
4. Add policy promotion, rollback and runtime counters to the game integration.
5. Decide whether production training is local-only or hosted. Do not expose the current loopback queue as a public service.

## Current evidence

- TypeScript check passed during this audit.
- RL-focused TypeScript tests passed: 7 tests, 0 failures across `learn`, `neural`, `policy` and `training` tests.
- Python Gymnasium, ONNX parity, local queue, checkpoint and cancellation checks passed in the existing local environment.
- Existing full verification and browser evidence are recorded in [Phase 7](phase-7.md), [Phase 7A](phase-7-a.md), [Phase 7C](phase-7-c.md) and [Phase 7D](phase-7-d.md).
- The current evidence does not prove production readiness. The open gates above are part of the milestone, not optional follow-up.
