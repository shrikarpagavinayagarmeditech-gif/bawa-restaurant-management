
import React, { useEffect, useState } from "react";
import api from "../../api/api";

const emptyForm = {
    name: "",
    code: "",
    description: "",
    monthlyPrice: "0",
    yearlyPrice: "0",
    displayOrder: "0",
    isCore: false,
};

const card = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 20,
};

const input = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 7,
    marginTop: 6,
    boxSizing: "border-box",
};

const button = {
    padding: "9px 14px",
    border: 0,
    borderRadius: 7,
    background: "#1d4ed8",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 600,
};

// IMPORTANT: Keep Field outside Modules component.
// This prevents input remounting and focus loss.
function Field({
    label,
    type = "text",
    required = false,
    value,
    onChange,
}) {
    return (
        <label style={{ display: "block", fontSize: 13, fontWeight: 600 }}>
            {label}
            <input
                style={input}
                type={type}
                required={required}
                min={type === "number" ? 0 : undefined}
                step={type === "number" ? "any" : undefined}
                value={value ?? ""}
                onChange={onChange}
            />
        </label>
    );
}

export default function Modules() {
    const [modules, setModules] = useState([]);
    const [form, setForm] = useState({ ...emptyForm });
    const [editingId, setEditingId] = useState(null);
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const loadModules = async () => {
        const res = await api.get("/superadmin/modules");
        setModules(res.data.data || []);
    };

    useEffect(() => {
        loadModules().catch(err => {
            setError(
                err.response?.data?.message ||
                "Unable to load modules"
            );
        });
    }, []);

    const updateField = (key, value) => {
        setForm(old => ({
            ...old,
            [key]: value,
        }));
    };

    const resetForm = () => {
        setForm({ ...emptyForm });
        setEditingId(null);
    };

    const saveModule = async (e) => {
        e.preventDefault();

        if (busy) return;

        setBusy(true);
        setError("");
        setMessage("");

        try {
            const payload = {
                ...form,
                name: form.name.trim(),
                code: form.code.trim().toUpperCase(),
                monthlyPrice: Number(form.monthlyPrice),
                yearlyPrice: Number(form.yearlyPrice),
                displayOrder: Number(form.displayOrder),
            };

            if (editingId) {
                await api.put(
                    `/superadmin/modules/${editingId}`,
                    payload
                );

                setMessage("Module updated successfully.");
            } else {
                await api.post(
                    "/superadmin/modules",
                    payload
                );

                setMessage("Module created successfully.");
            }

            resetForm();
            await loadModules();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to save module"
            );
        } finally {
            setBusy(false);
        }
    };

    const editModule = (item) => {
        setEditingId(item.id);

        setForm({
            name: item.name || "",
            code: item.code || "",
            description: item.description || "",
            monthlyPrice: String(item.monthlyPrice ?? 0),
            yearlyPrice: String(item.yearlyPrice ?? 0),
            displayOrder: String(item.displayOrder ?? 0),
            isCore: Boolean(item.isCore),
        });

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    };

    const toggleModule = async (item) => {
        const confirmed = window.confirm(
            `${item.active ? "Deactivate" : "Activate"} ${item.name}?`
        );

        if (!confirmed) return;

        setError("");
        setMessage("");

        try {
            await api.patch(
                `/superadmin/modules/${item.id}/${
                    item.active ? "deactivate" : "activate"
                }`
            );

            setMessage(
                `Module ${
                    item.active ? "deactivated" : "activated"
                } successfully.`
            );

            await loadModules();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update module"
            );
        }
    };

    const filteredModules = modules.filter(item => {
        const value = search.toLowerCase();

        return (
            item.name?.toLowerCase().includes(value) ||
            item.code?.toLowerCase().includes(value)
        );
    });

    return (
        <div style={{
            display: "grid",
            gap: 20,
            color: "#111827",
        }}>

            {/* Header */}
            <div>
                <div style={{
                    color: "#64748b",
                    fontSize: 12,
                    fontWeight: 700,
                }}>
                    SAAS MANAGEMENT
                </div>

                <h2 style={{ margin: "5px 0" }}>
                    Modules Management
                </h2>

                <p style={{
                    color: "#64748b",
                    margin: 0,
                }}>
                    Manage platform features and individual module pricing.
                </p>
            </div>

            {/* Error */}
            {error && (
                <div
                    role="alert"
                    style={{
                        ...card,
                        color: "#b91c1c",
                    }}
                >
                    {error}
                </div>
            )}

            {/* Success */}
            {message && (
                <div
                    role="status"
                    style={{
                        ...card,
                        color: "#15803d",
                    }}
                >
                    {message}
                </div>
            )}

            {/* Create / Edit Form */}
            <form onSubmit={saveModule} style={card}>

                <h3 style={{ marginTop: 0 }}>
                    {editingId ? "Edit Module" : "Create Module"}
                </h3>

                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
                    gap: 14,
                }}>

                    <Field
                        label="Module Name"
                        required
                        value={form.name}
                        onChange={e => updateField("name", e.target.value)}
                    />

                    <Field
                        label="Unique Module Code"
                        required
                        value={form.code}
                        onChange={e => updateField("code", e.target.value)}
                    />

                    <Field
                        label="Monthly Add-on Price"
                        type="number"
                        value={form.monthlyPrice}
                        onChange={e => updateField("monthlyPrice", e.target.value)}
                    />

                    <Field
                        label="Yearly Add-on Price"
                        type="number"
                        value={form.yearlyPrice}
                        onChange={e => updateField("yearlyPrice", e.target.value)}
                    />

                    <Field
                        label="Display Order"
                        type="number"
                        value={form.displayOrder}
                        onChange={e => updateField("displayOrder", e.target.value)}
                    />

                </div>

                {/* Description */}
                <label style={{
                    display: "block",
                    marginTop: 14,
                    fontSize: 13,
                    fontWeight: 600,
                }}>
                    Description

                    <textarea
                        style={{
                            ...input,
                            minHeight: 75,
                        }}
                        value={form.description}
                        onChange={e =>
                            updateField("description", e.target.value)
                        }
                    />
                </label>

                {/* Core Module */}
                <label style={{
                    display: "flex",
                    gap: 9,
                    alignItems: "center",
                    marginTop: 15,
                    fontSize: 14,
                }}>
                    <input
                        type="checkbox"
                        checked={form.isCore}
                        onChange={e =>
                            updateField("isCore", e.target.checked)
                        }
                    />

                    Core Module (Included as a platform core feature)
                </label>

                {/* Buttons */}
                <div style={{
                    display: "flex",
                    gap: 10,
                    marginTop: 16,
                }}>

                    <button
                        type="submit"
                        disabled={busy}
                        style={{
                            ...button,
                            opacity: busy ? 0.6 : 1,
                        }}
                    >
                        {busy
                            ? "Saving..."
                            : editingId
                                ? "Update Module"
                                : "Create Module"}
                    </button>

                    {editingId && (
                        <button
                            type="button"
                            onClick={resetForm}
                            style={{
                                ...button,
                                background: "#64748b",
                            }}
                        >
                            Cancel Edit
                        </button>
                    )}

                </div>
            </form>

            {/* Modules List */}
            <section style={card}>

                <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    alignItems: "center",
                }}>

                    <h3 style={{ margin: 0 }}>
                        All Modules ({modules.length})
                    </h3>

                    <input
                        placeholder="Search module name or code..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        style={{
                            ...input,
                            maxWidth: 300,
                            marginTop: 0,
                        }}
                    />

                </div>

                <div style={{
                    overflowX: "auto",
                    marginTop: 18,
                }}>

                    <table style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        minWidth: 850,
                        fontSize: 13,
                    }}>

                        <thead>
                            <tr style={{
                                background: "#f8fafc",
                                textAlign: "left",
                            }}>
                                {[
                                    "Module",
                                    "Monthly",
                                    "Yearly",
                                    "Core",
                                    "Plans",
                                    "Add-ons",
                                    "Status",
                                    "Actions",
                                ].map(label => (
                                    <th
                                        key={label}
                                        style={{
                                            padding: 12,
                                            borderBottom: "1px solid #e5e7eb",
                                        }}
                                    >
                                        {label}
                                    </th>
                                ))}
                            </tr>
                        </thead>

                        <tbody>

                            {filteredModules.map(item => (
                                <tr key={item.id}>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        <strong>{item.name}</strong>

                                        <div style={{ color: "#64748b" }}>
                                            {item.code}
                                        </div>
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        ₹{item.monthlyPrice}
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        ₹{item.yearlyPrice}
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        {item.isCore ? "Yes" : "No"}
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        {item._count?.planModules ?? 0}
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        {item._count?.subscriptionAddons ?? 0}
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        <strong style={{
                                            color: item.active
                                                ? "#15803d"
                                                : "#b91c1c",
                                        }}>
                                            {item.active ? "Active" : "Inactive"}
                                        </strong>
                                    </td>

                                    <td style={{
                                        padding: 12,
                                        borderBottom: "1px solid #eee",
                                    }}>
                                        <div style={{
                                            display: "flex",
                                            gap: 6,
                                        }}>

                                            <button
                                                type="button"
                                                style={button}
                                                onClick={() => editModule(item)}
                                            >
                                                Edit
                                            </button>

                                            <button
                                                type="button"
                                                style={{
                                                    ...button,
                                                    background: item.active
                                                        ? "#64748b"
                                                        : "#15803d",
                                                }}
                                                onClick={() => toggleModule(item)}
                                            >
                                                {item.active ? "Disable" : "Enable"}
                                            </button>

                                        </div>
                                    </td>

                                </tr>
                            ))}

                            {!filteredModules.length && (
                                <tr>
                                    <td
                                        colSpan="8"
                                        style={{
                                            padding: 25,
                                            textAlign: "center",
                                            color: "#64748b",
                                        }}
                                    >
                                        No modules found.
                                    </td>
                                </tr>
                            )}

                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}
