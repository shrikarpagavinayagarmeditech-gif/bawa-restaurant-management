
import React, { useEffect, useState } from "react";
import api from "../../api/api";

const card = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 20,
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

const input = {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 7,
    boxSizing: "border-box",
};

export default function PlanModules() {
    const [plans, setPlans] = useState([]);
    const [modules, setModules] = useState([]);
    const [selectedPlan, setSelectedPlan] = useState("");
    const [assignments, setAssignments] = useState([]);
    const [selectedModules, setSelectedModules] = useState([]);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [search, setSearch] = useState("");

    const loadInitial = async () => {
        const [planRes, moduleRes] = await Promise.all([
            api.get("/superadmin/plans", { params: { active: true } }),
            api.get("/superadmin/modules", { params: { active: true } }),
        ]);

        setPlans(planRes.data.data || []);
        setModules(moduleRes.data.data || []);
    };

    useEffect(() => {
        loadInitial().catch(err => {
            setError(err.response?.data?.message || "Unable to load plans and modules");
        });
    }, []);

    const loadAssignments = async (planId) => {
        if (!planId) {
            setAssignments([]);
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const res = await api.get(`/superadmin/plans/${planId}/modules`);
            setAssignments(res.data.data || []);
            setSelectedModules([]);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load assigned modules");
        } finally {
            setLoading(false);
        }
    };

    const handlePlanChange = async (e) => {
        const planId = e.target.value;
        setSelectedPlan(planId);
        setAssignments([]);
        setSelectedModules([]);
        await loadAssignments(planId);
    };

    const assignedIds = assignments.map(item => item.moduleId);

    const availableModules = modules.filter(module =>
        !assignedIds.includes(module.id) &&
        (
            module.name?.toLowerCase().includes(search.toLowerCase()) ||
            module.code?.toLowerCase().includes(search.toLowerCase())
        )
    );

    const toggleSelection = (moduleId) => {
        setSelectedModules(old =>
            old.includes(moduleId)
                ? old.filter(id => id !== moduleId)
                : [...old, moduleId]
        );
    };

    const assignModules = async () => {
        if (!selectedPlan || selectedModules.length === 0) {
            setError("Select at least one module.");
            return;
        }

        setBusy(true);
        setError("");
        setMessage("");

        try {
            await api.post(
                `/superadmin/plans/${selectedPlan}/modules`,
                { moduleIds: selectedModules }
            );

            setMessage("Modules assigned successfully.");
            await loadAssignments(selectedPlan);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to assign modules");
        } finally {
            setBusy(false);
        }
    };

    const removeModule = async (moduleId, moduleName) => {
        if (!window.confirm(`Remove ${moduleName} from this plan?`)) return;

        setError("");
        setMessage("");

        try {
            await api.delete(
                `/superadmin/plans/${selectedPlan}/modules/${moduleId}`
            );

            setMessage("Module removed successfully.");
            await loadAssignments(selectedPlan);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to remove module");
        }
    };

    return (
        <div style={{ display: "grid", gap: 20, color: "#111827" }}>
            <div>
                <div style={{ color: "#64748b", fontSize: 12, fontWeight: 700 }}>
                    SAAS MANAGEMENT
                </div>
                <h2 style={{ margin: "5px 0" }}>Plan–Module Assignment</h2>
                <p style={{ color: "#64748b", margin: 0 }}>
                    Choose which modules are included in each subscription plan.
                </p>
            </div>

            {error && (
                <div role="alert" style={{ ...card, color: "#b91c1c" }}>
                    {error}
                </div>
            )}

            {message && (
                <div role="status" style={{ ...card, color: "#15803d" }}>
                    {message}
                </div>
            )}

            <section style={card}>
                <label style={{ display: "block", fontWeight: 600, fontSize: 13 }}>
                    Select Subscription Plan
                    <select
                        value={selectedPlan}
                        onChange={handlePlanChange}
                        style={{ ...input, marginTop: 7 }}
                    >
                        <option value="">Choose a plan</option>
                        {plans.map(plan => (
                            <option key={plan.id} value={plan.id}>
                                {plan.name} ({plan.code})
                            </option>
                        ))}
                    </select>
                </label>
            </section>

            {selectedPlan && (
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))",
                    gap: 18,
                    alignItems: "start",
                }}>
                    <section style={card}>
                        <h3 style={{ marginTop: 0 }}>
                            Assigned Modules ({assignments.length})
                        </h3>

                        {loading ? (
                            <p>Loading modules...</p>
                        ) : assignments.length ? (
                            <div style={{ display: "grid", gap: 10 }}>
                                {assignments.map(item => (
                                    <div
                                        key={item.id}
                                        style={{
                                            border: "1px solid #e5e7eb",
                                            borderRadius: 8,
                                            padding: 12,
                                            display: "flex",
                                            justifyContent: "space-between",
                                            gap: 10,
                                            alignItems: "center",
                                        }}
                                    >
                                        <div>
                                            <strong>{item.module?.name}</strong>
                                            <div style={{ color: "#64748b", fontSize: 12 }}>
                                                {item.module?.code}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            style={{ ...button, background: "#dc2626" }}
                                            onClick={() => removeModule(
                                                item.moduleId,
                                                item.module?.name
                                            )}
                                        >
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p style={{ color: "#64748b" }}>
                                No modules assigned to this plan yet.
                            </p>
                        )}
                    </section>

                    <section style={card}>
                        <h3 style={{ marginTop: 0 }}>Available Modules</h3>

                        <input
                            style={input}
                            placeholder="Search modules..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />

                        <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
                            {availableModules.map(module => (
                                <label
                                    key={module.id}
                                    style={{
                                        display: "flex",
                                        gap: 10,
                                        alignItems: "center",
                                        padding: 12,
                                        border: "1px solid #e5e7eb",
                                        borderRadius: 8,
                                        cursor: "pointer",
                                    }}
                                >
                                    <input
                                        type="checkbox"
                                        checked={selectedModules.includes(module.id)}
                                        onChange={() => toggleSelection(module.id)}
                                    />

                                    <div>
                                        <strong>{module.name}</strong>
                                        <div style={{ fontSize: 12, color: "#64748b" }}>
                                            {module.code}
                                            {module.isCore ? " · Core" : ""}
                                        </div>
                                    </div>
                                </label>
                            ))}

                            {!availableModules.length && (
                                <p style={{ color: "#64748b" }}>
                                    No available modules.
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            disabled={busy || selectedModules.length === 0 || loading}
                            onClick={assignModules}
                            style={{
                                ...button,
                                marginTop: 16,
                                opacity: selectedModules.length === 0 ? 0.6 : 1,
                            }}
                        >
                            {busy
                                ? "Assigning..."
                                : `Assign Selected (${selectedModules.length})`}
                        </button>
                    </section>
                </div>
            )}
        </div>
    );
}
