
import React, { useEffect, useState } from "react";
import api from "../../api/api";

const emptyForm = {
  name: "",
  code: "",
  description: "",
  monthlyPrice: "0",
  yearlyPrice: "0",
  currency: "INR",
  maxBranches: "2",
  maxUsers: "10",
  trialDays: "0",
  displayOrder: "0",
};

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
    marginTop: 6,
    boxSizing: "border-box",
  },
  button: {
    padding: "9px 14px",
    border: 0,
    borderRadius: 7,
    background: "#1d4ed8",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 600,
  },
};

// IMPORTANT: Keep Field outside Plans component.
// Do not redeclare Field inside Plans().
function Field({ label, name, type = "text", required = false, value, onChange }) {
  return (
    <label style={{ display: "block", fontSize: 13, fontWeight: 600 }}>
      {label}
      <input
        style={styles.input}
        type={type}
        required={required}
        value={value ?? ""}
        onChange={onChange}
      />
    </label>
  );
}

export default function Plans() {
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadPlans = async () => {
    const res = await api.get("/superadmin/plans");
    setPlans(res.data.data || []);
  };

  useEffect(() => {
    loadPlans().catch((err) => {
      setError(
        err.response?.data?.message || "Unable to load plans"
      );
    });
  }, []);

  const updateField = (key, value) => {
    setForm((old) => ({
      ...old,
      [key]: value,
    }));
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
  };

  const savePlan = async (e) => {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        monthlyPrice: Number(form.monthlyPrice),
        yearlyPrice: Number(form.yearlyPrice),
        maxBranches:
          form.maxBranches === "" ? null : Number(form.maxBranches),
        maxUsers:
          form.maxUsers === "" ? null : Number(form.maxUsers),
        trialDays: Number(form.trialDays),
        displayOrder: Number(form.displayOrder),
        currency: form.currency.toUpperCase(),
      };

      if (editingId) {
        await api.put(`/superadmin/plans/${editingId}`, payload);
        setMessage("Plan updated successfully.");
      } else {
        await api.post("/superadmin/plans", payload);
        setMessage("Plan created successfully.");
      }

      resetForm();
      await loadPlans();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save plan"
      );
    } finally {
      setBusy(false);
    }
  };

  const editPlan = (plan) => {
    setEditingId(plan.id);

    setForm({
      name: plan.name || "",
      code: plan.code || "",
      description: plan.description || "",
      monthlyPrice: String(plan.monthlyPrice ?? 0),
      yearlyPrice: String(plan.yearlyPrice ?? 0),
      currency: plan.currency || "INR",
      maxBranches:
        plan.maxBranches == null ? "" : String(plan.maxBranches),
      maxUsers:
        plan.maxUsers == null ? "" : String(plan.maxUsers),
      trialDays: String(plan.trialDays ?? 0),
      displayOrder: String(plan.displayOrder ?? 0),
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const togglePlan = async (plan) => {
    if (
      !window.confirm(
        `${plan.active ? "Deactivate" : "Activate"} ${plan.name}?`
      )
    ) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await api.patch(
        `/superadmin/plans/${plan.id}/${
          plan.active ? "deactivate" : "activate"
        }`
      );

      setMessage(
        `Plan ${
          plan.active ? "deactivated" : "activated"
        } successfully.`
      );

      await loadPlans();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update plan"
      );
    }
  };

  const filteredPlans = plans.filter((plan) => {
    const value = search.toLowerCase();

    return (
      plan.name?.toLowerCase().includes(value) ||
      plan.code?.toLowerCase().includes(value)
    );
  });

  return (
    <div style={{ display: "grid", gap: 20, color: "#111827" }}>
      <div>
        <div
          style={{
            color: "#64748b",
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          SAAS MANAGEMENT
        </div>

        <h2 style={{ margin: "5px 0" }}>Subscription Plans</h2>

        <p style={{ color: "#64748b", margin: 0 }}>
          Create and manage platform subscription packages.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{ ...styles.card, color: "#b91c1c" }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{ ...styles.card, color: "#15803d" }}
        >
          {message}
        </div>
      )}

      {/* Create / Edit Plan */}
      <form onSubmit={savePlan} style={styles.card}>
        <h3 style={{ marginTop: 0 }}>
          {editingId
            ? "Edit Subscription Plan"
            : "Create Subscription Plan"}
        </h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
            gap: 14,
          }}
        >
          <Field
            label="Plan Name"
            name="name"
            required
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
          />

          <Field
            label="Unique Plan Code"
            name="code"
            required
            value={form.code}
            onChange={(e) => updateField("code", e.target.value)}
          />

          <Field
            label="Monthly Price"
            name="monthlyPrice"
            type="number"
            value={form.monthlyPrice}
            onChange={(e) =>
              updateField("monthlyPrice", e.target.value)
            }
          />

          <Field
            label="Yearly Price"
            name="yearlyPrice"
            type="number"
            value={form.yearlyPrice}
            onChange={(e) =>
              updateField("yearlyPrice", e.target.value)
            }
          />

          <Field
            label="Currency (INR)"
            name="currency"
            required
            value={form.currency}
            onChange={(e) =>
              updateField("currency", e.target.value)
            }
          />

          <Field
            label="Maximum Branches (blank = unlimited)"
            name="maxBranches"
            type="number"
            value={form.maxBranches}
            onChange={(e) =>
              updateField("maxBranches", e.target.value)
            }
          />

          <Field
            label="Maximum Users (blank = unlimited)"
            name="maxUsers"
            type="number"
            value={form.maxUsers}
            onChange={(e) =>
              updateField("maxUsers", e.target.value)
            }
          />

          <Field
            label="Trial Days"
            name="trialDays"
            type="number"
            value={form.trialDays}
            onChange={(e) =>
              updateField("trialDays", e.target.value)
            }
          />

          <Field
            label="Display Order"
            name="displayOrder"
            type="number"
            value={form.displayOrder}
            onChange={(e) =>
              updateField("displayOrder", e.target.value)
            }
          />
        </div>

        <label
          style={{
            display: "block",
            marginTop: 14,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Description

          <textarea
            style={{ ...styles.input, minHeight: 75 }}
            value={form.description}
            onChange={(e) =>
              updateField("description", e.target.value)
            }
          />
        </label>

        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button
            type="submit"
            disabled={busy}
            style={styles.button}
          >
            {busy
              ? "Saving..."
              : editingId
              ? "Update Plan"
              : "Create Plan"}
          </button>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              style={{
                ...styles.button,
                background: "#64748b",
              }}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* Plans List */}
      <section style={styles.card}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <h3 style={{ margin: 0 }}>
            All Plans ({plans.length})
          </h3>

          <input
            placeholder="Search plan name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              ...styles.input,
              maxWidth: 300,
              marginTop: 0,
            }}
          />
        </div>

        <div style={{ overflowX: "auto", marginTop: 18 }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: 850,
              fontSize: 13,
            }}
          >
            <thead>
              <tr
                style={{
                  background: "#f8fafc",
                  textAlign: "left",
                }}
              >
                {[
                  "Plan",
                  "Monthly",
                  "Yearly",
                  "Branches",
                  "Users",
                  "Trial",
                  "Subscriptions",
                  "Status",
                  "Actions",
                ].map((item) => (
                  <th
                    key={item}
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #e5e7eb",
                    }}
                  >
                    {item}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredPlans.map((plan) => (
                <tr key={plan.id}>
                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <strong>{plan.name}</strong>
                    <div style={{ color: "#64748b" }}>
                      {plan.code}
                    </div>
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    {plan.currency} {plan.monthlyPrice}
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    {plan.currency} {plan.yearlyPrice}
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    {plan.maxBranches ?? "Unlimited"}
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    {plan.maxUsers ?? "Unlimited"}
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    {plan.trialDays} days
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    {plan._count?.subscriptions ?? 0}
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <span
                      style={{
                        color: plan.active ? "#15803d" : "#b91c1c",
                        fontWeight: 700,
                      }}
                    >
                      {plan.active ? "Active" : "Inactive"}
                    </span>
                  </td>

                  <td
                    style={{
                      padding: 12,
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        style={styles.button}
                        onClick={() => editPlan(plan)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        style={{
                          ...styles.button,
                          background: plan.active
                            ? "#64748b"
                            : "#15803d",
                        }}
                        onClick={() => togglePlan(plan)}
                      >
                        {plan.active ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!filteredPlans.length && (
                <tr>
                  <td
                    colSpan="9"
                    style={{
                      padding: 25,
                      textAlign: "center",
                      color: "#64748b",
                    }}
                  >
                    No plans found.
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
