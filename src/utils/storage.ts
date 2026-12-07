import {
  ApiSettings,
  DailyNutritionReport,
  DailyWorkoutRecord,
  FoodEntry,
  ScheduleEvent,
  WorkoutPlanTemplate
} from '../types/models';

const KEYS = {
  FOODS: 'dayflow_foods_v2',
  NUTRITION_REPORTS: 'dayflow_nutrition_reports_v2',
  WORKOUT_PLANS: 'dayflow_workout_plans_v2',
  WORKOUT_RECORDS: 'dayflow_workout_records_v2',
  SCHEDULES: 'dayflow_schedules_v2',
  SETTINGS: 'dayflow_settings_v2'
};

export const DEFAULT_SETTINGS: ApiSettings = {
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
  dailyCalorieTarget: 2200,
  dailyProteinTarget: 130,
  themeHex: '#0d9488'
};

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseOptionalNumber(val: string): number | null {
  const trimmed = val.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export const storage = {
  getSettings: (): ApiSettings => ({
    ...DEFAULT_SETTINGS,
    ...readJson<Partial<ApiSettings>>(KEYS.SETTINGS, {})
  }),
  saveSettings: (s: ApiSettings) => writeJson(KEYS.SETTINGS, s),

  getFoods: (): FoodEntry[] => readJson<FoodEntry[]>(KEYS.FOODS, []),
  saveFoods: (list: FoodEntry[]) => writeJson(KEYS.FOODS, list),

  getNutritionReports: (): DailyNutritionReport[] =>
    readJson<DailyNutritionReport[]>(KEYS.NUTRITION_REPORTS, []),
  saveNutritionReports: (list: DailyNutritionReport[]) =>
    writeJson(KEYS.NUTRITION_REPORTS, list),

  getWorkoutPlans: (): WorkoutPlanTemplate[] => {
    const existing = readJson<WorkoutPlanTemplate[]>(KEYS.WORKOUT_PLANS, []);
    if (existing.length > 0) return existing;
    const defaults: WorkoutPlanTemplate[] = [
      {
        id: 'plan-1',
        weekday: 1,
        title: '推力日（胸 / 肩 / 三头）',
        exercises: [
          { id: 'ex-1', name: '平板杠铃卧推', weightKg: 50, reps: 10, sets: 4 },
          { id: 'ex-2', name: '上斜哑铃卧推', weightKg: 18, reps: 12, sets: 4 },
          { id: 'ex-3', name: '坐姿哑铃推举', weightKg: 14, reps: 12, sets: 3 },
          { id: 'ex-4', name: '绳索下压', weightKg: 20, reps: 15, sets: 3 }
        ]
      },
      {
        id: 'plan-2',
        weekday: 3,
        title: '拉力日（背 / 二头）',
        exercises: [
          { id: 'ex-5', name: '高位下拉', weightKg: 45, reps: 12, sets: 4 },
          { id: 'ex-6', name: '坐姿器械划船', weightKg: 40, reps: 12, sets: 4 },
          { id: 'ex-7', name: '哑铃交替弯举', weightKg: 10, reps: 12, sets: 3 }
        ]
      },
      {
        id: 'plan-3',
        weekday: 5,
        title: '下肢与核心日',
        exercises: [
          { id: 'ex-8', name: '杠铃深蹲', weightKg: 60, reps: 10, sets: 4 },
          { id: 'ex-9', name: '坐姿腿屈伸', weightKg: 35, reps: 12, sets: 3 },
          { id: 'ex-10', name: '罗马尼亚硬拉', weightKg: 50, reps: 10, sets: 3 }
        ]
      }
    ];
    writeJson(KEYS.WORKOUT_PLANS, defaults);
    return defaults;
  },
  saveWorkoutPlans: (list: WorkoutPlanTemplate[]) => writeJson(KEYS.WORKOUT_PLANS, list),

  getWorkoutRecords: (): Record<string, DailyWorkoutRecord> =>
    readJson<Record<string, DailyWorkoutRecord>>(KEYS.WORKOUT_RECORDS, {}),
  saveWorkoutRecords: (map: Record<string, DailyWorkoutRecord>) =>
    writeJson(KEYS.WORKOUT_RECORDS, map),

  getSchedules: (): ScheduleEvent[] => readJson<ScheduleEvent[]>(KEYS.SCHEDULES, []),
  saveSchedules: (list: ScheduleEvent[]) => writeJson(KEYS.SCHEDULES, list)
};
