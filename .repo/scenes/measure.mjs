import {pathToFileURL} from "node:url"
const {parseSnapshots} = await import(pathToFileURL("omarchy/arzaroth.veil/Model.mjs"))
const payload = ["A", "B", "C", "D"].map(id => id + "\t/example/" + id + ".png").join("\n")
for (let i = 0; i < 100000; i++) {
    if (parseSnapshots(payload).D !== "/example/D.png") throw Error("Missing snapshot")
}
