# Motion, rig and physical direction

**[Product vision](../../../../GOAL.md#product-vision)** · [Architecture](../../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Play the opening ribbon once without blocking speech. Use real listening and playback events for motion, follow nearby touch and return gaze to neutral. Respect reduced motion and avoid duplicate layers on re-entry.

Drive speaking motion from actual playback. Keep listening and processing distinct. On interruption, cancel pending captions and end speaking motion without hiding confirmed task details.

Let touch guide gaze and actual listening, reasoning, speech and task outcomes guide reactions. Cancel obsolete motion with its turn. Keep useful feedback when animation is reduced.

**[Voice-first execution](../../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Preserve the opening ribbon and permitted gaze tracking. Align speech motion to real playback, stop cleanly and avoid animating hidden retries or stale turns.

**[Reasoning, memory and dynamic tasks](../../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Tie speech motion to the active audio turn. A late branch can update its result without restarting an old speaking animation. Preserve reduced-motion behavior.

During [natural conversation and implied requests](../../../../docs/NATURAL_CONVERSATION.md), allow a natural pause before ending the turn. Drive motion from recognition and playback events so a hesitant speaker is not interrupted by an early response.

For [LLM-01 through LLM-05](../../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), tie listening and speaking motion to active audio events. Clear obsolete speech motion immediately on interruption. Avoid a success transition until the current task has a verified result.

For [LLM-06 through LLM-10](../../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), drive speech motion from actual audio timing and active turn identity. Never play an entire preset speaking sequence for a generated response of unknown duration.

Under [MODEL-06 through MODEL-09](../../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), model loading or calibration must never trigger speaking motion. Tie movement to the current audio stream, including cancellation and safe regeneration.

Under [MODEL-10 through MODEL-13](../../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), synchronize speech motion with actual playback. Calibration, a rejected draft and a silent fallback must never animate the mascot as if it were speaking.

For [automatic free model selection](../../../../docs/ADAPTIVE_MODELS.md), preserve actual playback timing and reduced-motion preferences under load. Model warm-up must never animate an answer as if it were already audible.

For [independent Android operation](../../../../docs/INTELLIGENCE.md#independent-android-use), drive listening and speaking motion from phone events. End a stale animation when its request stops. Keep local motion responsive during a remote timeout.

For [intelligence, natural voice and autonomous execution](../../../../docs/INTELLIGENCE.md), use playback events to start and stop speaking motion. A tool running in the background must not keep the character speaking after interruption.

For [open-web voice research](../../../../docs/WEB_RESEARCH.md), transition from searching to speaking with the verified answer. Cancel obsolete speaking motion on interruption.

## Source map

| Character catalog | Authoritative file for this pass | Interpretation |
| --- | --- | --- |
| C01 | Reference/C01_character_turnaround_v2.webp | Approved geometry direction. The original first proposal is historical. |
| C02 | Reference/C02_Complete.zip | Approved shared coordinates, layered eyes and shadow, body, spheres and empty ivory. The comparison image includes the assembled mascot. |
| C03 | Design/Source/Hero.png, Ambient.png, Perspective80.png and Boards/01_Character_and_layers | Lighting studies. V6 playback uses the camera below. |
| C04 | Design/Source/Model-notes.md and Direction/preview.cpp | Base materials and playback lighting. Preserve the black gloss and asymmetric eyelids. |
| C05 | Design/Boards/C05.webp, Tracks, Media | Twenty named interaction states plus supporting takes. Compare the expressions by pose. |
| C06 | Design/Boards/C06.webp and Direction/perform.py | Current deformation board and calibrated procedural tracks. |
| C07 | Design/Source/Studio/Arman.blend, Model and Direction/Arman_LOD0.glb | Editable base scene, LOD0–2 meshes and GLB rig. Apply the post-rig pass for the V6 look. |
| C08 | Design/Source/Brand and AndroidRes | Reconstructed SVGs, adaptive icon parts, monochrome and notification assets. Confirm brand fidelity and masking on device. |

Paths above start at the package root unless grouped under the same path. The earlier Blender, model notes and OriginalRig scripts document the starting rig. Their historical paths and clip durations predate V6. Use Direction, Tracks and Media for reproducing this pass. The old GLB by itself does not include the revised eyelid sculpt, interruption shader, cinematic ribbon or V6 timing.

## Timing authority

- The editable motion registry is motion.txt. Its six fields are ID, reference state, name, timeline, normal behavior and fallback. See motion.json for tools. The review menu opens the related state. System-owned effects and native microphone response are specified separately from clip playback.
- opening.csv covers 0–10,000 ms. Keys contains twelve samples from the square 900 px, 600-frame stage master in Direction/Opening.mp4. The three shutter samples on the fast folds use times t−3.6 ms, t and t+3.6 ms. Present each output at 60 Hz.
- The offline viewer follows the media clock. During 8,980–10,000 ms the frame scales into place. Reveal native controls as soon as the opening ends or the user skips. A warm start, reduced motion, active task or failed decode can bypass the opening. Pause clocks on backgrounding. The exported 56.4 s study eases the Welcome type in before the end of the shot, then enters the expression study at 12 seconds. It contains review captions only.
- The browser prefers the MP4. Animated WebP provides compatibility playback including the current native cold start. The WebP has the same shot timing with a single shutter sample, a different shadow pass and no interface. For release, verify native timing against the MP4 on the intended phone. Do not play both sources.

## Camera and light

GLB coordinates use +Y up, +Z toward the viewer and H=1 for the neutral body height. The square stage spans 1.94 H. The neutral camera projects x and y by 8.55/(8.6−z) and maps the origin to (0.5,0.516). The ribbon projects by 3.75/(3.75−z) and blends to the body lens on gathering. There is a real depth buffer, perspective foreshortening and normal-based shading. The rasterizer uses interpolated vertex attributes. For perspective-correct GPU interpolation, compare the close folds and adjust only against the same timestamps.

The ribbon uses 337 center samples and 41 cross-section samples. Each centerline point owns position, tangent, bank and transverse bulge. The visible underside is darker. Cross-strip shading, a rolled rim and a low-amplitude satin texture follow the local frame. The leading edge follows a guide into the right foot, crosses the crown and closes the lower curve. The two contours are separately fitted by arc length from mark.png, then gathers to a rotating hemisphere. Vertices continue onto the sculpted crest. Hide both eye meshes and their socket shading until emergence. The cream satellite takes the near path, coral passes from behind and terracotta approaches from the left. Verify every transient at frame rate. This is a prescribed 3D animation with controlled deformation, not a cloth or fluid simulation.

The clay key points toward (−0.457,0.627,0.63). The body includes broad sheen, warm edge bounce and low-amplitude grain. The eyes use a separate reflected softbox and lower lip occlusion. Only the interruption cue introduces a pale shell behind the iris. Each normal eye retains its glint. The shadow follows body lateral motion by 0.81, uses two Gaussian lobes, expands with height and loses opacity. Do not layer the old baked shadow over it. Compare at both low and peak hover.

## Porting the motion

Keep one stage instance across cue changes. Use Viewer/rig.js, Viewer/studio.vert, Viewer/studio.frag, Design/mesh.json and the 26 named files in Design/Tracks. Time is monotonic. The controller evaluates 60 samples per second using continuous interpolation. Convert the elapsed time in milliseconds to a sample index by multiplying by 0.06. Drowsy clamps at its last sample. Other tracks wrap. The baked WebPs move toward shared rest poses for low-capability fallback. Only the live renderer blends directly from the current pose.

Each sample has 23 channels in order. The first three are pitch, yaw and roll in degrees with rotation Rz Ry Rx. Then come x and y displacement, vertical stretch, eye width, left and right aperture, left and right arc, left and right tilt, sclera and three XYZ satellite centers. Lengths are in neutral body heights. Stretch h scales by (1/√h, h, 1/√h) to conserve volume. See the vertex program for the eye equations and the fragment program for depth-dependent contact shadow, lid shading and reflections.

For each change, retain the current pose and the previous millisecond's velocity. Continue sampling the outgoing track under a decaying correction. Use quintic smootherstep to approach the next moving pose. Select the destination turn once. A fresh shortest-path calculation every frame can flip a spinning body. The default transition is 620 ms with overrides of 205 for touch, 95 for blink, 380 for interruption, 480 for understanding, 360 for turntable and 630 for waking. Extend to at most 950 ms for large rotations. Voice interruption cancels audio immediately. Avoid crossfading two visible faces.

The Android patch requests a GLES3 TextureView and a prepared private asset stream. The fallback is a still on renderer failure or reduced motion, with WebP motion available if the native view manager is absent. Verify active state restoration, interruptions, overlay interaction, aliasing and frame pacing on both midrange and lower-memory devices. This is authored motion with volume preservation and damping. The ribbon is a directed surface, not a cloth simulation.

## Expression review

| ID | Take | Cue to inspect |
| --- | --- | --- |
| X01 | Ready | Asymmetric gloss, subtle breath, separate satellites |
| X02 | Listening | Attentive lean with unchanged Home camera |
| X03 | Understanding | Single downward acknowledgment |
| X04 | Curious | One lower lid and a tilted crest |
| X05 | Thinking | Upper gaze and lifted tip |
| X06 | Reasoning | Narrowed inward lids |
| X07 | Planning | Stable, separated orbital triangle |
| X08 | Speaking | Rounded upper arcs and small vertical pulses |
| X09 | Executing | Front and rear depth passes |
| X10 | Awaiting_approval | Concerned angle with a patient hold |
| X11 | Completed | Satisfied arc and finishing nod |
| X12 | Happy | Larger rise and lateral bounce |
| X13 | Interrupted | Fast recoil, pale shells, dark irises, recovery |
| X14 | Paused | Quiet lower posture, eyes open |
| X15 | Confused | Opposite asymmetric squint to Curious |
| X16 | Concerned | Lowered inner gaze and concerned lids |
| X17 | Error_recovery | More compressed eyes, dip and recover |
| X18 | Sleeping | Thin closed eye curves |
| X19 | Waking | Closed to stretched to happy |
| X20 | Touch | Compression, wink and return |

Additional takes are Gaze, Turntable, Blink, Alert, Tired and Drowsy. File name case matters. The viewer and patch share the same motionDirector.ts. Normal playback is event driven and does not cycle through every expression for decoration.

**[Voice coverage and delivery](../../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Start speaking motion from playback events. Stop on interruption or lost audio focus and preserve reduced motion settings. Recovery must not animate as successful playback.

**[Conversation accuracy](../../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Cancel obsolete speaking motion when a correction arrives. Resume movement only with current playback, including reduced motion and audio focus recovery.

**[Hinglish, memory and first response](../../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Use loading motion only while preparation is active. Drive speaking motion from playback and cancel it on interruption. Respect reduced motion.
