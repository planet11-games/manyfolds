# Folds

Open dist/index.html directly or serve dist as static files. WebGL 2 required.
Drag to orbit, right drag to pan, wheel to zoom. Touch supports one-finger orbit
and two-finger pinch/pan. Save PNG captures the current canvas, so wait for
Resolved for the best result. Hide controls to expand the canvas.

## Development

Use Node 22+, npm ci and npm run build. The build inlines Three.js and the shader
into one offline HTML file. For a smoke test run python3 -m http.server 3000
--directory dist and node test.mjs in separate terminals (Linux with Chromium
at /usr/bin/chromium and write access to the project folder).

- main.js bakes a 64 MiB RGBA8 volume on startup. The GPU samples it with
  trilinear filtering. View-space normal XY selects a point in a slice.
  Orbit influence interpolates between projected position and the closest
  approach to a coordinate plane during iteration. Volume offset cycles Z.
- field.glsl contains the four distance estimators. Twisted fold combines
  tetrahedral reflections, axial rotation, unequal offsets and point feedback.
  It is experimental. Parameter extremes can yield dust or empty slices.
- Fog uses the mean of three phase-shifted cosine gradients in world XYZ over
  the final ray segment, with exponential attenuation. It is artistic shading.
- Interaction uses reduced resolution. After 230 ms without input, the renderer
  accumulates jittered samples in two GPU buffers and stops at the selected count.
  Resolution is capped at 8.3 MP. Devices without floating-point render targets
  fall back to 8-bit accumulation with lower precision.
- Distance estimates are approximate. Close zooms may reveal surface artifacts.
  Use Reset camera if the camera enters a solid. No VR in this build.
