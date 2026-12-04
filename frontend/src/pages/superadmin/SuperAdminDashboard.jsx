
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/api";

const emptyRestaurant = {
  name: "",
  code: "",
  email: "",
  phone: "",
  address: "",
  gstNumber: "",
  adminUsername: "",
  adminPassword: "",
};

const emptyBranch = {
  name: "",
  address: "",
  phone: "",
  gstNumber: "",
  username: "",
  password: "",
};

const card = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 18,
  boxShadow: "0 2px 10px rgba(15,23,42,.04)",
};

const input = {
  width: "100%",
  padding: "11px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  marginTop: 6,
  boxSizing: "border-box",
};

const button = {
  border: 0,
  borderRadius: 8,
  padding: "10px 14px",
  background: "#1d4ed8",
  color: "white",
  cursor: "pointer",
  fontWeight: 600,
};

// IMPORTANT: Keep Field outside SuperAdminDashboard.
// Do not declare this component again inside the main component.
function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}) {
  return (
    <label
      style={{
        display: "block",
        fontSize: 13,
        fontWeight: 600,
        color: "#374151",
      }}
    >
      {label}

      <input
        style={input}
        type={type}
        required={required}
        value={value ?? ""}
        onChange={onChange}
      />
    </label>
  );
}

export default function SuperAdminDashboard() {
   const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [restaurants, setRestaurants] = useState([]);

  const [form, setForm] = useState(emptyRestaurant);
  const [branchForm, setBranchForm] = useState(emptyBranch);

  const [selected, setSelected] = useState(null);
  const [branches, setBranches] = useState([]);
  const [admins, setAdmins] = useState([]);

  const [restaurantSettings, setRestaurantSettings] = useState({
    currency: "INR",
    currencySymbol: "₹",
    gstEnabled: true,
    defaultGstRate: 5,
    invoicePrefix: "INV",
    receiptFooter: "Thank you! Visit again.",
  });

  const [branchSettings, setBranchSettings] = useState({});

  const [adminForm, setAdminForm] = useState({
    username: "",
    password: "",
  });

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Load dashboard and restaurants
  const load = async () => {
    const [dash, list] = await Promise.all([
      api.get("/superadmin/dashboard"),
      api.get("/superadmin/restaurants"),
    ]);

    setSummary(dash.data.data);
    setRestaurants(list.data.data || []);
  };

  useEffect(() => {
    load().catch((e) =>
      setError(
        e.response?.data?.message || "Unable to load dashboard"
      )
    );
  }, []);

  // Create restaurant
  const createRestaurant = async (e) => {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.post("/superadmin/restaurants", form);

      setForm({ ...emptyRestaurant });
      setMessage("Restaurant and first Admin created successfully.");

      await load();
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to create restaurant"
      );
    } finally {
      setBusy(false);
    }
  };

  // Open restaurant details
  const openRestaurant = async (r) => {
    setSelected(r);
    setError("");
    setMessage("");

    try {
      const [b, a, settings] = await Promise.all([
        api.get(`/superadmin/restaurants/${r.id}/branches`),
        api.get(`/superadmin/restaurants/${r.id}/admins`),
        api.get(`/superadmin/restaurants/${r.id}/settings`),
      ]);

      setBranches(b.data.data || []);
      setAdmins(a.data.data || []);

      const settingData = settings.data.data;

      setRestaurantSettings(
        settingData.restaurant.settings || {}
      );

      const branchMap = {};

      (settingData.branches || []).forEach((x) => {
        branchMap[x.id] = {
          printerEnabled: false,
          printerName: "",
          paperWidth: "80mm",
          allowDiscount: true,
          allowHoldBills: true,
          allowSplitPayment: true,
          ...(x.settings || {}),
        };
      });

      setBranchSettings(branchMap);
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Unable to load restaurant details"
      );
    }
  };

  // Create branch
  const createBranch = async (e) => {
    e.preventDefault();

    if (!selected) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.post(
        `/superadmin/restaurants/${selected.id}/branches`,
        branchForm
      );

      setBranchForm({ ...emptyBranch });
      setMessage("Branch created successfully.");

      await openRestaurant(selected);
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to create branch"
      );
    } finally {
      setBusy(false);
    }
  };

  // Create Admin
  const createAdmin = async (e) => {
    e.preventDefault();

    if (!selected) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api.post(
        `/superadmin/restaurants/${selected.id}/admins`,
        adminForm
      );

      setAdminForm({
        username: "",
        password: "",
      });

      setMessage("Admin account created.");

      await openRestaurant(selected);
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to create Admin"
      );
    } finally {
      setBusy(false);
    }
  };

  // Save restaurant settings
  const saveRestaurantSettings = async () => {
    if (!selected) return;

    try {
      await api.put(
        `/superadmin/restaurants/${selected.id}/settings`,
        { settings: restaurantSettings }
      );

      setMessage("Restaurant settings saved.");
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Unable to save restaurant settings"
      );
    }
  };

  // Save branch settings
  const saveBranchSettings = async (branchId) => {
    try {
      await api.put(`/superadmin/branches/${branchId}/settings`, {
        settings: branchSettings[branchId],
      });

      setMessage("Branch settings saved.");
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Unable to save branch settings"
      );
    }
  };

  // Update branch setting
  const updateBranchSetting = (branchId, key, value) => {
    setBranchSettings((old) => ({
      ...old,
      [branchId]: {
        ...old[branchId],
        [key]: value,
      },
    }));
  };

  // Activate / deactivate restaurant
  const toggleRestaurant = async (r) => {
    setError("");

    try {
      await api.put(`/superadmin/restaurants/${r.id}`, {
        active: !r.active,
      });

      await load();

      if (selected?.id === r.id) {
        setSelected({
          ...selected,
          active: !r.active,
        });
      }
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Unable to update restaurant"
      );
    }
  };

  // Activate / deactivate branch
  const toggleBranch = async (b) => {
    try {
      await api.put(`/superadmin/branches/${b.id}`, {
        active: !b.active,
      });

      await openRestaurant(selected);
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to update branch"
      );
    }
  };

  // Activate / deactivate Admin
  const toggleAdmin = async (u) => {
    try {
      await api.put(`/superadmin/admins/${u.id}`, {
        active: !u.active,
      });

      await openRestaurant(selected);
    } catch (e) {
      setError(
        e.response?.data?.message || "Unable to update Admin"
      );
    }
  };

  const stats = [
    ["Restaurants", summary?.restaurants],
    ["Active restaurants", summary?.activeRestaurants],
    ["Branches", summary?.branches],
    ["Admin accounts", summary?.admins],
  ];

  return (
    <div style={{ display: "grid", gap: 20, color: "#111827" }}>
      <div>
        <div
          style={{
            color: "#64748b",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: 1,
          }}
        >
          SUPER ADMIN CONTROL CENTER
        </div>

        <h1 style={{ margin: "6px 0", fontSize: 28 }}>
          Platform Dashboard
        </h1>

        <p style={{ margin: 0, color: "#64748b" }}>
          Manage restaurants, branches and administrator accounts
          from one place.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            ...card,
            borderColor: "#fecaca",
            color: "#b91c1c",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            ...card,
            borderColor: "#bbf7d0",
            color: "#166534",
          }}
        >
          {message}
        </div>
      )}

      {/* Dashboard statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
          gap: 12,
        }}
      >
        {stats.map(([label, value]) => (
          <div key={label} style={card}>
            <div style={{ color: "#64748b", fontSize: 13 }}>
              {label}
            </div>

            <div
              style={{
                fontSize: 28,
                fontWeight: 750,
                marginTop: 8,
              }}
            >
              {value ?? "—"}
            </div>
          </div>
        ))}
      </div>

      {/* Create restaurant and restaurant list */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit,minmax(min(100%,340px),1fr))",
          gap: 18,
          alignItems: "start",
        }}
      >
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Create Restaurant</h2>

          <form
            onSubmit={createRestaurant}
            style={{ display: "grid", gap: 12 }}
          >
            <Field
              label="Restaurant name"
              required
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
            />

            <Field
              label="Unique restaurant code"
              required
              value={form.code}
              onChange={(e) =>
                setForm({
                  ...form,
                  code: e.target.value.toUpperCase(),
                })
              }
            />

            <Field
              label="Email"
              value={form.email}
              onChange={(e) =>
                setForm({ ...form, email: e.target.value })
              }
            />

            <Field
              label="Phone"
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value })
              }
            />

            <Field
              label="Address"
              value={form.address}
              onChange={(e) =>
                setForm({ ...form, address: e.target.value })
              }
            />

            <Field
              label="GST number"
              value={form.gstNumber}
              onChange={(e) =>
                setForm({ ...form, gstNumber: e.target.value })
              }
            />

            <hr
              style={{
                width: "100%",
                border: 0,
                borderTop: "1px solid #e5e7eb",
              }}
            />

            <strong>First Admin account</strong>

            <Field
              label="Admin username"
              required
              value={form.adminUsername}
              onChange={(e) =>
                setForm({
                  ...form,
                  adminUsername: e.target.value,
                })
              }
            />

            <Field
              label="Initial password (minimum 10 characters)"
              type="password"
              required
              value={form.adminPassword}
              onChange={(e) =>
                setForm({
                  ...form,
                  adminPassword: e.target.value,
                })
              }
            />

            <button disabled={busy} style={button}>
              {busy ? "Please wait…" : "Create Restaurant + Admin"}
            </button>
          </form>
        </section>

        {/* Restaurants list */}
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Restaurants</h2>

          <div style={{ display: "grid", gap: 10 }}>
            {restaurants.map((r) => (
              <div
                key={r.id}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    alignItems: "start",
                  }}
                >
                  <div>
                    <strong>{r.name}</strong>

                    <div
                      style={{
                        color: "#64748b",
                        fontSize: 12,
                      }}
                    >
                      {r.code} · {r._count?.branches || 0} branches ·{" "}
                      {r._count?.users || 0} users
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: 12,
                      color: r.active ? "#15803d" : "#b91c1c",
                    }}
                  >
                    {r.active ? "Active" : "Inactive"}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    marginTop: 12,
                  }}
                >
                  <button
                    style={button}
                    onClick={() => openRestaurant(r)}
                  >
                    Manage
                  </button>

                  <button
                    style={{
                      ...button,
                      background: r.active ? "#64748b" : "#15803d",
                    }}
                    onClick={() => toggleRestaurant(r)}
                  >
                    {r.active ? "Deactivate" : "Activate"}
                  </button>
                <button
    type="button"
    style={{
        ...button,
        background: "#2563eb",
    }}
    onClick={() =>
        navigate(`/superadmin/restaurants/${r.id}/module-access`)
    }
