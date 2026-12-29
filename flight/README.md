# Chicago 2089

An interactive 3D portfolio set in a fictional Chicago skyline. This directory has its own Vite app, React 19 and React Three Fiber 9. The existing portfolio still runs on React 18. Both versions import the timeline, skills and contact details from `../src/portfolio.js`. The production homepage serves this flight app. The scroll version remains available for local development from the repository root.

## Run locally

From this directory, run `npm ci` on a fresh checkout and then `npm run dev`. The default address is http://127.0.0.1:5178/. The city uses WebGL 2. The text portfolio works without WebGL at `/?view=text`.

Run `npm run build` for the hosted bundle in `dist/` and the offline preview in `dist/Chicago-2089.html`. The latter embeds the model, scripts and styles. Open that file directly in a browser. Run `npm test` for simulation and Three.js asset tests.

## Portfolio navigation

The opening view hovers above the city. Fly up to Nova, Orbit or Aero to read the timeline, skills or contact details directly on the signs. Select a sign to center it, or use the Experience, Skills and Contact links. Drag, use the flight keys (including the arrow keys), move the touch stick or choose **Fly from here** to take control immediately from the current camera position. The on-screen arrow buttons switch boards. On Aero, select the email or LinkedIn row after focusing, or use the copy button. Direct links use `#experience`, `#skills` and `#contact`. Escape, Back or a tap outside the board returns to the previous view. Reduced motion skips camera transitions.

## Flying

Choose City tour for autopilot or Free flight to explore. Select the logo to return to the opening view. Drag to steer, or use the arrow keys. Touch users can steer by dragging the view and move with the stick and altitude buttons.

| Control | Action |
| --- | --- |
| W / S | Fly forward / backward along the view direction |
| A / D | Strafe left / right |
| Space or E / Q | Climb / descend |
| Shift | Boost |
| Esc | Hover |
| R | Restart the guided loop |
| G | Hover over the boulevard at 34 m with cinematic lighting enabled |
| H | Toggle cockpit. Leaving billboard focus restores your previous setting. |
| V | Compare lighting and traffic styles while keeping the same architecture and camera |
| F | Show frame rate, draw calls, triangles and render scale |

Tap the eye beside **Flight controls** to hide or restore the cockpit. The button stays available with the cockpit hidden. The flight controls menu also offers **Fly over the boulevard**, bloom and cockpit visibility. From boulevard view, hold W to follow the road or press R to return to the skyline tour. The minimum altitude is 32 m. The radar plots buildings, the rail curve, skybridges and nearby aircraft within 42 m of your altitude. On wide displays, the attitude indicator follows pitch and bank and the vertical speed indicator reads metres per second. Reduced motion turns off manual banking and steering lag. Collision checks use conservative building bounds, screen planes, the rail curve and the decks and cables of four skybridges. Road and aerial traffic are decorative. The central district is flyable, and the distant skyline is scenery.

## Assets

