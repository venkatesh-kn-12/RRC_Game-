# Bench guide

The interactive guide is in Academy → RC Studio. It estimates a bicycle model's path, exposes vehicle and sensor ranges, compares disturbance seeds and produces a floor plan. Simulation values are illustrative. No physical build has been tested. The browser cannot actuate a vehicle.

1. Measure the chassis, wheelbase, steering linkage and mounting pattern. Use the downloadable OpenSCAD deck and bracket as a fit-check model. Render each part separately and export STL. Try a 0.2 mm layer height and three perimeters for an unpowered fit sample, inspect the hole sizes and adjust for the printer. These parts are unqualified for loaded service.
2. Select a steering servo, controller, motor, wiring, fuse and battery with matching manufacturer ratings and actual stall current requirements. Use a regulated supply for logic and read the individual manuals for pinouts and isolation. Keep the drive power disconnected while verifying logic and mechanical clearances. The studio has a functional diagram, not a component-specific wiring diagram.
3. Secure the vehicle on a stable stand with all drive wheels clear. Keep clear of moving parts. Confirm a separate physical cutoff and motor-controller timeout first. The example watchdog rejects stale measurements when called. It cannot stop hardware if the control process itself freezes. Consult the [Pololu motor controller manual](https://www.pololu.com/docs/0J44/all) for an example of an independent command timeout.
4. The examples only filter normalised commands. Zero demand must be mapped to the actual controller's verified disabled state. Check neutral, direction, travel limits, link loss, emergency stop and speed cutoff on the stand. Do not run an unvalidated model on the ground. Capturing physical sensors and mapping PWM requires a hardware-specific integration and supervision.
5. Use a charger compatible with the chemistry and cell count. Supervise charging away from combustibles. Never charge a damaged, swollen or hot pack. Read the pack and charger manuals and [Horizon Hobby battery guidance](https://my.spektrumrc.com/ProdInfo/Files/54892_Lithium_Battery_Safety.pdf).

The ONNX policy needs the corresponding reference action and the same observation preprocessing. The RC preview approximates how the residual changes a path follower. Estimate sensor bias and latency from recorded logs before using a profile. The supplied templates intentionally contain no pin mappings.

[Watch the original chassis assembly animation](assembly.webm)
