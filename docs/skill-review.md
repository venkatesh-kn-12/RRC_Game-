# ApexLab project skill review

The [upstream repository](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/1963ef1e45628f2e7ade9acf23ef5f2cb09c0c74) was pinned at `1963ef1e45628f2e7ade9acf23ef5f2cb09c0c74`. The requested paths were inspected as data and their Git object IDs checked. The installer staged just four folders. Each staged file matched the reviewed source before project-specific edits. Their Apache 2.0 licence and attribution are under `.agents/skills`. Nothing was installed globally.

| Skill | Project decision |
| --- | --- |
| threejs-scene-setup | Installed with r180 edits. Keep Vite, WebGLRenderer, a single existing frame loop, the project's resize controls and separate 240 Hz simulation. Guard optional disposal because r180 lacks generic Object3D.dispose. Skip the CDN examples, global test hooks and replacement loops. |
| threejs-gltf-loading | Installed with r180 edits. Use the local Basis loader, renderer detection, MeshoptDecoder and EXT_meshopt_compression. Skip r185 decoder defaults, DRACO_GLTF_CONFIG, unpinned npx optimizers and WebP resizing. |
| threejs-materials-lighting | Installed with r180 edits. Retain the existing PMREM, sRGB and material pipeline. The r188 ambient reflection and r182 PCF changes do not apply here. |
| physics-tuning | Skipped. The engine-neutral parts are useful background, but the practical tests and examples target Godot and Unity. The game already has 240 Hz tests and its own collision and replay checks. |
| web-game-playtest | Installed with local precautions. Use the existing Playwright install from a trusted directory. The single script reads a JSON plan, launches a clean Chromium context and writes screenshots, a report and optionally video. Only the initial URL is limited to loopback. Redirects and subrequests can still leave it. File mode can load neighbouring resources. Never include secrets or authenticated sessions in plans or logs. Use fresh ignored artifact directories. |

The three web graphics guides target r188 upstream. The project retains Three.js 0.180.0. Imports and exported APIs were checked against the installed package. Use the [r180 GLTFLoader](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/loaders/GLTFLoader.js), [KTX2Loader](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/loaders/KTX2Loader.js) and [Object3D](https://github.com/mrdoob/three.js/blob/r180/src/core/Object3D.js) for release-specific details. The game uses the WebGL paths. WebGPU, Draco, context-loss simulation and optional recording are outside the game checks.
