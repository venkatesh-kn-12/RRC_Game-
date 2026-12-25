# Contributing to ApexLab

Follow the [code of conduct](CODE_OF_CONDUCT.md). Run npm ci, then npm run dev. The browser defaults to localhost on port 5173. The [guide](public/guide.html) is served at /guide.html.

1. Give a change a reproducible example and expected behaviour. For simulation work specify the circuit, setup, step rate and input sequence. Keep student samples and real names out of test data.
2. Add a deterministic test where possible. Use npm run verify and run npm run e2e while the dev server is active. The Python and hardware checks are described in the phase reports. Format touched source using Prettier.
3. Check the UI with a keyboard, narrow display and reduced motion. Measure meaningful render changes with F3. Keep trackside randomness out of the car simulation.
4. Record asset provenance in ASSETS.md and dependency notices in THIRD_PARTY.md. New assets should be original, CC0 or CC BY. Avoid proprietary brands, recordings, replicas or private submissions.
5. Document user-visible changes, calibration data and model migrations. Include the relevant tests, performance notes and remaining limitations in your change description.

## Add a circuit

Use the in-game Circuit Editor to make and export a closed course. The array contains 5–48 [x,z] pairs in metres. Set a start index, width, kerb and ordered checkpoint fractions. The editor accepts 400–6,000 m with at least 24 m bend radius. Validate and race locally. Built-in circuits are ordered network identifiers. For a new built-in, append an entry after existing ones, keep current IDs stable and update policy validation, filters, attribution, lap tests and network fixtures together.

## Add a car

Start with sim/car.json. Work in metres, kg, seconds and radians except where labelled. Keep gear and torque array sizes consistent with sim/physics.ts. Add a setup preset and a local comparison in src/main.ts. Add the corresponding procedural body or paint in src/model.ts and src/state.ts. Check the wheelbase, cockpit sightline and all three views. If a change affects simulation, update compatibility checks in sim/policy.ts and regression fixtures.

## Add a lesson

Add a title, observation task, parameter key, question, correct and incorrect choices, and explanation to the lesson array in src/academy.ts. Use a key from sim/learn.ts. Keep classroom code ranges and completion counts in sync. Update tests/academy.ts for the additional quiz.

## Add a reward template

The simulator uses bounded numeric fields. Add defaults and range guidance in sim/learn.ts. Wire the new field into reward, the no-code preset menu and parser tests. Never evaluate input as JavaScript or Python. New observation widths, observation meanings or action scaling require a new model version. Test both the ONNX export and the browser import path.
