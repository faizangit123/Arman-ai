# Arman AI · Character studio

**[Product vision](../../../../../GOAL.md#product-vision)** · [Architecture](../../../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Preserve approved mascot geometry. Drive eye direction from local touch within rig limits, ease back to neutral on release and synchronize expressions with actual audio. No camera or remote tracking is required.

Ensure the mascot returns to idle on failed synthesis and follows actual audio boundaries across foreground and floating views. Do not animate speech for an empty response.

Preserve the original character geometry, materials and expressions. Decouple gaze from response length and let playback timing drive speaking cues across languages and model changes.

**[Voice-first execution](../../../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Keep the approved character rig independent of inference stages. Use actual audio progress for speaking and interaction coordinates for gaze within each supported app or floating surface.

**[Reasoning, memory and dynamic tasks](../../../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Cancel speech and caption cues associated with superseded turns. Completed gestures must never become evidence for task completion.

For [natural conversation and implied requests](../../../../../docs/NATURAL_CONVERSATION.md), map the existing character poses to session events. Keep animation independent of exact user phrases or a specific language model.

For [LLM-01 through LLM-05](../../../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), keep the approved mascot assets unchanged. Drive expression and speech cues from current interaction events. A proposed plan alone cannot trigger completion cues.

For [LLM-06 through LLM-10](../../../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), preserve the approved character model. Use live speech timing for expressions and mouth motion. Keep animation assets independent of specific reply text.

For [MODEL-06 through MODEL-09](../../../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), preserve character assets across language model changes. Bind the character to actual speech events without embedding words or fixed reply durations in the assets.

For [MODEL-10 through MODEL-13](../../../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), preserve the approved character. Bind gaze and expression to current interaction and audio events independent of model size, synthesis voice or language.

When measuring [automatic free model selection](../../../../../docs/ADAPTIVE_MODELS.md), include the resident character rig and textures in the phone memory budget. Preserve approved source geometry and distinguish character assets from language model weights.

For [independent Android operation](../../../../../docs/INTELLIGENCE.md#independent-android-use), the approved character rig must play from packaged phone assets independently of any inference service. Preserve the original geometry and animation references.

For [intelligence, natural voice and autonomous execution](../../../../../docs/INTELLIGENCE.md), retain the approved character rig and map its cues to listening, processing, actual speech and interruption. This runtime guidance leaves the source geometry unchanged.

Runtime use during [open-web voice research](../../../../../docs/WEB_RESEARCH.md) follows the approved character and playback cues. The reference model and measurements stay unchanged.

14 December 2026 · Private design handoff

The owner approved the C01 v2 turnaround and the C02 eight-layer assembly. This package adds working candidates for C03 through C08. Use the Home master in the parent pack to judge the final app layout.

## Review in five minutes

1. Open Arman_Studio.html in a browser. Select a motion, check the eyes and crest, then compare the camera options and brand marks. The viewer plays local renders, so it works without an account, microphone or network.
2. Watch Motion/Arman_Motion.mp4 for a continuous 27.6-second demonstration. Motion/Clips.mp4 contains all 25 individual clips, with boundaries in Motion/chapters.json.
3. Open Studio/Arman.blend in Blender 4.3.2. Use the active camera and play the Ready loop. In Blender's text editor, open Select_clip.py, set the name from Motion/clips.json and run the short script to switch all object and shape tracks together.
4. For a mobile trial, begin with Model/Arman_LOD1.glb and the separate motion controller. Compare a captured frame with Approved/C02_Complete.zip on the same ivory background. Keep the 2D artwork as a static fallback.

## C03 · Light and camera

Review/Hero.png is a Cycles render with orthographic framing, an upper-left key, front-right fill, rear rim and warm bounce. Review/Perspective80.png uses an 80 mm lens at a distance of 4.8 body heights. Review/Ambient.png removes the four area lights to show the effect of the reflections. The final studio uses the orthographic camera to preserve the approved front outline. Never apply both the C02 shadow and the GLB shadow in the same frame.

| Area light | Blender location in body heights | Power | Size in body heights |
| --- | --- | ---: | --- |
| Key | −1.47, −2.10, 2.14 | 72 W | 1.57 × 2.51, ellipse |
| Fill | 2.36, −2.28, 0.89 | 24 W | 2.40 × 2.64 |
| Rim | 1.67, 1.32, 1.02 | 19 W | 1.40 × 2.24 |
| Bounce | −1.20, −0.50, −2.00 | 7 W | 2.35 × 2.35 |

Blender uses Z up and the camera looks along +Y. The exported GLBs use Y up and +Z toward the front viewer. One unit equals one neutral body height. The camera, lights and world live in the Blender file. A mobile renderer needs its own environment and key light.

## C04 · Surface settings

| Material | sRGB base | Roughness |
| --- | --- | ---: |
| Coral clay | #EC7249 | 0.45 |
| Glossy eyes | #111111 | 0.058 |
| Terracotta | #B86C52 | 0.50 |
| Coral sphere | #E47454 | 0.45 |
| Cream peach | #E7CAB6 | 0.48 |
| Ivory background | #FAF5EC | — |

The GLB uses nonmetallic base colors converted to linear values. Eye clearcoat is 1.0 with 0.04 coat roughness. The studio adds mild subsurface shading to the body. Review footage uses the GLB triangles and a separate software shader for consistent highlights, socket shading and shadow attenuation. It demonstrates the motion and intended appearance. The exact reflections differ in Blender and will depend on the Android environment.

## C05 and C06 · Expressions and movement

Review/Poses contains stills from every clip. The 20 C05 states are joined by Blink, Gaze, Tired, Alert and Turntable. The interrupted expression retains the approved dark eyes. The character has no mouth, limbs or new facial features. The gaze moves with the head. The turntable is for inspection only.

Use Motion/controller.mjs with Motion/clips.json. Instantiate ArmanMotion with the parsed array, call set(name) from a confirmed app event and step(deltaSeconds, options) per update. Sample the returned clip time, blend from the previous pose using weight, and apply the volume-preserving postScale and orbitGain to the body and orbit offsets. The host owns rendering. Pass a normalized level from an active, consented microphone or playback path only. The controller processes a number and never captures audio. When hidden, stop rendering. With reduced motion, display the selected static pose and preserve the status text. The library uses separate one-shot blink, interruption and touch responses. A 3.2-second breathing cycle and a 2.4-second thinking cycle are built in.

## C07 · Rig and mobile model

| File | Triangles including the shadow | Intended use |
| --- | ---: | --- |
| Arman_LOD0.glb | 19,458 | Hero and close-up review |
| Arman_LOD1.glb | 9,178 | First mobile trial |
| Arman_LOD2.glb | 4,066 | Small or low-power trial |

The model uses transform controls and morph targets. The body_control parent drives lean, vertical movement and volume-preserving stretch. The body has three crest targets. Each eye has five independent targets. The three satellites have their own translations. The shadow uses a transparent, unlit camera-facing card for the Home camera. Preserve that camera orientation for the card when orbiting the model. Scale changes are keyed. The software preview additionally adjusts shadow opacity with height. This rig has no skeletal skin, physics solver or automatic speech recognition. Check extension support for KHR_materials_clearcoat and KHR_materials_unlit.

The neutral body measures about 0.901 × 1.000 × 0.847. The width comes from the approved C02 mask. The side depth is an estimate based on the turnaround. The measured LOD0 frontal overlap is 99.90% by intersection over union against the C02 body at alpha 128. This measures the projected outline only. Inspect the crest, highlights, recesses and shadow separately.

## C08 · Identity

Brand contains a reconstructed ribbon, custom outlined capitals, horizontal and stacked lockups, light and dark variants, store art, a floating assistant and Android resources. Use one mark throughout the launcher, headers and overlays. Keep at least half a mark height of clear space around standalone lockups. Brand/assistant.svg embeds a raster model render. The ribbon and wordmark are paths. These reconstructions still need brand approval. No font files are required for the lockups.

The resource candidates include mipmap/ic_arman, a v26 adaptive launcher, a v33 monochrome layer, drawable/arman_notification, drawable/arman_bubble and five density variants. Merge the resource folder only into an authorized private build. Confirm the system mask, small notification silhouette, background tint and launcher safe area on the target devices.

## Verification and remaining work

All three GLBs reimported into Blender with seven meshes and all 25 animations. The Blender clip selector was exercised across the 25 states. Geometry, index bounds, closed edges of solid meshes, unit normals, quaternion lengths, positive sampling intervals and volume preservation passed local checks. Both MP4s decoded through their final frames. Android XML and SVG parsed, raster dimensions were checked, and the controller passed its host tests.

No Android build, live voice integration, handset frame rate, GPU memory, app sign-off or public distribution clearance is implied. Check transitions against live speech, overlay behavior, low power, accessibility and lifecycle restoration before shipping. Keep these assets outside the public repository.

## Rebuild

Use Python with NumPy, SciPy and Pillow, Blender 4.3.2, FFmpeg, ImageMagick, Inkscape, a C++17 compiler and Node. Run in a copy of this folder. Review the source before executing scripts.

```sh
python3 Source/character.py
blender -b --factory-startup --python-exit-code 1 -P Source/studio.py
blender -b --factory-startup --python-exit-code 1 -P Source/lighting.py
blender -b --factory-startup --python-exit-code 1 -P Source/verify_blender.py
g++ -std=c++17 -O3 -ffast-math -fPIC -shared Source/preview.cpp -o Source/studio.so
export OPENBLAS_NUM_THREADS=1
python3 Source/render.py
python3 Source/render.py movie
python3 Source/reel.py
python3 Source/brand.py
node Motion/test.mjs
python3 Source/verify.py
```

**[Voice coverage and delivery](../../../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** The character follows actual playback, attention and interruption events. Avoid embedding conversational lines in poses or animation assets. Keep listening and fallback states distinct.

**[Conversation accuracy](../../../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Keep dialogue out of the character assets. Bind gaze and speaking cues to current turn ownership and playback, and release them on interruption.

**[Hinglish, memory and first response](../../../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Keep character assets independent of generated dialogue. Use current playback and active-turn events to control motion. Never loop a speaking pose while weights load.
