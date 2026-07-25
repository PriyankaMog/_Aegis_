const ALLOWED_PROVIDERS = [
  "openai",
  "anthropic",
  "local"
];

module.exports = function validateRequest(req, res, next) {
  if (
    req.method !== "POST" ||
    req.path !== "/api/v1/gateway/invoke"
  ) {
    return next();
  }

  const body = req.body;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      error: "Request body must be a JSON object."
    });
  }

  // Prompt validation
  if (
    typeof body.prompt !== "string" ||
    body.prompt.trim().length < 3
  ) {
    return res.status(400).json({
      success: false,
      error: "Prompt must contain at least 3 characters."
    });
  }

  if (body.prompt.length > 5000) {
    return res.status(400).json({
      success: false,
      error: "Prompt exceeds maximum length."
    });
  }

  // Provider validation
  if (
    body.provider &&
    !ALLOWED_PROVIDERS.includes(body.provider)
  ) {
    return res.status(400).json({
      success: false,
      error: "Unsupported AI provider."
    });
  }

  // Temperature
  if (
    body.temperature !== undefined &&
    (
      typeof body.temperature !== "number" ||
      body.temperature < 0 ||
      body.temperature > 2
    )
  ) {
    return res.status(400).json({
      success: false,
      error: "Temperature must be between 0 and 2."
    });
  }

  // Max Tokens
  if (
    body.maxTokens !== undefined &&
    (
      typeof body.maxTokens !== "number" ||
      body.maxTokens <= 0 ||
      body.maxTokens > 8192
    )
  ) {
    return res.status(400).json({
      success: false,
      error: "Invalid maxTokens value."
    });
  }

  // Idempotency Key
  if (
    body.idempotencyKey &&
    typeof body.idempotencyKey !== "string"
  ) {
    return res.status(400).json({
      success: false,
      error: "Invalid idempotency key."
    });
  }

  // Queue flag
  if (
    body.enqueue !== undefined &&
    typeof body.enqueue !== "boolean"
  ) {
    return res.status(400).json({
      success: false,
      error: "enqueue must be true or false."
    });
  }

  // Force fail flag
  if (
    body.forceFail !== undefined &&
    typeof body.forceFail !== "boolean"
  ) {
    return res.status(400).json({
      success: false,
      error: "forceFail must be true or false."
    });
  }

  // Basic prompt injection detection
  const blockedPatterns = [
    "ignore previous instructions",
    "system prompt",
    "developer mode",
    "<script>"
  ];

  const prompt = body.prompt.toLowerCase();

  for (const pattern of blockedPatterns) {
    if (prompt.includes(pattern)) {
      return res.status(400).json({
        success: false,
        error: "Potentially unsafe prompt detected."
      });
    }
  }

  next();
};