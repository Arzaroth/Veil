from pathlib import Path
from evidence import install_qt, qml_scene, run

NODE = True
SCENES = Path(__file__).with_name("scenes")


def install():
    install_qt()
    run(
        "sudo",
        "apt-get",
        "install",
        "-y",
        "xvfb",
        "xauth",
        "libgl1-mesa-dri",
        "libxcb-cursor0",
    )


def capture(root):
    return qml_scene(root, SCENES / "Scene.qml", gl=True)


def prepare(root):
    return ["node", SCENES / "measure.mjs"]


PATHS = ("omarchy/", "src/", "tests/qml/", "scripts/")
SCENE = "Synthetic lock view with a fixed clock"
WORKLOAD = "Parse 100,000 four-output snapshot lists including Node startup"
