import React, { useEffect, useMemo, useState } from 'react';
import {
  Dumbbell,
  Save,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  CalendarCog,
  Scale,
  Sparkles
} from 'lucide-react';
import {
  ApiSettings,
  DailyWorkoutRecord,
  ExerciseSetLog,
  WorkoutPlanTemplate
} from '../types/models';
import { WeightLineChart, WeightPoint } from '../components/WeightLineChart';
import { analyzeWeightTrend } from '../utils/aiService';
import { parseOptionalNumber } from '../utils/storage';

interface Props {
  selectedDate: string;
  plans: WorkoutPlanTemplate[];
  onUpdatePlans: (next: WorkoutPlanTemplate[]) => void;
  records: Record<string, DailyWorkoutRecord>;
  onUpdateRecords: (next: Record<string, DailyWorkoutRecord>) => void;
  settings: ApiSettings;
}

interface ExerciseDraft {
  id: string;
  name: string;
  weightKgStr: string;
  repsStr: string;
  setsStr: string;
}

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export const WorkoutPage: React.FC<Props> = ({
  selectedDate,
  plans,
  onUpdatePlans,
  records,
  onUpdateRecords,
  settings
}) => {
  const weekday = useMemo(
    () => new Date(selectedDate + 'T00:00:00').getDay(),
    [selectedDate]
  );

  const matchedPlan = useMemo(
    () => plans.find((p) => p.weekday === weekday),
    [plans, weekday]
  );

  const existingRecord = records[selectedDate];

  const [bodyWeightInput, setBodyWeightInput] = useState('');
  const [durationInput, setDurationInput] = useState('');
  const [exercises, setExercises] = useState<ExerciseSetLog[]>([]);
  const [saveToast, setSaveToast] = useState('');

  // 体重变化折线图周期：每周 / 每月
  const [weightPeriod, setWeightPeriod] = useState<'week' | 'month'>('week');
  const [weightAiText, setWeightAiText] = useState('');
  const [weightAiLoading, setWeightAiLoading] = useState(false);

  // 编辑或新增动作草稿（支持先清空再自由输入）
  const [draftEx, setDraftEx] = useState<ExerciseDraft | null>(null);
  const [isNewExercise, setIsNewExercise] = useState(false);

  const [managingTemplate, setManagingTemplate] = useState(false);
  const [templateTitle, setTemplateTitle] = useState('');

  useEffect(() => {
    if (existingRecord) {
      setBodyWeightInput(
        existingRecord.bodyWeightKg !== null && existingRecord.bodyWeightKg !== undefined
          ? String(existingRecord.bodyWeightKg)
          : ''
      );
      setDurationInput(
        existingRecord.durationMinutes !== null && existingRecord.durationMinutes !== undefined
          ? String(existingRecord.durationMinutes)
          : ''
      );
      setExercises(
        existingRecord.exercises.map(({ id, name, weightKg, reps, sets }) => ({
          id,
          name,
          weightKg,
          reps,
          sets
        }))
      );
    } else {
      setBodyWeightInput('');
      setDurationInput('');
      setExercises(
        matchedPlan
          ? matchedPlan.exercises.map(({ id, name, weightKg, reps, sets }) => ({
              id,
              name,
              weightKg,
              reps,
              sets
            }))
          : []
      );
    }
    setSaveToast('');
  }, [selectedDate, existingRecord, matchedPlan]);

  // 体重折线图数据（每周 / 每月）
  const weightChartData: WeightPoint[] = useMemo(() => {
    const daysCount = weightPeriod === 'week' ? 7 : 30;
    const base = new Date(selectedDate + 'T00:00:00');
    const list: WeightPoint[] = [];

    if (weightPeriod === 'week') {
      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(base);
        d.setDate(base.getDate() - i);
        const dateStr = d.toISOString().slice(0, 10);
        const rec = records[dateStr];
        list.push({
          label: dateStr.slice(5),
          weight:
            rec && rec.bodyWeightKg !== null && rec.bodyWeightKg > 0
              ? rec.bodyWeightKg
              : null
        });
      }
      return list;
    }

    // 每月视图按每5天统计有效体重均值
    const step = 5;
    for (let offset = daysCount - 1; offset >= 0; offset -= step) {
      const endD = new Date(base);
      endD.setDate(base.getDate() - offset);
      const startD = new Date(endD);
      startD.setDate(endD.getDate() - (step - 1));

      const startStr = startD.toISOString().slice(0, 10);
      const endStr = endD.toISOString().slice(0, 10);

      const vals = Object.values(records)
        .filter(
          (r) =>
            r.date >= startStr &&
            r.date <= endStr &&
            r.bodyWeightKg !== null &&
            r.bodyWeightKg > 0
        )
        .map((r) => r.bodyWeightKg as number);

      const avg =
        vals.length > 0
          ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1))
          : null;

      list.push({
        label: endStr.slice(5),
        weight: avg
      });
    }
    return list;
  }, [records, selectedDate, weightPeriod]);

  const handleSaveDailyWorkout = () => {
    const nowStr = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
    const nextRecord: DailyWorkoutRecord = {
      date: selectedDate,
      bodyWeightKg: parseOptionalNumber(bodyWeightInput),
      durationMinutes: parseOptionalNumber(durationInput),
      exercises,
      savedAt: nowStr
    };
    onUpdateRecords({
      ...records,
      [selectedDate]: nextRecord
    });
    setSaveToast(`已保存（${nowStr}）`);
    setTimeout(() => setSaveToast(''), 2500);
  };

  const openNewModal = () => {
    setIsNewExercise(true);
    setDraftEx({
      id: `ex-${Date.now()}`,
      name: '',
      weightKgStr: '',
      repsStr: '',
      setsStr: ''
    });
  };

  const openEditModal = (ex: ExerciseSetLog) => {
    setIsNewExercise(false);
    setDraftEx({
      id: ex.id,
      name: ex.name,
      weightKgStr: String(ex.weightKg),
      repsStr: String(ex.reps),
      setsStr: String(ex.sets)
    });
  };

  const saveExerciseItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftEx || !draftEx.name.trim()) return;
    const item: ExerciseSetLog = {
      id: draftEx.id,
      name: draftEx.name.trim(),
      weightKg: parseOptionalNumber(draftEx.weightKgStr) ?? 0,
      reps: parseOptionalNumber(draftEx.repsStr) ?? 0,
      sets: parseOptionalNumber(draftEx.setsStr) ?? 0
    };
    if (isNewExercise) {
      setExercises((prev) => [...prev, item]);
    } else {
      setExercises((prev) => prev.map((cur) => (cur.id === item.id ? item : cur)));
    }
    setDraftEx(null);
  };

  const deleteExerciseItem = (id: string) => {
    setExercises((prev) => prev.filter((item) => item.id !== id));
  };

  const syncToWeeklyTemplate = () => {
    const title =
      templateTitle.trim() || matchedPlan?.title || `${WEEKDAY_NAMES[weekday]}训练计划`;
    if (matchedPlan) {
      onUpdatePlans(
        plans.map((p) =>
          p.id === matchedPlan.id ? { ...p, title, exercises } : p
        )
      );
    } else {
      onUpdatePlans([
        ...plans,
        {
          id: `plan-${Date.now()}`,
          weekday,
          title,
          exercises
        }
      ]);
    }
    setManagingTemplate(false);
    setSaveToast('已更新每周固定训练计划模板');
    setTimeout(() => setSaveToast(''), 2500);
  };

  const handleAnalyzeWeight = async () => {
    setWeightAiLoading(true);
    setWeightAiText('');
    try {
      const periodLabel = weightPeriod === 'week' ? '每周（近7天）' : '每月（近30天）';
      const lines = weightChartData
        .map((p) => `${p.label}: ${p.weight !== null ? `${p.weight} kg` : '未记录'}`)
        .join('\n');
      const res = await analyzeWeightTrend(
        settings,
        periodLabel,
        `基准日期：${selectedDate}\n周期：${periodLabel}\n体重数据：\n${lines}`
      );
      setWeightAiText(res);
    } catch (err) {
      setWeightAiText(err instanceof Error ? err.message : '分析失败');
    } finally {
      setWeightAiLoading(false);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* 1. 每日体重与总训练时长独立保存卡片 */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primarySoft text-primary flex items-center justify-center">
              <Dumbbell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">每日体重与训练时长</h2>
              <p className="text-[11px] text-slate-400">
                {existingRecord?.savedAt
                  ? `上次保存时间：${existingRecord.savedAt}`
                  : '支持先清空再自由输入，点右侧保存'}
              </p>
            </div>
          </div>

          <button
            onClick={handleSaveDailyWorkout}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold shadow-sm active:scale-95 transition"
          >
            <Save className="w-3.5 h-3.5" />
            保存记录
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/60">
            <label className="block text-[11px] text-slate-500 mb-1">
              今日体重 (kg)
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="自由输入，如 53.4"
              value={bodyWeightInput}
              onChange={(e) => setBodyWeightInput(e.target.value)}
              className="w-full bg-transparent text-base font-bold text-slate-800 focus:outline-none"
            />
          </div>

          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/60">
            <label className="block text-[11px] text-slate-500 mb-1">
              总训练时长 (分钟)
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="自由输入，如 65"
              value={durationInput}
              onChange={(e) => setDurationInput(e.target.value)}
              className="w-full bg-transparent text-base font-bold text-slate-800 focus:outline-none"
            />
          </div>
        </div>

        {saveToast && (
          <div className="text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg font-medium">
            {saveToast}
          </div>
        )}
      </div>

      {/* 2. 体重变化分析折线图（每周 / 每月） */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-primarySoft text-primary flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">体重变化分析</h3>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs">
              {(['week', 'month'] as const).map((wp) => (
                <button
                  key={wp}
                  onClick={() => setWeightPeriod(wp)}
                  className={`px-2.5 py-1 rounded-md font-medium transition ${
                    weightPeriod === wp
                      ? 'bg-white text-primary shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {wp === 'week' ? '每周' : '每月'}
                </button>
              ))}
            </div>

            <button
              onClick={handleAnalyzeWeight}
              disabled={weightAiLoading}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primarySoft text-primary text-xs font-semibold active:scale-95 transition disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {weightAiLoading ? '分析中' : 'AI 分析'}
            </button>
          </div>
        </div>

        <WeightLineChart
          data={weightChartData}
          periodLabel={weightPeriod === 'week' ? '每周（近7天）' : '每月（近30天）'}
        />

        {weightAiText && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
            {weightAiText}
          </div>
        )}
      </div>

      {/* 3. 今日训练计划与可编辑器械动作列表（无完成圆圈） */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              {matchedPlan ? matchedPlan.title : `${WEEKDAY_NAMES[weekday]}自由训练`}
            </h3>
            <p className="text-[11px] text-slate-400">
              记录与编辑动作重量、次数、组数，修改后点击上方“保存记录”
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setTemplateTitle(matchedPlan?.title || '');
                setManagingTemplate(!managingTemplate);
              }}
              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
              title="设为每周固定计划"
            >
              <CalendarCog className="w-4 h-4" />
            </button>
            <button
              onClick={openNewModal}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primarySoft text-primary text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              新增动作
            </button>
          </div>
        </div>

        {managingTemplate && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              将当前列表保存为每周【{WEEKDAY_NAMES[weekday]}】默认训练计划
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="输入计划名称（如：推力日）"
                value={templateTitle}
                onChange={(e) => setTemplateTitle(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
              />
              <button
                onClick={syncToWeeklyTemplate}
                className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-medium"
              >
                覆盖模板
              </button>
            </div>
          </div>
        )}

        {exercises.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">
            今日暂无预设动作，点击“新增动作”添加训练项目
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {exercises.map((ex) => (
              <div
                key={ex.id}
                className="py-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-800 truncate">
                    {ex.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    重量 <span className="font-semibold text-slate-700">{ex.weightKg} kg</span> ·{' '}
                    次数 <span className="font-semibold text-slate-700">{ex.reps} 次</span> ·{' '}
                    组数 <span className="font-semibold text-slate-700">{ex.sets} 组</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEditModal(ex)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-primary"
                    title="编辑训练项目"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteExerciseItem(ex.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                    title="删除训练项目"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. 新增 / 编辑训练项目弹窗（支持先清空再自由输入） */}
      {draftEx && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={saveExerciseItem}
            className="bg-white w-full max-w-md rounded-2xl p-4 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800">
                {isNewExercise ? '新增训练项目' : '编辑训练项目'}
              </h3>
              <button
                type="button"
                onClick={() => setDraftEx(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">器械 / 动作名称 *</label>
              <input
                type="text"
                required
                placeholder="例如：上斜哑铃卧推"
                value={draftEx.name}
                onChange={(e) => setDraftEx({ ...draftEx, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">重量 (kg)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空输入"
                  value={draftEx.weightKgStr}
                  onChange={(e) => setDraftEx({ ...draftEx, weightKgStr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">数量 (次)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空输入"
                  value={draftEx.repsStr}
                  onChange={(e) => setDraftEx({ ...draftEx, repsStr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">组数 (组)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="可清空输入"
                  value={draftEx.setsStr}
                  onChange={(e) => setDraftEx({ ...draftEx, setsStr: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              保存项目
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
