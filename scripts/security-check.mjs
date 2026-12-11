// Contrôles de sécurité en boîte noire, sans dépendance. Lecture seule.
// Usage : node scripts/security-check.mjs https://mon-site.example
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
let failed = 0;
const check = (label, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "OK   " : "ÉCHEC"} ${label}${ok || !detail ? "" : ` (${detail})`}`);
};
const get = (path, init) => fetch(base + path, { redirect: "manual", ...init });

const home = await get("/");
const csp = home.headers.get("content-security-policy") ?? "";
check("page d'accueil servie", home.status === 200, home.status);
check("CSP avec nonce, sans unsafe-inline ni unsafe-eval", /'nonce-/.test(csp) && !/unsafe-(inline|eval)/.test(csp), "serveur de développement ?");
check("CSP : frame-ancestors, object-src et base-uri fermés", ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'"].every((d) => csp.includes(d)));
for (const header of ["strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]) {
  check(`en-tête ${header}`, home.headers.has(header));
}
check("pas d'en-tête x-powered-by", !home.headers.has("x-powered-by"));

const team = await (await get("/equipe?vue=commandes")).text();
check("espace équipe : aucune donnée sans session", !/Plat secret|À préparer|numero_paiement/.test(team));
check("photo de compte refusée sans session", (await get("/compte/photo")).status === 404);
check("reçu d'une commande inconnue : 404", (await get("/recu/00000000-0000-0000-0000-000000000000")).status === 404);
check("injection dans l'identifiant de facture : 404", (await get("/facture/1'%20or%20'1'='1")).status === 404);
check("injection dans l'identifiant de photo : 404", (await get("/plats/1%20or%201=1/photo")).status === 404);
const injected = await get("/equipe?semaine=1;drop%20table%20orders&vue=<script>alert(1)</script>");
check("paramètres hostiles : ni erreur serveur ni réflexion", injected.status < 500 && !(await injected.text()).includes("<script>alert(1)"));

const webhook = await get("/api/feexpay/webhook", { method: "POST", body: JSON.stringify({ reference: "x", status: "SUCCESSFUL" }) });
check("webhook de paiement sans signature : 401", webhook.status === 401, webhook.status);

for (const path of ["/.env", "/.env.local", "/.git/config", "/db/schema.sql", "/package.json"]) {
  check(`fichier non exposé ${path}`, (await get(path)).status === 404);
}
const robots = await (await get("/robots.txt")).text();
check("reçus et factures exclus des moteurs", robots.includes("Disallow: /recu/") && robots.includes("Disallow: /facture/"));

console.log(failed ? `\n${failed} contrôle(s) en échec.` : "\nTous les contrôles passent.");
process.exit(failed ? 1 : 0);
