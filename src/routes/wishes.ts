import { Router, type IRouter, type Request, type Response } from "express";
import OpenAI from "openai";

const router: IRouter = Router();

const openai = new OpenAI({
  baseURL: process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"],
  apiKey: process.env["AI_INTEGRATIONS_OPENAI_API_KEY"],
});

const RELATIONSHIP_PROMPTS: Record<string, string> = {
  family:
    "Family member. Tone: warm, loving, slightly emotional. Sound like a real family member texting. Use heart emojis like ❤️, 🎂, 🤗.",
  close_friend:
    "Close friend. Tone: playful, funny, personal. Sound like a real best friend texting — casual, a bit silly, no formal phrasing. Use lively emojis like 🎉, 🥳, 😂, 🙌.",
  casual_friend:
    "Casual friend. Tone: light, friendly, easy-going. Keep it short and warm. Use cheerful emojis like 🎂, 🎈, 😊.",
  colleague:
    "Colleague. Tone: simple and respectful, friendly but not stiff. A short, kind note. Use 1 emoji like 🎂 or 🎉.",
  boss:
    "Boss. Tone: polite but human — not robotic or overly formal. Keep it warm and brief. Use at most 1 emoji like 🎉.",
};

router.post("/wishes/generate", async (req: Request, res: Response) => {
  const { name, relationship } = req.body ?? {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "name is required" });
  }
  if (
    typeof relationship !== "string" ||
    !RELATIONSHIP_PROMPTS[relationship]
  ) {
    return res.status(400).json({ error: "invalid relationship" });
  }

  const styleGuide = RELATIONSHIP_PROMPTS[relationship];
  const prompt = `Write 2 distinct birthday wish messages for ${name}. Relationship: ${styleGuide}

Rules:
- Use simple, natural, everyday words. NO big vocabulary, NO formal or stiff phrasing.
- Sound like a real person actually texting — casual, fun, emotionally engaging where it fits.
- Each message: 1-2 short sentences.
- Address them by name (${name}).
- Include 1-3 emojis that fit the tone.
- The 2 messages must feel clearly different (one shorter/punchier, one a bit more heartfelt — or two different angles).
- Do NOT number them. Do NOT add quotes or labels.

Respond as strict JSON: {"messages": ["...", "..."]}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5-mini",
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a thoughtful writer of personalized birthday messages. Always respond with valid JSON.",
        },
        { role: "user", content: prompt },
      ],
    });

    const content = response.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);
    let messages: string[] = Array.isArray(parsed.messages)
      ? parsed.messages.filter((m: unknown) => typeof m === "string")
      : [];

    if (messages.length < 2) {
      messages = [
        `Happy birthday, ${name}! 🎂 Wishing you a day full of joy.`,
        `Happy birthday ${name}! 🎉 Hope this year brings you everything you've been hoping for.`,
      ];
    }

    return res.json({ messages: messages.slice(0, 2) });
  } catch (err) {
    req.log.error({ err }, "Failed to generate wishes");
    return res.status(500).json({
      messages: [
        `Happy birthday, ${name}! 🎂 Wishing you a wonderful day.`,
        `Happy birthday ${name}! 🎉 Hope this year is your best yet.`,
      ],
    });
  }
});

export default router;
