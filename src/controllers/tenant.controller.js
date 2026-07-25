const tenantService = require("../services/tenant/tenant.service");

// Create Tenant
exports.createTenant = async (req, res) => {
  try {
    const tenant = await tenantService.createTenant(req.body);

    return res.status(201).json({
      success: true,
      message: "Tenant created successfully",
      tenant
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// List All Tenants
exports.listTenants = async (req, res) => {
  try {
    const tenants = await tenantService.listTenants();

    return res.status(200).json({
      success: true,
      count: tenants.length,
      tenants
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Get Tenant By ID
exports.getTenant = async (req, res) => {
  try {
    const tenant = await tenantService.getTenant(req.params.id);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        error: "Tenant not found"
      });
    }

    return res.status(200).json({
      success: true,
      tenant
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Update Tenant
exports.updateTenant = async (req, res) => {
  try {
    const tenant = await tenantService.updateTenant(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Tenant updated successfully",
      tenant
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

// Delete Tenant
exports.deleteTenant = async (req, res) => {
  try {
    await tenantService.deleteTenant(req.params.id);

    return res.status(200).json({
      success: true,
      message: "Tenant deleted successfully"
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message
    });
  }
};