"""Call the same TypeScript core in a persistent local worker. Requires Node 22."""
import json
from pathlib import Path
import subprocess


class Simulation:
    def __init__(self, track=0, hz=240):
        self.process = subprocess.Popen(
            ["node", "--import", "tsx", "sim/bridge.ts"],
            cwd=Path(__file__).resolve().parent.parent,
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
        )
        self.state = self.call(track=track, hz=hz)

    def call(self, **request):
        self.process.stdin.write(json.dumps(request, allow_nan=False) + "\n")
        self.process.stdin.flush()
        self.state = json.loads(self.process.stdout.readline())
        if "error" in self.state:
            raise ValueError(self.state["error"])
        return self.state

    def step(self, steer, gas, brake, steps=1):
        return self.call(actions=[dict(steer=steer, gas=gas, brake=brake)], steps=steps)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.process.stdin.close()
        self.process.wait(timeout=5)
        self.process.stdout.close()


if __name__ == "__main__":
    with Simulation() as sim:
        sim.step(0, 1, 0, 480)
        print(json.dumps(sim.step(0.3, 0.6, 0, 100)))
