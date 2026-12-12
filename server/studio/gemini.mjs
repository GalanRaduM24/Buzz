// Gemini provider: one generateContent call with Google Search grounding
// that returns the studio contract as JSON. Uses the same GEMINI_* settings
// as the existing live integration (server/gemini.mjs), which stays as is.
import { GoogleGenAI } from "@google/genai";
import { LiveError } from "../errors.mjs";
import { jsonSchema } from "./schema.mjs";
import { system } from "./prompts.mjs";

export class GeminiStudio {
  constructor(env = process.env) {
    this.name = "gemini";
    this.model = env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
    const key = env.GEMINI_API_KEY?.trim();
    this.configured = Boolean(key);
    this.client = key
      ? new GoogleGenAI({ apiKey: key, httpOptions: { timeout: 5 * 60_000 } })
      : null;
  }

  async run(task, schema) {
    if (!this.client)
      throw new LiveError(
        503,
        "LLM_UNCONFIGURED",
        "Set GEMINI_API_KEY in .env to use Gemini.",
      );
    const shape = jsonSchema(schema);
    const prompt = `${task}\n\nReturn only a JSON object (no prose, no code fences) that matches this JSON Schema:\n${JSON.stringify(shape)}`;
    const call = (config) =>
      this.client.models.generateContent({
        model: this.model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          systemInstruction: system,
          maxOutputTokens: 32768,
          tools: [{ googleSearch: {} }],
          ...config,
        },
      });
    let response;
    try {
      // Newer Gemini models accept a response schema together with Search;
      // older ones reject the combination, so fall back to JSON-in-text.
      response = await call({
        responseMimeType: "application/json",
        responseJsonSchema: shape,
      });
    } catch (error) {
      if (Number(error.status) !== 400) throw providerError(error);
      try {
        response = await call({});
      } catch (retryError) {
        throw providerError(retryError);
      }
    }
    const text = (response.text ?? "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    let json;
    try {
      json = JSON.parse(
        text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
      );
    } catch {
      throw new LiveError(
        502,
        "LLM_INVALID_OUTPUT",
        "Gemini did not return valid JSON.",
      );
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success)
      throw new LiveError(
        502,
        "LLM_INVALID_OUTPUT",
        "Gemini returned a report that does not match the studio format.",
      );
    return { data: parsed.data, model: response.modelVersion || this.model };
  }
}

function providerError(error) {
  if (error instanceof LiveError) return error;
  const status = Number(error.status ?? error.code);
  if (status === 429)
    return new LiveError(
      429,
      "LLM_RATE_LIMITED",
      "Gemini rate limited the request. Retry later.",
    );
  if ([401, 403, 404].includes(status))
    return new LiveError(
      503,
      "LLM_ACCESS",
      "Gemini rejected the API key or the configured model is unavailable.",
    );
  if (
    error.name === "TimeoutError" ||
    error.name === "AbortError" ||
    status === 504
  )
    return new LiveError(504, "LLM_TIMEOUT", "Gemini timed out. Retry later.");
  return new LiveError(
    502,
    "LLM_FAILED",
    "Gemini could not complete this request.",
  );
}
