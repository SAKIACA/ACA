import React, { useEffect, useState } from 'react';
import { Utensils, Dumbbell, CalendarDays, Settings } from 'lucide-react';
import { getTodayStr, storage } from './utils/storage';
import {
  ApiSettings,
  DailyNutritionReport,
  DailyWorkoutRecord,
  FoodEntry,
  ScheduleEvent,
  WorkoutPlanTemplate
} from './types/models';
import { NutritionPage } from './pages/NutritionPage';
import { WorkoutPage } from './pages/WorkoutPage';
import { SchedulePage } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';

type TabKey = 'nutrition' | 'workout' | 'schedule' | 'settings';

function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r} ${g} ${b}`;
}

export default function App() {
  const [tab, setTab] = useState<TabKey>('nutrition');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr);

  const [settings, setSettings] = useState<ApiSettings>(() => storage.getSettings());
  const [foods, setFoods] = useState<FoodEntry[]>(() => storage.getFoods());
  const [reports, setReports] = useState<DailyNutritionReport[]>(() =>
    storage.getNutritionReports()
  );
  const [plans, setPlans] = useState<WorkoutPlanTemplate[]>(() =>
    storage.getWorkoutPlans()
  );
  const [records, setRecords] = useState<Record<string, DailyWorkoutRecord>>(() =>
    storage.getWorkoutRecords()
  );
  const [schedules, setSchedules] = useState<ScheduleEvent[]>(() =>
    storage.getSchedules()
  );

  useEffect(() => {
    const rgb = hexToRgbTuple(settings.themeHex || '#0d9488');
    document.documentElement.style.setProperty('--color-primary', rgb);
  }, [settings.themeHex]);

  const handleUpdateSettings = (next: ApiSettings) => {
    setSettings(next);
    storage.saveSettings(next);
  };

  const handleUpdateFoods = (next: FoodEntry[]) => {
    setFoods(next);
    storage.saveFoods(next);
  };

  const handleUpdateReports = (next: DailyNutritionReport[]) => {
    setReports(next);
    storage.saveNutritionReports(next);
  };

  const handleUpdatePlans = (next: WorkoutPlanTemplate[]) => {
    setPlans(next);
    storage.saveWorkoutPlans(next);
  };

  const handleUpdateRecords = (next: Record<string, DailyWorkoutRecord>) => {
    setRecords(next);
    storage.saveWorkoutRecords(next);
  };

  const handleUpdateSchedules = (next: ScheduleEvent[]) => {
    setSchedules(next);
    storage.saveSchedules(next);
  };

  return (
    <div className="min-h-screen bg-slate-50 max-w-lg mx-auto flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
            Day<span className="text-primary">Flow</span>
          </h1>
          <p className="text-[11px] text-slate-400">饮食营养 · 健身记录 · AI 日程</p>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 border-0 focus:outline-none"
        />
      </header>

      <main className="flex-1 px-4 pt-4">
        {tab === 'nutrition' && (
          <NutritionPage
            selectedDate={selectedDate}
            foods={foods}
            onUpdateFoods={handleUpdateFoods}
            reports={reports}
            onUpdateReports={handleUpdateReports}
            settings={settings}
          />
        )}
        {tab === 'workout' && (
          <WorkoutPage
            selectedDate={selectedDate}
            plans={plans}
            onUpdatePlans={handleUpdatePlans}
            records={records}
            onUpdateRecords={handleUpdateRecords}
            settings={settings}
          />
        )}
        {tab === 'schedule' && (
          <SchedulePage
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            schedules={schedules}
            onUpdateSchedules={handleUpdateSchedules}
            settings={settings}
          />
        )}
        {tab === 'settings' && (
          <SettingsPage
            settings={settings}
            onSaveSettings={handleUpdateSettings}
          />
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-100">
        <div className="max-w-lg mx-auto grid grid-cols-4 py-1.5">
          {(
            [
              { key: 'nutrition', label: '饮食营养', icon: Utensils },
              { key: 'workout', label: '健身项目', icon: Dumbbell },
              { key: 'schedule', label: '日程安排', icon: CalendarDays },
              { key: 'settings', label: '设置与AI', icon: Settings }
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center justify-center py-1 gap-0.5 transition ${
                  active ? 'text-primary font-bold' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
