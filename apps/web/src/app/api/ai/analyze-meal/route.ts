import { NextRequest, NextResponse } from 'next/server';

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isRetryable = (s: number) => s === 404 || s === 408 || s === 429 || s >= 500;

function stripDataUrl(input: string, fallbackMime = 'image/jpeg') {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (match && match[1] && match[2]) {
    return { mime: match[1], data: match[2] };
  }
  return { mime: fallbackMime, data: input };
}

function parseJsonObject(rawText: string) {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const slice = start !== -1 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice) as Record<string, unknown>;
}

async function discoverGeminiModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const candidates = (json.models ?? [])
      .filter(
        (m) =>
          m.name &&
          m.supportedGenerationMethods?.includes('generateContent') &&
          !/tts|embedding|aqa|imagen|veo|audio|robotics|computer-use/i.test(m.name),
      )
      .map((m) => m.name!.replace(/^models\//, ''));
    return [
      ...candidates.filter((n) => /flash/i.test(n) && /lite/i.test(n)),
      ...candidates.filter((n) => /flash/i.test(n) && !/lite/i.test(n)),
      ...candidates.filter((n) => !/flash/i.test(n)),
    ];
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
    parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
  }

  const sendToModel = (model: string) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(25_000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    });

  const tried = new Set<string>();
  let res: Response | null = null;
  for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
    tried.add(model);
    res = await sendToModel(model);
    if (res.ok || !isRetryable(res.status)) break;
    await sleep(500);
  }
  if (!res || (!res.ok && isRetryable(res.status))) {
    const discovered = await discoverGeminiModels(params.apiKey);
    for (const model of discovered) {
      if (tried.has(model)) continue;
      tried.add(model);
      res = await sendToModel(model);
      if (res.ok || !isRetryable(res.status)) break;
      if (tried.size >= 5) break;
      await sleep(500);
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
      throw new Error('เซิร์ฟเวอร์ Google Gemini มีผู้ใช้งานหนาแน่นชั่วคราว (HTTP 503) กรุณารอสักครู่แล้วลองใหม่');
    }
    throw new Error(`Gemini API ตอบกลับผิดพลาด (HTTP ${status})`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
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
      throw new Error('OpenAI API เกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่');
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

/**
 * Same-origin stateless BYOK proxy for iOS Safari / PWA compatibility.
 * Avoids cross-origin CORS preflight and browser AdBlock/ITP blocking of AI domains.
 * The user's API key is NEVER logged or stored.
 */
export async function POST(req: NextRequest) {
  let body: {
    provider?: string;
    api_key?: string;
    text?: string;
    image_base64?: string;
    mime_type?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { message: 'รูปแบบข้อมูลไม่ถูกต้อง หรือรูปภาพมีขนาดใหญ่เกินไป' },
      { status: 400 },
    );
  }

  const provider = body.provider === 'openai' ? 'openai' : 'gemini';
  const apiKey = (body.api_key ?? '').replace(/[^\x21-\x7E]/g, '').trim();

  if (!apiKey || apiKey.length < 10) {
    return NextResponse.json(
      { message: 'กรุณากรอก API Key ที่ถูกต้องก่อนเริ่มวิเคราะห์อาหาร' },
      { status: 400 },
    );
  }

  if (!body.text?.trim() && !body.image_base64) {
    return NextResponse.json(
      { message: 'กรุณาแนบรูปภาพอาหารหรือพิมพ์ชื่อเมนูอย่างน้อย 1 อย่าง' },
      { status: 400 },
    );
  }

  try {
    const raw =
      provider === 'openai'
        ? await callOpenAi({
            apiKey,
            text: body.text,
            imageBase64: body.image_base64,
            mimeType: body.mime_type,
          })
        : await callGemini({
            apiKey,
            text: body.text,
            imageBase64: body.image_base64,
            mimeType: body.mime_type,
          });

    const parsed = parseJsonObject(raw);
    const items = Array.isArray(parsed.items)
      ? parsed.items
          .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
          .map((i) => ({
            name: String(i.name ?? ''),
            grams: Number(i.grams) || 0,
            kcal: Number(i.kcal) || 0,
          }))
      : [];

    const confidence =
      parsed.confidence === 'high' || parsed.confidence === 'low' ? parsed.confidence : 'medium';

    return NextResponse.json({
      provider,
      result: {
        meal_name: String(parsed.meal_name || 'เมนูอาหาร'),
        estimated_grams: Number(parsed.estimated_grams) || 250,
        kcal: Number(parsed.kcal) || 0,
        protein_g: Number(parsed.protein_g) || 0,
        carbs_g: Number(parsed.carbs_g) || 0,
        fat_g: Number(parsed.fat_g) || 0,
        confidence,
        items,
        note: String(parsed.note || 'ค่าประมาณการจาก AI ควรตรวจสอบตัวเลขก่อนบันทึก'),
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'ไม่สามารถวิเคราะห์อาหารด้วย AI ได้ในขณะนี้';
    return NextResponse.json({ message }, { status: 502 });
  }
}
