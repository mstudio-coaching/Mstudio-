// M Studio · fonction « push » : envoie les notifications sur le téléphone des élèves.
// À coller dans Supabase › Edge Functions › nouvelle fonction nommée « push ».
// Secrets à créer (Edge Functions › Secrets) : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET.
// Réglage : désactiver « Verify JWT » (la fonction vérifie elle-même qui l'appelle, et l'agenda iPhone ne peut pas envoyer de jeton).

const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
function firstKey(name: string): string {
  try { const o = JSON.parse(Deno.env.get(name) ?? "{}"); return String(o.default ?? Object.values(o)[0] ?? ""); } catch { return ""; }
}
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || firstKey("SUPABASE_SECRET_KEYS");
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || firstKey("SUPABASE_PUBLISHABLE_KEYS");
const VPUB = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VPRIV = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const SUBJ = Deno.env.get("VAPID_SUBJECT") ?? "mailto:contact@mstudio.fr";
const CRON = Deno.env.get("CRON_SECRET") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ---------- outils base64url ----------
export function b64uDec(s: string): Uint8Array {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function b64uEnc(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function cat(...a: Uint8Array[]): Uint8Array {
  const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n);
  let p = 0;
  for (const x of a) { o.set(x, p); p += x.length; }
  return o;
}
const te = new TextEncoder();

// ---------- HKDF (RFC 5869) avec HMAC-SHA256 ----------
async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const prk = await hmac(salt, ikm);
  return (await hmac(prk, cat(info, new Uint8Array([1])))).slice(0, len);
}

// ---------- clés EC P-256 ----------
function jwkFromRaw(pub: Uint8Array, d?: Uint8Array): JsonWebKey {
  const j: JsonWebKey = { kty: "EC", crv: "P-256", x: b64uEnc(pub.slice(1, 33)), y: b64uEnc(pub.slice(33, 65)), ext: true };
  if (d) j.d = b64uEnc(d);
  return j;
}

// ---------- chiffrement aes128gcm (RFC 8291) ----------
export async function encryptPayload(
  p256dh: string, auth: string, payload: Uint8Array,
  test?: { asPriv: string; asPub: string; salt: string },
): Promise<Uint8Array> {
  const uaPub = b64uDec(p256dh), authSecret = b64uDec(auth);
  let asPriv: CryptoKey, asPubRaw: Uint8Array;
  if (test) {
    asPubRaw = b64uDec(test.asPub);
    asPriv = await crypto.subtle.importKey("jwk", jwkFromRaw(asPubRaw, b64uDec(test.asPriv)), { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  } else {
    const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
    asPriv = kp.privateKey;
    asPubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  }
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asPriv, 256));
  const ikm = await hkdf(authSecret, shared, cat(te.encode("WebPush: info\0"), uaPub, asPubRaw), 32);
  const salt = test ? b64uDec(test.salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPubRaw.length]), asPubRaw, ct);
}

// ---------- jeton VAPID (RFC 8292) ----------
let vapidKey: CryptoKey | null = null;
export async function vapidJwt(aud: string, pub = VPUB, priv = VPRIV, subj = SUBJ): Promise<string> {
  if (!vapidKey || pub !== VPUB) {
    vapidKey = await crypto.subtle.importKey("jwk", jwkFromRaw(b64uDec(pub), b64uDec(priv)), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  }
  const h = b64uEnc(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const p = b64uEnc(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subj })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapidKey, te.encode(h + "." + p)));
  return h + "." + p + "." + b64uEnc(sig);
}

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; prefs?: Record<string, unknown> };

async function sendOne(s: Sub, msg: Record<string, unknown>): Promise<number> {
  const body = await encryptPayload(s.p256dh, s.auth, te.encode(JSON.stringify(msg)));
  const aud = new URL(s.endpoint).origin;
  const r = await fetch(s.endpoint, {
    method: "POST",
    headers: {
      "TTL": "86400",
      "Urgency": "normal",
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      "Authorization": "vapid t=" + (await vapidJwt(aud)) + ", k=" + VPUB,
    },
    body,
  });
  if (r.status === 404 || r.status === 410) await rest("push_subs?id=eq." + s.id, { method: "DELETE" });
  return r.status;
}

