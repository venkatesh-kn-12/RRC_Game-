# A · Independent neural drivers

## Reproduce

Use Node 22 and Python 3.11–3.13 from the repository root. Install Python packages in an isolated environment. On Windows use .venv\Scripts\python.exe in place of python after creation.

```sh
npm ci
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r training/requirements.txt
npm run train:ppo -- --out artifacts/multi --track mixed --steps 2048 --seed 1
npm run train:ppo -- --out artifacts/single --track 12 --bc-count 9500 --seed 1
npm run train:ppo -- --out artifacts/scratch --method ppo --workers 2
npm run evaluate:ppo
npm run evaluate:ppo -- parity
npm run dev
```

In another terminal run `node --import tsx tests/parity.ts` then `node --import tsx tests/neural-room.ts`. The parity command uses the multi checkpoint when available. On a fresh checkout it reconstructs the PyTorch forward pass from the shipped matrices. The published numbers used the trained PyTorch policy. To exercise the UI run `npm run train` in a separate terminal. Open localhost on port 5173 or 4173. Select Academy → Training → Queue PPO job. Watch for Saved, then open Models and choose the saved driver. Start a second job with Resume PPO. For a teacher-free experiment choose PPO from scratch. The offline lab still supports the older residual models.

### Longer experiments

Choose --workers 2 for two subprocess environments, --hidden 64 64 for actor and critic widths, --rays 7 for the sensor fan and --beat 90 for a personal target. Use --budget 3600 for an hour and --steps 2000000 for a longer experiment. Example `npm run train:ppo -- --track mixed --steps 2000000 --seed 1 --workers 2 --budget 3600 --out artifacts/long`. Create an empty file named cancel in the run folder to stop at the next callback. For continuation use --resume artifacts/long --out artifacts/continued and the same architecture and ray count. The archive and VecNormalize pickle must be trusted local checkpoints. The UI never accepts checkpoint files. CLI time limits are cooperative. The local queue has a 180 second process deadline.

### Observation and reward

At 15 Hz an action holds for eight 120 Hz steps. The 240 Hz room uses 16 steps. The simulation step is unchanged. Inputs are bounded to [−1,1]. Order and scales live in sim/graph.ts and the model metadata. They encode speed, heading and lateral errors, yaw, lateral velocity, a slip-dependent grip estimate, both previous actions, a forward bearing, wet surface, six local bend measurements and 3–15 edge distances. A running normaliser is frozen after demonstration fitting for cloned actors. PPO alone updates running moments. At inference subtract the exported mean, divide by standard deviation, and clip to ±5. The ONNX model accepts this normalised vector. Clamp its two outputs to ±1. Negative pedal means braking.

The reward gives progress weight times metres advanced divided by four, plus speed weight times metres per second divided by 65. Beyond 60% of the distance to the edge it deducts the edge weight times the excess fraction and another full weight off the road. Contact costs the crash weight. The smoothness cost uses the sum of absolute changes of both controls. A finish earns 25 and beating the target earns another 25. A hard hit or a completed lap ends the episode. Impacts leave the car fully functional. Running out of time truncates one. Training randomises grip compound, lateral grid position, heading and rain. A quarter of the mixed step budget uses one circuit before additional circuits and generated layouts enter the draw. Short runs may see only a subset. IDs 9, 0 and 23 are excluded from all new training pools.

### Evaluation

Five seeded grid offsets and headings per dry venue, with frozen deterministic actions, a 240 s cutoff and one training seed. Seconds are successful laps only. Excursions count edge crossings. Hits count runs with at least one hard impact. The benchmark pilot runs at full pace. Teacher samples cap speed at 34 m/s, exclude segments with hard impacts, balance turns and straights, mirror left and right and add observation noise. The UI also accepts a bounded subsample of clean manual recordings. Stored trial segments with a crash are discarded.

