
import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/api";

const methods = [
    "CASH",
    "MANUAL_UPI",
    "BANK_TRANSFER",
    "ONLINE_GATEWAY",
];

const statuses = [
    "PENDING",
    "SUBMITTED",
    "VERIFIED",
    "REJECTED",
    "FAILED",
    "REFUNDED",
];

const inputStyle = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 7,
    boxSizing: "border-box",
};

const cardStyle = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 20,
};

const primaryButton = {
    background: "#1d4ed8",
    color: "#fff",
    border: 0,
    borderRadius: 7,
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 600,
};

const secondaryButton = {
    background: "#fff",
    border: "1px solid #d1d5db",
    borderRadius: 7,
    padding: "8px 12px",
    cursor: "pointer",
};

const formatMoney = (amount, currency = "INR") =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "INR",
        maximumFractionDigits: 2,
    }).format(Number(amount || 0));

const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleString("en-IN");
};

const statusColors = {
    VERIFIED: ["#dcfce7", "#166534"],
    SUBMITTED: ["#dbeafe", "#1d4ed8"],
    PENDING: ["#fef3c7", "#92400e"],
    REJECTED: ["#fee2e2", "#991b1b"],
    FAILED: ["#fee2e2", "#991b1b"],
    REFUNDED: ["#f3e8ff", "#7e22ce"],
};

