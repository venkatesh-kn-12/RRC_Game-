# Interactive driving academy

The Academy runs 12 short lessons using the racing equations in a bird's-eye preview. The preview is a heuristic controller with adjustable exploration. It estimates value with a simple temporal-difference update. The displayed samples drive the reward graph. The preview does not fit a policy. Use Training for that.

**Demo** Open Academy, increase the speed bonus, change the ray count in Code editor and apply. Compare the return and pedal values. Choose the correct answer and reload. From Classroom share the generated lesson code and import matching progress files to count completions.

**Checks** The parser rejects unsupported input, duplicate parameters and out-of-range values. Sensor and reward tests passed. Chrome verified all 12 quiz answers, saved progress, both setting views and export/import of a classroom report. The preview is intentionally capped near 30 redraws per second for reading. Classroom reports are unverified anonymous self-reports and count files submitted. There is no central attendance database.
