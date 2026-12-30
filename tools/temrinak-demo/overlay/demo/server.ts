// An in-memory stand-in for the Temrinak API. Everything here is invented and
// lives until the page is closed: logging food or finishing a workout really
// changes the numbers, but nothing is ever sent anywhere.
// @ts-nocheck
import raw from './data.json'
import { eventsFromSessions, stateAt } from '@/utils/recovery'

const DAY = 86_400_000
const UID = '11111111-1111-4111-8111-111111111111'
let seq = 1
const uid = () => `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`
const round1 = (n) => Math.round(n * 10) / 10
const sum = (rows, pick) => rows.reduce((n, r) => n + (pick(r) || 0), 0)

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const keyOf = (d) => {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const daysAgo = (n, h = 12, m = 0) => { const x = startOfDay(Date.now()); x.setDate(x.getDate() - n); x.setHours(h, m); return x }
const todayKey = () => keyOf(Date.now())
/** Steady pseudo-random number per day, so charts do not change between visits. */
const wobble = (n, salt = 1) => { const x = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x) }

// ── Catalogue ───────────────────────────────────────────────────────────────
const catalogue = raw.exercises
const byName = new Map(catalogue.map((e) => [e.name, e]))
const byId = new Map(catalogue.map((e) => [e.id, e]))
const foods = raw.foods.map((f) => ({ composition: null, aliases: null, aliasesAr: null, ingredients: null, ingredientsAr: null, ...f, isMine: false }))
const foodBySlug = new Map(foods.map((f) => [f.slug, f]))
const recipes = raw.recipes.map((r) => ({ authorName: null, authorNameAr: null, authorAvatarUrl: null, authorKind: null, authorTitle: null, authorTitleAr: null, ...r, isPremium: false, sourceUrl: null }))
const supplementCatalogue = [...raw.supplements].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))

// ── The invented trainee ────────────────────────────────────────────────────
const user = {
  id: UID, email: 'demo@example.com', role: 'trainee', subscription: 'premium', subscriptionType: 'premium', onboardingCompleted: true,
  createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', fitnessLevel: 'intermediate',
  fitnessGoals: ['muscle_gain'], profile: { firstName: 'Guest', lastName: '' },
  personalInfo: { age: 27, gender: 'male', height: 178, weight: 79.4, targetWeight: 82 },
}

let settings = {
  id: 'demo-settings', userId: UID, language: 'en', theme: 'light', units: 'metric',
  notifications: { workoutReminders: false, progressUpdates: false, socialUpdates: false, marketing: false, messages: false, weeklyReports: false, achievementAlerts: true, waterReminders: false, waterReminderMode: 'few', mealReminders: false, sessionReminders: false, stepGoals: false },
  privacy: { profileVisibility: 'private', shareWorkouts: false, shareProgress: false, allowMessages: false, shareAchievements: false, showOnlineStatus: false },
  fitness: { defaultWorkoutDuration: 60, preferredWorkoutTime: 'evening', restTimeBetweenSets: 90, autoStartRestTimer: true, showExerciseInstructions: true, playWorkoutMusic: false, weeklyWorkoutGoal: 4 },
  health: { waterGoal: 3000, stepGoal: 9000, sleepGoal: 8, calorieGoal: 2650, weightGoal: 82, trackWeight: true, trackSleep: true, trackHeartRate: false, nutritionGoalMode: 'auto', proteinGoal: 165, carbsGoal: 310, fatGoal: 83 },
  updatedAt: new Date(),
}

// ── Programme: push, pull, legs, upper ──────────────────────────────────────
const lift = (name, sets, reps, weight, restTime = 90, extra = {}) => {
  const e = byName.get(name)
  if (!e) throw new Error(`Demo exercise missing: ${name}`)
  return { exerciseId: e.id, exerciseName: e.name, exerciseNameAr: e.nameAr, sets, reps, weight, restTime, category: e.category, primaryMuscles: e.primaryMuscles, imageUrl: e.imageUrlMale, ...extra }
}
const PLAN_ID = 'd3300000-0000-4000-8000-000000000001'
const DAYS = [
  { title: 'Push', titleAr: 'يوم الدفع', focus: 'Chest', exercises: [
    lift('Barbell Bench Press - Medium Grip', 4, 8, 70, 120), lift('Smith Machine Incline Bench Press', 3, 10, 50), lift('Machine Shoulder (Military) Press', 3, 10, 40),
    lift('Side Lateral Raise', 3, 14, 9, 60), lift('Butterfly', 3, 12, 45, 60), lift('Triceps Pushdown', 3, 12, 27.5, 60)] },
  { title: 'Pull', titleAr: 'يوم السحب', focus: 'Back', exercises: [
    lift('Bent Over Barbell Row', 4, 8, 60, 120), lift('Underhand Cable Pulldowns', 3, 10, 55), lift('Seated Cable Rows', 3, 10, 52.5),
    lift('Reverse Machine Flyes', 3, 14, 30, 60), lift('Barbell Curl', 3, 10, 30, 60), lift('Preacher Curl', 3, 12, 22.5, 60)] },
  { title: 'Legs', titleAr: 'يوم الأرجل', focus: 'Legs', exercises: [
    lift('Barbell Squat', 4, 8, 90, 150), lift('Leg Press', 3, 10, 160, 120), lift('Hip Thrust Machine', 3, 10, 80),
    lift('Hack Squat', 3, 10, 70), lift('Seated Calf Raise', 4, 15, 40, 60), lift('Ab Crunch Machine', 3, 15, 35, 60)] },
  { title: 'Upper', titleAr: 'الجزء العلوي', focus: 'Upper', exercises: [
    lift('Machine Bench Press', 3, 10, 65), lift('Leverage High Row', 3, 10, 60), lift('Barbell Shoulder Press', 3, 8, 40, 120),
    lift('Assisted Pull-Up Machine', 3, 8, 20), lift('Single-Arm Cable Lateral Raise', 3, 14, 7.5, 60), lift('Standing Biceps Cable Curl', 3, 12, 25, 60)] },
]
const WEEKS = 8
const intensity = (w) => (w <= 2 ? 'foundation' : w <= 4 ? 'progression' : w <= 6 ? 'intensity' : 'peak')
const dayOf = (week, i) => ({ id: `demo-w${week}-d${i}`, name: DAYS[i].title, duration: 60, ...DAYS[i], exercises: DAYS[i].exercises.map((e) => ({ ...e })) })
const plan = {
  id: PLAN_ID, userId: UID, title: 'Strength & Size', description: 'Four days a week: push, pull, legs, then one more upper day.', type: 'monthly_manual', status: 'active',
  trainerId: null, gymId: null, gymLocked: false, creatorRole: null, isAiGenerated: false, isPublic: false, duration: WEEKS, weeklyFrequency: 4, primaryGoal: 'muscle_building',
  goals: { titleAr: 'قوة وتضخيم', scheme: 'handwritten' }, schedule: null, progress: {}, workouts: DAYS.map((_, i) => dayOf(1, i)), totalWorkouts: WEEKS * 4,
  imageUrl: 'https://media.temrinak.app/workout-plans/foundation-fullbody-home.webp', avgRating: 0, totalRatings: 0, estimatedTimePerWeek: '4h',
  startDate: daysAgo(16), endDate: null, completedAt: null, createdAt: daysAgo(16), updatedAt: daysAgo(16), planCompletion: 0,
  weeklyStructure: Array.from({ length: WEEKS }, (_, w) => ({ weekNumber: w + 1, title: `Week ${w + 1}`, description: '', workouts: 4, intensity: intensity(w + 1), focus: ['Chest', 'Back', 'Legs'], isConfigured: true, days: DAYS.map((_, i) => dayOf(w + 1, i)) })),
}

