import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../lib/auth.js';
import { createRateLimiter } from '../lib/rateLimit.js';

const analyzeBodySchema = z.object({
  provider: z.enum(['gemini', 'openai']).optional(),
  api_key: z.string().max(300).optional(),
  text: z.string().max(500).optional(),
  image_base64: z.string().max(6_500_000).optional(),
  mime_type: z.string().max(60).optional(),
});

const aiResultSchema = z.object({
  meal_name: z.string().min(1).max(160),
  estimated_grams: z.number().min(1).max(5000),
  kcal: z.number().min(0).max(10000),
  protein_g: z.number().min(0).max(1000),
  carbs_g: z.number().min(0).max(2000),
  fat_g: z.number().min(0).max(1000),
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  items: z
    .array(
      z.object({
        name: z.string().max(120),
        grams: z.number().min(0),
        kcal: z.number().min(0),
      }),
    )
    .default([]),
  note: z.string().max(300).default('ค่าประมาณการจาก AI ควรตรวจสอบและปรับปริมาณก่อนบันทึก'),
});

const SYSTEM_PROMPT = `คุณเป็นนักโภชนาการผู้ช่วยวิเคราะห์อาหารสำหรับแอป PuenKhumKal (เพื่อนคุมแคล)
วิเคราะห์อาหารจากรูปภาพและ/หรือข้อความที่ได้รับ แล้วตอบกลับเป็น JSON เท่านั้น (ห้ามใส่ markdown code fence) ตามโครงสร้างนี้:
{
  "meal_name": "ชื่อเมนูภาษาไทยสั้นชัดเจน",
  "estimated_grams": 300,
  "kcal": 480,
  "protein_g": 28,
  "carbs_g": 55,
  "fat_g": 16,
  "confidence": "high" | "medium" | "low",
  "items": [
    { "name": "ชื่อวัตถุดิบ", "grams": 150, "kcal": 200 }
  ],
  "note": "หมายเหตุสั้น ๆ ภาษาไทยเรื่องข้อจำกัดการประมาณ เช่น น้ำมัน/เครื่องปรุง"
}`;

function parseJsonObject(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return JSON.parse(cleaned.slice(start, end + 1));
  }
  return JSON.parse(cleaned);
}

