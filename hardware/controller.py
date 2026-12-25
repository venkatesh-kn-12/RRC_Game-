"""Bench-only command filter for a Raspberry Pi or Jetson. No GPIO output."""
from dataclasses import dataclass
from math import isfinite
from time import monotonic

@dataclass
class Gate:
    # Explicit, latched stop. A real vehicle also needs an independent hardware stop.
    armed: bool = False
    max_speed: float = .4
    max_age: float = .10
    def stop(self):
        self.armed = False
        return (0.,0.)
    def command(self, steer, pedal, speed, sample_time, emergency, wheels_up):
        values = [steer,pedal,speed,sample_time]
        age = monotonic() - sample_time
        if (not self.armed or emergency or not wheels_up or
            not all(isfinite(v) for v in values) or
            age < 0 or age > self.max_age or abs(speed)>=self.max_speed):
            return self.stop()
        return max(-.3,min(.3,steer)), max(0.,min(.1,pedal))

def read_sensors():
    # Replace only after validating units, timestamping, polarity and failure response.
    raise RuntimeError("No measured wheel speed or fresh sensor timestamp")

def predict_residual(session, features):
    import numpy as np
    # The residual must be added to a calibrated base controller.
    result = session.run(["residual"],{"obs":np.asarray([features],dtype=np.float32)})[0][0]
    return float(np.clip(result[0],-1,1))*.16, float(np.clip(result[1],-1,1))*.24

def send_command(steering, drive):
    print("Wheels-up dry run", steering, drive)

if __name__=="__main__":
    gate=Gate(armed=True)
    send_command(*gate.command(.4,.25,0.,monotonic(),False,True))
    assert gate.command(0,1,0,monotonic()-.2,False,True)==(0,0)
    assert not gate.armed
    for emergency,raised,speed in [(True,True,0),(False,False,0),(False,True,.5)]:
        assert Gate(True).command(1,1,speed,monotonic(),emergency,raised)==(0,0)
