// Gemini provider: one generateContent call with Google Search grounding
// that returns the studio contract as JSON. Uses the same GEMINI_* settings
// as the existing live integration (server/gemini.mjs), which stays as is.
import { GoogleGenAI } from "@google/genai";
import { LiveError } from "../errors.mjs";
import { jsonSchema } from "./schema.mjs";
import { system } from "./prompts.mjs";
import {
  credential,
  logIssues,
  validate,
  settings,
  providerError,
  boundedCall,
} from "./runtime.mjs";

export class GeminiStudio {
  constructor(env = process.env) {
    this.name = "gemini";
    this.model = env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
    const key = credential(env.GEMINI_API_KEY);
    this.timeoutMs = settings(env).timeoutMs;
    this.maxTokens = settings(env).maxOutputTokens;
    this.configured = Boolean(key);
    this.client = key
      ? new GoogleGenAI({
          apiKey: key,
          httpOptions: {
            timeout: this.timeoutMs,
            retryOptions: { attempts: 1 },
          },
        })
      : null;
  }

  async run(task, schema, { image, research = !image } = {}) {
    const signal = AbortSignal.timeout(this.timeoutMs);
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
        contents: [
          {
            role: "user",
            parts: [
              ...(image
                ? [
                    {
                      inlineData: {
                        mimeType: image.mimeType,
                        data: image.data,
                      },
                    },
                  ]
                : []),
              { text: prompt },
            ],
          },
        ],
        config: {
          systemInstruction: research
            ? system
            : "Inspect only the supplied image and concept. Separate visible observations from creative hypotheses. Never invent audience metrics, sources, comments or measured performance. Say which modalities were not supplied.",
          maxOutputTokens: this.maxTokens,
          abortSignal: signal,
          ...(research ? { tools: [{ googleSearch: {} }] } : {}),
          ...config,
        },
      });
    let response;
    try {
      // Newer Gemini models accept a response schema together with Search;
      // older ones reject the combination, so fall back to JSON-in-text.
      response = await boundedCall(
        () =>
          call({
            responseMimeType: "application/json",
            responseJsonSchema: shape,
          }),
        signal,
      );
    } catch (error) {
      if (
        Number(error.status) !== 400 ||
        !research ||
        !/schema|response.*(json|mime)|structured|google.?search|grounding/i.test(
          String(error.message),
        )
      )
        throw providerError(error, "gemini");
      try {
        response = await boundedCall(() => call({}), signal);
      } catch (retryError) {
        throw providerError(retryError, "gemini");
      }
    }
    const finish = response.candidates?.[0]?.finishReason;
    if (finish === "MAX_TOKENS")
      throw new LiveError(
        502,
        "LLM_TRUNCATED",
        "Gemini ran out of output tokens before finishing the report.",
      );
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
    const parsed = validate(schema, json);
    if (!parsed.success) logIssues("gemini", parsed.error.issues, json);
    if (!parsed.success)
      throw new LiveError(
        502,
        "LLM_INVALID_OUTPUT",
        "Gemini returned a report that does not match the studio format.",
      );
    return { data: parsed.data, model: response.modelVersion || this.model };
  }
}