// ── Workout sessions ────────────────────────────────────────────────────────
const pastSets = (e, step) => Array.from({ length: e.sets }, (_, i) => ({ reps: e.reps - (i === e.sets - 1 ? 1 : 0), weight: Math.max(5, e.weight - step * 2.5), restTime: e.restTime, completed: true }))
const pastSession = (ago, week, dayIndex, minutes) => {
  const start = daysAgo(ago, 18, 20)
  return {
    id: uid(), userId: UID, workoutId: `demo-w${week}-d${dayIndex}`, planId: PLAN_ID, planWeekNumber: week, planDayIndex: dayIndex, countsTowardPlan: true,
    startTime: start, endTime: new Date(+start + minutes * 60_000), totalDuration: minutes * 60, caloriesBurned: Math.round(minutes * 6.4), notes: null, rating: 4, mood: 'great', createdAt: start,
    exercises: DAYS[dayIndex].exercises.map((e) => ({ exerciseId: e.exerciseId, exerciseName: e.exerciseName, sets: pastSets(e, 3 - week), completed: true })),
  }
}
let workouts = []
const planDays = []
let sessions = [
  pastSession(1, 3, 1, 58), pastSession(2, 3, 0, 63), pastSession(5, 2, 3, 55), pastSession(7, 2, 2, 66), pastSession(8, 2, 1, 57),
  pastSession(10, 2, 0, 61), pastSession(12, 1, 3, 52), pastSession(13, 1, 2, 64), pastSession(15, 1, 1, 56), pastSession(16, 1, 0, 60),
]
const finished = () => sessions.filter((s) => s.endTime && !s.terminated)
const planDone = () => finished().filter((s) => s.countsTowardPlan)
const planProgress = () => {
  const done = planDone().length
  const total = WEEKS * 4
  const i = Math.min(done, total - 1)
  const last = finished()[0]
  return {
    planId: PLAN_ID, status: 'active', duration: WEEKS, weeklyFrequency: 4, currentWeek: Math.floor(i / 4) + 1, dayIndex: i % 4, currentDay: (i % 4) + 1,
    completedSessions: done, plannedSessions: total, adherencePct: Math.round((done / total) * 100), programComplete: done >= total,
    completedDays: planDone().map((s) => ({ week: s.planWeekNumber, dayIndex: s.planDayIndex })), completedRestWorkouts: [], completedAt: null, lastPlanSessionAt: last?.endTime ?? null,
  }
}
const weekStart = () => { const d = startOfDay(Date.now()); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return d }
const setsOf = (s) => s.exercises.flatMap((e) => e.sets ?? []).filter((x) => x.completed)
const lastSetsOf = (exerciseId) => {
  for (const s of finished()) {
    const e = s.exercises.find((x) => x.exerciseId === exerciseId && x.sets?.some((y) => y.completed))
    if (e) return { session: s, sets: e.sets.filter((y) => y.completed) }
  }
  return null
}
const historyOf = (exerciseId) => finished().flatMap((s) => s.exercises.filter((e) => e.exerciseId === exerciseId && e.sets?.length).map((e) => ({ s, sets: e.sets.filter((x) => x.completed) }))).filter((h) => h.sets.length)

