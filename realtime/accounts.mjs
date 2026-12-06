import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const webConfig = {
  apiKey: "AIzaSyAlIxmUo9u2ml5Tw1mTmuSNWC-e5Jf3S0c",
  authDomain: "ember-a45ae.firebaseapp.com",
  projectId: "ember-a45ae",
  appId: "1:1085686602618:web:cd2d1c01f49f35673114c3"
};
const render = process.env.RENDER === "true";
const configuredPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
const renderPaths = [
  "/etc/secrets/firebase-service-account.json",
  fileURLToPath(new URL("../firebase-service-account.json",import.meta.url))
];
const credentials = [configuredPath,...(render?renderPaths:[])].find(path=>path && existsSync(path));
const emulator = !render && Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST);

let auth, db;
export let accountStatus = (render || configuredPath) && !credentials ? "missing-secret-file" : "disabled";

if (credentials || emulator) {
  try {
    if (render && (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST)) {
      throw new Error("Production requires Firebase services");
    }
    if (credentials) process.env.GOOGLE_APPLICATION_CREDENTIALS = credentials;
    const app = initializeApp({ projectId:webConfig.projectId, credential:applicationDefault() });
    auth = getAuth(app);
    db = getFirestore(app);
    accountStatus = "checking";
  } catch (error) {
    accountStatus = "unavailable";
    console.error("Firebase account initialization failed:",error.code ?? error.name);
  }
}
export const accountsEnabled = Boolean(auth && db);
export const accountConfig = accountsEnabled ? webConfig : null;

export const normalizeNickname = value => {
  const name = typeof value === "string" ? value.normalize("NFKC").trim() : "";
  return /^[\p{L}\p{N}_]{2,16}$/u.test(name) ? name : null;
};

export async function signedInUid(req) {
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1];
  if (!auth || !token || token.length > 4096) return null;
  try {
    const user = await auth.verifyIdToken(token);
    return user.firebase?.sign_in_provider === "google.com" ? user.uid : null;
  } catch {
    return null;
  }
}

const emptyTotals = {matches:0,wins:0,mvps:0};
const profileRef = uid => db.collection("profiles").doc(uid);
const publicProfile = data => ({
  nickname:data?.nickname ?? null,
  totals:data?.totals ?? emptyTotals,
  recent:data?.recent ?? []
});

export async function readProfile(uid) {
  const snapshot=await profileRef(uid).get();
  accountStatus="ready";
  return publicProfile(snapshot.data());
}

export async function saveNickname(uid,nickname) {
  await profileRef(uid).set({nickname},{merge:true});
}

export function checkAccounts() {
  if (!db) return;
  db.doc("_system/render").get().then(()=>{
    accountStatus="ready";
    console.log("EMBERLINE Firestore ready");
  }).catch(error=>{
    accountStatus="unavailable";
    console.error("Firestore check failed:",error.code ?? error.name);
  });
}

export async function saveDuel(matchId,results) {
  if (!db || !results.length) return;
  const players=results.map(({uid,...result})=>{
    const ref=profileRef(uid);
    return {ref,entry:ref.collection("matches").doc(matchId),result};
  });

  try {
    await db.runTransaction(async transaction=>{
      const snapshots=await transaction.getAll(...players.flatMap(({ref,entry})=>[ref,entry]));
      for (const [i,{ref,entry,result}] of players.entries()) {
        if (snapshots[i*2+1].exists) continue;
        const {totals,recent}=publicProfile(snapshots[i*2].data());
        transaction.create(entry,result);
        transaction.set(ref,{
          totals:{
            matches:totals.matches+1,
            wins:totals.wins+Number(result.outcome==="win"),
            mvps:totals.mvps+Number(result.mvp)
          },
          recent:[result,...recent].sort((a,b)=>b.finishedAt-a.finishedAt).slice(0,6)
        },{merge:true});
      }
    });
    accountStatus="ready";
  } catch (error) {
    console.error("Firestore match write failed:",error.code ?? error.name);
    throw error;
  }
}