The exported Blender model lives in `models/district.glb`. Regenerate it from this directory with Blender 5.3 in a separate background process.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python models/build.py
```

The generator exports the Cabin, Relay, Halo, Fork and Skimmer models. It calls `models/landmarks.py` for the enclosed skybridge and four tower designs used at 12 of the 96 sites. The opening flight passes between the X-braced WestLoop tower and the rippling balconies of Lakeshore. Look ahead for Meridian’s stepped spire and the circular landing pads on the Terminal roofs.

The runtime assigns materials by name and instances the towers. Placement, collision and control logic live in `src/world.js`. The rail, signs, traffic and skyline are assembled in `src/city.js`. The original artwork lives in `src/materials.js`. The cinematic version uses `src/look.js` to capture a static reflection cube at startup. The cube omits vehicles and the cockpit. Glass and metal respond to camera movement, but reflections approximate the district from one position. Nearby glass also reflects the illuminated billboard faces by intersecting the reflected ray with their rectangles. This local approximation does not trace intervening objects. Office interiors use parallax shading in `src/glass.js`, without individual room meshes. `src/atmosphere.js` handles the sky, rail glass and wet streets. `src/details.js` instances the extra architecture.


## Tower details

WestLoop uses layered gussets at the X-brace joints. Lakeshore has raised balcony rails, privacy screens and recessed lights underneath the terraces. Its apartment curtains and furnishings share a 1024 × 512 atlas with the office interiors. Halo uses a single tapered ledge per terrace, and Fork's intake blades share its existing metalwork batch. Rebuild these features from the Blender scripts above.

The cinematic shader varies distortion and tint per pane. Distant, subpixel window details fade into a simpler facade. Metal and concrete use world-space panel seams, roughness variation and runoff, so the packer drops unused trim UVs. The model retains continuous glass UVs and rounds architectural coordinates to 1/1024 metre for compression. The cockpit and close-range aircraft retain source precision.

## Air traffic

The skyline has 90 moving air taxis. Two lanes pass the opening view above the rail. Each vehicle follows a shallow bank and gently changes altitude. Use **V** to compare the simplified traffic with the cinematic vehicles. **F** displays frame rate, draw calls, triangle count and rendering scale.

`models/skimmer.py` generates two versions of the same aircraft. At 116 m, approaching vehicles switch to the detailed mesh with spinning intake fans. Departing vehicles keep it to 136 m to avoid flicker. `src/aircraft.js` batches each version into one draw and shares a third draw for the lights and exhaust. Port lights are red and starboard lights are green. The white landing lights brighten on approach. The jets, beacons and running lights use emissive surfaces and local glow, without adding a scene light per vehicle. The airframe samples the district lighting volume and reflection probe.

The skybridges use stepped cable shoes and ventilated roof hatches. Billboard service equipment and rooftop cooling units reuse the existing instanced metal batches.

## Street and lighting details

`src/streets.js` assembles the eight avenues. Cars share instance transforms with their light pools. Trees use intersecting foliage planes with procedural textures and a curved canopy. Streetlights, shelters and tower entrances are batched by type. All textures and models load locally.

The cinematic sky uses two drifting cloud layers and a textured moon. A single 256 × 256 texture packs surface grain, cloud detail, broad weather patterns and lunar relief. The moon disk, reflected highlights, directional light and baked shadows use the same direction.

`src/lighting.js` builds a 144 × 144 × 72 lighting texture once from approximate building, bridge, guideway and pylon bounds. It estimates ambient occlusion, soft moon shadows and light spill from signs, windows and guide lights. Height fog combines an analytic density integral with up to three samples of this lighting texture per sightline. Mist gathers near rail height and responds to the surrounding lights. The glow inside the tunnel follows the train. Moving vehicles do not cast shadows into the baked texture.

At boulevard height, the wet asphalt shader projects the nearest streetlamp reflection onto the road and varies its spread with surface roughness and viewing angle. Tree and lamp shadows are approximated on the pavement. Cars carry their own contact shadows, headlights and tail light reflections. Nearby lamp halos use one instanced draw with a distance fade. There are no per-lamp scene lights or additional full-screen passes.

## Performance

Use `npm run build` to package the Blender export with Meshopt and gzip. Development uses the source GLB. The hosted build loads a hashed binary alongside the script so browsers can cache the model across code changes. Serve `dist/index.html` with its `assets/` directory. The single-file preview embeds those same compressed bytes.

`src/performance.js` checks individual instances against the camera frustum, drops secondary details beyond their useful range and keeps indicators and headlights aligned with moving vehicles. The rail tube meshes draw only the index range between the first and last visible sections. Distant hoops use 192 triangles per frame and light pair, down from 576 up close. The switch has a 22 m buffer so hovering near the changeover does not cause flicker.

A coarse pointer, a viewport with a short edge of 600 CSS pixels or less, or a browser reporting 4 GB of device memory or less selects the compact profile at launch. This profile uses a 256 px reflection cube face and caps the 3D canvas at 1.2 million pixels. Other devices start with 512 px faces and a 5.2 million pixel ceiling. Rotating the device recalculates the pixel ratio without rebuilding the reflection cube. Glow starts on by default on supported devices, including phones. You can turn it off in Flight controls. When enabled, it reuses a single full-size HDR target and skips depth buffers for the blur passes.

The frame rate governor reduces the 3D render scale after sustained frame rates under 46 FPS and brings it back gradually after sustained rates over 56 FPS. Compact devices and sessions running at 82% scale or lower use a single fog lighting sample, shorter detail ranges and smaller glow buffers. Focusing a billboard restores the full budgeted pixel ratio for reading and pauses the governor until flight resumes. The cockpit display stays at native resolution. The percentage shown with F is relative to the starting 3D resolution, which already accounts for display density and the pixel budget.
