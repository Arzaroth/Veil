import QtQuick
import "../../omarchy/arzaroth.veil" as Veil
import "../../omarchy/arzaroth.veil/Model.mjs" as Model

// The presentation watch with fake lock windows and a fake clock. A stalled
// window swaps two more frames and then none, as Qt does after a failed swap.
Item {
    id: root
    width: 320
    height: 200

    property double now: 1000000
    property var events: []

    Check { id: check; name: "presentation" }

    component LockWindow: QtObject {
        property bool stalled: false
        property int grace: 2
        property int requests: 0
        signal frameSwapped()
        function update() {
            requests += 1
            if (stalled && --grace < 0) return
            frameSwapped()
        }
        function stall() { stalled = true; grace = 2 }
        function revive() { stalled = false }
    }

    LockWindow { id: left }
    LockWindow { id: right }
    LockWindow { id: replugged }

    Veil.PresentationWatch {
        id: monitor
        clock: function() { return root.now }
        screens: ["DP-1", "DP-2"]
        onReported: function(event) { root.events = root.events.concat([event]) }
    }

    Veil.FrameProbe { name: "DP-1"; watch: monitor; lockWindow: left }

    Component {
        id: secondSurface
        Veil.FrameProbe { name: "DP-2"; watch: monitor }
    }

    Veil.PresentationWatch {
        id: realWatch
        screens: ["offscreen"]
    }
    Veil.FrameProbe { id: realProbe; name: "offscreen"; watch: realWatch }

    property var second: null

    function advance(ms) {
        for (let end = now + ms; now < end;) {
            now += Model.PRESENT_TICK_MS
            monitor.step()
        }
    }

    property bool authenticating: false
    property int recoveries: 0
    readonly property bool recoveryDue: Model.recoveryDue(monitor.presentation, authenticating)
    onRecoveryDueChanged: if (recoveryDue) recoveries += 1

    function lock() {
        events = []
        recoveries = 0
        left.revive()
        right.revive()
        monitor.locked = false
        monitor.blanked = false
        monitor.locked = true
    }

    function phase(what, expected) { check.equal(what, monitor.presentation.phase, expected) }

    Component.onCompleted: {
        second = secondSurface.createObject(root, { lockWindow: right })
        check.run([
            { run: () => {
                check.equal("idle before the lock", monitor.presentation.phase, "idle")
                monitor.step()
                check.equal("no frames are requested before the lock", left.requests, 0)
                lock()
                phase("a lock starts a check", "checking")
                advance(600)
                phase("frames alone do not settle it", "checking")
                advance(900)
                phase("a normal lock presents", "presented")
                check.equal("and is reported once", root.events.join("|"), "lock-presented: check=1/4")
                const asked = left.requests
                advance(5000)
                check.equal("a settled check requests no more frames", left.requests, asked)
            } },
            { run: () => {
                monitor.blanked = true
                phase("a blank keeps the verdict", "presented")
                monitor.blanked = false
                phase("a wake checks again", "checking")
                advance(1500)
                phase("and presents", "presented")
                check.equal("without another report", root.events.length, 1)
            } },
            { run: () => {
                lock()
                right.stall()
                advance(3150)
                phase("one stalled surface misses the check", "retrying")
                check.equal("and is the only one named", monitor.presentation.missing.join(), "DP-2")
                const asked = right.requests
                advance(300)
                check.equal("no frames are requested between checks", right.requests, asked)
                right.revive()
                advance(3000)
                phase("a surface that draws again recovers on the retry", "presented")
                check.equal("on the second check", monitor.presentation.attempt, 2)
                check.ok("and clears the suspicion", !monitor.presentation.suspect)
            } },
            { run: () => {
                lock()
                left.stall()
                right.stall()
                advance(20000)
                check.equal("no new shell is due while checks remain", root.recoveries, 0)
                root.authenticating = true
                advance(10000)
                phase("every surface stalled exhausts the retries", "failed")
                check.equal("a password being checked holds the new shell back", root.recoveries, 0)
                root.authenticating = false
                check.equal("and then it is due once", root.recoveries, 1)
                check.equal("with all of them named", monitor.presentation.missing.join(), "DP-1,DP-2")
                check.equal("one report per check", root.events.length, 4)
                const asked = left.requests
                advance(60000)
                check.equal("and nothing is requested after that", left.requests, asked)
                check.equal("and no second shell is asked for", root.recoveries, 1)
                left.revive()
                left.update()
                phase("a frame from a surface given up on reopens the check", "checking")
            } },
            { run: () => {
                lock()
                right.stall()
                advance(3150)
                second.destroy()
                monitor.screens = ["DP-1"]
                phase("an unplugged monitor restarts the check", "checking")
                advance(1500)
                phase("the remaining screen presents", "presented")
                monitor.screens = ["DP-1", "DP-2"]
                advance(1500)
                phase("a screen without a surface yet does not", "checking")
                second = secondSurface.createObject(root, { lockWindow: replugged })
                advance(1500)
                phase("its new surface does", "presented")
            } },
            { run: () => {
                check.equal("a destroyed surface leaves the watch", monitor.probes.length, 2)
                lock()
                left.stall()
                advance(3150)
                monitor.blanked = true
                phase("a blank stops a retry", "idle")
                const asked = left.requests
                advance(20000)
                check.equal("nothing is requested while blanked", left.requests, asked)
                check.equal("nor reported", root.events.length, 1)
                monitor.blanked = false
                check.equal("a wake goes on to the next check", monitor.presentation.attempt, 2)
                monitor.locked = false
                phase("an unlock ends the check", "idle")
                check.ok("the failure is remembered for the next lock", monitor.presentation.suspect)
            } },
            { run: () => { realWatch.locked = true } },
            { after: 2500, run: () => {
                check.ok("a real window's frames are counted", realProbe.frames > 0)
                check.equal("and it presents", realWatch.presentation.phase, "presented")
            } },
        ])
    }
}
