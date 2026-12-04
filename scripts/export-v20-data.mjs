import fs from "node:fs";
import path from "node:path";
import { initializeApp } from "firebase/app";
import { collection, getDocs, getFirestore } from "firebase/firestore";

const DEFAULT_OUT_PATH = path.resolve(process.cwd(), "v20-backup.json");

function extractFirebaseConfigFromHtml(htmlPath) {
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(/const\s+firebaseConfig\s*=\s*\{([\s\S]*?)\};/);
  if (!match) {
    throw new Error(`Could not find firebaseConfig block in ${htmlPath}`);
  }
  const block = match[1];
  const pick = (key) => {
    const m = block.match(new RegExp(`${key}\\s*:\\s*["']([^"']+)["']`));
    return m ? m[1] : undefined;
  };
  const config = {
    apiKey: pick("apiKey"),
    authDomain: pick("authDomain"),
    projectId: pick("projectId"),
    storageBucket: pick("storageBucket"),
    messagingSenderId: pick("messagingSenderId"),
    appId: pick("appId"),
  };
  if (!config.apiKey || !config.projectId || !config.appId) {
    throw new Error("Incomplete firebaseConfig extracted from HTML file.");
  }
  return config;
}

function serializeDoc(docSnap) {
  const data = docSnap.data();
  let timestampMs;
  if (data.timestamp && typeof data.timestamp.toMillis === "function") {
    timestampMs = data.timestamp.toMillis();
  } else if (typeof data.timestamp === "number") {
    timestampMs = data.timestamp;
  }
  const cleaned = { ...data };
  delete cleaned.timestamp;
  return {
    id: docSnap.id,
    ...cleaned,
    ...(timestampMs !== undefined ? { timestampMs } : {}),
  };
}

async function main() {
  const htmlPath = process.argv[2] || process.env.V20_HTML_PATH;
  const outPath = process.argv[3] || DEFAULT_OUT_PATH;

  if (!htmlPath) {
    throw new Error(
      "Usage: node scripts/export-v20-data.mjs <path-to-v20-index.html> [output.json]"
    );
  }

  if (!fs.existsSync(htmlPath)) {
    throw new Error(`V20 HTML file not found: ${htmlPath}`);
  }

  const config = extractFirebaseConfigFromHtml(htmlPath);
  console.log(`Reading V20 Firestore from project: ${config.projectId} (read-only)...`);

  const app = initializeApp(config, "v20-readonly-export");
  const db = getFirestore(app);

  const [tenantsSnap, invoicesSnap] = await Promise.all([
    getDocs(collection(db, "tenants")),
    getDocs(collection(db, "invoices")),
  ]);

  const tenants = tenantsSnap.docs.map(serializeDoc);
  const invoices = invoicesSnap.docs.map(serializeDoc);

  const payload = {
    sourceProjectId: config.projectId,
    exportedAt: new Date().toISOString(),
    tenants,
    invoices,
  };

  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf8");
  console.log(
    `Exported ${tenants.length} tenants and ${invoices.length} invoices to ${path.basename(outPath)}`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Export failed:", err.message || err);
  process.exit(1);
});
