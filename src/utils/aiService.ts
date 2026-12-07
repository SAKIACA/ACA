import { ApiSettings, ScheduleColor, ScheduleEvent } from '../types/models';

async function callChatCompletion(
  settings: ApiSettings,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (!settings.apiKey.trim()) {
    throw new Error('请先在“设置”页面填写 API Key');
  }
  const baseUrl = settings.baseUrl.replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: settings.model.trim() || 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.3
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`API 请求失败 (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('AI 返回内容为空，请检查模型名称或接口配置');
  }
  return content.trim();
}

export async function testApiConnection(settings: ApiSettings): Promise<string> {
  return callChatCompletion(
    settings,
    '你是一个连接测试助手。',
    '请简短回复“连接成功”四个字。'
  );
}

export async function analyzeNutritionTrend(
  settings: ApiSettings,
  periodLabel: string,
  dataSummary: string
): Promise<string> {
  const systemPrompt = `你是一位专业的运动营养师。请根据用户提供的${periodLabel}饮食营养数据（热量、蛋白质、碳水、纤维素、脂肪及目标对比），给出简明、实用、分条清晰的评估与调整建议（控制在250字以内，避免废话）。`;
  return callChatCompletion(settings, systemPrompt, dataSummary);
}

export async function analyzeWeightTrend(
  settings: ApiSettings,
  periodLabel: string,
  summaryText: string
): Promise<string> {
  const systemPrompt = `你是一位专业的体能与体重管理教练。请根据用户提供的${periodLabel}体重变化记录，客观分析体重波动趋势与原因可能，并给出简明可执行的调整建议（控制在200字以内）。`;
  return callChatCompletion(settings, systemPrompt, summaryText);
}

export async function parseScheduleFromText(
  settings: ApiSettings,
  referenceDate: string,
  rawText: string
): Promise<Omit<ScheduleEvent, 'id'>[]> {
  const systemPrompt = `你是一个智能日程提取助手。当前参考日期为 ${referenceDate}。
请从用户提供的计划文本（可能来自 Word 或 PDF）中提取所有日程安排，并严格输出纯 JSON 数组（不要包含 \`\`\`json 代码块或任何多余文字）。
每个对象必须包含以下字段：
- "title": string（日程标题）
- "date": string（格式 YYYY-MM-DD，若原文写“今天/明天/本周几”请基于 ${referenceDate} 推算）
- "startTime": string（格式 HH:mm，若无具体时间默认 "09:00"）
- "endTime": string（格式 HH:mm，若无具体结束时间默认开始时间加1小时）
- "category": string（如：学习、健身、饮食、工作、生活）
- "color": "blue" | "emerald" | "amber" | "rose" | "purple"（学习/工作用 blue，健身用 emerald，饮食/生活用 amber，重要截止用 rose，其他用 purple）
- "notes": string（补充备注，可为空字符串）`;

  const raw = await callChatCompletion(settings, systemPrompt, rawText.slice(0, 12000));
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) {
    throw new Error('AI 未能返回有效的日程列表');
  }

  const validColors: ScheduleColor[] = ['blue', 'emerald', 'amber', 'rose', 'purple'];
  return parsed.map((item) => ({
    title: String(item.title || '未命名日程'),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(item.date)) ? String(item.date) : referenceDate,
    startTime: /^\d{2}:\d{2}$/.test(String(item.startTime)) ? String(item.startTime) : '09:00',
    endTime: /^\d{2}:\d{2}$/.test(String(item.endTime)) ? String(item.endTime) : '10:00',
    category: String(item.category || '日程'),
    color: validColors.includes(item.color) ? item.color : 'blue',
    notes: String(item.notes || '')
  }));
}
