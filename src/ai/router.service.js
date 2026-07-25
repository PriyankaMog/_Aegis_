/**
 * ProviderRouter
 * --------------
 * Pure decision-making: given a prompt (and an optional preference),
 * decide which AI provider SHOULD handle it. This class never makes
 * a network call itself - see src/ai/providers.js for the code that
 * actually talks to OpenAI/Anthropic. Splitting "decide" from "do" is
 * what makes this easy to unit-test and easy to extend later (e.g.
 * plug in Gemini) without touching any network code.
 */
class ProviderRouter {
  constructor() {
    this.providers = {
      openai: {
        healthy: true,
        priority: 1
      },
      anthropic: {
        healthy: true,
        priority: 2
      },
      local: {
        healthy: true,
        priority: 3
      }
    };
  }

  setProviderHealth(provider, healthy) {
    if (this.providers[provider]) {
      this.providers[provider].healthy = healthy;
    }
  }

  route(prompt = "", preferredProvider = null) {
    const text = prompt.toLowerCase();

    // 1. Use preferred provider if healthy
    if (
      preferredProvider &&
      this.providers[preferredProvider] &&
      this.providers[preferredProvider].healthy
    ) {
      return {
        provider: preferredProvider,
        reason: "Preferred provider selected",
        fallback: false
      };
    }

    // 2. Coding prompts
    if (
      (text.includes("code") ||
        text.includes("bug") ||
        text.includes("debug") ||
        text.includes("algorithm")) &&
      this.providers.anthropic.healthy
    ) {
      return {
        provider: "anthropic",
        reason: "Best provider for coding",
        fallback: false
      };
    }

    // 3. Default AI provider (OpenAI)
    if (this.providers.openai.healthy) {
      return {
        provider: "openai",
        reason: "Default balanced routing",
        fallback: false
      };
    }

    // 4. Final fallback
    return {
      provider: "local",
      reason: "All cloud providers unavailable",
      fallback: true
    };
  }
}

module.exports = new ProviderRouter();