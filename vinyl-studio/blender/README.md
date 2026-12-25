# Vinyl Studio — Blender to Three.js / WebGPU Pipeline

This folder implements the two-stage turntable pipeline:

1. **Blender Cycles (`blender/build_turntable.py`)**
   - Precision 3D modelling (chamfered machined plinth, platter, slipmat, 12" vinyl, gimbal tonearm, tactile keys, rotary dial).
   - Physical Principled BSDF materials & interior studio softbox lighting.
   - Cycles path-traced indirect lighting (`bake_indirect.png`) and ambient occlusion (`bake_ao.png`).
   - Optimized GLB export (`turntable.glb`) to `public/vinyl-studio/`.

2. **Three.js / WebGPU Runtime (`index.js`)**
   - `WebGPURenderer` (with automatic WebGL 2 fallback) and TSL (`three/tsl`) shaders.
   - Custom procedural vinyl groove shader (radial micro-grooves, track gaps, anisotropic sheen).
   - Dynamic PMREM studio reflections across the spinning vinyl and turned aluminum rim.
   - Real-time directional key light casting crisp tonearm shadows across the vinyl.
   - Post-processing stack: `GTAO` + `denoise` + `SMAA` anti-aliasing + `AgX` tone mapping.

## Regenerating Blender Assets

```bash
blender --background --python vinyl-studio/blender/build_turntable.py
```

If `public/vinyl-studio/turntable.glb` has not been generated yet, the WebGPU runtime automatically falls back to the pre-baked assets in `public/player-studio/` so the browser experience works immediately.
