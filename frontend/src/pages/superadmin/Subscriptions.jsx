
import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/api";

const styles = {
    card: {
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        padding: 20,
    },
    input: {
        width: "100%",
        padding: "10px 12px",
        border: "1px solid #d1d5db",
        borderRadius: 7,
        boxSizing: "border-box",
    },
    primary: {
        padding: "10px 16px",
        border: 0,
        borderRadius: 7,
        background: "#1d4ed8",
        color: "#fff",
        cursor: "pointer",
        fontWeight: 600,
    },
    secondary: {
        padding: "8px 12px",
        border: "1px solid #d1d5db",
        borderRadius: 7,
        background: "#fff",
        cursor: "pointer",
    },
};

const statuses = [
    "PENDING",
    "TRIAL",
    "ACTIVE",
    "GRACE",
    "READ_ONLY",
    "CANCELLED",
    "EXPIRED",
];

const manageableStatuses = [
    "PENDING",
    "TRIAL",
    "GRACE",
    "READ_ONLY",
    "CANCELLED",
    "EXPIRED",
];

const statusColor = (status) => {
    const colors = {
        ACTIVE: ["#dcfce7", "#166534"],
        TRIAL: ["#dbeafe", "#1d4ed8"],
        PENDING: ["#fef3c7", "#92400e"],
        GRACE: ["#ffedd5", "#9a3412"],
        READ_ONLY: ["#f3e8ff", "#7e22ce"],
        CANCELLED: ["#fee2e2", "#991b1b"],
        EXPIRED: ["#e5e7eb", "#374151"],
    };

    return colors[status] || ["#f3f4f6", "#374151"];
};

const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatMoney = (amount, currency = "INR") => {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "INR",
        maximumFractionDigits: 2,
    }).format(Number(amount || 0));
};

