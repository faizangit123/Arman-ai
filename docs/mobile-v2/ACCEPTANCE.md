# Android V2 acceptance checks

Record source revision, edition, device, OS, viewport, insets, text scale, reference version and what was actually observed. These are proposed checks, with no V2 passes recorded yet.

## Visual comparison

- Compare the app with the original 9:16 reference, then the approved size variants at 360 × 640, 412 × 892, 432 × 960, 600 × 960 and 892 × 412 dp. Use the actual available app window and system insets. Do not equate file pixels with dp.
- Match the same state and animation time. Check silhouette, eye centers, sphere placement, logo, title baseline, dock, shadow and corner radii. Mask only dynamic content and OS-owned pixels. Document remaining differences.
- Verify large text, TalkBack order, minimum 48 dp action targets, sufficient contrast and a reduced-motion path. No clipped buttons, fake status bars, full-screen screenshot controls or distorted character.
- Exercise idle, listening, speaking, interruption and task states using actual signals. Confirm GPU startup, low-memory fallback, resource release and session recovery on a physical phone.

## Functional checks

1. Install fresh, skip voice setup, type, grant voice access later and reopen. Verify that setup and permission prompts do not repeat unnecessarily. Revoke permission, recover and resume the intended action.
2. Test camera cancellation, denial, preview and retake. Check typing, rotation, system Back and restoration.
3. Interrupt speech on a handset. Verify stop, continued context, silence recovery and accessible transcript. Separate emulator and physical-device evidence.
4. Select among duplicate contacts. Edit a draft, decline it, then exercise an authorized test action with a controlled recipient. Check real receipts, failure, retry and restart without duplicate side effects.
5. Verify meetings, memory, reminders, notes and routines through create, edit and restart. Check offline behavior, expired accounts and partial task failure.
6. Test full and share variants independently. Verify overlay consent, drag, hide, reopen, keyboard avoidance and revocation. Confirm unsupported capabilities stay unavailable.
7. From mobile/personal run npm run typecheck and npm test after installing the locked dependencies in a compatible environment. Run existing Android packaging and upgrade checks for a release candidate. Preserve signing, data and edition boundaries. Record failures explicitly.