// ── Food ────────────────────────────────────────────────────────────────────
const entryFrom = (slug, mealType, grams, servingLabel, at) => {
  const f = foodBySlug.get(slug)
  if (!f) return null
  const k = grams / 100
  const n = (v) => (v == null ? null : round1(v * k))
  return { id: uid(), userId: UID, name: f.name, calories: Math.round(f.caloriesPer100g * k), protein: n(f.proteinPer100g), carbs: n(f.carbsPer100g), fat: n(f.fatPer100g), sugar: n(f.sugarPer100g), fiber: n(f.fiberPer100g), addedSugar: n(f.addedSugarPer100g), saturatedFat: n(f.saturatedFatPer100g), mealType, entryDate: keyOf(at), createdAt: at, foodId: f.id, servingLabel, quantityGrams: grams, recipeId: null, adjustments: null, planMealId: null }
}
let meals = []
for (let d = 0; d < 30; d++) {
  meals.push(
    entryFrom('egg', 'breakfast', 150, '3 eggs', daysAgo(d, 8, 10)), entryFrom('samoon', 'breakfast', 90, '1 piece', daysAgo(d, 8, 11)),
    entryFrom('chicken_breast', 'lunch', 180 + Math.round(wobble(d) * 60), 'Plate', daysAgo(d, 13, 40)), entryFrom('white_rice', 'lunch', 220, 'Plate', daysAgo(d, 13, 41)),
  )
  if (d > 0) meals.push(
    entryFrom('banana', 'snack', 120, '1 piece', daysAgo(d, 17, 5)), entryFrom('grilled_fish_skewers', 'dinner', 200 + Math.round(wobble(d, 2) * 120), 'Plate', daysAgo(d, 20, 45)),
    entryFrom('yogurt', 'dinner', 200, 'Cup', daysAgo(d, 20, 46)), entryFrom('oats', 'snack', 60 + Math.round(wobble(d, 3) * 60), 'Bowl', daysAgo(d, 17, 6)),
  )
}
meals = meals.filter(Boolean)
const skipped = new Map()
const targets = () => ({ calories: settings.health.calorieGoal, protein: settings.health.proteinGoal, carbs: settings.health.carbsGoal, fat: settings.health.fatGoal, plan: null, mode: settings.health.nutritionGoalMode, fromProfile: true })
const totalsOf = (rows) => ({ calories: Math.round(sum(rows, (r) => r.calories)), protein: round1(sum(rows, (r) => r.protein)), carbs: round1(sum(rows, (r) => r.carbs)), fat: round1(sum(rows, (r) => r.fat)), sugar: round1(sum(rows, (r) => r.sugar)), fiber: round1(sum(rows, (r) => r.fiber)), addedSugar: round1(sum(rows, (r) => r.addedSugar)), saturatedFat: round1(sum(rows, (r) => r.saturatedFat)) })
const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner', 'latenight']
const dietDay = (date) => {
  const rows = meals.filter((m) => m.entryDate === date)
  const t = totalsOf(rows)
  const known = (k) => ({ known: rows.filter((r) => r[k] != null).length, count: rows.length })
  return {
    meals: Object.fromEntries(SLOTS.map((s) => [s, rows.filter((r) => r.mealType === s)])), totals: t, mealTotals: t, supplementTotals: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    burnedCalories: sum(finished().filter((s) => keyOf(s.startTime) === date), (s) => s.caloriesBurned), targets: targets(), fiberTarget: 35, addedSugarLimit: 50, saturatedFatLimit: 29,
    nutrientCoverage: { sugar: known('sugar'), fiber: known('fiber'), addedSugar: known('addedSugar'), saturatedFat: known('saturatedFat') },
    goalMode: settings.health.nutritionGoalMode, plan: null, skipped: skipped.get(date) ?? [], calorieGoal: settings.health.calorieGoal, hasMacros: rows.length > 0,
  }
}
const addMeal = (i) => {
  const row = { protein: null, carbs: null, fat: null, sugar: null, fiber: null, addedSugar: null, saturatedFat: null, foodId: null, servingLabel: null, quantityGrams: null, recipeId: null, adjustments: null, planMealId: null, ...i, id: uid(), userId: UID, entryDate: i.date, createdAt: new Date() }
  meals.unshift(row)
  return row
}
const eatenSummary = (f) => ({ name: f.name, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat, sugar: f.sugar, fiber: f.fiber, addedSugar: f.addedSugar, saturatedFat: f.saturatedFat, foodId: f.foodId, quantityGrams: f.quantityGrams, servingLabel: f.servingLabel })

// ── Water, steps, sleep, habits, weight, notes ──────────────────────────────
let water = []
const glass = (at, amount = 250) => ({ id: uid(), userId: UID, amount, timestamp: at, createdAt: at })
for (let d = 1; d < 30; d++) for (let g = 0; g < 8 + Math.round(wobble(d, 5) * 5); g++) water.push(glass(daysAgo(d, 8 + g)))
for (let g = 0; g < 6; g++) water.push(glass(new Date(+startOfDay(Date.now()) + (g + 1) * 60_000)))
const waterOn = (key) => sum(water.filter((w) => keyOf(w.timestamp) === key), (w) => w.amount)
const waterStats = () => {
  const entries = water.filter((w) => keyOf(w.timestamp) === todayKey())
  const todayTotal = sum(entries, (w) => w.amount)
  const dailyGoal = settings.health.waterGoal
  return { todayTotal, dailyGoal, remaining: Math.max(0, dailyGoal - todayTotal), percentage: Math.min(100, Math.round((todayTotal / dailyGoal) * 100)), entries }
}
const steps = new Map()
for (let d = 1; d < 365; d++) steps.set(keyOf(daysAgo(d)), 5200 + Math.round(wobble(d, 7) * 6400))
steps.set(todayKey(), 6480)
const sleep = new Map()
for (let d = 0; d < 30; d++) sleep.set(keyOf(daysAgo(d)), { minutes: 400 + Math.round(wobble(d, 9) * 90), bedAt: '23:40', wakeAt: '07:05', quality: 4 })
let habits = [
  { id: uid(), presetKey: 'walkAfterMeal', title: null, icon: 'running', color: 'orange', timesPerDay: 1, weekdays: [0, 1, 2, 3, 4, 5, 6], sortOrder: 0, since: keyOf(daysAgo(14)), createdAt: daysAgo(14) },
  { id: uid(), presetKey: 'read', title: null, icon: 'bookmark', color: 'blue', timesPerDay: 1, weekdays: [0, 1, 2, 3, 4, 5, 6], sortOrder: 0, since: keyOf(daysAgo(14)), createdAt: daysAgo(14) },
]
const checks = new Map()
for (let d = 1; d < 14; d++) if (wobble(d, 11) > 0.3) checks.set(`${habits[0].id}|${keyOf(daysAgo(d))}`, 1)
let progress = Array.from({ length: 12 }, (_, i) => ({ id: uid(), userId: UID, type: 'weight', value: round1(79.4 - i * 0.22 + (wobble(i, 13) - 0.5) * 0.3), unit: 'kg', measurements: null, photos: null, notes: null, date: daysAgo(i * 7 + 1, 8), createdAt: daysAgo(i * 7 + 1, 8) }))
let notes = [{ id: uid(), title: 'Bench press', body: 'Shoulder blades back and down. 72.5 kg next week if all four sets hit 8.', truncated: false, color: 'blue', pinned: true, link: null, linkLabel: null, createdAt: daysAgo(2), updatedAt: daysAgo(2) }]
const favourites = new Set([catalogue[1].id, catalogue[2].id])
const recipeFavourites = new Set([recipes[0].id])
const stack = supplementCatalogue.filter((s) => /creatine|whey|omega/i.test(s.name)).slice(0, 3).map((s) => ({ stackId: uid(), doseLabel: s.defaultDose, timing: s.timing, supplement: s, suggestion: { dose: s.defaultDose, personalized: false, minor: false } }))
const taken = new Set(stack[0] ? [`${stack[0].supplement.id}|${todayKey()}`] : [])

