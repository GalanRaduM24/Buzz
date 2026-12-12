import { GoogleGenAI } from "@google/genai";

const key = process.env.GEMINI_API_KEY?.trim();
if (!key) {
  console.error("Set GEMINI_API_KEY in a private server environment before running this probe.");
  process.exit(2);
}
const primary = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const fast = process.env.GEMINI_FAST_MODEL || "gemini-3.1-flash-lite";
const ai = new GoogleGenAI({ apiKey: key, httpOptions: { timeout: 20_000, retryOptions: { attempts: 1 } } });
try {
  const models = [];
  for await (const model of await ai.models.list({ config: { pageSize: 100 } })) {
    if (model.name?.includes("gemini") && model.supportedActions?.includes("generateContent")) {
      models.push(model.name.replace(/^models\//, ""));
    }
  }
  console.log("Gemini generateContent models available to this key:", models.join(", "));
  for (const model of new Set([primary, fast])) {
    if (!models.includes(model)) throw new Error("model_unavailable");
    const result = await ai.models.generateContent({
      model,
      contents: "Set ok to true.",
      config: {
        abortSignal: AbortSignal.timeout(20_000),
        responseMimeType: "application/json",
        responseJsonSchema: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"] },
      },
    });
    if (JSON.parse(result.text ?? "{}").ok !== true) throw new Error("invalid_structured_output");
    console.log("Structured inference verified:", result.modelVersion || model);
  }
} catch (error) {
  console.error("Gemini probe failed:", Number.isInteger(error.status) ? `HTTP ${error.status}` :
    ["model_unavailable", "invalid_structured_output"].includes(error.message) ? error.message : "request_failed");
  process.exitCode = 1;
}
