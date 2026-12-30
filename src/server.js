import express from "express";
import dotenv from "dotenv";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "../public")));

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
const gemini = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;

// The server receives only the panorama image, never the hidden target coordinates.
// Keep the target in the browser's round state until all guesses are locked.
app.post("/api/guess", async (req, res) => {
  const { imageDataUrl } = req.body || {};
  if (!imageDataUrl || !/^data:image\/(jpeg|png|webp);base64,/.test(imageDataUrl)) {
    return res.status(400).json({ error: "Нужна картинка текущего раунда." });
  }
  const base64 = imageDataUrl.split(",")[1];
  const mimeType = imageDataUrl.match(/^data:(image\/(?:jpeg|png|webp));/)[1];
  const prompt = `Ты участник GeoGuessr. По изображению оцени вероятную локацию.
Верни только JSON: {"country":"страна или неизвестно","region":"регион или неизвестно","latitude":число или null,"longitude":число или null,"reason":"краткие визуальные признаки"}.
Не утверждай точность, если данных мало. Не используй внешние подсказки.`;

  const tasks = [];
  if (openai) tasks.push((async () => {
    try {
      const r = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } }
        ] }]
      });
      return { model: "GPT", ...JSON.parse(r.choices[0].message.content) };
    } catch { return { model: "GPT", error: "Не удалось получить ответ. Проверь API-ключ и доступ к модели." }; }
  })());
  if (gemini) tasks.push((async () => {
    try {
      const model = gemini.getGenerativeModel({ model: "gemini-2.0-flash" });
      const r = await model.generateContent([{ text: prompt }, { inlineData: { data: base64, mimeType } }]);
      const raw = r.response.text().replace(/```json|```/g, "").trim();
      return { model: "Gemini", ...JSON.parse(raw) };
    } catch { return { model: "Gemini", error: "Не удалось получить ответ. Проверь API-ключ и доступ к модели." }; }
  })());

  if (!tasks.length) return res.status(503).json({ error: "Добавь хотя бы один API-ключ в .env." });
  res.json({ results: await Promise.all(tasks) });
});

app.get("/config.js", (_req, res) => {
  res.type("application/javascript").send(
    `window.GOOGLE_MAPS_API_KEY=${JSON.stringify(process.env.GOOGLE_MAPS_API_KEY || "")};`
  );
});

app.listen(process.env.PORT || 3000, () => console.log(`Arena: http://localhost:${process.env.PORT || 3000}`));
