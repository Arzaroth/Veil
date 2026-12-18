import QtQuick
import qs.Commons
import "omarchy/arzaroth.veil" as Veil

Window {
    id: window
    width: 960
    height: 600
    visible: true
    color: "#253349"
    Veil.LockView {
        anchors.fill: parent
        displayName: "Example"
        now: 1767268800000
        lockedAtMs: 1767268620000
        logoPath: Qt.resolvedUrl("tests/qml/fixtures/still.ppm").toString().slice(7)
        showBranding: false
        brandingPath: ""
        reveal: 1
        Component.onCompleted: Style.reduceMotion = true
    }
    Timer {
        interval: 350
        running: true
        onTriggered: window.contentItem.grabToImage(image => Qt.exit(image.saveToFile("scene.png") ? 0 : 1))
    }
}
