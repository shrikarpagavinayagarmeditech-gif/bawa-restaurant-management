import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../../api/api";

// const API_URL = import.meta.env.VITE_API_URL || "";

const getToken = () =>
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("authToken");

export default function RestaurantModuleAccess() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [restaurant, setRestaurant] = useState(null);
    const [subscription, setSubscription] = useState(null);
    const [modules, setModules] = useState([]);

    const [loading, setLoading] = useState(true);
    const [savingId, setSavingId] = useState(null);
    const [removingId, setRemovingId] = useState(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [settings, setSettings] = useState({});

    const request = async (url, options = {}) => {
    const method = (options.method || "GET").toLowerCase();

    const response = await api[method](
        url,
        options.body ? JSON.parse(options.body) : undefined
    );

    return response.data?.data ?? response.data;
};

    const loadModules = async () => {
        try {
            setLoading(true);
            setError("");
            setSuccess("");

            const result = await request(
                `/superadmin/restaurants/${id}/module-access`
            );

            setRestaurant(result.restaurant || null);
            setSubscription(result.subscription || null);
            setModules(result.modules || []);

            const initialSettings = {};

            (result.modules || []).forEach((module) => {
                initialSettings[module.id] = {
                    enabled: Boolean(module.enabled),
                    reason: module.override?.reason || "",
                    expiresAt: module.override?.expiresAt
                        ? new Date(module.override.expiresAt)
                              .toISOString()
                              .slice(0, 16)
                        : "",
                };
            });

            setSettings(initialSettings);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (id) loadModules();
    }, [id]);

    const updateSetting = (moduleId, field, value) => {
        setSettings((previous) => ({
            ...previous,
            [moduleId]: {
                ...previous[moduleId],
                [field]: value,
            },
        }));
    };

    const saveOverride = async (module) => {
        const setting = settings[module.id];

        if (!setting) return;

        try {
            setSavingId(module.id);
            setError("");
            setSuccess("");

            await request(
                `/superadmin/restaurants/${id}/module-access/${module.id}`,
                {
                    method: "PUT",
                    body: JSON.stringify({
                        enabled: setting.enabled,
                        reason: setting.reason,
                        expiresAt: setting.expiresAt
                            ? new Date(setting.expiresAt).toISOString()
                            : null,
                    }),
                }
            );

            setSuccess(`${module.name} access updated successfully.`);
            await loadModules();
        } catch (err) {
    console.error("Module access loading error:", err);

    setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        "Unable to load restaurant module access"
    );
}finally {
            setSavingId(null);
        }
    };

    const removeOverride = async (module) => {
        if (
            !window.confirm(
                `Remove the manual access override for ${module.name}?`
            )
        ) {
            return;
        }

        try {
            setRemovingId(module.id);
            setError("");
            setSuccess("");

            await request(
                `/superadmin/restaurants/${id}/module-access/${module.id}`,
                { method: "DELETE" }
            );

            setSuccess(`${module.name} override removed.`);
            await loadModules();
        } catch (err) {
            setError(err.message);
        } finally {
            setRemovingId(null);
        }
    };

    const accessBadge = (enabled) =>
        enabled ? (
            <span className="badge bg-success">Enabled</span>
        ) : (
            <span className="badge bg-danger">Disabled</span>
        );

    const sourceBadge = (source) => {
        const styles = {
            override: "bg-primary",
            plan: "bg-info text-dark",
            addon: "bg-warning text-dark",
            core: "bg-secondary",
            none: "bg-light text-dark border",
        };

        const labels = {
            override: "Super Admin Override",
            plan: "Plan",
            addon: "Add-on",
            core: "Core Module",
            none: "No Access",
        };

        return (
            <span className={`badge ${styles[source] || "bg-secondary"}`}>
                {labels[source] || source || "Unknown"}
            </span>
        );
    };

    if (loading) {
        return (
            <div className="container-fluid py-5 text-center">
                <div className="spinner-border text-primary" />
                <p className="mt-3 text-muted">Loading module access...</p>
            </div>
        );
    }

    return (
        <div className="container-fluid py-3">

            {/* Header */}
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
                <div>
                    <h4 className="fw-bold mb-1">
                        <i className="bi bi-grid-3x3-gap me-2 text-primary" />
                        Restaurant Module Access
                    </h4>
                    <div className="text-muted small">
                        Manage individual module permissions for a restaurant.
                    </div>
                </div>

                <button
                    className="btn btn-outline-secondary"
                    onClick={() => navigate(-1)}
                >
                    <i className="bi bi-arrow-left me-1" />
                    Back
                </button>
            </div>

            {/* Alerts */}
            {error && (
                <div className="alert alert-danger alert-dismissible">
                    <i className="bi bi-exclamation-triangle me-2" />
                    {error}
                    <button
                        className="btn-close"
                        onClick={() => setError("")}
                    />
                </div>
            )}

            {success && (
                <div className="alert alert-success alert-dismissible">
                    <i className="bi bi-check-circle me-2" />
                    {success}
                    <button
                        className="btn-close"
                        onClick={() => setSuccess("")}
                    />
                </div>
            )}

            {/* Restaurant information */}
            <div className="card border-0 shadow-sm mb-4">
                <div className="card-body">
                    <div className="row align-items-center g-3">
                        <div className="col-md-5">
                            <div className="text-muted small">
                                RESTAURANT
                            </div>
                            <h5 className="fw-bold mb-0">
                                {restaurant?.name || restaurant?.restaurantName || "Restaurant"}
                            </h5>
                            <small className="text-muted">
                                ID: {restaurant?.id || id}
                            </small>
                        </div>

                        <div className="col-md-3">
                            <div className="text-muted small">
                                SUBSCRIPTION PLAN
                            </div>
                            <div className="fw-semibold">
                                {subscription?.plan?.name ||
                                    subscription?.planName ||
                                    "No active plan"}
                            </div>
                        </div>

                        <div className="col-md-2">
                            <div className="text-muted small">
                                SUBSCRIPTION STATUS
                            </div>
                            <span className="badge bg-primary">
                                {subscription?.status || "Inactive"}
                            </span>
                        </div>

                        <div className="col-md-2 text-md-end">
                            <button
                                className="btn btn-sm btn-outline-primary"
                                onClick={loadModules}
                            >
                                <i className="bi bi-arrow-clockwise me-1" />
                                Refresh
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Summary */}
            <div className="row g-3 mb-4">
                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm h-100">
                        <div className="card-body">
                            <div className="text-muted small">
                                TOTAL MODULES
                            </div>
                            <h3 className="fw-bold mb-0">
                                {modules.length}
                            </h3>
                        </div>
                    </div>
                </div>

                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm h-100">
                        <div className="card-body">
                            <div className="text-muted small">
                                ENABLED
                            </div>
                            <h3 className="fw-bold text-success mb-0">
                                {modules.filter((m) => m.enabled).length}
                            </h3>
                        </div>
                    </div>
                </div>

                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm h-100">
                        <div className="card-body">
                            <div className="text-muted small">
                                DISABLED
                            </div>
                            <h3 className="fw-bold text-danger mb-0">
                                {modules.filter((m) => !m.enabled).length}
                            </h3>
                        </div>
                    </div>
                </div>

                <div className="col-6 col-lg-3">
                    <div className="card border-0 shadow-sm h-100">
                        <div className="card-body">
                            <div className="text-muted small">
                                MANUAL OVERRIDES
                            </div>
                            <h3 className="fw-bold text-primary mb-0">
                                {modules.filter((m) => m.override).length}
                            </h3>
                        </div>
                    </div>
                </div>
            </div>

            {/* Module table */}
            <div className="card border-0 shadow-sm">
                <div className="card-header bg-white py-3">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div>
                            <h5 className="fw-bold mb-0">
                                Module Permissions
                            </h5>
                            <small className="text-muted">
                                Configure access separately for this restaurant.
                            </small>
                        </div>
                    </div>
                </div>

                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                        <thead className="table-light">
                            <tr>
                                <th style={{ minWidth: 190 }}>Module</th>
                                <th>Plan</th>
                                <th>Add-on</th>
                                <th>Current Access</th>
                                <th>Access Source</th>
                                <th style={{ minWidth: 115 }}>Override</th>
                                <th style={{ minWidth: 190 }}>Reason</th>
                                <th style={{ minWidth: 175 }}>Expiry</th>
                                <th style={{ minWidth: 160 }}>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {modules.map((module) => {
                                const setting = settings[module.id] || {};
                                const hasOverride = Boolean(module.override);

                                return (
                                    <tr key={module.id}>
                                        <td>
                                            <div className="fw-semibold">
                                                {module.name}
                                            </div>
                                            <small className="text-muted">
                                                {module.code}
                                            </small>
                                            {module.description && (
                                                <div className="small text-muted mt-1">
                                                    {module.description}
                                                </div>
                                            )}
                                        </td>

                                        <td>
                                            {module.planIncluded ? (
                                                <span className="badge bg-info text-dark">
                                                    Included
                                                </span>
                                            ) : (
                                                <span className="text-muted small">
                                                    —
                                                </span>
                                            )}
                                        </td>

                                        <td>
                                            {module.addonIncluded ? (
                                                <span className="badge bg-warning text-dark">
                                                    Add-on
                                                </span>
                                            ) : (
                                                <span className="text-muted small">
                                                    —
                                                </span>
                                            )}
                                        </td>

                                        <td>
                                            {accessBadge(module.enabled)}
                                        </td>

                                        <td>
                                            {sourceBadge(module.accessSource)}
                                        </td>

                                        <td>
                                            <div className="form-check form-switch">
                                                <input
                                                    className="form-check-input"
                                                    type="checkbox"
                                                    role="switch"
                                                    checked={Boolean(setting.enabled)}
                                                    onChange={(e) =>
                                                        updateSetting(
                                                            module.id,
                                                            "enabled",
                                                            e.target.checked
                                                        )
                                                    }
                                                />
                                                <label className="form-check-label small">
                                                    {setting.enabled
                                                        ? "Enable"
                                                        : "Disable"}
                                                </label>
                                            </div>
                                        </td>

                                        <td>
                                            <input
                                                type="text"
                                                className="form-control form-control-sm"
                                                placeholder="Reason (optional)"
                                                value={setting.reason || ""}
                                                onChange={(e) =>
                                                    updateSetting(
                                                        module.id,
                                                        "reason",
                                                        e.target.value
                                                    )
                                                }
                                            />
                                        </td>

                                        <td>
                                            <input
                                                type="datetime-local"
                                                className="form-control form-control-sm"
                                                value={setting.expiresAt || ""}
                                                onChange={(e) =>
                                                    updateSetting(
                                                        module.id,
                                                        "expiresAt",
                                                        e.target.value
                                                    )
                                                }
                                            />
                                            <small className="text-muted">
                                                Empty = no expiry
                                            </small>
                                        </td>

                                        <td>
                                            <div className="d-flex gap-1">
                                                <button
                                                    className="btn btn-sm btn-primary"
                                                    disabled={
                                                        savingId === module.id
                                                    }
                                                    onClick={() =>
                                                        saveOverride(module)
                                                    }
                                                >
                                                    {savingId === module.id ? (
                                                        <span className="spinner-border spinner-border-sm" />
                                                    ) : (
                                                        <>
                                                            <i className="bi bi-check-lg me-1" />
                                                            Save
                                                        </>
                                                    )}
                                                </button>

                                                {hasOverride && (
                                                    <button
                                                        className="btn btn-sm btn-outline-danger"
                                                        title="Remove override"
                                                        disabled={
                                                            removingId === module.id
                                                        }
                                                        onClick={() =>
                                                            removeOverride(module)
                                                        }
                                                    >
                                                        {removingId === module.id ? (
                                                            <span className="spinner-border spinner-border-sm" />
                                                        ) : (
                                                            <i className="bi bi-trash" />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}

                            {modules.length === 0 && (
                                <tr>
                                    <td
                                        colSpan="9"
                                        className="text-center py-5 text-muted"
                                    >
                                        No active modules found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="card-footer bg-white">
                    <small className="text-muted">
                        <i className="bi bi-info-circle me-1" />
                        Saving creates or updates a Super Admin override.
                        Removing an override returns the module to its normal
                        plan/add-on access rules.
                    </small>
                </div>
            </div>
        </div>
    );
}