function stripDataUrl(input: string, fallbackMime = 'image/jpeg'): { data: string; mime: string } {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (match && match[1] && match[2]) {
    return { mime: match[1], data: match[2] };
  }
  return { mime: fallbackMime, data: input };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableGeminiStatus(status: number): boolean {
  return status === 404 || status === 408 || status === 429 || status >= 500;
}

async function discoverGeminiModels(apiKey: string): Promise<string[]> {
  try {
    const listRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models',
      {
        headers: { 'x-goog-api-key': apiKey },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!listRes.ok) return [];
    const listJson = (await listRes.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const candidates = (listJson.models ?? [])
      .filter(
        (m) =>
          m.name &&
          m.supportedGenerationMethods?.includes('generateContent') &&
          !/tts|embedding|aqa|imagen|veo|audio|robotics|computer-use/i.test(m.name),
      )
      .map((m) => m.name!.replace(/^models\//, ''));

    // Prioritize flash-lite & flash models (separate serving pools when flagship model hits 503)
    const lite = candidates.filter((n) => /flash/i.test(n) && /lite/i.test(n));
    const flash = candidates.filter((n) => /flash/i.test(n) && !/lite/i.test(n));
    const others = candidates.filter((n) => !/flash/i.test(n));
    return [...lite, ...flash, ...others];
  } catch {
    return [];
  }
}

async function callGemini(params: {
  apiKey: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<string> {
  const parts: Array<Record<string, unknown>> = [
    {
      text: `${SYSTEM_PROMPT}\n\nข้อมูลจากผู้ใช้: ${params.text?.trim() || 'วิเคราะห์จากรูปภาพอาหารที่แนบมา'}`,
    },
  ];
  if (params.imageBase64) {
    const img = stripDataUrl(params.imageBase64, params.mimeType);
    parts.push({
      inline_data: {
        mime_type: img.mime,
        data: img.data,
      },
    });
  }

  const sendToModel = (model: string) =>
    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(25_000),
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      },
    );

  const tried = new Set<string>();
  const initialModels = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
  let res: Response | null = null;

  for (const model of initialModels) {
    tried.add(model);
    res = await sendToModel(model);
    if (res.ok || !isRetryableGeminiStatus(res.status)) break;
    if (res.status === 503 || res.status === 429) {
      await sleep(600);
    }
  }

  // If flagship aliases returned 404 / 429 / 503 (overloaded), cascade across discovered models
  if (!res || (!res.ok && isRetryableGeminiStatus(res.status))) {
    const discovered = await discoverGeminiModels(params.apiKey);
    for (const model of discovered) {
      if (tried.has(model)) continue;
      tried.add(model);
      res = await sendToModel(model);
      if (res.ok || !isRetryableGeminiStatus(res.status)) break;
      if (tried.size >= 5) break;
      await sleep(600);
    }
  }

  if (!res || !res.ok) {
    const status = res?.status ?? 502;
    if (status === 400 || status === 401 || status === 403) {
      throw new Error('Gemini API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน');
    }
    if (status === 429) {
      throw new Error('Gemini API เกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่');
    }
    if (status === 503) {
      throw new Error(
        'เซิร์ฟเวอร์ Google Gemini มีผู้ใช้งานหนาแน่นชั่วคราว (HTTP 503) กรุณารอ 10-20 วินาทีแล้วกดวิเคราะห์อีกครั้ง',
      );
    }
    throw new Error(`Gemini API ตอบกลับผิดพลาด (HTTP ${status})`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
  };
  const partsList = json.candidates?.[0]?.content?.parts ?? [];
  const nonThought = [...partsList].reverse().find((p) => typeof p.text === 'string' && !p.thought);
  const text = nonThought?.text ?? partsList[partsList.length - 1]?.text;
  if (!text) throw new Error('ไม่ได้รับผลลัพธ์จาก Gemini API');
  return text;
}

async function callOpenAi(params: {
  apiKey: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<string> {
  const userContent: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: params.text?.trim() || 'วิเคราะห์อาหารจากรูปภาพที่แนบมาและคืนค่าเป็น JSON ตามรูปแบบที่กำหนด',
    },
  ];
  if (params.imageBase64) {
    const img = stripDataUrl(params.imageBase64, params.mimeType);
    userContent.push({
      type: 'image_url',
      image_url: { url: `data:${img.mime};base64,${img.data}` },
    });
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(25_000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('OpenAI API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน');
    }
    if (res.status === 429) {
      throw new Error('OpenAI API เกินโควตาชั่วคราว กรุณาลองใหม่อีกสักครู่');
    }
    throw new Error(`OpenAI API ตอบกลับผิดพลาด (HTTP ${res.status})`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error('ไม่ได้รับผลลัพธ์จาก OpenAI API');
  return text;
}

export async function aiRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Stateless BYOK proxy: analyzes a food photo and/or description into calories & macros.
   * The user's API key is read strictly from `x-ai-api-key` and is NEVER stored or logged.
   */
  const aiRateLimit = createRateLimiter({ name: 'ai-analyze', max: 15, windowMs: 60_000 });
  app.post(
    '/api/ai/analyze-meal',
    { preHandler: [requireAuth, aiRateLimit], bodyLimit: 10 * 1024 * 1024 },
    async (request, reply) => {
      const parsed = analyzeBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'ข้อมูลที่ส่งมาไม่ถูกต้อง หรือรูปภาพมีขนาดใหญ่เกินไป',
          statusCode: 400,
        });
      }

      const rawHeaderKey = request.headers['x-ai-api-key'];
      const rawHeaderProvider = request.headers['x-ai-provider'];
      // Sanitize invisible whitespace/non-ASCII characters from pasted API keys
      const rawKey =
        parsed.data.api_key ?? (typeof rawHeaderKey === 'string' ? rawHeaderKey : '');
      const apiKey = rawKey.replace(/[^\x21-\x7E]/g, '').trim();
      const provider =
        parsed.data.provider ?? (rawHeaderProvider === 'openai' ? 'openai' : 'gemini');

      if (!apiKey || apiKey.length < 10) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'กรุณากรอก API Key ที่ถูกต้องก่อนเริ่มวิเคราะห์อาหาร',
          statusCode: 400,
        });
      }

      if (!parsed.data.text?.trim() && !parsed.data.image_base64) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'กรุณาแนบรูปภาพอาหารหรือพิมพ์ชื่อเมนูอย่างน้อย 1 อย่าง',
          statusCode: 400,
        });
      }

      try {
        const rawResponse =
          provider === 'openai'
            ? await callOpenAi({
                apiKey,
                text: parsed.data.text,
                imageBase64: parsed.data.image_base64,
                mimeType: parsed.data.mime_type,
              })
            : await callGemini({
                apiKey,
                text: parsed.data.text,
                imageBase64: parsed.data.image_base64,
                mimeType: parsed.data.mime_type,
              });

        const result = aiResultSchema.parse(parseJsonObject(rawResponse));
        return reply.send({ provider, result });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'ไม่สามารถวิเคราะห์อาหารด้วย AI ได้ในขณะนี้';
        // Log ONLY a generic message — NEVER log headers or API key.
        app.log.warn({ provider, errorName: err instanceof Error ? err.name : 'unknown' }, 'AI meal analysis failed');
        return reply.status(502).send({
          error: 'AI Analysis Failed',
          message,
          statusCode: 502,
        });
      }
    },
  );
}
