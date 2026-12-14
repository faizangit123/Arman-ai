# Android V2 design decisions

Use the owner-approved Home as the starting point. Its ivory background, coral silhouette with a rounded crest leaning to the viewer’s right, two glossy eyes, three separate spheres, subtle soft shadow, ribbon A mark and white bottom dock define the design. Preserve the artwork and measure actual image exports. Use native text and real touch targets. Screen captures are comparison references only.

## Where to look

Use the active private ZIP and its manifest for image paths, status and dimensions. Use the screen coverage sheet for intended states, including those still missing. Backups, archived prompts and mock account details have no design authority. The approved Home and standard portrait layout set the direction. Compact, tall, large and landscape exports each need their own review.

## Approval and files

1. Obtain the private reference pack separately. Keep it outside the checkout and inspect its manifest. Verify file hashes, dimensions, alpha and review status before using artwork.
2. Use the owner-approved version for a surface. Treat alternate sizes and generated boards as proposals unless separately approved. Record review decisions in the private notes. Character C01 and screen C01 are distinct catalog entries.
3. Hold further character deliverables at C01 pending owner review. C02 includes a UI-free assembled reference and individual layers. Only a clean, empty background belongs under those layers. Confirm bounds and opacity before animating. A C07 diagram gives rigging guidance. A functioning character still requires a real model, rig, approved renders and performance tests.
4. Keep a single logo across launch, Home, the drawer and overlay cards. Use the mascot when collapsed. Preserve the Home dock through voice states, with visible feedback for listening, speaking and stop. The older versioned splash, Listening draft and Gmail reply draft are retired. Use the unversioned launch reference. Build the replacement Listening and Gmail views against their approved designs when available. Keep their underlying behavior usable during migration.
5. Obtain licensed typefaces, editable vector artwork and actual runtime resources separately. Never rename a raster file as a vector or infer a working renderer from a still image.

## Behavior and scope

Include the [24 additional voice, booking and memory states](VOICE_JOURNEYS.md). Use existing components for shared states and prioritize one complete spoken task over disconnected mockups.

Treat Android system chrome, provider sign-in, third-party app backgrounds and the keyboard as context only. Show permission state from the device. Keep optional connections skippable. A notification reply integration must identify its actual scope. Never display account connection, live audio or successful delivery based on a mockup.

Keep the functional requirements of the historical desktop plan, including reviewed edits, cancellation, persistent task state and appropriate access checks. The desktop build sequence, palette and proposed web stack do not dictate Android presentation.

[Existing Android entry points](ANDROID_ENTRY_POINTS.md) · [Route map](ROUTES.md) · [Acceptance checks](ACCEPTANCE.md) · [Implementation plan](../../PLAN.md)
