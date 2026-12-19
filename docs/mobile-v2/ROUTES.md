# Android route and state map

During [open-web voice research](../WEB_RESEARCH.md), carry stable source IDs from question through comparison, automatic answer, page handoff and return. Invalidate old results on correction. Unknown topics should still reach discovery.

## Connected route contract

Apply [LIVE-01 through LIVE-06](../ONLINE_FIRST.md) at every relevant entry. Carry the active turn, constraints, selected item, provider, source links, checked time and expiry from search through comparison, review, handoff and return. Invalidate obsolete results on correction. Restore uncertain writes as status checks. Keep browser acceptance and provider completion separate.

Source review at d671a73. Names below are files or handlers under mobile/personal. Catalog IDs describe desired coverage. They do not imply that each state already has a standalone route.

| Target | Existing entry points | Migration notes |
| --- | --- | --- |
| A01–A19 launch and setup | Signature.tsx, App.tsx | Current setup has welcome, personalize, voice and ready. Preserve skipped setup and stored preferences. Add a clear optional microphone test, connection handoff and return path. |
| B01–B03 Home and navigation | Signature.tsx, App.tsx, Dashboard.tsx, AssistantMenu.tsx | Move activity from the bell into the drawer. Keep quick settings and the camera, voice and keyboard actions reachable. |
| B04–B12 live voice | VoiceArt.tsx, VoiceStage.tsx, App.tsx, voiceTurns.ts | Preserve ArmanCompanion phase, level, progress, touch and reduced-motion inputs. Working covers several states. Derive any finer distinctions from the actual controller. |
| B13–B21 compose, vision and history | App.tsx, SharedText.tsx, onDevice.ts | Existing photo() captures and describes a shot. Design preview, retake, cancel and question entry explicitly. Keep keyboard focus, back behavior and session restore. |
| Screen C01–C16 tasks and routines | GoalCenter.tsx, goalRunner.ts, actionProgram.ts, RoutineList.tsx | Preserve clarification, approvals, scheduled work, concurrent steps, partial failures, verified results and retry. |
| D01–D13 communication | ContactBook.tsx, AppLibrary.tsx, MessagePicker.tsx, MessageCheck.tsx, MailConnections.tsx, mailbox.ts | Distinguish ambiguous contacts, drafts, approved handoff and provider result. Keep share edition limits. |
| E01–E14 agenda and memory | DayAgenda.tsx, EventComposer.tsx, TimeChoice.tsx, ReminderList.tsx, ReminderStudio.tsx, NoteBook.tsx, ChecklistScreen.tsx, PersonalDesk.tsx, MemoryLibrary.tsx | Cover meeting materials, editing, conflict resolution, confirm deletion and empty states. |
| F01–F15 settings | App.tsx, PhonePermissions.tsx, MailConnections.tsx, MobileEngine.tsx, DesktopLink.tsx | Keep voice, language, display size, assistant activation, provider access, offline mode, pairing and diagnostics discoverable. |
| G01–G10 Android surfaces | VoiceArt.tsx, App.tsx compact mode and native Android resources | Trace native launch, overlay service, widget and notification entry points. Verify grants and build edition before exposing controls. |

## Preserve navigation depth

The current menu declares 25 destinations including a conditional WhatsApp entry. The proposed drawer has fewer direct choices. Keep agenda, personal overview, meetings, notes, checklists, reminders and goals reachable through a grouped tools or day view. Expose contacts and installed apps through actions. Route permission recovery, display controls, voice, activation, local engine, desktop link and About through settings. Include search and Back. Recheck the source before implementing.

Shared styles live in design.ts and AssistantUI.tsx. Signature.tsx also hardcodes gradients and a 1,450 ms opening timeout. Audit these alongside native art and launch resources. Changing a palette alone leaves earlier visuals in place.

## New voice journeys

- H01–H02. Extend voiceTurns.ts, spokenIntent.ts and App.tsx around the current conversation. Existing voiceTurns.ts defines a 30-second follow-up window. Keep longer-lived task context separate from microphone lifetime.
- H03–H06. Inspect the existing backend/skills/web_research_skill.py provider policy and approval flow before deciding what can be shared with Android. App.tsx calls ArmanNews.headlines through NewsModule.kt for news feeds. Keep that narrow path. The inspected Android goalPlan.ts source list has no general web research operation. A desktop search skill does not establish working mobile search.
- I01–I12. Extend real planning, review and recovery paths in goalPlan.ts, goalRunner.ts and actionProgram.ts with a supported provider integration. Existing meeting-slot booking must remain distinct from purchasing a ticket. There is no verified ticket supplier or payment connection in this handoff.
- J01–J06. Audit assistant.ts SQLite personal.db, factStore.ts, personalFacts.ts, MemoryLibrary.tsx, goal persistence and onlineSession.ts. Preserve existing data and verify local retention, export, forget and temporary-mode boundaries before making privacy claims.
