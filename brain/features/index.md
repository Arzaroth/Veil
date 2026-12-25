# Features

What Veil does, from the user's side. Back to [../BRAIN.md](../BRAIN.md).

| File | What's here | Grep keywords |
|---|---|---|
| [transitions.md](transitions.md) | The fade from your windows on lock, and back on unlock | snapshot, reveal, unlock hold |
| [lock-screen.md](lock-screen.md) | Clock, date, name, info line, branding art, the shake | display_name, time_format, branding_path, branding, infoText |
| [settings.md](settings.md) | The `config.toml` keys, their defaults and validation | parseToml, readSettings, resolveSettings, barClockFormat, gecosName, blank_after, configPath |
| [timing.md](timing.md) | The pre-lock wait and blanking | STABILIZE_MS, HOTPLUG_STABILIZE_MS, idleMs |
| [presentation.md](presentation.md) | Whether the lock surfaces keep drawing | PresentationWatch, FrameProbe, frameSwapped, eglSwapBuffers, presented, unpresented |
