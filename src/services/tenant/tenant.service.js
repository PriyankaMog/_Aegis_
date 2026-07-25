const crypto = require("crypto");
const prisma = require("../../database/prisma");

/**
 * TenantService
 * -------------
 * Real, persistent tenant storage backed by Postgres via Prisma.
 * Every method here is now async (it returns a Promise) because it
 * talks to a real database over the network - every CALLER of this
 * service must use `await`, or it will get a Promise object instead
 * of the actual tenant data.
 */
class TenantService {
  async createTenant(input = {}) {
    const tenantId =
      input.tenantId ||
      `tenant-${crypto.randomUUID().slice(0, 8)}`;

    const existing = await prisma.tenant.findUnique({ where: { id: tenantId } });

    if (existing) {
      throw new Error("Tenant already exists.");
    }

    const tenant = await prisma.tenant.create({
      data: {
        id: tenantId,
        name: input.name || "Unnamed Tenant",
        plan: (input.plan || "bronze").toLowerCase(),
        // 24 random bytes -> 48 hex characters. Long and random enough
        // that guessing it isn't feasible.
        apiKey: crypto.randomBytes(24).toString("hex"),
        status: "active",
        requestCount: 0
      }
    });

    return tenant;
  }

  async listTenants() {
    return prisma.tenant.findMany();
  }

  async getTenant(id) {
    return prisma.tenant.findUnique({ where: { id } });
  }

  async updateTenant(id, updates = {}) {
    const tenant = await this.getTenant(id);

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    return prisma.tenant.update({
      where: { id },
      data: updates
    });
  }

  async deleteTenant(id) {
    const tenant = await this.getTenant(id);

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    await prisma.tenant.delete({ where: { id } });

    return true;
  }

  // ensureTenant() auto-creates a tenant if it doesn't exist yet.
  // Only called from auth.middleware.js under the ADMIN key - regular
  // tenant API keys must reference a tenant that already exists via
  // POST /tenant, they can never silently create one.
  async ensureTenant(id) {
    let tenant = await this.getTenant(id);

    if (!tenant) {
      tenant = await this.createTenant({
        tenantId: id,
        name: id,
        plan: "bronze"
      });
    }

    return tenant;
  }

  async validateTenant(id) {
    const tenant = await this.getTenant(id);

    if (!tenant) {
      throw new Error("Tenant not found.");
    }

    if (tenant.status !== "active") {
      throw new Error("Tenant is inactive.");
    }

    return prisma.tenant.update({
      where: { id },
      data: {
        requestCount: { increment: 1 },
        lastActivity: new Date()
      }
    });
  }

  async suspendTenant(id) {
    return this.updateTenant(id, { status: "suspended" });
  }

  async activateTenant(id) {
    return this.updateTenant(id, { status: "active" });
  }

  async getStats() {
    const [totalTenants, activeTenants, suspendedTenants] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: "active" } }),
      prisma.tenant.count({ where: { status: "suspended" } })
    ]);

    return { totalTenants, activeTenants, suspendedTenants };
  }
}

module.exports = new TenantService();
