import {sharedSimulation} from "./shared-simulation.mjs";
import {readdir,readFile,mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";

const read=name=>readFile(name,"utf8");
const [shared,server]=await Promise.all([sharedSimulation(),read("worker/http.js")]);
const assets={};
for (const item of await readdir("dist",{withFileTypes:true})) {
  if (item.isFile() && /\.(html|css|js)$/.test(item.name)) assets["/"+item.name]=(await readFile(join("dist",item.name))).toString("base64");
}
for (const item of await readdir("dist/assets")) {
  if (/\.(webp|png|jpg|svg)$/.test(item)) assets["/assets/"+item]=(await readFile(join("dist/assets",item))).toString("base64");
}
await mkdir("dist/server",{recursive:true});
await writeFile("dist/server/index.js",shared+"\nconst ASSETS="+JSON.stringify(assets)+";\n"+server);
