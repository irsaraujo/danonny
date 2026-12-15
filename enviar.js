const admin = require("firebase-admin");
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY)) });
const db = admin.firestore();
const brl = n => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function esperar() {
  if (process.env.GITHUB_EVENT_NAME === "workflow_dispatch") return;
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(new Date());
  const [h, m, s] = p.split(":").map(Number);
  const falta = 8 * 3600 - (h * 3600 + m * 60 + s);
  if (falta > 0 && falta < 3 * 3600) {
    console.log("Esperando " + Math.round(falta / 60) + " min ate as 8h");
    await new Promise(r => setTimeout(r, falta * 1000));
  }
}

(async () => {
  await esperar();
  const iso = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const ym = iso.slice(0, 7), dia = Number(iso.slice(8));
  const last = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0).getDate();
  const due = [], seen = new Set();

  (await db.collection("tx").where("d", "==", iso).get()).forEach(d => {
    const x = d.data(); seen.add(d.id);
    if (x.t === "out" && !x.paid) due.push({ n: x.n, v: x.v });
  });

  const gone = new Set((await db.collection("gone").get()).docs.map(d => d.id));
  (await db.collection("fx").get()).forEach(d => {
    const f = d.data(), id = "fx" + f.id + "_" + ym;
    if (ym < f.from || seen.has(id) || gone.has(id)) return;
    if (Math.min(f.day, last) === dia) due.push({ n: f.n, v: f.v });
  });

  if (!due.length) { console.log("Nada vence hoje (" + iso + ")"); return; }

  const title = due.length === 1 ? "1 conta vence hoje" : due.length + " contas vencem hoje";
  const body = due.slice(0, 3).map(i => i.n + " " + brl(i.v)).join(", ") +
    (due.length > 3 ? " e mais " + (due.length - 3) : "");

  const docs = (await db.collection("tokens").get()).docs.filter(d => d.data().t);
  if (!docs.length) { console.log("Nenhum aparelho com notificação ativada"); return; }

  const r = await admin.messaging().sendEachForMulticast({
    tokens: docs.map(d => d.data().t),
    data: { title, body },
    webpush: { headers: { Urgency: "high", TTL: "43200" } }
  });
  r.responses.forEach(x => { if (!x.success) console.log("Falha:", x.error.code, x.error.message); });
  await Promise.all(r.responses.map((x, i) =>
    (!x.success && /registration-token-not-registered/.test(x.error.code)) ? docs[i].ref.delete() : null));
  console.log(r.successCount + " enviadas, " + r.failureCount + " falharam. " + title + ": " + body);
})().catch(e => { console.error(e); process.exit(1); });
