import QtQuick
import qs.Commons
import Quickshell.Services.UPower
import "../../omarchy/arzaroth.veil" as Veil
import "../../omarchy/arzaroth.veil/Model.mjs" as Model

// The lock view in a plain QML runtime with the shell's modules stubbed:
// what it shows, when it fades, and what it reads from the branding file.
Item {
    width: 1280
    height: 800

    Check { id: check; name: "lockview" }

    function find(item, name) {
        if (item.objectName === name) return item
        for (let i = 0; i < item.children.length; i++) {
            const found = find(item.children[i], name)
            if (found) return found
        }
        return null
    }

    Veil.LockView {
        id: view
        anchors.fill: parent
        presented: false
        failedAttempts: 1
        logoPath: Qt.resolvedUrl("fixtures/still.ppm").toString().replace(/^file:\/\//, "")
        backgroundPath: logoPath
        backgroundVersionPrefix: "lockv"
        lockedAtMs: Date.now() - 3 * 60000
        brandingPath: Qt.resolvedUrl("fixtures/branding.txt").toString().replace(/^file:\/\//, "")
    }

    Component.onCompleted: check.run([
        { after: 80, run: function () {
            const field = find(view, "passwordField")
            const wallpaper = find(view, "lockWallpaper")
            check.equal("a restored failure starts centered", field.transform[0].x, 0)
            check.equal("private preload key even at version zero", wallpaper.source.toString(), Qt.resolvedUrl("fixtures/still.ppm").toString() + "?lockv=0")
            view.wallpaperDecodeSize = Qt.size(320, 160)
            view.backgroundVersionPrefix = "v"
            check.equal("desktop version zero uses the bare path", wallpaper.source.toString(), Qt.resolvedUrl("fixtures/still.ppm").toString())
            view.backgroundVersion = 2
            check.ok("desktop cache key", wallpaper.source.toString().endsWith("?v=2"))
            view.failedAttempts = 2
        } },
        { after: 60, run: function () {
            const field = find(view, "passwordField")
            check.ok("a new failure shakes the field", field.transform[0].x !== 0)
            view.failedAttempts = 0
            check.equal("reset centers the field immediately", field.transform[0].x, 0)
            Style.reduceMotion = true
            view.failedAttempts = 1
        } },
        { after: 60, run: function () {
            check.equal("reduced motion keeps the field still", find(view, "passwordField").transform[0].x, 0)
            Style.reduceMotion = false
            view.failedAttempts = 0
            view.fingerprintConfigured = true
            const icon = find(view, "fingerprintIndicator")
            const idleColor = icon.color.toString()
            view.fingerprintScanning = true
            check.equal("a finger on the reader reads as checking", find(view, "passwordPlaceholder").text, "lock.checking")
            check.ok("and lights the icon", icon.color.toString() !== idleColor)
            view.fingerprintRejected = true
            view.fingerprintRejectCount = 1
            view.fingerprintScanning = false
            check.equal("a rejected finger turns the icon to the error colour", icon.color.toString(), "#dc322f")
        } },
        { after: 90, run: function () {
            const icon = find(view, "fingerprintIndicator")
            check.ok("and dips it", icon.opacity < 1)
            view.fingerprintRejected = false
            view.fingerprintRejectCount = 0
            check.equal("a reset draws the icon whole", icon.opacity, 1)
            view.fingerprintConfigured = false
            check.equal("the name is the capitalized login", view.displayName, "Arzaroth")
            check.equal("the info line has the battery and the lock time", view.infoText, "󰁹 80%   ·   locked 3m")
            check.equal("nothing is revealed before the compositor shows the lock", view.reveal, 0)
            check.equal("no snapshot without a capture", view.snapshotPath, "")
        } },
        { after: 600, run: function () {
            const wallpaper = find(view, "lockWallpaper")
            check.equal("the still is decoded", wallpaper.status, Image.Ready)
            check.equal("the desktop decode width is reused", wallpaper.sourceSize.width, 320)
            check.equal("the desktop decode height is reused", wallpaper.sourceSize.height, 160)
            check.equal("the branding art is read and its trailing blank lines trimmed", view.brandingArt, "  ⣿⣿\n ⣿⣿⣿")
            check.equal("the art is shown", find(view, "brandingArt").visible, true)
            check.equal("and the wordmark is not", find(view, "brandingWordmark").visible, false)
            view.settings = Model.resolveSettings({ branding: false }, { user: "arzaroth", home: "/home/arzaroth" })
            check.equal("branding off hides the art", find(view, "brandingArt").visible, false)
            check.equal("and does not bring the wordmark back", find(view, "brandingWordmark").visible, false)
            view.settings = Model.resolveSettings({}, { user: "arzaroth", home: "/home/arzaroth" })
            check.equal("still hidden while the lock is not on screen", view.reveal, 0)
            view.presented = true
        } },
        { after: 1400, run: function () {
            check.equal("revealed once the lock is on screen", view.reveal, 1)
            UPower.displayDevice = { isPresent: true, percentage: 1, state: UPowerDeviceState.Charging }
            check.equal("a charging battery switches icon", view.batteryText, "󰂄 100%")
            UPower.displayDevice = { isPresent: false, percentage: 0, state: 0 }
            check.equal("no battery, only the lock time", view.infoText, "locked 3m")
            view.unlocking = true
        } },
        { after: 900, run: function () {
            check.equal("everything fades back out on unlock", view.reveal, 0)
            view.unlocking = false
            view.brandingPath = "/nonexistent/veil-branding.txt"
        } },
        { after: 600, run: function () {
            check.equal("a missing branding file falls back to the wordmark", view.brandingArt, "")
            check.equal("the wordmark is shown", find(view, "brandingWordmark").visible, true)
            view.settings = Model.resolveSettings({ branding: false }, { user: "arzaroth", home: "/home/arzaroth" })
            check.equal("branding off hides the wordmark too", find(view, "brandingWordmark").visible, false)
            view.settings = Model.resolveSettings({}, { user: "arzaroth", home: "/home/arzaroth" })
            check.equal("the default time format", view.timeFormat, "HH:mm")
            check.equal("the default date format", view.dateFormat, "dddd d MMMM")
            view.settings = Model.resolveSettings(
                Model.readSettings('display_name = "Someone"\ntime_format = "h:mm AP"\ndate_format = "d MMM"').settings,
                { user: "arzaroth", home: "/home/arzaroth" })
        } },
        { run: function () {
            check.equal("a config.toml name reaches the view", view.displayName, "Someone")
            check.equal("a config.toml time format reaches the view", view.timeFormat, "h:mm AP")
            check.equal("a config.toml date format reaches the view", view.dateFormat, "d MMM")
            check.equal("and the default branding path is home-expanded", view.settings.brandingPath, "/home/arzaroth/.config/omarchy/branding/about.txt")
            view.settings = Model.resolveSettings({}, { user: "arzaroth", home: "/home/arzaroth", clockFormat: "ddd d MMM h:mm:ss AP", fullName: "Marc-Etienne Barrut" })
        } },
        { run: function () {
            check.equal("the full name reaches the view", view.displayName, "Marc-Etienne Barrut")
            check.equal("the bar clock's time, without seconds", view.timeFormat, "h:mm AP")
            check.equal("the bar clock's date", view.dateFormat, "ddd d MMM")
        } }
    ])
}