| Driver | Track | Finished | Mean seconds | Excursions | Hits | Mean return |
|---|---|---:|---:|---:|---:|---:|
| Pilot | Short Oval | 5/5 | 30.91 | 0 | 0 | 385.36 |
| Pilot | Sierra Crest | 5/5 | 64.588 | 0 | 0 | 742.09 |
| Pilot | Monza | 5/5 | 128.302 | 0 | 0 | 1853.01 |
| BC | Short Oval | 5/5 | 37.07 | 0 | 0 | 389.67 |
| BC | Sierra Crest | 5/5 | 74.85 | 0 | 0 | 749.29 |
| BC | Monza | 5/5 | 185.513 | 0 | 0 | 1866.58 |
| PPO | Short Oval | 0/5 | — | 0 | 0 | 21.79 |
| PPO | Sierra Crest | 0/5 | — | 0 | 0 | 37.82 |
| PPO | Monza | 0/5 | — | 0 | 0 | 5.77 |
| BC+PPO | Short Oval | 5/5 | 37.178 | 0 | 0 | 389.86 |
| BC+PPO | Sierra Crest | 5/5 | 73.078 | 0 | 0 | 749.45 |
| BC+PPO | Monza | 5/5 | 181.703 | 0 | 0 | 1866.6 |
| Single BC+PPO | Short Oval | 5/5 | 44.545 | 0 | 0 | 380.43 |
| Single BC+PPO | Sierra Crest | 5/5 | 82.595 | 0 | 0 | 738.51 |
| Single BC+PPO | Monza | 0/5 | — | 5 | 5 | 199.8 |

The full-pace pilot was fastest. Scratch PPO timed out on every run after only 2,048 training steps. The mixed warm start finished all 15 trials and improved on cloning on Sierra and Monza, while losing a little time on the oval. The single-circuit baseline hit a barrier on every Monza test. This sample does not establish general superiority. Scratch PPO used two workers and the warm starts used one. Cloning used extra demonstrations and compute.

[Raw runs](measurements/evaluation.csv) · [Learning curves](measurements/learning.svg) · [Parity](measurements/parity.json). The plots show negative training loss for BC and mean rollout reward for PPO. Each has its own vertical scale.

### Runtime and verification

Two 23,573-byte opset 17 actors are in public/models. Each companion file contains the training configuration, configuration hash, model file digest, physics and observation versions, order and normalisation. The shared loader accepts a bounded, feed-forward float32 subset of Gemm, MatMul, Add, Tanh, Relu, Clip, Mul, Sub and Div. It rejects unsupported attributes and external tensors. Browser inference runs in a worker. Node runs WASM in a resource-limited thread with a 100 ms decision deadline after initialisation. The thread is an isolation boundary for computation, not an operating-system security sandbox. The queue and local server are for trusted hosts.

Across 1,000 seeded random observations the maximum absolute difference from PyTorch was 2.98 × 10⁻⁷ for Python ONNX Runtime, Node WASM and Chrome WASM. Tolerance was 10⁻⁵. At 120 Hz each ran the same held-out Short Oval in 37.191667 s within one physics step. A separate live 240 Hz room finished in 37.920833 s with matching second simulation. One room run timed out under concurrent load. The retry completed. The two rates have different numerical behaviour for the learned policy.

Production Chrome scenarios passed for the Academy, recording, offline training, old model races and the new two-neural-driver duel. Some initial dev-server browser navigations timed out. The local UI queue started, resumed and cancelled a PPO job. Gym checks, legacy ONNX, all 28 automated tests, strict typing, lint and build passed. The worker adds a lazy 11.21 MB WASM file, 2.90 MB gzipped. The entry script was 52.25 kB gzipped. The UI benchmark table covers the shipped baselines. Per-job evaluation beyond rollout metrics currently uses the CLI. This release does not claim that longer training, other seeds or human demonstrations will reach the same results.

### Verification follow-up

The duel menu now includes an explicit neural driver assist. Off is the default. Choose 20% or 40% pilot input for practice. At a decision step the game combines the clamped actor command and teacher command, using a signed pedal so braking and throttle stay mutually exclusive. The tower labels assisted seats. These choices apply to local neural duels only.
