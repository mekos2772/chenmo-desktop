# CH1 Runtime Architecture

The game is a local React/Vite application. Chapter facts and story events remain separate from shared window, clock, audio, and file services. No module reads host files or reaches a real network/chat service.

```mermaid
graph TD
  UI[React desktop and app windows] --> W[Zustand windowStore]
  UI --> VS[Zustand vfsStore]
  VS --> V[VFS service]
  V --> IDB1[(IndexedDB virtual filesystem)]
  UI --> CH[CH1 definition and sessionStore]
  CH --> BUS[EventBus]
  BUS --> CLK[GameClock]
  UI --> SAVE[sessionSaveService]
  SAVE --> IDB2[(IndexedDB session snapshot)]
  UI --> AUD[audioEngine]
  V --> SEED[Chapter seed and asset IDs]
  SEED --> ASSET[Local runtime assets]
```

## Module boundaries

- `src/engine/windowStore.ts`: generic window state (focus, z-order, bounds, normal/minimized/maximized), plus snapshot hydrate. It has no CH1 story rules.
- `src/engine/gameClock.ts`: injected story clock, pause/visibility handling, delayed scheduling and input-idle behavior. Story metadata derives from game time rather than wall-clock time.
- `src/engine/eventBus.ts`: ordered events, condition guards and active-focus source.
- `src/engine/vfs.ts`: one virtual volume per service instance; immutable seed layer plus IndexedDB player overlay and tombstones. Default quota 40 GiB. Tombstones hide deleted seed IDs after reload. Recycle-bin files consume capacity; permanent deletion releases it. `resetToSeed` is explicit chapter restart only.
- `src/engine/assetManifest.ts`: resolves only present runtime assets from the manifest. `loadCh1VfsSeed` supplies their real media bytes to the immutable seed, so VFS copy and player overrides preserve content.
- `src/engine/vfsStore.ts`: React adapter; flattens virtual paths, exposes revisions and reads/writes media Blobs through IndexedDB. Audio URLs are invalidated by revision and released when no application needs them.
- `src/engine/sessionSaveService.ts`: separate versioned snapshot for story time, events, chapter phases, windows, editor buffers, dirty audio Blob buffers, per-window image/recording snapshots, screensaver observation state and navigation state. IndexedDB structured cloning restores dirty audio and open image observations on Continue; ordinary saved audio stays in VFS; recording observations retain immutable source bytes while a window remains open so disk deletion does not destroy that observation.
- `src/chapters/ch01/definition.ts`, `vfsSeed.ts`, `sessionStore.ts`: CH1 text, seed file declarations, asset references and chapter-only state.
- `src/engine/audioEngine.ts`: reusable audio transform/mix primitives, including one MediaElementAudioSource per HTML audio element, master/bus routing and playback-aware pause/resume. `src/apps/useMediaAudio.ts` manages abortable binding and source cleanup; Recorder uses the application bus, WMP uses diegeticMusic. `src/chapters/ch01/soundscape.ts` loads chapter ambience and the breath from the manifest. Shutdown fades hardware while outside ambience continues; unavailable tracks stay silent. `src/apps/audioWaveform.ts` derives actual waveform peaks and applies cumulative PCM edits with a finally-closed AudioContext.
- `src/engine/audioSubtitles.ts`: validates cue order and matches the exact recording SHA-256. Replaced or edited audio never inherits unrelated captions. Audio preferences are part of session snapshots.
- `src/apps/*`: reusable Explorer, Notepad, viewer, recorder, media player, chat presentation and Minesweeper UI. `VirtualFileDialog` lists game WAV/text files without invoking a host file chooser. `editorHistory.ts` manages selection-aware undo/redo, IME groups and external edits; the text clipboard stays inside the game. Minimized audio applications stay mounted for background playback. They receive file/data callbacks through contracts rather than reading CH1 stores. Explorer serializes source ID and operation into DataTransfer; the host commits move/copy through VFS. The image viewer changes to adjacent files through host callbacks without opening another window. Recorder and WMP can open user audio Blobs from the same VFS.
- `src/App.tsx`: host composition and current CH1 wiring. Future extraction should move chapter-specific event decisions into a chapter controller without moving them into shared app components.
- `src/locales/es.ts`: Spanish desktop/app-shell labels and display-only virtual path mapping. VFS paths and sealed CH1 story text remain unchanged.
- `src/styles.css`: 4:3 XP-themed shell and app styles; current wallpaper remains a labeled development placeholder.

## Persistence and execution flow

1. Start loads a session snapshot if Continue is chosen and maps legacy window titles into the current UI locale without changing VFS paths. New Game calls the explicit VFS seed reset, resets the chapter store, and removes the old snapshot.
2. Every second and after UI state changes, session snapshot writes to the session database. File content mutations write to the VFS database immediately.
3. Window apps read/update VFS through the store; the VFS enforces read-only seed and capacity before IndexedDB commit.
4. Chapter rules schedule using GameClock and validate focus/phase at execution time. A guarded once-only phase is consumed before mutating UI text.
5. Shutdown prompts for dirty docs. A Save As associates the new file and clean state before continuing the queue. Cancel (including Save As cancel) returns to desktop; confirmed shutdown fades PC hardware and leaves outside ambience running.
6. Music attribution comes from the manifest and is visible in WMP/Esc credits. User playback and natural continuation have distinct event actors. `scripts/check-assets.mjs` verifies nonempty declared runtime files and optional SHA-256 before build.

## Local URLs

- Vite development server: 127.0.0.1:5173.
- Playwright runner's managed webServer: 127.0.0.1:5174. Do not infer one from the other.