// ---------- accès base (clé de service, côté serveur uniquement) ----------
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(SB_URL + "/rest/v1/" + path, {
    ...init,
    headers: { apikey: SRK, ...(SRK.startsWith("eyJ") ? { Authorization: "Bearer " + SRK } : {}), "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (init.method === "DELETE") return null;
  return r.ok ? r.json() : [];
}
async function subsOf(ids: string[]): Promise<Sub[]> {
  if (!ids.length) return [];
  return await rest("push_subs?select=*&user_id=in.(" + ids.join(",") + ")") as Sub[];
}
async function pushTo(ids: string[], msg: Record<string, unknown>, filter?: (s: Sub) => boolean) {
  let subs = await subsOf(ids);
  if (filter) subs = subs.filter(filter);
  const res = await Promise.allSettled(subs.map((s) => sendOne(s, msg)));
  return res.filter((x) => x.status === "fulfilled" && (x.value as number) < 300).length;
}

// ---------- rappels quotidiens ----------
async function daily() {
  const since = new Date(Date.now() - 40 * 864e5).toISOString();
  const clients = await rest("profiles?select=id,nom&role=eq.client") as { id: string; nom: string }[];
  const progs = await rest("programmes?select=client_id,debut,actif&actif=eq.true") as { client_id: string; debut: string }[];
  const done = await rest("seances_faites?select=client_id,done_at&done_at=gte." + since + "&order=done_at.desc") as { client_id: string; done_at: string }[];
  const last: Record<string, number> = {};
  for (const d of done) if (!last[d.client_id]) last[d.client_id] = new Date(d.done_at).getTime();
  // jours d'entraînement choisis par l'élève (ligne spéciale 2000-01-01 de « habitudes », data.jours : 0 = lundi … 6 = dimanche)
  const plans = await rest("habitudes?select=client_id,data&date=eq.2000-01-01") as { client_id: string; data: { jours?: number[] } }[];
  const paris = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date());
  const pv = (t: string) => paris.find((x) => x.type === t)?.value ?? "";
  const todayParis = pv("year") + "-" + pv("month") + "-" + pv("day");
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(pv("weekday"));
  let n = 0;
  for (const c of clients) {
    const p = progs.find((x) => x.client_id === c.id);
    if (!p) continue;
    const ref = last[c.id] ?? (p.debut ? new Date(p.debut).getTime() : 0);
    if (!ref) continue;
    const days = Math.floor((Date.now() - ref) / 864e5);
    const prenom = (c.nom || "").split(" ")[0];
    let msg: Record<string, unknown> | null = null;
    if (days === 2) msg = { title: "Ta séance t'attend", body: (prenom ? prenom + ", ta" : "Ta") + " prochaine séance est prête. On s'y met aujourd'hui ?", url: "./?go=seances", tag: "rappel" };
    else if (days === 5) msg = { title: "On garde le rythme ?", body: "5 jours sans séance : une version express de 20 minutes suffit pour reprendre le fil.", url: "./?go=seances", tag: "rappel" };
    else if (days === 10) msg = { title: "Ta coach pense à toi", body: "Ça fait 10 jours. Dis-moi ce qui bloque, on adapte ton programme ensemble.", url: "./?go=messages", tag: "rappel" };
    const jours = plans.find((x) => x.client_id === c.id)?.data?.jours ?? [];
    const doneToday = last[c.id] ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(last[c.id])) === todayParis : false;
    if (jours.includes(wd) && !doneToday) msg = { title: "C'est jour de séance 💪", body: (prenom ? prenom + ", ta" : "Ta") + " séance du jour t'attend. Lance-la quand tu veux, même en version express.", url: "./?go=seances", tag: "rappel" };
    if (msg) n += await pushTo([c.id], msg, (s) => (s.prefs as { rappels?: boolean } | undefined)?.rappels !== false);
  }
  return n;
}


