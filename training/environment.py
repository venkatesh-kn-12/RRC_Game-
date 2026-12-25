"""Gymnasium bridge to the same fixed-step simulation as the game."""
from pathlib import Path
import json
import subprocess
import numpy as np
import gymnasium as gym

ROOT = Path(__file__).resolve().parents[1]
HELD = (9, 0, 23)
MIX = (12, 1, 3, 10, 11, 19, 20, 17, -1)

class ApexEnv(gym.Env):
    metadata = {"render_modes": []}

    def __init__(self, tracks=(12,), wet=False, rays=7, randomize=False,
                 max_steps=3600, beat=0, params=None, curriculum=0):
        self.tracks = tuple(tracks)
        self.wet, self.randomize, self.rays = wet, randomize, rays
        self.max_steps, self.beat, self.params = max_steps, beat, params or {}
        self.curriculum, self.total = curriculum, 0
        self.observation_space = gym.spaces.Box(-1, 1, (16+rays,), dtype=np.float32)
        self.action_space = gym.spaces.Box(-1, 1, (2,), dtype=np.float32)
        self.worker = subprocess.Popen(["node","--import","tsx","sim/gym-worker.ts"],
            cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def _send(self, **msg):
        self.worker.stdin.write(json.dumps(msg,allow_nan=False)+"\n")
        self.worker.stdin.flush()
        data=json.loads(self.worker.stdout.readline())
        if "error" in data:
            raise ValueError(data["error"])
        return (np.asarray(data.pop("obs"),dtype=np.float32),data.pop("score"),
            data.pop("done"),data.pop("limit"),data)

    def reset(self, *, seed=None, options=None):
        super().reset(seed=seed)
        rng = self.np_random
        pool = self.tracks[:1] if self.total < self.curriculum else self.tracks
        kwargs = dict(track=int(rng.choice(pool)), seed=float(rng.uniform(0,6)),
                      weather="wet" if self.wet else "dry", rays=self.rays,
                      limit=self.max_steps, beat=self.beat, params=self.params)
        if self.randomize:
            kwargs.update(offset=float(rng.uniform(-2.6,2.6)),yaw=float(rng.uniform(-.04,.04)),
                          compound=str(rng.choice(["Soft","Medium","Hard"])),
                          weather="wet" if rng.random()<.2 else "dry")
        kwargs.update(options or {})
        obs,_,_,_,info=self._send(**kwargs)
        return obs,info

    def step(self,action):
        self.total+=1
        return self._send(action=np.asarray(action,dtype=float).tolist())

    def close(self):
        if self.worker.poll() is None:
            self.worker.stdin.close()
            self.worker.wait(timeout=5)
            self.worker.stdout.close()
