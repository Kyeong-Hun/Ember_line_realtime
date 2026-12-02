import {readFile} from "node:fs/promises";

const read = name => readFile(new URL("../" + name, import.meta.url), "utf8");

function section(source,first,last) {
  const begin=source.indexOf(first),end=source.indexOf(last,begin);
  if (begin<0 || end<0) throw new Error("Shared simulation boundary missing: "+first);
  return source.slice(begin,end);
}
export async function sharedSimulation() {
  const [arena,nav,equipment,game,simulation,commands]=await Promise.all(
    ["dist/basin.js","dist/navigation.js","dist/equipment.js","dist/game.js",
     "worker/duel.js","worker/commands.js"].map(read));
  return [arena,nav,equipment,section(game,"const TAU=","const input="),
    section(game,"const clamp =","function loadBattleArena("),
    section(game,"function spawnWave(","function path("),simulation,commands].join("\n");
}