// ── XP and badges ───────────────────────────────────────────────────────────
let xp = 1840
const unlockedCodes = new Set([...raw.achievements].sort((a, b) => (a.xpReward ?? 0) - (b.xpReward ?? 0)).slice(0, 9).map((a) => a.code))
const badges = () => raw.achievements.map((a, i) => { const unlocked = unlockedCodes.has(a.code); return { ...a, unlocked, unlockedAt: unlocked ? daysAgo((i % 14) + 1) : null, progress: unlocked ? a.threshold ?? 1 : Math.floor((a.threshold ?? 1) * wobble(i, 17) * 0.8) } })

const overall = () => {
  const list = finished()
  const minutes = Math.round(sum(list, (s) => s.totalDuration) / 60)
  const week = list.filter((s) => +new Date(s.startTime) >= +weekStart()).length
  return { totalWorkouts: list.length, totalMinutes: minutes, averageWorkoutDuration: Math.round(minutes / Math.max(1, list.length)), weeklyTarget: 4, completedThisWeek: week, weekMet: week >= 4, currentStreak: 3, longestStreak: 5, suggestedTarget: null, suggestionReason: null }
}
const onDay = (d) => finished().filter((s) => keyOf(s.startTime) === keyOf(d))
const spread = (i) => { const from = new Date(i.startIso); return Array.from({ length: i.days }, (_, n) => new Date(+from + n * DAY + DAY / 2)) }
const goals = () => ({ id: 'weekly', userId: UID, weekStartDate: weekStart(), waterGoal: settings.health.waterGoal * 7, caloriesGoal: 2450, stepsGoal: settings.health.stepGoal * 7, createdAt: new Date(), updatedAt: new Date() })
const recipeCard = ({ steps: s, ingredients, ...r }) => ({ ...r, stepCount: s?.length ?? 0, access: 'full', isFavorite: recipeFavourites.has(r.id) })
const mustFind = (row) => { if (!row) throw new Error('Not found in the demo'); return row }
const liteOf = (e) => ({ ...e, instructions: null, instructionsAr: null, description: null, descriptionAr: null, tips: null, tipsAr: null, safetyNotes: null, safetyNotesAr: null, commonMistakes: null, commonMistakesAr: null })
const startSession = (i) => {
  const open = sessions.find((s) => !s.endTime)
  if (open) { if (!i.terminateExisting) throw new Error('User already has an active session.'); sessions = sessions.filter((s) => s !== open) }
  // Like the real server: a plan day is saved as a hidden workout the session points to.
  let workoutId = i.workoutId
  if (i.workoutData) {
    const day = { id: uid(), title: i.workoutData.title ?? i.workoutData.name ?? 'Workout', description: '', exercises: i.workoutData.exercises, duration: 60, difficulty: 'intermediate', category: 'plan', thumbnail: null, createdBy: UID, tags: ['plan-day'], createdAt: new Date() }
    planDays.push(day)
    workoutId = day.id
  }
  const defs = i.workoutData?.exercises ?? workouts.find((w) => w.id === i.workoutId)?.exercises ?? []
  const session = {
    id: uid(), userId: UID, workoutId, planId: i.planId ?? null, planWeekNumber: i.planWeekNumber ?? null, planDayIndex: i.planDayIndex ?? null, countsTowardPlan: i.planDayIndex != null,
    startTime: new Date(), endTime: null, totalDuration: null, caloriesBurned: null, notes: null, rating: null, mood: null, createdAt: new Date(),
    exercises: defs.map((d) => { const id = d.exerciseId ?? d.id; const last = lastSetsOf(id)?.sets; return { exerciseId: id, exerciseName: d.exerciseName ?? d.name, completed: false, sets: Array.from({ length: d.sets ?? 3 }, (_, n) => ({ reps: d.reps ?? 10, weight: last?.[n]?.weight ?? d.weight ?? 0, duration: d.durationSeconds, restTime: d.restTime ?? 90, completed: false })) } }),
  }
  sessions.unshift(session)
  return { session }
}
const personalRecords = (id) => {
  const h = historyOf(id); if (!h.length) return []
  const all = h.flatMap((x) => x.sets.map((y) => ({ ...y, at: x.s.startTime })))
  const best = all.reduce((a, b) => (b.weight > a.weight ? b : a))
  return [{ id: `pr-${id}`, exerciseId: id, recordType: 'max_weight', value: best.weight, unit: 'kg', achievedAt: best.at, improvement: 2.5 }]
}

