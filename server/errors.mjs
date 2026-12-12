export class LiveError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  toJSON() {
    return { code: this.code, message: this.message, ...(this.details === undefined ? {} : { details: this.details }) };
  }
}

export function requireCondition(condition, status, code, message) {
  if (!condition) throw new LiveError(status, code, message);
}

export function parseInput(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message }));
    throw new LiveError(400, "INVALID_REQUEST", "The request does not match the live API contract.", details);
  }
  return result.data;
}