export default function Payments() {
    const [payments, setPayments] = useState([]);
    const [subscriptions, setSubscriptions] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [search, setSearch] = useState("");
    const [filterStatus, setFilterStatus] = useState("");
    const [filterMethod, setFilterMethod] = useState("");

    const [showCreate, setShowCreate] = useState(false);
    const [selectedPayment, setSelectedPayment] = useState(null);
    const [actionType, setActionType] = useState("");

    const [form, setForm] = useState({
        subscriptionId: "",
        amount: "",
        method: "CASH",
        transactionRef: "",
        receivedBy: "",
        gatewayOrderId: "",
        proofUrl: "",
        notes: "",
    });

    const [actionNotes, setActionNotes] = useState("");

    const loadData = async () => {
        setLoading(true);
        setError("");

        try {
            const [paymentRes, subscriptionRes] = await Promise.all([
                api.get("/superadmin/payments"),
                api.get("/superadmin/subscriptions"),
            ]);

            setPayments(paymentRes.data.data || []);
            setSubscriptions(subscriptionRes.data.data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load payment information"
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const selectedSubscription = subscriptions.find(
        item => item.id === form.subscriptionId
    );

    const filteredPayments = useMemo(() => {
        return payments.filter(payment => {
            const restaurantName =
                payment.subscription?.restaurant?.name || "";

            const reference =
                payment.transactionRef || payment.gatewayOrderId || "";

            const matchesSearch =
                restaurantName.toLowerCase().includes(search.toLowerCase()) ||
                reference.toLowerCase().includes(search.toLowerCase());

            const matchesStatus =
                !filterStatus || payment.status === filterStatus;

            const matchesMethod =
                !filterMethod || payment.method === filterMethod;

            return matchesSearch && matchesStatus && matchesMethod;
        });
    }, [payments, search, filterStatus, filterMethod]);

    const stats = useMemo(() => ({
        total: payments.length,
        verified: payments.filter(p => p.status === "VERIFIED").length,
        submitted: payments.filter(
            p => ["PENDING", "SUBMITTED"].includes(p.status)
        ).length,
        rejected: payments.filter(p => p.status === "REJECTED").length,
    }), [payments]);

    const pendingSubscriptions = subscriptions.filter(item =>
        !["CANCELLED", "EXPIRED"].includes(item.status)
    );

    const updateForm = (field, value) => {
        setForm(old => ({ ...old, [field]: value }));
    };

    const handleSubscriptionChange = (id) => {
        const subscription = subscriptions.find(item => item.id === id);

        setForm(old => ({
            ...old,
            subscriptionId: id,
            amount: subscription ? String(subscription.amount) : "",
        }));
    };

    const createPayment = async (e) => {
        e.preventDefault();

        setError("");
        setMessage("");

        if (!form.subscriptionId || !form.amount || !form.method) {
            setError("Select subscription, amount and payment method.");
            return;
        }

        if (
            ["CASH", "MANUAL_UPI", "BANK_TRANSFER"].includes(form.method) &&
            !form.transactionRef.trim()
        ) {
            setError("Transaction reference / receipt number is required.");
            return;
        }

        if (form.method === "CASH" && !form.receivedBy.trim()) {
            setError("Enter the name of the person who received cash.");
            return;
        }

        if (
            form.method === "ONLINE_GATEWAY" &&
            !form.gatewayOrderId.trim()
        ) {
            setError("Gateway order ID is required.");
            return;
        }

        setSaving(true);

        try {
            const payload = {
                subscriptionId: form.subscriptionId,
                amount: Number(form.amount),
                method: form.method,
                transactionRef: form.transactionRef,
                receivedBy: form.receivedBy,
                gatewayOrderId: form.gatewayOrderId,
                proofUrl: form.proofUrl,
                notes: form.notes,
            };

            const res = await api.post("/superadmin/payments", payload);

            setMessage(
                res.data.message ||
                "Payment recorded. Verification is required."
            );

            setShowCreate(false);

            setForm({
                subscriptionId: "",
                amount: "",
                method: "CASH",
                transactionRef: "",
                receivedBy: "",
                gatewayOrderId: "",
                proofUrl: "",
                notes: "",
            });

            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to record payment"
            );
        } finally {
            setSaving(false);
        }
    };

    const openPaymentAction = (payment, action) => {
        setSelectedPayment(payment);
        setActionType(action);
        setActionNotes("");
        setError("");
        setMessage("");
    };

    const submitPaymentAction = async (e) => {
        e.preventDefault();

        if (!selectedPayment) return;

        if (actionType === "REJECT" && !actionNotes.trim()) {
            setError("Rejection reason is required.");
            return;
        }

        const confirmed = window.confirm(
            actionType === "VERIFY"
                ? "Verify this payment? The subscription will be activated or renewed."
                : "Reject this payment?"
        );

        if (!confirmed) return;

        setSaving(true);
        setError("");
        setMessage("");

        try {
            if (actionType === "VERIFY") {
                const res = await api.patch(
                    `/superadmin/payments/${selectedPayment.id}/verify`,
                    { notes: actionNotes }
                );

                setMessage(
                    res.data.message ||
                    "Payment verified successfully."
                );
            } else {
                const res = await api.patch(
                    `/superadmin/payments/${selectedPayment.id}/reject`,
                    { notes: actionNotes }
                );

                setMessage(
                    res.data.message ||
                    "Payment rejected successfully."
                );
            }

            setSelectedPayment(null);
            setActionType("");
            setActionNotes("");

            await loadData();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to process payment"
            );
        } finally {
            setSaving(false);
        }
    };

    const getStatusBadge = (status) => {
        const [background, color] =
            statusColors[status] || ["#f3f4f6", "#374151"];

        return (
            <span style={{
                background,
                color,
                padding: "5px 10px",
                borderRadius: 20,
                fontSize: 11,
                fontWeight: 700,
            }}>
                {status}
            </span>
        );
    };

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
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#64748b",
                    }}>
                        SAAS BILLING
                    </div>

                    <h2 style={{ margin: "5px 0" }}>
                        Payments Management
                    </h2>

                    <p style={{
                        margin: 0,
                        color: "#64748b",
                    }}>
                        Record, verify and manage restaurant subscription payments.
                    </p>
                </div>

                <button
                    type="button"
                    style={primaryButton}
                    onClick={() => {
                        setError("");
                        setMessage("");
                        setShowCreate(true);
                    }}
                >
                    + Record Payment
                </button>
            </div>

            {error && (
                <div role="alert" style={{
                    ...cardStyle,
                    color: "#b91c1c",
                }}>
                    {error}
                </div>
            )}

            {message && (
                <div role="status" style={{
                    ...cardStyle,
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
                    ["Total Payments", stats.total, "#1d4ed8"],
                    ["Verified", stats.verified, "#15803d"],
                    ["Awaiting Verification", stats.submitted, "#b45309"],
                    ["Rejected", stats.rejected, "#b91c1c"],
                ].map(([label, value, color]) => (
                    <div key={label} style={cardStyle}>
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

            <section style={cardStyle}>
                <h3 style={{ marginTop: 0 }}>Payment Records</h3>

                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
                    gap: 10,
                    marginBottom: 18,
                }}>
                    <input
                        style={inputStyle}
                        placeholder="Search restaurant or reference..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />

                    <select
                        style={inputStyle}
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value)}
                    >
                        <option value="">All Statuses</option>
                        {statuses.map(status => (
                            <option key={status} value={status}>
                                {status}
                            </option>
                        ))}
                    </select>

                    <select
                        style={inputStyle}
                        value={filterMethod}
                        onChange={e => setFilterMethod(e.target.value)}
                    >
                        <option value="">All Payment Methods</option>
                        {methods.map(method => (
                            <option key={method} value={method}>
                                {method.replace("_", " ")}
                            </option>
                        ))}
                    </select>
                </div>

                {loading ? (
                    <p>Loading payments...</p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table style={{
                            width: "100%",
                            minWidth: 1000,
                            borderCollapse: "collapse",
                        }}>
                            <thead>
                                <tr style={{
                                    background: "#f8fafc",
                                    textAlign: "left",
                                }}>
                                    {[
                                        "Restaurant",
                                        "Plan",
                                        "Amount",
                                        "Method",
                                        "Reference",
                                        "Received By",
                                        "Status",
                                        "Date",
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
                                {filteredPayments.map(payment => {
                                    const subscription = payment.subscription;
                                    const restaurant = subscription?.restaurant;

                                    const canProcess = [
                                        "PENDING",
                                        "SUBMITTED",
                                    ].includes(payment.status);

                                    return (
                                        <tr key={payment.id}>
                                            <td style={{ padding: 12 }}>
                                                <strong>
                                                    {restaurant?.name || "—"}
                                                </strong>
                                                <div style={{
                                                    fontSize: 11,
                                                    color: "#64748b",
                                                }}>
                                                    {restaurant?.code || ""}
                                                </div>
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {subscription?.plan?.name || "—"}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                <strong>
                                                    {formatMoney(
                                                        payment.amount,
                                                        payment.currency
                                                    )}
                                                </strong>
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {payment.method?.replace("_", " ")}
                                            </td>

                                            <td style={{
                                                padding: 12,
                                                fontSize: 12,
                                            }}>
                                                {payment.transactionRef ||
                                                    payment.gatewayOrderId ||
                                                    "—"}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {payment.receivedBy || "—"}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {getStatusBadge(payment.status)}
                                            </td>

                                            <td style={{
                                                padding: 12,
                                                fontSize: 12,
                                            }}>
                                                {formatDate(payment.createdAt)}
                                            </td>

                                            <td style={{ padding: 12 }}>
                                                {canProcess ? (
                                                    <div style={{
                                                        display: "flex",
                                                        gap: 6,
                                                    }}>
                                                        <button
                                                            type="button"
                                                            style={{
                                                                ...secondaryButton,
                                                                color: "#15803d",
                                                                borderColor: "#86efac",
                                                            }}
                                                            onClick={() =>
                                                                openPaymentAction(
                                                                    payment,
                                                                    "VERIFY"
                                                                )
                                                            }
                                                        >
                                                            Verify
                                                        </button>

                                                        <button
                                                            type="button"
                                                            style={{
                                                                ...secondaryButton,
                                                                color: "#b91c1c",
                                                                borderColor: "#fca5a5",
                                                            }}
                                                            onClick={() =>
                                                                openPaymentAction(
                                                                    payment,
                                                                    "REJECT"
                                                                )
                                                            }
                                                        >
                                                            Reject
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span style={{
                                                        color: "#64748b",
                                                        fontSize: 12,
                                                    }}>
                                                        Processed
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}

                                {!filteredPayments.length && (
                                    <tr>
                                        <td
                                            colSpan="9"
                                            style={{
                                                textAlign: "center",
                                                padding: 25,
                                                color: "#64748b",
                                            }}
                                        >
                                            No payment records found.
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
                        onSubmit={createPayment}
                        style={{
                            ...cardStyle,
                            width: "100%",
                            maxWidth: 540,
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
                                Record Subscription Payment
                            </h3>

                            <button
                                type="button"
                                style={secondaryButton}
                                onClick={() => setShowCreate(false)}
                            >
                                Close
                            </button>
                        </div>

                        <div style={{ display: "grid", gap: 14 }}>
                            <label>
                                <strong>Subscription *</strong>
                                <select
                                    required
                                    style={{ ...inputStyle, marginTop: 6 }}
                                    value={form.subscriptionId}
                                    onChange={e =>
                                        handleSubscriptionChange(e.target.value)
                                    }
                                >
                                    <option value="">
                                        Select Subscription
                                    </option>

                                    {pendingSubscriptions.map(item => (
                                        <option key={item.id} value={item.id}>
                                            {item.restaurant?.name}
                                            {" — "}
                                            {item.plan?.name}
                                            {" — "}
                                            {item.status}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {selectedSubscription && (
                                <div style={{
                                    padding: 13,
                                    background: "#eff6ff",
                                    borderRadius: 8,
                                }}>
                                    <div style={{
                                        fontSize: 12,
                                        color: "#64748b",
                                    }}>
                                        Subscription amount
                                    </div>

                                    <strong style={{ fontSize: 21 }}>
                                        {formatMoney(
                                            selectedSubscription.amount,
                                            selectedSubscription.currency
                                        )}
                                    </strong>

                                    <div style={{
                                        fontSize: 12,
                                        marginTop: 4,
                                        color: "#64748b",
                                    }}>
                                        {selectedSubscription.billingCycle}
                                        {" · "}
                                        {selectedSubscription.status}
                                    </div>
                                </div>
                            )}

                            <label>
                                <strong>Payment Amount *</strong>
                                <input
                                    required
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    style={{ ...inputStyle, marginTop: 6 }}
                                    value={form.amount}
                                    onChange={e =>
                                        updateForm("amount", e.target.value)
                                    }
                                />
                            </label>

                            <label>
                                <strong>Payment Method *</strong>
                                <select
                                    required
                                    style={{ ...inputStyle, marginTop: 6 }}
                                    value={form.method}
                                    onChange={e =>
                                        updateForm("method", e.target.value)
                                    }
                                >
                                    {methods.map(method => (
                                        <option key={method} value={method}>
                                            {method.replace("_", " ")}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {form.method !== "ONLINE_GATEWAY" && (
                                <label>
                                    <strong>
                                        {form.method === "CASH"
                                            ? "Cash Receipt Number *"
                                            : "Transaction Reference *"}
                                    </strong>

                                    <input
                                        required
                                        style={{ ...inputStyle, marginTop: 6 }}
                                        value={form.transactionRef}
                                        onChange={e =>
                                            updateForm(
                                                "transactionRef",
                                                e.target.value
                                            )
                                        }
                                        placeholder="Enter receipt / transaction reference"
                                    />
                                </label>
                            )}

                            {form.method === "CASH" && (
                                <label>
                                    <strong>Received By *</strong>
                                    <input
                                        required
                                        style={{ ...inputStyle, marginTop: 6 }}
                                        value={form.receivedBy}
                                        onChange={e =>
                                            updateForm("receivedBy", e.target.value)
                                        }
                                        placeholder="Staff / admin name"
                                    />
                                </label>
                            )}

                            {form.method === "ONLINE_GATEWAY" && (
                                <label>
                                    <strong>Gateway Order ID *</strong>
                                    <input
                                        required
                                        style={{ ...inputStyle, marginTop: 6 }}
                                        value={form.gatewayOrderId}
                                        onChange={e =>
                                            updateForm(
                                                "gatewayOrderId",
                                                e.target.value
                                            )
                                        }
                                        placeholder="Gateway order ID"
                                    />
                                </label>
                            )}

                            <label>
                                <strong>Payment Proof URL</strong>
                                <input
                                    type="url"
                                    style={{ ...inputStyle, marginTop: 6 }}
                                    value={form.proofUrl}
                                    onChange={e =>
                                        updateForm("proofUrl", e.target.value)
                                    }
                                    placeholder="Optional uploaded proof URL"
                                />
                            </label>

                            <label>
                                <strong>Notes</strong>
                                <textarea
                                    rows="3"
                                    style={{ ...inputStyle, marginTop: 6 }}
                                    value={form.notes}
                                    onChange={e =>
                                        updateForm("notes", e.target.value)
                                    }
                                    placeholder="Payment remarks..."
                                />
                            </label>

                            <button
                                type="submit"
                                disabled={saving}
                                style={{
                                    ...primaryButton,
                                    opacity: saving ? 0.6 : 1,
                                }}
                            >
                                {saving ? "Saving..." : "Record Payment"}
                            </button>

                            <p style={{
                                fontSize: 12,
                                color: "#64748b",
                                margin: 0,
                            }}>
                                Recording a payment does not activate the subscription.
                                A Super Admin must verify it first.
                            </p>
                        </div>
                    </form>
                </div>
            )}

            {selectedPayment && (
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
                        onSubmit={submitPaymentAction}
                        style={{
                            ...cardStyle,
                            width: "100%",
                            maxWidth: 480,
                        }}
                    >
                        <h3 style={{ marginTop: 0 }}>
                            {actionType === "VERIFY"
                                ? "Verify Payment"
                                : "Reject Payment"}
                        </h3>

                        <div style={{
                            background: "#f8fafc",
                            padding: 14,
                            borderRadius: 8,
                            marginBottom: 16,
                        }}>
                            <strong>
                                {selectedPayment.subscription?.restaurant?.name}
                            </strong>

                            <div style={{ marginTop: 5 }}>
                                {selectedPayment.subscription?.plan?.name}
                            </div>

                            <div style={{
                                fontSize: 20,
                                fontWeight: 700,
                                marginTop: 8,
                            }}>
                                {formatMoney(
                                    selectedPayment.amount,
                                    selectedPayment.currency
                                )}
                            </div>

                            <div style={{
                                color: "#64748b",
                                fontSize: 12,
                                marginTop: 5,
                            }}>
                                {selectedPayment.method}
                                {" · "}
                                {selectedPayment.transactionRef ||
                                    selectedPayment.gatewayOrderId ||
                                    "No reference"}
                            </div>
                        </div>

                        <label>
                            <strong>
                                {actionType === "VERIFY"
                                    ? "Verification Notes (Optional)"
                                    : "Rejection Reason *"}
                            </strong>

                            <textarea
                                rows="4"
                                style={{ ...inputStyle, marginTop: 6 }}
                                required={actionType === "REJECT"}
                                value={actionNotes}
                                onChange={e => setActionNotes(e.target.value)}
                                placeholder={
                                    actionType === "VERIFY"
                                        ? "Optional verification notes..."
                                        : "Enter reason for rejecting this payment..."
                                }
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
                                style={{
                                    ...primaryButton,
                                    background:
                                        actionType === "VERIFY"
                                            ? "#15803d"
                                            : "#b91c1c",
                                }}
                            >
                                {saving
                                    ? "Processing..."
                                    : actionType === "VERIFY"
                                        ? "Confirm Verification"
                                        : "Confirm Rejection"}
                            </button>

                            <button
                                type="button"
                                style={secondaryButton}
                                onClick={() => {
                                    setSelectedPayment(null);
                                    setActionType("");
                                }}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
