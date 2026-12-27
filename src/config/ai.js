// External LLM client (Google Gemini REST API) used by the Role-Aware AI Chatbot.
// Safety rule: LLM extracts structured JSON filter intent ONLY — it NEVER generates or runs raw SQL.
// Keywords: ai, gemini, llm, external api, fetch, timeout, abort controller, no raw sql, prompt safety
const { env } = require('./env');
const AppError = require('../utils/appError');
const logger = require('../utils/logger');

const VALID_INTENTS = new Set(['search', 'filter', 'summary', 'explain', 'general']);
const VALID_STATUSES = new Set(['UNDER_REVIEW', 'ASSIGNED_IN_PROGRESS', 'COMPLETED', 'CLOSED']);

function safeParseJson(text) {
  const cleaned = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

// Sends a prompt to Gemini REST API with an AbortController timeout so slow responses never hang Express.
// Async because fetch() and res.json() are asynchronous network operations.
// Keywords: async, await, gemini fetch, timeout, 502 bad gateway, 503 service unavailable
async function callGemini(prompt, { expectJson = false } = {}) {
  if (!env.ai.apiKey) {
    throw AppError.serviceUnavailable('AI assistant is not configured. Set AI_API_KEY.');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.ai.model
  )}:generateContent?key=${encodeURIComponent(env.ai.apiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.ai.timeoutMs);

  try {
    const body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: expectJson ? 0.1 : 0.3,
        maxOutputTokens: expectJson ? 300 : 700,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      logger.error('External AI API returned non-OK status', { status: res.status, snippet: text.slice(0, 200) });
      throw AppError.badGateway('External AI service returned an error.');
    }

    const data = await res.json();
    const output = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!output) {
      throw AppError.badGateway('External AI service returned an empty response.');
    }
    return output;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'AbortError') {
      logger.warn('External AI API request timed out', { timeoutMs: env.ai.timeoutMs });
      throw AppError.serviceUnavailable('AI service timed out. Please try again later.');
    }
    logger.error('External AI API request failed', { error: error.message });
    throw AppError.badGateway('Failed to reach external AI service.');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extracts strictly validated structured search/filter intent.
 * The LLM NEVER generates or executes raw SQL.
 */
async function extractChatIntent(message, role, categories = []) {
  const categoryList = categories.map((c) => `${c.id}:${c.name}`).join(', ');
  const prompt = [
    'You are an intent extractor for CampusFix (campus facility complaint system).',
    `User role: ${role}`,
    `Available categories (id:name): ${categoryList || 'none'}`,
    'Return ONLY a valid JSON object with these optional fields:',
    '{ "intent": "search"|"filter"|"summary"|"explain"|"general", "keyword": string|null, "status": "UNDER_REVIEW"|"ASSIGNED_IN_PROGRESS"|"COMPLETED"|"CLOSED"|null, "category_id": number|null, "complaint_id": number|null, "include_users": boolean }',
    'Never output SQL or code.',
    `User message: ${JSON.stringify(message)}`,
  ].join('\n');

  const raw = await callGemini(prompt, { expectJson: true });
  let parsed = {};
  try {
    parsed = safeParseJson(raw);
  } catch {
    logger.warn('Failed to parse AI intent JSON; falling back to safe general search');
    return { intent: 'general', keyword: null, status: null, categoryId: null, complaintId: null, includeUsers: false };
  }

  const validCategoryIds = new Set(categories.map((c) => c.id));
  const intent = VALID_INTENTS.has(parsed.intent) ? parsed.intent : 'search';
  const status = VALID_STATUSES.has(parsed.status) ? parsed.status : null;
  const categoryId =
    Number.isInteger(parsed.category_id) && validCategoryIds.has(parsed.category_id) ? parsed.category_id : null;
  const complaintId = Number.isInteger(parsed.complaint_id) && parsed.complaint_id > 0 ? parsed.complaint_id : null;
  const keyword =
    typeof parsed.keyword === 'string' && parsed.keyword.trim().length > 0
      ? parsed.keyword.trim().slice(0, 100)
      : null;

  return {
    intent,
    keyword,
    status,
    categoryId,
    complaintId,
    includeUsers: role === 'ADMIN' && Boolean(parsed.include_users),
  };
}

/**
 * Generates a concise, grounded response strictly from RBAC-authorized records.
 */
async function synthesizeChatReply(message, role, authorizedContext, recentHistory = []) {
  const historyText = recentHistory
    .slice(-6)
    .map((m) => `${m.sender}: ${m.content}`)
    .join('\n');

  const prompt = [
    'You are CampusFix Assistant, a helpful campus facility complaint assistant.',
    `You are speaking to a user with role: ${role}.`,
    'Answer strictly using ONLY the authorized JSON data provided below. Do not invent complaints, statuses, users, or IDs.',
    'If no records match, say so clearly and suggest refining the search.',
    'Keep the response concise, clear, and well-structured.',
    historyText ? `Recent conversation:\n${historyText}` : '',
    `Authorized data:\n${JSON.stringify(authorizedContext).slice(0, 12000)}`,
    `User question: ${message}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return (await callGemini(prompt, { expectJson: false })).trim();
}

module.exports = { extractChatIntent, synthesizeChatReply, callGemini };
