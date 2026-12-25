import QtQuick

// Counts the frames one lock window swaps during a presentation check.
Item {
  id: probe

  property string name: ""
  property var watch: null
  property var lockWindow: Window.window
  property int frames: 0
  property double firstMs: 0
  property double lastMs: 0

  function reset() {
    frames = 0
    firstMs = 0
    lastMs = 0
  }

  function requestFrame() {
    if (lockWindow) lockWindow.update()
  }

  Component.onCompleted: if (watch) watch.add(probe)
  Component.onDestruction: if (watch) watch.remove(probe)

  Connections {
    target: probe.lockWindow
    enabled: !!probe.watch && probe.watch.listening
    function onFrameSwapped() {
      probe.lastMs = probe.watch.clock()
      if (probe.frames === 0) probe.firstMs = probe.lastMs
      probe.frames += 1
      probe.watch.noteFrame(probe)
    }
  }
}
