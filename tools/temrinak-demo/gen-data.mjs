// Builds overlay/demo/data.json: the catalogue the phone demo runs on.
//   node tools/temrinak-demo/gen-data.mjs [path to temrinak-backend-hono]
// Only public catalogue content goes in (exercises, foods, recipes, supplements,
// badges). No users, and no usage numbers.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = process.argv[2] ?? path.resolve(here, "../../../temrinak-backend-hono");
const seed = (name) =>
  JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(backend, "seeds/data", `${name}.json.gz`))));
const camel = (row) =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase()), v]),
  );
const drop = (row, keys) => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));

const PRIVATE = ["usageCount", "createdBy", "createdAt", "updatedAt", "adminEditedAt", "submissionNote", "imagePrompt", "reviewedAt", "sourceUrl"];

const input = encodeURIComponent(JSON.stringify({ json: { limit: 2000, offset: 0, lite: true } }));
const res = await fetch(`https://api.temrinak.app/api/trpc/workouts.exercises.getAll?input=${input}`);
if (!res.ok) throw new Error(`Catalogue request failed: ${res.status}`);
const live = (await res.json()).result.data.json;
const text = new Map(seed("exercises").map((e) => [e.name, camel(e)]));

const WITH_PHOTO = [
  "Wide-Grip Lat Pulldown", "Leg Extensions", "Plank", "Dumbbell Shoulder Press", "Seated Leg Curl",
  "Romanian Deadlift", "Hammer Curls", "Pushups", "Triceps Pushdown - Rope Attachment", "Incline Dumbbell Press",
  "Dumbbell Bench Press", "Crunches", "One-Arm Dumbbell Row", "Goblet Squat", "Dumbbell Flyes",
  "Standing Calf Raises", "Cable Crossover", "Pullups", "Face Pull", "Hanging Leg Raise", "Dumbbell Lunges",
  "Light Dumbbell Warm-Up — Lower Body", "Hamstring Stretch", "Lying Leg Curls", "Russian Twist",
];
const exercises = live
  .filter((e) => (e.videoUrl && e.imageUrlMale) || WITH_PHOTO.includes(e.name))
  .map((e) => {
    const t = text.get(e.name) ?? {};
    const full = { ...e };
    for (const k of ["instructions", "description", "tips", "safetyNotes", "commonMistakes"])
      for (const l of ["", "Ar"]) full[k + l] = e[k + l] ?? t[k + l] ?? null;
    // Kurdish falls back to Arabic/English in the app; leaving it out keeps this small.
    return Object.fromEntries(
      Object.entries(full).filter(([k]) => !PRIVATE.includes(k) && !(k.endsWith("Ku") && k !== "nameKu")),
    );
  });

const foods = seed("foods")
  .filter((f) => f.is_verified && !f.created_by)
  .map((f) => drop(camel(f), [...PRIVATE, "composition", "ingredients", "ingredientsAr", "ingredientsKu", "aliasesKu", "allergens", "dietFlags", "barcode"]));
const recipes = seed("recipes").map((r) => drop(camel(r), PRIVATE));
const supplements = seed("supplements").map((s) => drop(camel(s), PRIVATE));
const achievements = seed("achievements").map((a) => drop(camel(a), PRIVATE));

const out = path.join(here, "overlay/demo/data.json");
fs.writeFileSync(out, JSON.stringify({ exercises, foods, recipes, supplements, achievements }));
console.log(
  `${exercises.length} exercises, ${foods.length} foods, ${recipes.length} recipes, ${supplements.length} supplements → ${Math.round(fs.statSync(out).size / 1024)} KB`,
);
