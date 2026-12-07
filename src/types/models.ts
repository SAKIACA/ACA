export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealType;
  name: string;
  weightGrams: number;
  calories: number;
  carbs: number;
  protein: number;
  fiber: number;
  fat: number;
}

export interface DailyNutritionReport {
  date: string;
  periodType: 'day' | 'week' | 'month';
  summaryText: string;
  savedAt: string;
}

export interface ExerciseSetLog {
  id: string;
  name: string;
  weightKg: number;
  reps: number;
  sets: number;
}

export interface WorkoutPlanTemplate {
  id: string;
  weekday: number; // 0-6
  title: string;
  exercises: ExerciseSetLog[];
}

export interface DailyWorkoutRecord {
  date: string;
  bodyWeightKg: number | null;
  durationMinutes: number | null;
  exercises: ExerciseSetLog[];
  savedAt?: string;
}

export type ScheduleColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'purple';

export interface ScheduleEvent {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  color: ScheduleColor;
  category: string;
  notes?: string;
}

export interface ApiSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  themeHex: string;
}
