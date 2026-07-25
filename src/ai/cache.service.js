const crypto = require("crypto");

class CacheService {
  constructor() {
    this.cache = new Map();
    this.DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes
  }

  generateKey(prompt, provider = "default") {
    return crypto
      .createHash("sha256")
      .update(`${provider}:${prompt}`)
      .digest("hex");
  }

  get(prompt, provider = "default") {
    const key = this.generateKey(prompt, provider);

    const cached = this.cache.get(key);

    if (!cached) {
      return null;
    }

    if (Date.now() > cached.expiry) {
      this.cache.delete(key);
      return null;
    }

    return cached.response;
  }

  set(prompt, provider, response, ttl = this.DEFAULT_TTL) {
    const key = this.generateKey(prompt, provider);

    this.cache.set(key, {
      response,
      expiry: Date.now() + ttl
    });

    return response;
  }

  remove(prompt, provider = "default") {
    const key = this.generateKey(prompt, provider);
    this.cache.delete(key);
  }

  clear() {
    this.cache.clear();
  }

  stats() {
    return {
      totalEntries: this.cache.size
    };
  }
}

module.exports = new CacheService();