// ---------- agenda pour le Calendrier de l'iPhone (abonnement webcal) ----------
type Item = { id: string; data: Record<string, unknown> };
function icsEsc(s: unknown) { return String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
function fold(l: string) { const out: string[] = []; let cur = ""; for (const ch of l) { if (new TextEncoder().encode(cur + ch).length > 74) { out.push(cur); cur = " " + ch; } else cur += ch; } out.push(cur); return out.join("\r\n"); }
function addMin(date: string, hm: string, min: number) {
  const [y, mo, d] = date.split("-").map(Number), [h, mi] = hm.split(":").map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d, h, mi + min));
  const p = (n: number) => String(n).padStart(2, "0");
  return t.getUTCFullYear() + p(t.getUTCMonth() + 1) + p(t.getUTCDate()) + "T" + p(t.getUTCHours()) + p(t.getUTCMinutes()) + "00";
}
function nextDay(date: string) { const [y, m, d] = date.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + 1)); return t.toISOString().slice(0, 10).replace(/-/g, ""); }
const ICO: Record<string, string> = { presentiel: "🏋️", distanciel: "💻", stage: "🎓", prog: "📝", rendu: "📚" };
const LAB: Record<string, string> = { presentiel: "Coaching", distanciel: "Coaching à distance", stage: "Stage", prog: "Programme à rendre", rendu: "Rendu formation" };
export function buildIcs(evts: Item[], contacts: Item[], calName: string, now = new Date()) {
  const name = (id: unknown) => String((contacts.find((c) => c.id === id)?.data?.nom) ?? "");
  const stamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const min = new Date(now.getTime() - 90 * 864e5).toISOString().slice(0, 10), max = new Date(now.getTime() + 400 * 864e5).toISOString().slice(0, 10);
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//M Studio//Agenda//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + icsEsc(calName), "X-WR-TIMEZONE:Europe/Paris", "REFRESH-INTERVAL;VALUE=DURATION:PT30M", "X-PUBLISHED-TTL:PT30M",
    "BEGIN:VTIMEZONE", "TZID:Europe/Paris", "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0200", "TZNAME:CEST", "DTSTART:19700329T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT", "BEGIN:STANDARD", "TZOFFSETFROM:+0200", "TZOFFSETTO:+0100", "TZNAME:CET", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD", "END:VTIMEZONE"];
  for (const e of evts) {
    const d = e.data || {}, date = String(d.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < min || date > max) continue;
    const type = String(d.type || ""), who = d.cid ? name(d.cid) : "";
    let title = String(d.titre || "") || (who ? LAB[type] + " · " + who : LAB[type] || "Rendez-vous");
    if (type === "stage" && d.duree && !d.heure) title += " · " + d.duree + " h";
    const desc = [who && !String(d.titre || "").includes(who) ? "Élève : " + who : "", d.notes ? String(d.notes) : "", d.fait ? "✓ Fait" : ""].filter(Boolean).join("\n");
    L.push("BEGIN:VEVENT", "UID:" + e.id + "@mstudio", "DTSTAMP:" + stamp);
    const hm = String(d.heure || "");
    if (/^\d{1,2}:\d{2}$/.test(hm) && type !== "prog" && type !== "rendu") {
      const dur = Math.round((Number(d.duree) || 1) * 60);
      L.push("DTSTART;TZID=Europe/Paris:" + addMin(date, hm, 0), "DTEND;TZID=Europe/Paris:" + addMin(date, hm, dur));
    } else L.push("DTSTART;VALUE=DATE:" + date.replace(/-/g, ""), "DTEND;VALUE=DATE:" + nextDay(date));
    L.push(fold("SUMMARY:" + icsEsc((ICO[type] ? ICO[type] + " " : "") + title + (d.annul ? " (annulé)" : ""))));
    if (desc) L.push(fold("DESCRIPTION:" + icsEsc(desc)));
    if (d.lieu) L.push(fold("LOCATION:" + icsEsc(d.lieu)));
    if (d.annul) L.push("STATUS:CANCELLED");
    L.push("END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.join("\r\n") + "\r\n";
}
async function calendar(token: string) {
  const sets = await rest("coach_items?select=data&kind=eq.settings") as Item[];
  if (!token || token.length < 16 || !sets.some((s) => s.data && s.data.calToken === token)) return new Response("Lien d'agenda invalide", { status: 403 });
  const evts = await rest("coach_items?select=id,data&kind=eq.evt") as Item[];
  const cts = await rest("coach_items?select=id,data&kind=eq.contact") as Item[];
  const br = (await rest("coach_items?select=data&kind=eq.brand") as Item[])[0];
  return new Response(buildIcs(evts, cts, String(br?.data?.nom || "M Studio")), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-cache" } });
}

// ---------- point d'entrée ----------
if (typeof Deno !== "undefined" && (Deno as unknown as { serve?: unknown }).serve) Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method === "GET") {
    const cal = new URL(req.url).searchParams.get("cal");
    if (cal) { try { return await calendar(cal); } catch (e) { return new Response("Erreur : " + e, { status: 500 }); } }
    return new Response("M Studio push OK");
  }
  const json = (o: unknown, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });
  try {
    if (!VPUB || !VPRIV) return json({ error: "Clés VAPID manquantes dans les secrets" }, 500);
    const body = await req.json().catch(() => ({}));
    if (body.cron) {
      if (!CRON || req.headers.get("x-cron") !== CRON) return json({ error: "interdit" }, 403);
      return json({ sent: await daily() });
    }
    // appel depuis l'appli : on vérifie qui envoie
    const ures = await fetch(SB_URL + "/auth/v1/user", { headers: { apikey: ANON, Authorization: req.headers.get("Authorization") ?? "" } });
    if (!ures.ok) return json({ error: "non connecté" }, 401);
    const me = await ures.json();
    const prof = (await rest("profiles?select=id,role,nom&id=eq." + me.id))[0] as { id: string; role: string; nom: string } | undefined;
    if (!prof) return json({ error: "profil introuvable" }, 403);
    const msg = {
      title: String(body.title || "M Studio").slice(0, 80),
      body: String(body.body || "").slice(0, 180),
      url: String(body.url || "./"),
      tag: body.tag ? String(body.tag).slice(0, 40) : undefined,
    };
    let ids: string[] = [];
    if (body.to === "me") {
      ids = [prof.id];
    } else if (body.to === "coach") {
      ids = ((await rest("profiles?select=id&role=eq.coach")) as { id: string }[]).map((x) => x.id);
    } else if (prof.role === "coach") {
      ids = (Array.isArray(body.to) ? body.to : [body.to]).filter((x: unknown) => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x as string));
    } else return json({ error: "un élève ne peut écrire qu'à sa coach" }, 403);
    return json({ sent: await pushTo(ids, msg) });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
