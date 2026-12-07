import React, { useMemo, useRef, useState } from 'react';
import {
  FileUp,
  Sparkles,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  FileText
} from 'lucide-react';
import {
  ApiSettings,
  ScheduleColor,
  ScheduleEvent
} from '../types/models';
import { extractTextFromFile } from '../utils/docParser';
import { parseScheduleFromText } from '../utils/aiService';

interface Props {
  selectedDate: string;
  onSelectDate: (d: string) => void;
  schedules: ScheduleEvent[];
  onUpdateSchedules: (next: ScheduleEvent[]) => void;
  settings: ApiSettings;
}

const COLOR_STYLES: Record<
  ScheduleColor,
  { label: string; dot: string; bar: string; bg: string; text: string }
> = {
  blue: {
    label: '学习/工作',
    dot: 'bg-blue-500',
    bar: 'border-l-blue-500',
    bg: 'bg-blue-50/80',
    text: 'text-blue-900'
  },
  emerald: {
    label: '健身运动',
    dot: 'bg-emerald-500',
    bar: 'border-l-emerald-500',
    bg: 'bg-emerald-50/80',
    text: 'text-emerald-900'
  },
  amber: {
    label: '饮食/生活',
    dot: 'bg-amber-500',
    bar: 'border-l-amber-500',
    bg: 'bg-amber-50/80',
    text: 'text-amber-900'
  },
  rose: {
    label: '重要截止',
    dot: 'bg-rose-500',
    bar: 'border-l-rose-500',
    bg: 'bg-rose-50/80',
    text: 'text-rose-900'
  },
  purple: {
    label: '其他安排',
    dot: 'bg-purple-500',
    bar: 'border-l-purple-500',
    bg: 'bg-purple-50/80',
    text: 'text-purple-900'
  }
};

