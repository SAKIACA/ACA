import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Check,
  X,
  History,
  Flame
} from 'lucide-react';
import {
  ApiSettings,
  DailyNutritionReport,
  FoodEntry,
  MealType
} from '../types/models';
import { NutritionLineChart, ChartPoint } from '../components/NutritionLineChart';
import { analyzeNutritionTrend } from '../utils/aiService';
import { parseOptionalNumber } from '../utils/storage';

interface Props {
  selectedDate: string;
  foods: FoodEntry[];
  onUpdateFoods: (next: FoodEntry[]) => void;
  reports: DailyNutritionReport[];
  onUpdateReports: (next: DailyNutritionReport[]) => void;
  settings: ApiSettings;
}

const MEALS: { key: MealType; label: string }[] = [
  { key: 'breakfast', label: '早餐' },
  { key: 'lunch', label: '午餐' },
  { key: 'dinner', label: '晚餐' },
  { key: 'snack', label: '加餐' }
];

const EMPTY_FORM = {
  meal: 'breakfast' as MealType,
  name: '',
  weightGrams: '',
  calories: '',
  carbs: '',
  protein: '',
  fiber: '',
  fat: ''
};

export const NutritionPage: React.FC<Props> = ({
  selectedDate,
  foods,
  onUpdateFoods,
  reports,
  onUpdateReports,
  settings
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // 默认显示“每日”
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [metric, setMetric] = useState<'calories' | 'protein' | 'carbs' | 'fiber' | 'fat'>('calories');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [showSavedReports, setShowSavedReports] = useState(false);

  const dayFoods = useMemo(
    () => foods.filter((f) => f.date === selectedDate),
    [foods, selectedDate]
  );

  const totals = useMemo(() => {
    const sum = dayFoods.reduce(
      (acc, cur) => ({
        calories: acc.calories + cur.calories,
        carbs: acc.carbs + cur.carbs,
        protein: acc.protein + cur.protein,
        fiber: acc.fiber + cur.fiber,
        fat: acc.fat + cur.fat
      }),
      { calories: 0, carbs: 0, protein: 0, fiber: 0, fat: 0 }
    );
    const surplus = sum.calories - settings.dailyCalorieTarget;
    return { ...sum, surplus };
  }, [dayFoods, settings.dailyCalorieTarget]);

  const chartData: ChartPoint[] = useMemo(() => {
    if (period === 'day') {
      return MEALS.map((m) => {
        const items = dayFoods.filter((f) => f.meal === m.key);
        return {
          label: m.label,
          calories: items.reduce((s, i) => s + i.calories, 0),
          protein: items.reduce((s, i) => s + i.protein, 0),
          carbs: items.reduce((s, i) => s + i.carbs, 0),
          fiber: items.reduce((s, i) => s + i.fiber, 0),
          fat: items.reduce((s, i) => s + i.fat, 0)
        };
      });
    }

    const daysCount = period === 'week' ? 7 : 30;
    const base = new Date(selectedDate + 'T00:00:00');
    const points: ChartPoint[] = [];

    const step = period === 'week' ? 1 : 5;
    for (let offset = daysCount - 1; offset >= 0; offset -= step) {
      const endD = new Date(base);
      endD.setDate(base.getDate() - offset);
      const startD = new Date(endD);
      startD.setDate(endD.getDate() - (step - 1));

      const startStr = startD.toISOString().slice(0, 10);
      const endStr = endD.toISOString().slice(0, 10);

      const matched = foods.filter((f) => f.date >= startStr && f.date <= endStr);
      const divisor = period === 'week' ? 1 : step;

      points.push({
        label: endStr.slice(5),
        calories: matched.reduce((s, i) => s + i.calories, 0) / divisor,
        protein: matched.reduce((s, i) => s + i.protein, 0) / divisor,
        carbs: matched.reduce((s, i) => s + i.carbs, 0) / divisor,
        fiber: matched.reduce((s, i) => s + i.fiber, 0) / divisor,
        fat: matched.reduce((s, i) => s + i.fat, 0) / divisor
      });
    }
    return points;
  }, [period, selectedDate, dayFoods, foods]);

  const openAddModal = (meal: MealType) => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, meal });
    setShowForm(true);
  };

  const openEditModal = (entry: FoodEntry) => {
    setEditingId(entry.id);
    setForm({
      meal: entry.meal,
      name: entry.name,
      weightGrams: String(entry.weightGrams),
      calories: String(entry.calories),
      carbs: String(entry.carbs),
      protein: String(entry.protein),
      fiber: String(entry.fiber),
      fat: String(entry.fat)
    });
    setShowForm(true);
  };

  const handleSaveFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    const payload: FoodEntry = {
      id: editingId || `food-${Date.now()}`,
      date: selectedDate,
      meal: form.meal,
      name: form.name.trim(),
      weightGrams: parseOptionalNumber(form.weightGrams) ?? 0,
      calories: parseOptionalNumber(form.calories) ?? 0,
      carbs: parseOptionalNumber(form.carbs) ?? 0,
      protein: parseOptionalNumber(form.protein) ?? 0,
      fiber: parseOptionalNumber(form.fiber) ?? 0,
      fat: parseOptionalNumber(form.fat) ?? 0
    };

    if (editingId) {
      onUpdateFoods(foods.map((f) => (f.id === editingId ? payload : f)));
    } else {
      onUpdateFoods([...foods, payload]);
    }
    setShowForm(false);
    setEditingId(null);
  };

  const handleDeleteFood = (id: string) => {
    onUpdateFoods(foods.filter((f) => f.id !== id));
  };

  const handleRunAiAnalysis = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const periodName = period === 'day' ? '每日分餐' : period === 'week' ? '近7天每周' : '近30天每月';
      const detailLines = chartData
        .map(
          (p) =>
            `${p.label}: 热量 ${Math.round(p.calories)}kcal, 蛋白质 ${p.protein.toFixed(1)}g, 碳水 ${p.carbs.toFixed(1)}g, 纤维素 ${p.fiber.toFixed(1)}g, 脂肪 ${p.fat.toFixed(1)}g`
        )
        .join('\n');
      const prompt = `日期：${selectedDate}\n分析周期：${periodName}\n目标热量：${settings.dailyCalorieTarget}kcal，目标蛋白质：${settings.dailyProteinTarget}g\n今日热量盈余：${totals.surplus >= 0 ? '+' : ''}${Math.round(totals.surplus)}kcal\n数据明细：\n${detailLines}`;

      const result = await analyzeNutritionTrend(settings, periodName, prompt);
      const newReport: DailyNutritionReport = {
        date: selectedDate,
        periodType: period,
        summaryText: result,
        savedAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      };

      const filtered = reports.filter(
        (r) => !(r.date === selectedDate && r.periodType === period)
      );
      onUpdateReports([newReport, ...filtered]);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '分析失败');
    } finally {
      setAiLoading(false);
    }
  };

  const currentReport = reports.find(
    (r) => r.date === selectedDate && r.periodType === period
  );

  return (
    <div className="space-y-4 pb-24">
      {/* 1. 总计与热量盈余看板 */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primarySoft text-primary flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">今日营养总计</h2>
              <p className="text-[11px] text-slate-400">
                目标 {settings.dailyCalorieTarget} kcal · 蛋白 {settings.dailyProteinTarget} g
              </p>
            </div>
          </div>
          <div
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              totals.surplus > 0
                ? 'bg-amber-50 text-amber-700'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            热量盈余：{totals.surplus >= 0 ? `+${Math.round(totals.surplus)}` : Math.round(totals.surplus)} kcal
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5 text-center">
          <div className="bg-slate-50 rounded-xl p-2">
            <div className="text-[11px] text-slate-400">总热量</div>
            <div className="text-sm font-bold text-slate-800 mt-0.5">
              {Math.round(totals.calories)}
            </div>
            <div className="text-[10px] text-slate-400">kcal</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-2">
            <div className="text-[11px] text-slate-400">蛋白质</div>
            <div className="text-sm font-bold text-blue-600 mt-0.5">
              {totals.protein.toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-400">g</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-2">
            <div className="text-[11px] text-slate-400">碳水</div>
            <div className="text-sm font-bold text-amber-600 mt-0.5">
              {totals.carbs.toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-400">g</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-2">
            <div className="text-[11px] text-slate-400">纤维素</div>
            <div className="text-sm font-bold text-emerald-600 mt-0.5">
              {totals.fiber.toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-400">g</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-2">
            <div className="text-[11px] text-slate-400">脂肪</div>
            <div className="text-sm font-bold text-rose-600 mt-0.5">
              {totals.fat.toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-400">g</div>
          </div>
        </div>
      </div>

      {/* 2. 日 / 周 / 月 营养素折线图 + AI 分析每日存档 */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs">
            {(['day', 'week', 'month'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-2.5 py-1 rounded-md font-medium transition ${
                  period === p
                    ? 'bg-white text-primary shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {p === 'day' ? '每日' : p === 'week' ? '每周' : '每月'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowSavedReports(!showSavedReports)}
              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
              title="历史保存的AI分析"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              onClick={handleRunAiAnalysis}
              disabled={aiLoading}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium shadow-sm active:scale-95 transition disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {aiLoading ? '分析中...' : 'AI 分析并保存'}
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { k: 'calories', l: '热量' },
              { k: 'protein', l: '蛋白质' },
              { k: 'carbs', l: '碳水' },
              { k: 'fiber', l: '纤维素' },
              { k: 'fat', l: '脂肪' }
            ] as const
          ).map((item) => (
            <button
              key={item.k}
              onClick={() => setMetric(item.k)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap border ${
                metric === item.k
                  ? 'border-primary bg-primarySoft text-primary'
                  : 'border-slate-200 text-slate-500'
              }`}
            >
              {item.l}
            </button>
          ))}
        </div>

        <NutritionLineChart data={chartData} metric={metric} />

        {aiError && (
          <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 text-xs">
            {aiError}
          </div>
        )}

        {currentReport && (
          <div className="p-3 rounded-xl bg-primarySoft/70 border border-primary/20 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-primary font-semibold">
              <span>AI 营养评估报告（已自动保存）</span>
              <span>{currentReport.date} {currentReport.savedAt}</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {currentReport.summaryText}
            </p>
          </div>
        )}

        {showSavedReports && (
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="text-xs font-semibold text-slate-600">
              已保存的 AI 分析存档（{reports.length} 条）
            </div>
            {reports.length === 0 ? (
              <p className="text-xs text-slate-400">暂无保存的分析记录</p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2">
                {reports.map((r, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-50 text-xs space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>
                        {r.date} · {r.periodType === 'day' ? '每日' : r.periodType === 'week' ? '每周' : '每月'}
                      </span>
                      <span>{r.savedAt}</span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-line">{r.summaryText}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. 早餐 / 午餐 / 晚餐 / 加餐 */}
      {MEALS.map((meal) => {
        const items = dayFoods.filter((f) => f.meal === meal.key);
        const mealCal = items.reduce((s, i) => s + i.calories, 0);
        return (
          <div
            key={meal.key}
            className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100"
          >
            <div className="flex items-center justify-between mb-2.5">
              <div>
                <span className="text-sm font-bold text-slate-800">{meal.label}</span>
                <span className="ml-2 text-xs text-slate-400">
                  {Math.round(mealCal)} kcal
                </span>
              </div>
              <button
                onClick={() => openAddModal(meal.key)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primarySoft text-primary text-xs font-semibold active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                添加食物
              </button>
            </div>

            {items.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">暂无记录，点击右上角添加</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-800 truncate">
                          {item.name}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-medium shrink-0">
                          {item.weightGrams} g
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {item.calories} kcal · 蛋 {item.protein}g · 碳 {item.carbs}g · 纤 {item.fiber}g · 脂 {item.fat}g
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-primary"
                        title="编辑食物"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteFood(item.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                        title="删除食物"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* 4. 新增 / 编辑食物弹窗（支持先清空再自由输入） */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={handleSaveFood}
            className="bg-white w-full max-w-md rounded-2xl p-4 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800">
                {editingId ? '编辑食物条目' : '记录食物营养'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {MEALS.map((m) => (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => setForm({ ...form, meal: m.key })}
                  className={`py-1.5 rounded-lg text-xs font-medium border ${
                    form.meal === m.key
                      ? 'bg-primary text-white border-primary'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs text-slate-500 mb-1">食物名称 *</label>
                <input
                  type="text"
                  required
                  placeholder="例如：鸡胸肉"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">重量 (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可留空或填数字"
                  value={form.weightGrams}
                  onChange={(e) => setForm({ ...form, weightGrams: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">热量 (kcal)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空后输入"
                  value={form.calories}
                  onChange={(e) => setForm({ ...form, calories: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">蛋白质 (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空后输入"
                  value={form.protein}
                  onChange={(e) => setForm({ ...form, protein: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">碳水化合物 (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空后输入"
                  value={form.carbs}
                  onChange={(e) => setForm({ ...form, carbs: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">纤维素 (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空后输入"
                  value={form.fiber}
                  onChange={(e) => setForm({ ...form, fiber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-slate-500 mb-1">脂肪 (g)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空后输入"
                  value={form.fat}
                  onChange={(e) => setForm({ ...form, fat: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99]"
            >
              <Check className="w-4 h-4" />
              {editingId ? '保存修改' : '确认添加'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