export default function Subscriptions() {
    const [subscriptions, setSubscriptions] = useState([]);
    const [restaurants, setRestaurants] = useState([]);
    const [plans, setPlans] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState("");
    const [filterPlan, setFilterPlan] = useState("");

    const [showCreate, setShowCreate] = useState(false);
    const [selectedSubscription, setSelectedSubscription] = useState(null);

    const [form, setForm] = useState({
        restaurantId: "",
        planId: "",
        billingCycle: "MONTHLY",
        notes: "",
    });

    const [statusForm, setStatusForm] = useState({
        status: "PENDING",
        notes: "",
    });

    const loadData = async () => {
        setLoading(true);
        setError("");

        try {
            const [subscriptionRes, restaurantRes, planRes] =
                await Promise.all([
                    api.get("/superadmin/subscriptions"),
                    api.get("/superadmin/restaurants"),
                    api.get("/superadmin/plans", {
                        params: { active: true },
                    }),
                ]);

            setSubscriptions(subscriptionRes.data.data || []);
            setRestaurants(restaurantRes.data.data || []);
            setPlans(planRes.data.data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load subscription information"
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const filteredSubscriptions = useMemo(() => {
        return subscriptions.filter((item) => {
            const restaurantName = item.restaurant?.name || "";
            const planName = item.plan?.name || "";

            const matchesSearch =
                restaurantName.toLowerCase().includes(search.toLowerCase()) ||
                planName.toLowerCase().includes(search.toLowerCase());

            const matchesStatus =
                !filterStatus || item.status === filterStatus;

            const matchesPlan =
                !filterPlan || item.planId === filterPlan;

            return matchesSearch && matchesStatus && matchesPlan;
        });
    }, [subscriptions, search, filterStatus, filterPlan]);

    const stats = useMemo(() => ({
        total: subscriptions.length,
        active: subscriptions.filter(x => x.status === "ACTIVE").length,
        trial: subscriptions.filter(x => x.status === "TRIAL").length,
        pending: subscriptions.filter(x => x.status === "PENDING").length,
    }), [subscriptions]);

    const updateForm = (field, value) => {
        setForm(old => ({ ...old, [field]: value }));
    };

    const createSubscription = async (e) => {
        e.preventDefault();

        if (!form.restaurantId || !form.planId) {
            setError("Select a restaurant and subscription plan.");
            return;
        }

        setSaving(true);
        setError("");
        setMessage("");

        try {
            const res = await api.post("/superadmin/subscriptions", {
                restaurantId: form.restaurantId,
                planId: form.planId,
                billingCycle: form.billingCycle,
                notes: form.notes,
            });

            setMessage(
                res.data.message || "Subscription created successfully"
            );

            setShowCreate(false);

            setForm({
                restaurantId: "",
                planId: "",
                billingCycle: "MONTHLY",
                notes: "",
            });

            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to create subscription"
            );
        } finally {
            setSaving(false);
        }
    };

    const openStatusEditor = (subscription) => {
        setSelectedSubscription(subscription);

        setStatusForm({
            status: manageableStatuses.includes(subscription.status)
                ? subscription.status
                : "PENDING",
            notes: subscription.notes || "",
        });
    };

    const updateStatus = async (e) => {
        e.preventDefault();

        if (!selectedSubscription) return;

        setSaving(true);
        setError("");
        setMessage("");

        try {
            await api.patch(
                `/superadmin/subscriptions/${selectedSubscription.id}/status`,
                {
                    status: statusForm.status,
                    notes: statusForm.notes,
                }
            );

            setMessage("Subscription status updated successfully.");
            setSelectedSubscription(null);
            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update subscription status"
            );
        } finally {
            setSaving(false);
        }
    };

    const selectedPlan = plans.find(p => p.id === form.planId);

    return (
        <div style={{ display: "grid", gap: 20, color: "#111827" }}>
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
            }}>
                <div>
                    <div style={{
                        color: "#64748b",
                        fontSize: 12,
                        fontWeight: 700,
                    }}>
                        SAAS MANAGEMENT
                    </div>
                    <h2 style={{ margin: "5px 0" }}>
                        Subscription Management
                    </h2>
                    <p style={{ margin: 0, color: "#64748b" }}>
                        Manage restaurant plans, billing cycles and subscription status.
                    </p>
                </div>

                <button
                    type="button"
                    style={styles.primary}
                    onClick={() => {
                        setError("");
                        setMessage("");
                        setShowCreate(true);
                    }}
                >
                    + Create Subscription
                </button>
            </div>

            {error && (
                <div role="alert" style={{
                    ...styles.card,
                    color: "#b91c1c",
                }}>
                    {error}
                </div>
            )}

            {message && (
                <div role="status" style={{
                    ...styles.card,
                    color: "#15803d",
                }}>
                    {message}
                </div>
            )}

            <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))",
                gap: 14,
            }}>
                {[
                    ["Total Subscriptions", stats.total, "#1d4ed8"],
                    ["Active", stats.active, "#15803d"],
                    ["Trial", stats.trial, "#7c3aed"],
                    ["Pending", stats.pending, "#b45309"],
                ].map(([label, value, color]) => (
                    <div key={label} style={styles.card}>
                        <div style={{ color: "#64748b", fontSize: 13 }}>
                            {label}
                        </div>
                        <div style={{
                            fontSize: 27,
                            fontWeight: 700,
                            color,
                            marginTop: 7,
                        }}>
                            {value}
                        </div>
                    </div>
                ))}
            </div>

            <section style={styles.card}>
                <h3 style={{ marginTop: 0 }}>Subscriptions</h3>

                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                    gap: 10,
                    marginBottom: 18,
                }}>
                    <input
                        style={styles.input}
                        placeholder="Search restaurant or plan..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />

                    <select
                        style={styles.input}
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value)}
                    >
                        <option value="">All Statuses</option>
                        {statuses.map(status => (
                            <option key={status} value={status}>
                                {status.replace("_", " ")}
                            </option>
                        ))}
                    </select>

                    <select
                        style={styles.input}
                        value={filterPlan}
                        onChange={e => setFilterPlan(e.target.value)}
                    >
                        <option value="">All Plans</option>
                        {plans.map(plan => (
                            <option key={plan.id} value={plan.id}>
                                {plan.name}
                            </option>
                        ))}
                    </select>
                </div>

                {loading ? (
                    <p>Loading subscriptions...</p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table style={{
                            width: "100%",
                            borderCollapse: "collapse",
                            minWidth: 850,
                        }}>
                            <thead>
                                <tr style={{
                                    background: "#f8fafc",
                                    textAlign: "left",
                                }}>
                                    {[
                                        "Restaurant",
                                        "Plan",
                                        "Billing",
                                        "Amount",
                                        "Status",
                                        "Period",
                                        "Payments",
                                        "Actions",
                                    ].map(title => (
                                        <th key={title} style={{
                                            padding: 12,
                                            fontSize: 12,
                                            color: "#64748b",
                                            borderBottom: "1px solid #e5e7eb",
                                        }}>
                                            {title}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody>
                                {filteredSubscriptions.map(item => {
                                    const [bg, color] = statusColor(item.status);

                                    return (
                                        <tr key={item.id}>
                                            <td style={{ padding: 12 }}>
                                                <strong>
                                                    {item.restaurant?.name || "—"}
                                                </strong>
                                                <div style={{
                                                    fontSize: 11,
                                                    color: "#64748b",
                                                }}>
                                                    {item.restaurant?.code || ""}
                                                </div>
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {item.plan?.name || "—"}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {item.billingCycle}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {formatMoney(
                                                    item.amount,
                                                    item.currency
                                                )}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                <span style={{
                                                    background: bg,
                                                    color,
                                                    borderRadius: 20,
                                                    padding: "5px 10px",
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                }}>
                                                    {item.status}
                                                </span>
                                            </td>

                                            <td style={{
                                                padding: 12,
                                                fontSize: 12,
                                            }}>
                                                {formatDate(item.startDate)}
                                                <div style={{ color: "#64748b" }}>
                                                    to {formatDate(item.endDate)}
                                                </div>
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {item._count?.payments || 0}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                <button
                                                    type="button"
                                                    style={styles.secondary}
                                                    onClick={() => openStatusEditor(item)}
                                                >
                                                    Manage
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}

                                {!filteredSubscriptions.length && (
                                    <tr>
                                        <td
                                            colSpan="8"
                                            style={{
                                                padding: 25,
                                                textAlign: "center",
                                                color: "#64748b",
                                            }}
                                        >
                                            No subscriptions found.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {showCreate && (
                <div style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 1000,
                    background: "rgba(15,23,42,.55)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 16,
                }}>
                    <form
                        onSubmit={createSubscription}
                        style={{
                            ...styles.card,
                            width: "100%",
                            maxWidth: 520,
                            maxHeight: "90vh",
                            overflowY: "auto",
                        }}
                    >
                        <div style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}>
                            <h3 style={{ marginTop: 0 }}>
                                Create Subscription
                            </h3>

                            <button
                                type="button"
                                style={styles.secondary}
                                onClick={() => setShowCreate(false)}
                            >
                                Close
                            </button>
                        </div>

                        <div style={{ display: "grid", gap: 14 }}>
                            <label>
                                <strong>Restaurant *</strong>
                                <select
                                    required
                                    style={{ ...styles.input, marginTop: 6 }}
                                    value={form.restaurantId}
                                    onChange={e => updateForm(
                                        "restaurantId",
                                        e.target.value
                                    )}
                                >
                                    <option value="">Select Restaurant</option>
                                    {restaurants.map(restaurant => (
                                        <option
                                            key={restaurant.id}
                                            value={restaurant.id}
                                        >
                                            {restaurant.name} ({restaurant.code})
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <strong>Subscription Plan *</strong>
                                <select
                                    required
                                    style={{ ...styles.input, marginTop: 6 }}
                                    value={form.planId}
                                    onChange={e => updateForm(
                                        "planId",
                                        e.target.value
                                    )}
                                >
                                    <option value="">Select Plan</option>
                                    {plans.map(plan => (
                                        <option
                                            key={plan.id}
                                            value={plan.id}
                                        >
                                            {plan.name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                <strong>Billing Cycle *</strong>
                                <select
                                    style={{ ...styles.input, marginTop: 6 }}
                                    value={form.billingCycle}
                                    onChange={e => updateForm(
                                        "billingCycle",
                                        e.target.value
                                    )}
                                >
                                    <option value="MONTHLY">Monthly</option>
                                    <option value="YEARLY">Yearly</option>
                                </select>
                            </label>

                            {selectedPlan && (
                                <div style={{
                                    padding: 13,
                                    background: "#eff6ff",
                                    borderRadius: 8,
                                }}>
                                    <div style={{ fontSize: 12, color: "#64748b" }}>
                                        Selected plan price
                                    </div>
                                    <strong style={{ fontSize: 20 }}>
                                        {formatMoney(
                                            form.billingCycle === "MONTHLY"
                                                ? selectedPlan.monthlyPrice
                                                : selectedPlan.yearlyPrice,
                                            selectedPlan.currency
                                        )}
                                    </strong>
                                    <div style={{
                                        fontSize: 12,
                                        color: "#64748b",
                                    }}>
                                        {selectedPlan.trialDays || 0} trial days
                                    </div>
                                </div>
                            )}

                            <label>
                                <strong>Notes</strong>
                                <textarea
                                    rows="3"
                                    style={{ ...styles.input, marginTop: 6 }}
                                    placeholder="Optional notes..."
                                    value={form.notes}
                                    onChange={e => updateForm(
                                        "notes",
                                        e.target.value
                                    )}
                                />
                            </label>

                            <button
                                type="submit"
                                disabled={saving}
                                style={{
                                    ...styles.primary,
                                    opacity: saving ? 0.6 : 1,
                                }}
                            >
                                {saving ? "Creating..." : "Create Subscription"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {selectedSubscription && (
                <div style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 1001,
                    background: "rgba(15,23,42,.55)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 16,
                }}>
                    <form
                        onSubmit={updateStatus}
                        style={{
                            ...styles.card,
                            width: "100%",
                            maxWidth: 480,
                        }}
                    >
                        <h3 style={{ marginTop: 0 }}>
                            Manage Subscription
                        </h3>

                        <p style={{ color: "#64748b" }}>
                            {selectedSubscription.restaurant?.name}
                            {" · "}
                            {selectedSubscription.plan?.name}
                        </p>

                        <label>
                            <strong>Current Status</strong>
                            <div style={{ marginTop: 6 }}>
                                {selectedSubscription.status}
                            </div>
                        </label>

                        <label style={{
                            display: "block",
                            marginTop: 16,
                        }}>
                            <strong>New Status</strong>
                            <select
                                style={{ ...styles.input, marginTop: 6 }}
                                value={statusForm.status}
                                onChange={e => setStatusForm(old => ({
                                    ...old,
                                    status: e.target.value,
                                }))}
                            >
                                {manageableStatuses.map(status => (
                                    <option key={status} value={status}>
                                        {status.replace("_", " ")}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label style={{
                            display: "block",
                            marginTop: 16,
                        }}>
                            <strong>Notes</strong>
                            <textarea
                                rows="3"
                                style={{ ...styles.input, marginTop: 6 }}
                                value={statusForm.notes}
                                onChange={e => setStatusForm(old => ({
                                    ...old,
                                    notes: e.target.value,
                                }))}
                            />
                        </label>

                        <div style={{
                            display: "flex",
                            gap: 10,
                            marginTop: 18,
                        }}>
                            <button
                                type="submit"
                                disabled={saving}
                                style={styles.primary}
                            >
                                {saving ? "Saving..." : "Update Status"}
                            </button>

                            <button
                                type="button"
                                style={styles.secondary}
                                onClick={() => setSelectedSubscription(null)}
                            >
                                Cancel
                            </button>
                        </div>

                        <p style={{
                            fontSize: 12,
                            color: "#64748b",
                            marginBottom: 0,
                            marginTop: 14,
                        }}>
                            ACTIVE status is controlled through verified payment.
                            Use the Payments module to activate a paid subscription.
                        </p>
                    </form>
                </div>
            )}
        </div>
    );
}