>
    <i className="bi bi-grid-3x3-gap me-1"></i>
    Modules
</button>
                </div>
              </div>
            ))}

            {!restaurants.length && (
              <p style={{ color: "#64748b" }}>
                No restaurants created yet.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Selected restaurant management */}
      {selected && (
        <section style={card}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div>
              <h2 style={{ margin: 0 }}>{selected.name}</h2>

              <small style={{ color: "#64748b" }}>
                Restaurant management
              </small>
            </div>

            <button
              style={{ ...button, background: "#64748b" }}
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          </div>

          {/* Restaurant settings */}
          <div
            style={{
              ...card,
              marginTop: 16,
              background: "#f8fafc",
              boxShadow: "none",
            }}
          >
            <h3 style={{ marginTop: 0 }}>Restaurant settings</h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit,minmax(180px,1fr))",
                gap: 12,
              }}
            >
              <Field
                label="Currency code"
                value={restaurantSettings.currency || "INR"}
                onChange={(e) =>
                  setRestaurantSettings({
                    ...restaurantSettings,
                    currency: e.target.value.toUpperCase(),
                  })
                }
              />

              <Field
                label="Currency symbol"
                value={restaurantSettings.currencySymbol || "₹"}
                onChange={(e) =>
                  setRestaurantSettings({
                    ...restaurantSettings,
                    currencySymbol: e.target.value,
                  })
                }
              />

              <Field
                label="Default GST rate (%)"
                type="number"
                value={restaurantSettings.defaultGstRate ?? 5}
                onChange={(e) =>
                  setRestaurantSettings({
                    ...restaurantSettings,
                    defaultGstRate: Number(e.target.value),
                  })
                }
              />

              <Field
                label="Invoice prefix"
                value={restaurantSettings.invoicePrefix || "INV"}
                onChange={(e) =>
                  setRestaurantSettings({
                    ...restaurantSettings,
                    invoicePrefix: e.target.value,
                  })
                }
              />
            </div>

            <label style={{ display: "block", marginTop: 10 }}>
              <input
                type="checkbox"
                checked={!!restaurantSettings.gstEnabled}
                onChange={(e) =>
                  setRestaurantSettings({
                    ...restaurantSettings,
                    gstEnabled: e.target.checked,
                  })
                }
              />{" "}
              Enable GST
            </label>

            <button
              style={{ ...button, marginTop: 12 }}
              onClick={saveRestaurantSettings}
            >
              Save restaurant settings
            </button>
          </div>

          {/* Branches and Admin users */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(min(100%,280px),1fr))",
              gap: 18,
              marginTop: 18,
            }}
          >
            {/* Branch management */}
            <div>
              <h3>Branches</h3>

              <form
                onSubmit={createBranch}
                style={{
                  display: "grid",
                  gap: 9,
                  marginBottom: 14,
                }}
              >
                <Field
                  label="Branch name"
                  required
                  value={branchForm.name}
                  onChange={(e) =>
                    setBranchForm({
                      ...branchForm,
                      name: e.target.value,
                    })
                  }
                />

                <Field
                  label="Address"
                  required
                  value={branchForm.address}
                  onChange={(e) =>
                    setBranchForm({
                      ...branchForm,
                      address: e.target.value,
                    })
                  }
                />

                <Field
                  label="Phone"
                  required
                  value={branchForm.phone}
                  onChange={(e) =>
                    setBranchForm({
                      ...branchForm,
                      phone: e.target.value,
                    })
                  }
                />

                <Field
                  label="GST number"
                  value={branchForm.gstNumber}
                  onChange={(e) =>
                    setBranchForm({
                      ...branchForm,
                      gstNumber: e.target.value,
                    })
                  }
                />

                <details>
                  <summary style={{ cursor: "pointer" }}>
                    Optional branch login
                  </summary>

                  <div
                    style={{
                      display: "grid",
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    <Field
                      label="Branch username"
                      value={branchForm.username}
                      onChange={(e) =>
                        setBranchForm({
                          ...branchForm,
                          username: e.target.value,
                        })
                      }
                    />

                    <Field
                      label="Branch password"
                      type="password"
                      value={branchForm.password}
                      onChange={(e) =>
                        setBranchForm({
                          ...branchForm,
                          password: e.target.value,
                        })
                      }
                    />
                  </div>
                </details>

                <button disabled={busy} style={button}>
                  Add Branch
                </button>
              </form>

              {branches.map((b) => (
                <div
                  key={b.id}
                  style={{
                    borderTop: "1px solid #e5e7eb",
                    padding: "10px 0",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <strong>{b.name}</strong>

                      <div
                        style={{
                          color: "#64748b",
                          fontSize: 12,
                        }}
                      >
                        {b.address} · {b.active ? "Active" : "Inactive"}
                      </div>
                    </div>

                    <button
                      style={{
                        ...button,
                        background: b.active ? "#64748b" : "#15803d",
                      }}
                      onClick={() => toggleBranch(b)}
                    >
                      {b.active ? "Disable" : "Enable"}
                    </button>
                  </div>

                  <details style={{ marginTop: 9 }}>
                    <summary
                      style={{
                        cursor: "pointer",
                        color: "#1d4ed8",
                        fontWeight: 600,
                      }}
                    >
                      Branch settings
                    </summary>

                    {branchSettings[b.id] && (
                      <div
                        style={{
                          display: "grid",
                          gap: 8,
                          padding: 10,
                          background: "#f8fafc",
                          borderRadius: 8,
                          marginTop: 8,
                        }}
                      >
                        <label>
                          Printer name
                          <input
                            style={input}
                            value={
                              branchSettings[b.id].printerName
                            }
                            onChange={(e) =>
                              updateBranchSetting(
                                b.id,
                                "printerName",
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          Paper width
                          <select
                            style={input}
                            value={branchSettings[b.id].paperWidth}
                            onChange={(e) =>
                              updateBranchSetting(
                                b.id,
                                "paperWidth",
                                e.target.value
                              )
                            }
                          >
                            <option>58mm</option>
                            <option>80mm</option>
                          </select>
                        </label>

                        {[
                          ["printerEnabled", "Enable printer"],
                          ["allowDiscount", "Allow discounts"],
                          ["allowHoldBills", "Allow hold bills"],
                          ["allowSplitPayment", "Allow split payment"],
                        ].map(([key, label]) => (
                          <label key={key}>
                            <input
                              type="checkbox"
                              checked={!!branchSettings[b.id][key]}
                              onChange={(e) =>
                                updateBranchSetting(
                                  b.id,
                                  key,
                                  e.target.checked
                                )
                              }
                            />{" "}
                            {label}
                          </label>
                        ))}

                        <button
                          style={button}
                          onClick={() => saveBranchSettings(b.id)}
                        >
                          Save branch settings
                        </button>
                      </div>
                    )}
                  </details>
                </div>
              ))}
            </div>

            {/* Admin user management */}
            <div>
              <h3>Admin users</h3>

              <form
                onSubmit={createAdmin}
                style={{
                  display: "grid",
                  gap: 9,
                  marginBottom: 14,
                }}
              >
                <Field
                  label="Admin username"
                  required
                  value={adminForm.username}
                  onChange={(e) =>
                    setAdminForm({
                      ...adminForm,
                      username: e.target.value,
                    })
                  }
                />

                <Field
                  label="Initial password (minimum 10 characters)"
                  type="password"
                  required
                  value={adminForm.password}
                  onChange={(e) =>
                    setAdminForm({
                      ...adminForm,
                      password: e.target.value,
                    })
                  }
                />

                <button disabled={busy} style={button}>
                  Create Admin
                </button>
              </form>

              {admins.map((a) => (
                <div
                  key={a.id}
                  style={{
                    borderTop: "1px solid #e5e7eb",
                    padding: "10px 0",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <div>
                    <strong>{a.username}</strong>

                    <div
                      style={{
                        color: "#64748b",
                        fontSize: 12,
                      }}
                    >
                      {a.active ? "Active" : "Inactive"}
                    </div>
                  </div>

                  <button
                    style={{
                      ...button,
                      background: a.active ? "#64748b" : "#15803d",
                    }}
                    onClick={() => toggleAdmin(a)}
                  >
                    {a.active ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
