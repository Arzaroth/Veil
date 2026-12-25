import QtQuick
import "Model.mjs" as Model

// Checks that every screen's lock surface keeps drawing. It asks for frames and
// reports; it cannot rebuild a surface, see brain/features/presentation.md.
// Never handle the lock window's sceneGraphError here: unhandled, it aborts the
// shell, and the restarted one takes the stranded lock back with a new surface.
Item {
  id: watch

  property bool locked: false
  property bool blanked: false
  property var screens: []
  property var probes: []
  property var presentation: Model.idlePresentation()
  property var clock: function() { return Date.now() }
  readonly property bool active: locked && !blanked
  readonly property bool listening: active && (presentation.phase === "checking" || presentation.phase === "failed")

  signal reported(string event)

  function add(probe) {
    probes = probes.concat([probe])
  }

  function remove(probe) {
    probes = probes.filter(function(other) { return other !== probe })
  }

  function apply(next) {
    var before = presentation
    var event = Model.presentationEvent(before, next)
    if (next.phase === "checking" && (before.phase !== "checking" || next.dueMs !== before.dueMs)) {
      for (var i = 0; i < probes.length; i++) probes[i].reset()
    }
    presentation = next
    if (event !== "") reported(event)
  }

  function restart() {
    if (active) apply(Model.beginPresentation(presentation, clock()))
  }

  function step() {
    apply(Model.stepPresentation(presentation, screens, probes, clock()))
    if (presentation.phase !== "checking") return
    for (var i = 0; i < probes.length; i++) probes[i].requestFrame()
  }

  function noteFrame(probe) {
    if (Model.frameReopensCheck(presentation, probe.name)) restart()
  }

  onLockedChanged: if (!locked) apply(Model.idlePresentation(presentation))
  onActiveChanged: {
    if (active) restart()
    else if (locked) apply(Model.pausePresentation(presentation))
  }
  onScreensChanged: restart()

  Timer {
    interval: Model.PRESENT_TICK_MS
    repeat: true
    running: watch.active && (watch.presentation.phase === "checking" || watch.presentation.phase === "retrying")
    onTriggered: watch.step()
  }
}
