// Claude provider: one Messages request that researches with the web tools
// and ends by calling a strict `submit_report` tool shaped like the studio
// contract. (Structured outputs can't be combined with web search, whose
// citations are always on, so the report travels as a tool call.)
import Anthropic from "@anthropic-ai/sdk";
import { LiveError } from "../errors.mjs";
import { jsonSchema } from "./schema.mjs";
import { system } from "./prompts.mjs";

const MAX_RESUMES = 8;

export class ClaudeStudio {
  constructor(env = process.env) {
    this.name = "claude";
    this.model = env.CLAUDE_MODEL?.trim() || "claude-sonnet-5-5";
    this.effort = env.CLAUDE_EFFORT?.trim() || "medium";
    this.configured = Boolean(env.ANTHROPIC_API_KEY?.trim());
    this.client = this.configured
      ? new Anthropic({ maxRetries: 2, timeout: 10 * 60_000 })
      : null;
  }

  async run(task, schema) {
    if (!this.client)
      throw new LiveError(
        503,
        "LLM_UNCONFIGURED",
        "Set ANTHROPIC_API_KEY in .env to use Claude.",
      );
    const tools = [
      { type: "web_search_20260318", name: "web_search", max_uses: 12 },
      { type: "web_fetch_20260318", name: "web_fetch", max_uses: 12 },
      {
        name: "submit_report",
        description:
          "Submit the final report. Call it exactly once, after the research, with every field filled.",
        input_schema: jsonSchema(schema),
      },
    ];
    const messages = [
      {
        role: "user",
        content: `${task}\n\nWhen the research is done, call submit_report with the report.`,
      },
    ];
    let container;
    let nudged = false;
    let corrections = 0;
    let garbled = 0;
    for (let turn = 0; turn <= MAX_RESUMES; turn++) {
      let message;
      try {
        message = await this.client.beta.messages
          .stream({
            model: this.model,
            max_tokens: 64000,
            system,
            tools,
            tool_choice: { type: "auto" },
            output_config: { effort: this.effort },
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            ...(container ? { container } : {}),
            messages,
          })
          .finalMessage();
      } catch (error) {
        // The model can emit broken tool JSON; asking again usually works.
        if (/parse tool parameter JSON/i.test(error?.message) && !garbled++)
          continue;
        throw providerError(error);
      }
      if (message.container?.id) container = message.container.id;
      if (message.stop_reason === "refusal") {
        throw new LiveError(
          422,
          "LLM_REFUSED",
          "Claude declined this request.",
        );
      }
      const call = message.content.find(
        (b) => b.type === "tool_use" && b.name === "submit_report",
      );
      if (call) {
        const parsed = schema.safeParse(call.input);
        if (parsed.success) return { data: parsed.data, model: message.model };
        // The schema is too large for strict tools, so validate here and let
        // Claude fix the specific fields (at most twice).
        if (corrections++ >= 2)
          throw new LiveError(
            502,
            "LLM_INVALID_OUTPUT",
            "Claude returned a report that does not match the studio format.",
          );
        const issues = parsed.error.issues
          .slice(0, 20)
          .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
          .join("\n");
        messages.push({ role: "assistant", content: message.content });
        messages.push({
          role: "user",
          content: message.content
            .filter((b) => b.type === "tool_use")
            .map((b) => ({
              type: "tool_result",
              tool_use_id: b.id,
              is_error: true,
              content:
                b.id === call.id
                  ? `The report does not match the schema. Fix these fields and call submit_report again with the complete report:\n${issues}`
                  : "Not executed.",
            })),
        });
        continue;
      }
      if (message.stop_reason === "max_tokens") {
        throw new LiveError(
          502,
          "LLM_INVALID_OUTPUT",
          "Claude ran out of output tokens before finishing the report.",
        );
      }
      messages.push({ role: "assistant", content: message.content });
      if (message.stop_reason === "pause_turn") continue;
      if (nudged) break;
      nudged = true;
      messages.push({
        role: "user",
        content: "Call submit_report now with the final report.",
      });
    }
    throw new LiveError(
      502,
      "LLM_INVALID_OUTPUT",
      "Claude finished without submitting a report.",
    );
  }
}

function providerError(error) {
  if (error instanceof LiveError) return error;
  // The browser gets a short message; the terminal gets the real cause.
  console.error(
    "Claude request failed:",
    error?.status ?? "",
    error?.message ?? error,
  );
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new LiveError(
      503,
      "LLM_ACCESS",
      "Claude rejected the API key or this model is not available to the account.",
    );
  }
  if (error instanceof Anthropic.RateLimitError)
    return new LiveError(
      429,
      "LLM_RATE_LIMITED",
      "Claude rate limited the request. Retry later.",
    );
  if (error instanceof Anthropic.BadRequestError) {
    console.error("Claude bad request:", error.message);
    return new LiveError(
      502,
      "LLM_FAILED",
      `Claude rejected the request: ${error.message.slice(0, 200)}`,
    );
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError)
    return new LiveError(504, "LLM_TIMEOUT", "Claude timed out. Retry later.");
  if (error instanceof Anthropic.APIError)
    return new LiveError(
      502,
      "LLM_FAILED",
      "Claude could not complete this request.",
    );
  return new LiveError(
    502,
    "LLM_FAILED",
    "Claude could not complete this request.",
  );
}
