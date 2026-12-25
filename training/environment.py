"""Continuous controls and normalised sensors from the shared 120 Hz simulation."""
from pathlib import Path
import json
import subprocess
import numpy as np
import gymnasium as gym

ROOT = Path(__file__).resolve().parents[1]

class ApexEnv(gym.Env):
    metadata = {"render_modes": []}

    def __init__(self, tracks=(12,), wet=False):
        self.tracks = tuple(tracks)
        self.wet = wet
        self.observation_space = gym.spaces.Box(-np.inf, np.inf, (18,), dtype=np.float32)
        self.action_space = gym.spaces.Box(-1, 1, (2,), dtype=np.float32)
        self.worker = subprocess.Popen(["node","--import","tsx","sim/gym-worker.ts"],
            cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def _send(self, **msg):
        self.worker.stdin.write(json.dumps(msg,allow_nan=False)+"\n")
        self.worker.stdin.flush()
        data=json.loads(self.worker.stdout.readline())
        if "error" in data:
            raise ValueError(data["error"])
        return (np.asarray(data["obs"],dtype=np.float32),data["score"],
            data["done"],data["limit"],{"distance":data["distance"]})

    def reset(self, *, seed=None, options=None):
        super().reset(seed=seed)
        obs,_,_,_,info=self._send(track=int(self.np_random.choice(self.tracks)),
                                   weather="wet" if self.wet else "dry")
        return obs,info

    def step(self, action):
        return self._send(action=np.asarray(action,dtype=float).tolist())

    def close(self):
        if self.worker.poll() is None:
            self.worker.stdin.close()
            self.worker.wait(timeout=5)
            self.worker.stdout.close()