export const SchedulePage: React.FC<Props> = ({
  selectedDate,
  onSelectDate,
  schedules,
  onUpdateSchedules,
  settings
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawPlanText, setRawPlanText] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [showImportBox, setShowImportBox] = useState(false);

  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  const [isNewEvent, setIsNewEvent] = useState(false);

  const calendarDays = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(y, m, 0).getDate();

    const cells: { dateStr: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [selectedDate]);

  const dayEvents = useMemo(
    () =>
      schedules
        .filter((s) => s.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [schedules, selectedDate]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(`正在解析文件：${file.name}...`);
    try {
      const text = await extractTextFromFile(file);
      setRawPlanText(text);
      setShowImportBox(true);
      setStatusMsg(`已提取 ${file.name}（共 ${text.length} 字），点击“AI 自动规划日程”即可填入`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '文件解析失败');
    } finally {
      e.target.value = '';
    }
  };

  const handleAiGenerateSchedules = async () => {
    if (!rawPlanText.trim()) {
      setStatusMsg('请先上传 Word/PDF 文件或粘贴计划文本');
      return;
    }
    setAiParsing(true);
    setStatusMsg('AI 正在识别日期、时间与分类并自动排版...');
    try {
      const extracted = await parseScheduleFromText(
        settings,
        selectedDate,
        rawPlanText
      );
      const created: ScheduleEvent[] = extracted.map((item, idx) => ({
        ...item,
        id: `sch-${Date.now()}-${idx}`
      }));
      onUpdateSchedules([...schedules, ...created]);
      setStatusMsg(`成功识别并保存了 ${created.length} 条日程！`);
      setRawPlanText('');
      setShowImportBox(false);
      if (created[0]?.date) {
        onSelectDate(created[0].date);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'AI 识别失败');
    } finally {
      setAiParsing(false);
    }
  };

  const openNewSchedule = () => {
    setIsNewEvent(true);
    setEditingEvent({
      id: `sch-${Date.now()}`,
      title: '',
      date: selectedDate,
      startTime: '09:00',
      endTime: '10:00',
      color: 'blue',
      category: '学习',
      notes: ''
    });
  };

  const saveScheduleModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !editingEvent.title.trim()) return;
    if (isNewEvent) {
      onUpdateSchedules([...schedules, editingEvent]);
    } else {
      onUpdateSchedules(
        schedules.map((s) => (s.id === editingEvent.id ? editingEvent : s))
      );
    }
    setEditingEvent(null);
  };

  const deleteSchedule = (id: string) => {
    onUpdateSchedules(schedules.filter((s) => s.id !== id));
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-xs font-semibold text-rose-500">
              {selectedDate.slice(0, 4)} 年
            </div>
            <div className="text-xl font-bold text-slate-900">
              {Number(selectedDate.slice(5, 7))} 月日程
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf,.txt,.md"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-primarySoft text-primary text-xs font-semibold active:scale-95 transition"
            >
              <FileUp className="w-3.5 h-3.5" />
              导入 Word/PDF
            </button>
            <button
              onClick={() => setShowImportBox(!showImportBox)}
              className="p-1.5 rounded-xl bg-slate-100 text-slate-600"
              title="粘贴计划文本"
            >
              <FileText className="w-4 h-4" />
            </button>
            <button
              onClick={openNewSchedule}
              className="p-1.5 rounded-xl bg-primary text-white shadow-sm"
              title="手动新建日程"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-400 mb-1.5">
          {['日', '一', '二', '三', '四', '五', '六'].map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1 text-center">
          {calendarDays.map((cell, idx) => {
            if (!cell.dateStr) return <div key={idx} className="h-10" />;
            const isSelected = cell.dateStr === selectedDate;
            const eventsOnDay = schedules.filter((s) => s.date === cell.dateStr);
            const uniqueColors = Array.from(
              new Set(eventsOnDay.map((e) => e.color))
            ).slice(0, 3);

            return (
              <button
                key={cell.dateStr}
                onClick={() => onSelectDate(cell.dateStr!)}
                className="h-10 flex flex-col items-center justify-center rounded-xl transition"
              >
                <span
                  className={`w-7 h-7 flex items-center justify-center rounded-full text-xs font-semibold ${
                    isSelected
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cell.dayNum}
                </span>
                <div className="flex gap-0.5 h-1.5 mt-0.5">
                  {uniqueColors.map((c) => (
                    <span
                      key={c}
                      className={`w-1.5 h-1.5 rounded-full ${COLOR_STYLES[c].dot}`}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {(showImportBox || statusMsg) && (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-primary/20 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              AI 智能日程解析（支持 Word / PDF / 文本）
            </span>
            <button
              onClick={() => {
                setShowImportBox(false);
                setStatusMsg('');
              }}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {showImportBox && (
            <>
              <textarea
                rows={4}
                placeholder="可在此粘贴今日/本月学习计划、考试安排，或点击上方“导入 Word/PDF”自动读取文档内容..."
                value={rawPlanText}
                onChange={(e) => setRawPlanText(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-primary"
              />
              <button
                onClick={handleAiGenerateSchedules}
                disabled={aiParsing}
                className="w-full py-2 rounded-xl bg-primary text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiParsing ? 'AI 正在识别并划分颜色...' : 'AI 自动识别并填入日程表'}
              </button>
            </>
          )}

          {statusMsg && (
            <div className="text-xs text-primary bg-primarySoft px-3 py-2 rounded-xl">
              {statusMsg}
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            {selectedDate} 日程安排（{dayEvents.length} 项）
          </h3>
          <div className="flex gap-1.5">
            {(Object.keys(COLOR_STYLES) as ScheduleColor[]).map((c) => (
              <span
                key={c}
                className="flex items-center gap-1 text-[10px] text-slate-400"
              >
                <i className={`w-2 h-2 rounded-full ${COLOR_STYLES[c].dot}`} />
                {COLOR_STYLES[c].label.slice(0, 2)}
              </span>
            ))}
          </div>
        </div>

        {dayEvents.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            当天暂无日程，可点击右上角导入 Word/PDF 或手动新建
          </div>
        ) : (
          <div className="space-y-2.5">
            {dayEvents.map((ev) => {
              const style = COLOR_STYLES[ev.color] || COLOR_STYLES.blue;
              return (
                <div key={ev.id} className="flex items-stretch gap-3">
                  <div className="w-12 text-right shrink-0 pt-1">
                    <div className="text-xs font-bold text-slate-700">
                      {ev.startTime}
                    </div>
                    <div className="text-[10px] text-slate-400">{ev.endTime}</div>
                  </div>

                  <div
                    className={`flex-1 rounded-xl p-3 border-l-4 ${style.bar} ${style.bg} flex items-start justify-between gap-2`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-sm font-bold ${style.text} truncate`}>
                          {ev.title}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/80 text-slate-600 shrink-0">
                          {ev.category}
                        </span>
                      </div>
                      {ev.notes && (
                        <p className="text-xs text-slate-600 mt-1">{ev.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          setIsNewEvent(false);
                          setEditingEvent({ ...ev });
                        }}
                        className="p-1 rounded-lg text-slate-500 hover:bg-white/80"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteSchedule(ev.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-white/80"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {editingEvent && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={saveScheduleModal}
            className="bg-white w-full max-w-md rounded-2xl p-4 space-y-3 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800">
                {isNewEvent ? '新建日程' : '编辑日程'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingEvent(null)}
                className="p-1 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">日程标题 *</label>
              <input
                type="text"
                required
                value={editingEvent.title}
                onChange={(e) =>
                  setEditingEvent({ ...editingEvent, title: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">日期</label>
                <input
                  type="date"
                  value={editingEvent.date}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, date: e.target.value })
                  }
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">开始时间</label>
                <input
                  type="time"
                  value={editingEvent.startTime}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, startTime: e.target.value })
                  }
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">结束时间</label>
                <input
                  type="time"
                  value={editingEvent.endTime}
                  onChange={(e) =>
                    setEditingEvent({ ...editingEvent, endTime: e.target.value })
                  }
                  className="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">颜色标签划分</label>
              <div className="flex gap-2">
                {(Object.keys(COLOR_STYLES) as ScheduleColor[]).map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setEditingEvent({ ...editingEvent, color: c })}
                    className={`flex-1 py-1.5 rounded-xl border text-[11px] flex flex-col items-center gap-1 ${
                      editingEvent.color === c
                        ? 'border-slate-800 bg-slate-50 font-bold'
                        : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full ${COLOR_STYLES[c].dot}`} />
                    {COLOR_STYLES[c].label.slice(0, 2)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">备注</label>
              <input
                type="text"
                placeholder="可选备注信息"
                value={editingEvent.notes || ''}
                onChange={(e) =>
                  setEditingEvent({ ...editingEvent, notes: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              保存日程
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