/** One handler per API path. `undefined` input is normalised to {}. */
export const handlers = {
  'auth.loginWithFirebase': () => ({ token: 'demo', isNewUser: false, user }),
  'auth.getProfile': () => user, 'auth.me': () => user, 'users.getProfile': () => user, 'users.updateProfile': (i) => Object.assign(user, i),
  'settings.get': () => settings,
  'settings.update': (i) => { settings = { ...settings, ...i, health: { ...settings.health, ...i.health }, fitness: { ...settings.fitness, ...i.fitness }, notifications: { ...settings.notifications, ...i.notifications }, privacy: { ...settings.privacy, ...i.privacy } }; return settings },
  'billing.getMyEntitlement': () => ({ isPremium: true, periodEnd: new Date(Date.now() + 90 * DAY), source: 'demo' }),
  'system.versionGate': () => ({ status: 'ok', minVersion: null, latestVersion: null }), 'banners.active': () => [], 'content.byPlacement': () => [], 'content.all': () => [],
  'reviews.status': () => ({ eligible: false, shouldPrompt: false }), 'store.availability': () => ({ enabled: false }), 'gyms.availability': () => ({ enabled: false }), 'trainer.getClients': () => [], 'gyms.membership.mine': () => null, 'gyms.exerciseOverlay.mine': () => null,
  'notifications.list': () => [], 'personalization.getRhythmSignals': () => null,
  'friends.getPulse': () => ({ badge: { friendsWorkingOut: 0, unseenCheers: 0, incomingRequests: 0, supportUnread: 0, notificationsUnread: 0, chatUnread: 0 }, cheers: { sessionId: null, total: 0, byEmoji: [], cheerers: [], recent: [] } }),
  'friends.getRewardProgress': () => null, 'friends.getSessionCheers': () => [], 'friends.listFriends': () => [], 'friends.getLiveStatus': () => [],

  'diet.getDay': (i) => dietDay(i.date),
  'diet.addEntry': addMeal,
  'diet.addEntries': (i) => i.items.map((x) => addMeal({ ...x, date: i.date, mealType: i.mealType, planMealId: i.planMealId ?? null })),
  'diet.removeEntry': (i) => { meals = meals.filter((m) => m.id !== i.entryId); return { ok: true } },
  'diet.setMealSkipped': (i) => { const cur = new Set(skipped.get(i.date) ?? []); i.skipped ? cur.add(i.mealType) : cur.delete(i.mealType); skipped.set(i.date, [...cur]); return { ok: true } },
  'diet.getRange': (i) => {
    const keys = [...new Set(meals.map((m) => m.entryDate))].filter((k) => k >= i.startDate && k <= i.endDate).sort()
    return { targets: targets(), days: keys.map((date) => { const rows = meals.filter((m) => m.entryDate === date); const k = (f) => rows.filter((r) => r[f] != null).length; return { date, ...totalsOf(rows), sugarKnown: k('sugar'), fiberKnown: k('fiber'), addedKnown: k('addedSugar'), saturatedKnown: k('saturatedFat'), entries: rows.length } }) }
  },
  'diet.getTargets': () => ({ resolved: targets(), auto: { ...targets(), mode: 'auto' } }), 'diet.previewTargets': () => ({ ...targets(), mode: 'auto' }),
  'dietPlans.getActive': () => null, 'dietPlans.getMine': () => [], 'dietPlans.supplementDay': () => null, 'dietTemplates.myLibrary': () => [],
  'foods.all': () => foods, 'foods.getById': (i) => mustFind(foods.find((f) => f.id === i.id)),
  'foods.getQuickPick': () => { const seen = new Map(); for (const m of meals) if (m.foodId && !seen.has(m.foodId)) seen.set(m.foodId, eatenSummary(m)); const l = [...seen.values()]; return { frequent: l.slice(0, 6), recent: l.slice(0, 8) } },
  'foods.scanQuota': () => ({ isPremium: true, daily: null, monthly: null, barcodeDaily: null }),
  'recipes.list': () => [], 'recipes.catalog': () => [],
  'cookbook.availability': () => ({ enabled: true, freeCount: 99 }),
  'cookbook.list': (i) => {
    const q = i.query?.trim().toLowerCase(); const has = (a, b) => !a?.length || a.some((x) => b?.includes(x)); const mins = (r) => (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0)
    let rows = recipes.filter((r) => (!q || `${r.name} ${r.nameAr}`.toLowerCase().includes(q)) && has(i.category, [r.category]) && has(i.cuisine, [r.cuisine]) && has(i.difficulty, [r.difficulty]) && has(i.goal, r.goalTags) && has(i.dietStyle, r.dietStyles) && has(i.equipment, r.equipment) && !(i.excludeAllergens ?? []).some((a) => r.allergens?.includes(a)) && (!i.maxMinutes || mins(r) <= i.maxMinutes) && (!i.maxCalories || r.calories <= i.maxCalories) && (!i.minProtein || r.protein >= i.minProtein) && (!i.maxCarbs || r.carbs <= i.maxCarbs) && (!i.favoritesOnly || recipeFavourites.has(r.id)))
    if (i.sort === 'quickest') rows = [...rows].sort((a, b) => mins(a) - mins(b)); if (i.sort === 'protein') rows = [...rows].sort((a, b) => b.protein - a.protein); if (i.sort === 'lowest_calorie') rows = [...rows].sort((a, b) => a.calories - b.calories)
    return { filtered: true, rows: rows.slice(i.offset ?? 0, (i.offset ?? 0) + (i.limit ?? 20)).map(recipeCard) }
  },
  'cookbook.sections': () => {
    const c = recipes.map(recipeCard); const mins = (r) => (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0); const d = dietDay(todayKey()); const left = Math.max(0, d.calorieGoal - d.totals.calories)
    const counts = {}; for (const r of c) counts[r.category] = (counts[r.category] ?? 0) + 1
    return { featured: c.slice(0, 10), quick: c.filter((r) => mins(r) <= 20).slice(0, 10), highProtein: [...c].filter((r) => r.protein >= 25).sort((a, b) => b.protein - a.protein).slice(0, 10), lowCalorie: c.filter((r) => r.calories <= 350).slice(0, 10), iraqi: c.filter((r) => r.cuisine === 'iraqi').slice(0, 10), favorites: c.filter((r) => r.isFavorite), fitsToday: left >= 150 ? c.filter((r) => r.calories <= left).slice(0, 10) : [], budget: left >= 150 ? { caloriesLeft: left, proteinLeft: Math.max(0, Math.round(d.targets.protein - d.totals.protein)) } : null, categories: Object.entries(counts).map(([category, count]) => ({ category, count })) }
  },
  'cookbook.get': (i) => { const r = mustFind(recipes.find((x) => x.id === i.id)); return { ...r, stepCount: r.steps?.length ?? 0, access: 'full', isFavorite: recipeFavourites.has(r.id) } },
  'cookbook.favorites.toggle': (i) => { const on = !recipeFavourites.has(i.id); on ? recipeFavourites.add(i.id) : recipeFavourites.delete(i.id); return { isFavorite: on, favorited: on } },
  'cookbook.log': (i) => { const r = mustFind(recipes.find((x) => x.id === (i.recipeId ?? i.id))); const n = i.servings ?? 1; const k = (v) => (v == null ? null : round1(v * n)); return addMeal({ date: i.date ?? todayKey(), mealType: i.mealType, name: r.name, calories: Math.round(r.calories * n), protein: k(r.protein), carbs: k(r.carbs), fat: k(r.fat), sugar: k(r.sugar), fiber: k(r.fiber), recipeId: r.id }) },

  'supplements.browse': (i) => supplementCatalogue.filter((s) => (!i.category || s.category === i.category) && (!i.query || `${s.name} ${s.nameAr}`.toLowerCase().includes(i.query.toLowerCase()))).slice(i.offset ?? 0, (i.offset ?? 0) + (i.limit ?? 30)),
  'supplements.getStack': () => [...stack],
  'supplements.getDay': (i) => { const items = stack.map(({ stackId, supplement: s }) => ({ ...s, stackId, supplementId: s.id, doseLabel: s.defaultDose, doseLabelAr: s.defaultDoseAr, doseLabelKu: s.defaultDoseKu ?? s.defaultDose, reminderTime: null, taken: taken.has(`${s.id}|${i.date}`) })); return { items, extras: [], takenCount: items.filter((x) => x.taken).length, total: items.length } },
  'supplements.toggleTaken': (i) => { const k = `${i.supplementId}|${i.date}`; const on = !taken.has(k); on ? taken.add(k) : taken.delete(k); return { taken: on } },
  'supplements.addToStack': (i) => { const s = supplementCatalogue.find((x) => x.id === i.supplementId); if (s && !stack.some((x) => x.supplement.id === s.id)) stack.push({ stackId: uid(), doseLabel: i.doseLabel ?? null, timing: i.timing ?? null, supplement: s, suggestion: { dose: s.defaultDose, personalized: false, minor: false } }); return { ok: true } },
  'supplements.removeFromStack': (i) => { const n = stack.findIndex((x) => x.supplement.id === i.supplementId); if (n >= 0) stack.splice(n, 1); return { ok: true } },

  'water.getTodayStats': waterStats, 'water.addEntry': (i) => { const g = glass(new Date(), i.amount); water.push(g); return g }, 'water.removeEntry': (i) => { water = water.filter((w) => w.id !== (i.entryId ?? i.id)); return { ok: true } },
  'water.updateGoal': (i) => { settings.health.waterGoal = i.goal ?? i.dailyGoal ?? settings.health.waterGoal; return { dailyGoal: settings.health.waterGoal } }, 'water.getDailyTotals': (i) => ({ totals: spread(i).map((d) => waterOn(keyOf(d))), dailyGoal: settings.health.waterGoal }),
  'steps.getStepData': () => { const week = Array.from({ length: 7 }, (_, n) => daysAgo(6 - n)).map((d) => ({ date: keyOf(d), day: d.toLocaleDateString('en-US', { weekday: 'short' }), steps: steps.get(keyOf(d)) ?? 0 })); const now = steps.get(todayKey()); const total = sum(week, (d) => d.steps); return { todaySteps: now, dailyGoal: settings.health.stepGoal, percentage: Math.min(100, Math.round((now / settings.health.stepGoal) * 100)), weeklySteps: week, weeklyStats: { totalSteps: total, averageSteps: Math.round(total / 7), maxSteps: Math.max(...week.map((d) => d.steps)), daysWithData: 7 } } },
  'steps.getRange': (i) => ({ days: [...steps].filter(([k]) => k >= i.startDate && k <= i.endDate).map(([date, n]) => ({ date, steps: n })).sort((a, b) => (a.date < b.date ? -1 : 1)), dailyGoal: settings.health.stepGoal }),
  'steps.getGoal': () => ({ id: 'weekly-goal', userId: UID, dailyGoal: settings.health.stepGoal, recommended: 9000, isCustom: false, updatedAt: new Date() }), 'steps.updateGoal': (i) => { settings.health.stepGoal = i.dailyGoal ?? i.goal; return { dailyGoal: settings.health.stepGoal } },
  'steps.updateTodaySteps': (i) => { if (i.source === 'manual') steps.set(todayKey(), i.steps); return { date: todayKey(), steps: steps.get(todayKey()) } },
  'today.days': (i) => {
    const list = []; const end = new Date(`${i.to}T12:00:00`)
    for (let d = new Date(`${i.from}T12:00:00`); d <= end; d = new Date(+d + DAY)) {
      const date = keyOf(d); const rows = meals.filter((m) => m.entryDate === date); const w = onDay(d); const age = Math.round((+startOfDay(Date.now()) - +startOfDay(d)) / DAY)
      list.push({ date, editable: age >= 0 && age <= 7, waterMl: waterOn(date), steps: steps.get(date) ?? 0, meals: { count: rows.length, kcal: Math.round(sum(rows, (r) => r.calories)), slots: rows.reduce((n, r) => ({ ...n, [r.mealType]: (n[r.mealType] ?? 0) + 1 }), {}) }, workouts: { count: w.length, training: w.length, minutes: Math.round(sum(w, (s) => s.totalDuration) / 60) }, sleep: sleep.get(date) ?? null, supplements: { taken: stack.filter((s) => taken.has(`${s.supplement.id}|${date}`)).length, total: stack.length }, habits: habits.filter((h) => checks.get(`${h.id}|${date}`)).map((h) => ({ id: h.id, count: checks.get(`${h.id}|${date}`) })) })
    }
    return { today: todayKey(), goals: { waterMl: settings.health.waterGoal, steps: settings.health.stepGoal, kcal: settings.health.calorieGoal, sleepMinutes: settings.health.sleepGoal * 60 }, habits: [...habits], lastWeight: { value: progress[0].value, date: progress[0].date }, days: list }
  },
  'today.addWater': (i) => { const g = glass(i.date === todayKey() ? new Date() : new Date(`${i.date}T12:00:00`), i.amountMl); water.push(g); return { id: g.id } },
  'today.removeLastWater': (i) => { const n = water.findLastIndex((w) => keyOf(w.timestamp) === i.date); if (n >= 0) water.splice(n, 1); return { ok: true } },
  'today.sleep.set': (i) => { sleep.set(i.date, { minutes: i.minutes, bedAt: i.bedAt, wakeAt: i.wakeAt, quality: i.quality }); return { ok: true } }, 'today.sleep.remove': (i) => { sleep.delete(i.date); return { ok: true } },
  'today.habits.check': (i) => { const k = `${i.id}|${i.date}`; checks.set(k, Math.max(0, (checks.get(k) ?? 0) + i.delta)); return { ok: true } },
  'today.habits.create': (i) => { const h = { presetKey: null, title: null, icon: null, color: null, timesPerDay: 1, weekdays: [0, 1, 2, 3, 4, 5, 6], sortOrder: habits.length, since: todayKey(), createdAt: new Date(), ...i, id: uid() }; habits.push(h); return h }, 'today.habits.update': (i) => { habits = habits.map((h) => (h.id === i.id ? { ...h, ...i } : h)); return { ok: true } }, 'today.habits.archive': (i) => { habits = habits.filter((h) => h.id !== i.id); return { ok: true } },
  'progress.getAll': (i) => progress.filter((p) => !i.type || p.type === i.type), 'progress.create': (i) => { const p = { unit: 'kg', measurements: null, photos: null, notes: null, date: new Date(), ...i, id: uid(), userId: UID, createdAt: new Date() }; progress.unshift(p); if (p.type === 'weight') user.personalInfo.weight = p.value; return p }, 'progress.update': (i) => { progress = progress.map((p) => (p.id === i.id ? { ...p, ...i } : p)); return progress.find((p) => p.id === i.id) }, 'progress.delete': (i) => { progress = progress.filter((p) => p.id !== i.id); return { ok: true } },
  'notes.list': (i) => notes.filter((n) => (!i.search || `${n.title} ${n.body}`.toLowerCase().includes(i.search.toLowerCase())) && (!i.kind || n.link?.kind === i.kind) && (!i.linkId || n.link?.id === i.linkId) && (!i.date || n.link?.date === i.date)), 'notes.get': (i) => mustFind(notes.find((n) => n.id === i.id)),
  'notes.create': (i) => { const n = { title: null, body: '', color: 'plain', pinned: false, link: null, linkLabel: null, truncated: false, ...i, id: uid(), createdAt: new Date(), updatedAt: new Date() }; notes.unshift(n); return n }, 'notes.update': (i) => { notes = notes.map((n) => (n.id === i.id ? { ...n, ...i, updatedAt: new Date() } : n)); return notes.find((n) => n.id === i.id) }, 'notes.delete': (i) => { notes = notes.filter((n) => n.id !== i.id); return { ok: true } },
  'weeklyGoals.getCurrentGoals': goals, 'weeklyGoals.getAllGoals': () => [goals()], 'weeklyGoals.needsGoalSetup': () => ({ needsSetup: false }), 'weeklyGoals.getRecommendedGoals': () => ({ waterGoal: 21000, caloriesGoal: 2450, stepsGoal: 63000 }),
  'gamification.getSummary': () => { const into = xp % 500; const all = badges(); return { xpTotal: xp, level: Math.floor(xp / 500) + 1, xpIntoLevel: into, xpForLevel: 500, levelProgress: into / 500, unlockedCount: unlockedCodes.size, totalCount: all.length, recentUnlocks: all.filter((a) => a.unlocked).slice(0, 5) } },
  'gamification.getAchievements': badges, 'gamification.backfill': () => ({ unlocked: [] }),

  'workoutProgress.getOverallStats': overall,
  'workoutProgress.getTodayStats': () => { const l = onDay(new Date()); const s = l.flatMap(setsOf); const c = sum(l, (x) => x.caloriesBurned); return { todayCalories: c, dailyGoal: 350, percentage: Math.min(100, Math.round((c / 350) * 100)), workoutSessions: l.length, totalDuration: Math.round(sum(l, (x) => x.totalDuration) / 60), totalSets: s.length, totalReps: sum(s, (x) => x.reps) } },
  'workoutProgress.getRange': (i) => ({ days: spread(i).map((d) => { const l = onDay(d); return { caloriesBurned: sum(l, (s) => s.caloriesBurned), durationMinutes: Math.round(sum(l, (s) => s.totalDuration) / 60), workouts: l.length } }), dailyGoal: 350 }),
  'workoutProgress.getWeeklyProgress': () => Array.from({ length: 7 }, (_, n) => new Date(+weekStart() + n * DAY + DAY / 2)).map((d) => { const l = onDay(d); const s = l.flatMap(setsOf); return { date: d.toDateString(), day: d.toLocaleDateString('en-US', { weekday: 'short' }), workoutSessions: l.length, totalDuration: Math.round(sum(l, (x) => x.totalDuration) / 60), totalSets: s.length, totalReps: sum(s, (x) => x.reps), caloriesBurned: sum(l, (x) => x.caloriesBurned) } }),
  'workoutProgress.getActivityDays': (i) => ({ days: spread(i).map((d) => onDay(d).length), firstActiveIso: daysAgo(16).toISOString() }), 'workoutProgress.updateTodayProgress': () => ({ ok: true }),
  'workouts.getUserWorkouts': () => [...workouts], 'workouts.getById': (i) => mustFind([...workouts, ...planDays].find((w) => w.id === (i.workoutId ?? i.id))),
  'workouts.create': (i) => { const w = { ...i, id: uid(), title: i.name, thumbnail: i.imageUrl ?? null, createdBy: UID, category: null, tags: i.tags ?? [], createdAt: new Date() }; workouts.unshift(w); return { workout: w } },
  'workouts.update': (i) => { const w = mustFind(workouts.find((x) => x.id === (i.workoutId ?? i.id))); Object.assign(w, i, { id: w.id, title: i.name ?? w.title }); return { workout: w } },
  'workouts.delete': (i) => { workouts = workouts.filter((w) => w.id !== (i.workoutId ?? i.id)); return { ok: true } },
  'workouts.recovery.get': () => { const now = Date.now(); const who = { age: 27, level: 'intermediate' }; const events = eventsFromSessions(finished().filter((s) => +s.endTime > now - 7 * DAY).map((s) => ({ endedAt: +s.endTime, exercises: s.exercises.map((e) => { const c = byId.get(e.exerciseId); return { exerciseId: e.exerciseId, name: e.exerciseName, nameAr: c?.nameAr ?? null, primary: c?.primaryMuscles ?? [], secondary: c?.secondaryMuscles ?? [], completedSets: (e.sets ?? []).filter((x) => x.completed).length, category: c?.category } }) }))); return { now, ...who, lastFinishedAt: finished()[0] ? +finished()[0].endTime : null, events, state: stateAt(events, now, who) } },
  'workouts.exercises.getCatalogVersion': () => ({ version: 'demo' }), 'workouts.exercises.editorAccess': () => ({ canEdit: false }),
  'workouts.exercises.getAll': (i) => catalogue.filter((e) => (!i.search || `${e.name} ${e.nameAr}`.toLowerCase().includes(i.search.toLowerCase())) && (!i.level || e.level === i.level) && (!i.equipment || e.equipment === i.equipment)).map(liteOf),
  'workouts.exercises.getById': (i) => mustFind(byId.get(i.id ?? i.exerciseId)), 'workouts.exercises.getFeatured': () => catalogue.slice(1, 9).map(liteOf), 'workouts.exercises.getByCategory': (i) => catalogue.filter((e) => e.category === i.category).map(liteOf),
  'workouts.exercises.getFavorites': () => catalogue.filter((e) => favourites.has(e.id)).map(liteOf), 'workouts.exercises.toggleFavorite': (i) => { const on = !favourites.has(i.exerciseId); on ? favourites.add(i.exerciseId) : favourites.delete(i.exerciseId); return { isFavorite: on } },
  'workouts.plans.getUserPlans': (i) => (!i.status || i.status === plan.status ? [plan] : []), 'workouts.plans.getPlanById': (i) => mustFind(i.id === PLAN_ID ? plan : null), 'workouts.plans.getPlanProgress': planProgress,
  'workouts.plans.browse': () => [], 'workouts.plans.getFeatured': () => [], 'workouts.plans.getTrainerPrograms': () => [], 'workouts.plans.scanQuota': () => null,
  'workouts.plans.trainingSummary': () => ({ byPlan: [{ id: PLAN_ID, lastTrainedAt: finished()[0]?.endTime ?? null, sessions: finished().length }], byWorkout: [] }),
  'workouts.sessions.getUserSessions': (i) => sessions.filter((s) => !i.workoutId || s.workoutId === i.workoutId).slice(0, i.limit ?? 50),
  'workouts.sessions.checkActive': () => { const s = sessions.find((x) => !x.endTime) ?? null; return { hasActiveSession: !!s, activeSession: s } },
  'workouts.sessions.start': startSession,
  'workouts.sessions.updateProgress': (i) => { const s = mustFind(sessions.find((x) => x.id === i.sessionId)); s.exercises = i.exercisesState; return { session: s } },
  'workouts.sessions.complete': (i) => { const s = mustFind(sessions.find((x) => x.id === i.sessionId)); Object.assign(s, { exercises: i.exercises.map((e) => ({ ...e, exerciseName: byId.get(e.exerciseId)?.name ?? '' })), endTime: new Date(), totalDuration: i.totalDuration, caloriesBurned: i.caloriesBurned ?? 0, notes: i.notes ?? null, rating: i.rating ?? null, mood: i.mood ?? null }); xp += 120; return { session: s, xpEarned: 120, newAchievements: [], personalRecords: [] } },
  'workouts.sessions.terminate': (i) => { sessions = sessions.filter((s) => s.id !== i.sessionId); return { ok: true } },
  'exerciseProgress.getLastPerformance': (i) => i.exerciseIds.flatMap((id) => { const l = lastSetsOf(id); return l ? [{ exerciseId: id, sessionDate: l.session.startTime, sets: l.sets.map((s) => ({ reps: s.reps, weight: s.weight, duration: s.duration ?? null })) }] : [] }),
  'exerciseProgress.getRecentPRs': (i) => DAYS[0].exercises.slice(0, i.limit ?? 5).map((e) => ({ ...personalRecords(e.exerciseId)[0], exerciseName: e.exerciseName, exerciseNameAr: e.exerciseNameAr, exerciseNameKu: null })), 'exerciseProgress.getPersonalRecords': (i) => personalRecords(i.exerciseId),
  'exerciseProgress.getPreviousSessions': (i) => historyOf(i.exerciseId).slice(0, i.limit ?? 10).map(({ s, sets }) => ({ id: `${s.id}-${i.exerciseId}`, sessionId: s.id, setsData: sets, totalVolume: sum(sets, (x) => x.weight * x.reps), sessionDate: s.startTime, createdAt: s.startTime })),
  'exerciseProgress.getProgress': (i) => { const p = historyOf(i.exerciseId).map(({ s, sets }) => ({ id: `${s.id}-${i.exerciseId}`, exerciseId: i.exerciseId, sessionId: s.id, weight: Math.max(...sets.map((x) => x.weight)), maxWeight: Math.max(...sets.map((x) => x.weight)), reps: Math.max(...sets.map((x) => x.reps)), sets: sets.length, totalVolume: sum(sets, (x) => x.weight * x.reps), volume: sum(sets, (x) => x.weight * x.reps), createdAt: s.startTime, date: s.startTime })); return { progress: p, period: i.period ?? 'all', totalCount: p.length } },
  'exerciseProgress.getProgressStats': (i) => { const h = historyOf(i.exerciseId); const all = h.flatMap((x) => x.sets); return { totalSessions: h.length, maxWeight: Math.max(0, ...all.map((x) => x.weight)), maxReps: Math.max(0, ...all.map((x) => x.reps)), totalVolume: sum(all, (x) => x.weight * x.reps), avgWeight: all.length ? sum(all, (x) => x.weight) / all.length : 0, period: i.period ?? 'all', lastWorkout: null } }, 'exerciseProgress.addProgress': () => ({ ok: true }),
}

export const setDemoLanguage = (language) => { settings = { ...settings, language } }

/** Paths the app asked for that have no handler: read it while extending the demo. */
export const missing = new Set()
export async function callDemo(path, type, input) {
  const handler = handlers[path]
  if (!handler) {
    missing.add(path)
    if (type === 'mutation') return { ok: true }
    throw new Error(`Not part of the demo: ${path}`)
  }
  // Copies both ways, so a cached answer never changes behind React's back.
  return structuredClone(await handler(input ?? {}) ?? null)
}
if (typeof window !== 'undefined') window.__missing = missing
