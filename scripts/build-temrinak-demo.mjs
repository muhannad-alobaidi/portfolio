// Rebuilds public/temrinak: the real Temrinak app, exported for the web and
// answered by an in-memory backend, for the 3D phone.
//
//   npm run build:temrinak            (after the app changes)
//   npm run build:temrinak -- /path/to/temrinak-mobile-hono
//
// The app repo is only read. A temporary copy is made without its secrets and
// Firebase files; every route not listed in KEEP is deleted before bundling, so
// admin, coach, store, payment and sign-in screens never reach the output.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = path.resolve(process.argv[2] ?? path.join(root, "../temrinak-mobile-hono"));
const overlay = path.join(root, "tools/temrinak-demo/overlay");
const out = path.join(root, "public/temrinak");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "temrinak-demo-"));

const COPY = ["app", "assets", "components", "constants", "hooks", "lib", "state", "theme", "types", "utils", "package.json", "tsconfig.json"];
const KEEP = [
  "_layout.tsx", "+not-found.tsx",
  "(tabs)/_layout.tsx", "(tabs)/index.tsx", "(tabs)/create.tsx", "(tabs)/social.tsx",
  "(tabs)/diet/", "(tabs)/workout/", "(tabs)/profile/",
  "today.tsx", "meal/", "metrics.tsx", "recovery.tsx", "supplements.tsx", "my-diet.tsx", "nutrition-goals.tsx",
  "create-workout.tsx", "program-details/", "workout-details/", "workout-session/", "exercise/", "exercise-library.tsx", "my-training/", "recipes/", "notes/",
];
const FORBIDDEN = [/AIza[0-9A-Za-z_-]{30}/, /firebaseapp\.com/, /BEGIN [A-Z ]*PRIVATE KEY/, /apps\.googleusercontent\.com/, /ingest\.[a-z.]*sentry\.io/, /sk-ant-/, /onrender\.com/];

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

try {
  for (const name of COPY) fs.cpSync(path.join(app, name), path.join(work, name), { recursive: true });
  // Cloned rather than linked: Metro does not follow links out of the project.
  if (process.platform === "darwin") execFileSync("cp", ["-cR", path.join(app, "node_modules"), path.join(work, "node_modules")]);
  else fs.cpSync(path.join(app, "node_modules"), path.join(work, "node_modules"), { recursive: true });

  const routes = path.join(work, "app");
  for (const file of walk(routes)) {
    const rel = path.relative(routes, file).split(path.sep).join("/");
    if (!KEEP.some((k) => (k.endsWith("/") ? rel.startsWith(k) : rel === k))) fs.rmSync(file);
  }
  // Three style values mean something else on the web than on a phone.
  for (const dir of ["app", "components"])
    for (const file of walk(path.join(work, dir)).filter((f) => f.endsWith(".tsx"))) {
      const text = fs.readFileSync(file, "utf8");
      const fixed = text
        .replace(/\bflex: 0(?=[,\s}])/g, "flexGrow: 0, flexShrink: 0, flexBasis: 'auto'")
        .replace(/\b(aspectRatio|height): undefined\b/g, "$1: 'auto'");
      if (fixed !== text) fs.writeFileSync(file, fixed);
    }
  fs.cpSync(overlay, work, { recursive: true });

  const pkg = JSON.parse(fs.readFileSync(path.join(work, "package.json"), "utf8"));
  fs.writeFileSync(path.join(work, "package.json"), JSON.stringify({ ...pkg, main: "./demo/entry.js" }, null, 2));
  fs.writeFileSync(path.join(work, "app.json"), JSON.stringify({
    expo: {
      name: "Temrinak", slug: "temrinak-demo", version: JSON.parse(fs.readFileSync(path.join(app, "app.json"), "utf8")).expo.version,
      scheme: "temrinak-demo", web: { output: "single", bundler: "metro" }, plugins: ["expo-router"], experiments: { baseUrl: "/temrinak" },
    },
  }));

  // A clean environment: nothing from this shell or an .env file is baked in.
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, NODE_ENV: "production", CI: "1", EXPO_NO_TELEMETRY: "1", EXPO_NO_DOTENV: "1", EXPO_OFFLINE: "1" };
  execFileSync("npx", ["expo", "export", "--platform", "web", "--output-dir", "dist", "--clear"], { cwd: work, env, stdio: "inherit" });

  const dist = path.join(work, "dist");
  for (const file of walk(dist)) {
    if (!/\.(js|html|json|css)$/.test(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    const hit = FORBIDDEN.find((p) => p.test(text));
    if (hit) throw new Error(`Refusing to publish ${path.relative(dist, file)}: it contains ${hit}`);
  }
  const html = path.join(dist, "index.html");
  fs.writeFileSync(html, fs.readFileSync(html, "utf8").replace("<head>", '<head><meta name="robots" content="noindex">'));
  fs.rmSync(path.join(dist, "metadata.json"), { force: true });
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(dist, out, { recursive: true });
  console.log(`public/temrinak: ${Math.round(walk(out).reduce((n, f) => n + fs.statSync(f).size, 0) / 1024)} KB in ${walk(out).length} files`);
} finally {
  if (!process.env.KEEP_WORK) fs.rmSync(work, { recursive: true, force: true });
  else console.log("kept", work);
}
