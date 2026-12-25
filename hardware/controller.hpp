// MIT. Normalised wheels-up bench harness. No device-specific PWM mapping.
#pragma once
#include <stdint.h>
#include <math.h>
struct Sample { float speed; uint32_t measured_ms; bool valid; };
struct Demand { float steer; float drive; };
struct BenchGate {
  bool armed=false;
  Demand stop() { armed=false; return {0,0}; }
  Demand filter(uint32_t now, Sample s, Demand d, bool stop_button, bool raised) {
    if (!armed || stop_button || !raised || !s.valid ||
        now-s.measured_ms>100u || !isfinite(s.speed) || fabsf(s.speed)>=.4f ||
        !isfinite(d.steer) || !isfinite(d.drive)) return stop();
    return {fminf(.3f,fmaxf(-.3f,d.steer)), fminf(.1f,fmaxf(0,d.drive))};
  }
};
// Call tick from a periodic loop. Keep an independent motor-driver timeout active.
template<class Read, class Write>
void tick(BenchGate& gate, uint32_t now, Read sensors, Write output,
          Demand d, bool stop_button, bool raised) {
    Sample s=sensors();
    output(gate.filter(now,s,d,stop_button,raised));
}
