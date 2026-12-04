
import React, { useEffect, useState } from "react";
import api from "../../../api/api";

const defaults = {
  currency: "INR",
  currencySymbol: "₹",
  gstEnabled: true,
  defaultGstRate: 5,
  invoicePrefix: "INV",
  receiptFooter: "Thank you! Visit again.",
};

const branchDefaults = {
  printerEnabled: false,
  printerName: "",
  paperWidth: "80mm",
  allowDiscount: true,
  allowHoldBills: true,
  allowSplitPayment: true,
};

const inputStyle = {
  width: "100%",
  padding: 10,
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  boxSizing: "border-box",
};

const buttonStyle = {
  background: "#1d4ed8",
  color: "white",
  border: 0,
  padding: "10px 14px",
  borderRadius: 8,
  cursor: "pointer",
};

export default function AdminSettings() {
  const [data, setData] = useState(null);
  const [restaurantSettings, setRestaurantSettings] = useState(defaults);
  const [branchSettings, setBranchSettings] = useState({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [status, setStatus] = useState(null);

  const showSuccess = (message) => {
    setStatus({ type: "success", message });
  };

  const showError = (message) => {
    setStatus({ type: "error", message });
  };

  /*
  |--------------------------------------------------------------------------
  | LOAD SETTINGS
  |--------------------------------------------------------------------------
  */

  const load = async () => {
    setLoading(true);
    setStatus(null);

    try {
      const response = await api.get("/admin/settings");

      const result = response.data.data;

      setData(result);

      setRestaurantSettings({
        ...defaults,
        ...(result.restaurant?.settings || {}),
      });

      const next = {};

      (result.branches || [])
        .filter((branch) => branch.active === true)
        .forEach((branch) => {
          next[branch.id] = {
            ...branchDefaults,
            ...(branch.settings || {}),
          };
        });

      setBranchSettings(next);
    } catch (error) {
      console.error("Load settings error:", error);

      showError(
        error.response?.data?.message ||
        error.message ||
        "Unable to load settings"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  /*
  |--------------------------------------------------------------------------
  | SAVE RESTAURANT SETTINGS
  |--------------------------------------------------------------------------
  */

  const saveRestaurant = async () => {
    setSaving("restaurant");
    setStatus(null);

    try {
      const response = await api.put(
        "/admin/settings/restaurant",
        {
          settings: restaurantSettings,
        }
      );

      showSuccess(
        response.data?.message ||
        "Restaurant settings saved successfully."
      );
    } catch (error) {
      console.error("Save restaurant settings error:", error);

      showError(
        error.response?.data?.message ||
        error.message ||
        "Unable to save restaurant settings"
      );
    } finally {
      setSaving("");
    }
  };

  /*
  |--------------------------------------------------------------------------
  | SAVE BRANCH SETTINGS
  |--------------------------------------------------------------------------
  */

  const saveBranch = async (id, branchName) => {
    setSaving(id);
    setStatus(null);

    try {
      const response = await api.put(
        `/admin/settings/branches/${id}`,
        {
          settings: branchSettings[id],
        }
      );

      showSuccess(
        response.data?.message ||
        `${branchName} settings saved successfully.`
      );
    } catch (error) {
      console.error("Save branch settings error:", error);

      showError(
        error.response?.data?.message ||
        error.message ||
        `Unable to save ${branchName} settings`
      );
    } finally {
      setSaving("");
    }
  };

  /*
  |--------------------------------------------------------------------------
  | UPDATE BRANCH INPUT
  |--------------------------------------------------------------------------
  */

  const setBranch = (id, key, value) => {
    setBranchSettings((old) => ({
      ...old,
      [id]: {
        ...old[id],
        [key]: value,
      },
    }));
  };

  if (loading) {
    return <p>Loading settings...</p>;
  }

  if (!data) {
    return (
      <div style={{ padding: 20 }}>
        <h2>Restaurant Settings</h2>

        <p style={{ color: "#b91c1c" }}>
          {status?.message || "Unable to load settings."}
        </p>

        <button style={buttonStyle} onClick={load}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gap: 18,
        maxWidth: 1000,
      }}
    >
      {/* HEADER */}

      <div>
        <h1 style={{ marginBottom: 4 }}>
          Restaurant & Branch Settings
        </h1>

        <p style={{ color: "#64748b", marginTop: 0 }}>
          Configure settings for {data.restaurant?.name}.
          You can only manage your own restaurant.
        </p>
      </div>

      {/* STATUS MESSAGE */}

      {status?.message && (
  <div
    key={status.message}
    style={{
      display: "block",
      width: "100%",
      boxSizing: "border-box",
      padding: "15px 18px",
      marginBottom: "12px",
      borderRadius: "8px",
      backgroundColor:
        status.type === "success" ? "#dcfce7" : "#fee2e2",
      color:
        status.type === "success" ? "#166534" : "#991b1b",
      border:
        `1px solid ${
          status.type === "success" ? "#86efac" : "#fca5a5"
        }`,
      fontSize: "15px",
      fontWeight: 600,
    }}
  >
    {status.type === "success" ? "✓ " : "✕ "}
    {status.message}
  </div>
)}

      {/* RESTAURANT SETTINGS */}

      <section
        style={{
          background: "white",
          border: "1px solid #e2e8f0",
          borderRadius: 12,
          padding: 18,
        }}
      >
        <h2>Restaurant-wide settings</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
            gap: 14,
          }}
        >
          <label>
            Currency code
            <input
              style={inputStyle}
              value={restaurantSettings.currency}
              onChange={(e) =>
                setRestaurantSettings({
                  ...restaurantSettings,
                  currency: e.target.value.toUpperCase(),
                })
              }
            />
          </label>

          <label>
            Currency symbol
            <input
              style={inputStyle}
              value={restaurantSettings.currencySymbol}
              onChange={(e) =>
                setRestaurantSettings({
                  ...restaurantSettings,
                  currencySymbol: e.target.value,
                })
              }
            />
          </label>

          <label>
            Default GST rate (%)
            <input
              style={inputStyle}
              type="number"
              min="0"
              max="100"
              value={restaurantSettings.defaultGstRate}
              onChange={(e) =>
                setRestaurantSettings({
                  ...restaurantSettings,
                  defaultGstRate: Number(e.target.value),
                })
              }
            />
          </label>

          <label>
            Invoice prefix
            <input
              style={inputStyle}
              value={restaurantSettings.invoicePrefix}
              onChange={(e) =>
                setRestaurantSettings({
                  ...restaurantSettings,
                  invoicePrefix: e.target.value,
                })
              }
            />
          </label>

          <label style={{ gridColumn: "1 / -1" }}>
            Receipt footer
            <input
              style={inputStyle}
              value={restaurantSettings.receiptFooter}
              onChange={(e) =>
                setRestaurantSettings({
                  ...restaurantSettings,
                  receiptFooter: e.target.value,
                })
              }
            />
          </label>

          <label>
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
        </div>

        <button
          style={{
            ...buttonStyle,
            marginTop: 16,
            opacity: saving === "restaurant" ? 0.6 : 1,
          }}
          disabled={saving !== ""}
          onClick={saveRestaurant}
        >
          {saving === "restaurant"
            ? "Saving..."
            : "Save restaurant settings"}
        </button>
      </section>

      {/* BRANCH SETTINGS */}

      <section style={{ display: "grid", gap: 14 }}>
        <h2>Branch-specific settings</h2>

        {(data.branches || [])
          .filter((branch) => branch.active === true)
          .map((branch) => (
            <div
              key={branch.id}
              style={{
                background: "white",
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <h3 style={{ marginTop: 0 }}>
                {branch.name}
              </h3>

              {branchSettings[branch.id] && (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit,minmax(220px,1fr))",
                      gap: 12,
                    }}
                  >
                    <label>
                      Printer name
                      <input
                        style={inputStyle}
                        value={branchSettings[branch.id].printerName}
                        onChange={(e) =>
                          setBranch(
                            branch.id,
                            "printerName",
                            e.target.value
                          )
                        }
                      />
                    </label>

                    <label>
                      Receipt paper width
                      <select
                        style={inputStyle}
                        value={branchSettings[branch.id].paperWidth}
                        onChange={(e) =>
                          setBranch(
                            branch.id,
                            "paperWidth",
                            e.target.value
                          )
                        }
                      >
                        <option value="58mm">58mm</option>
                        <option value="80mm">80mm</option>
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
                          checked={!!branchSettings[branch.id][key]}
                          onChange={(e) =>
                            setBranch(
                              branch.id,
                              key,
                              e.target.checked
                            )
                          }
                        />{" "}
                        {label}
                      </label>
                    ))}
                  </div>

                  <button
                    style={{
                      ...buttonStyle,
                      marginTop: 14,
                      opacity: saving === branch.id ? 0.6 : 1,
                    }}
                    disabled={saving !== ""}
                    onClick={() =>
                      saveBranch(branch.id, branch.name)
                    }
                  >
                    {saving === branch.id
                      ? "Saving..."
                      : `Save ${branch.name} settings`}
                  </button>
                </>
              )}
            </div>
          ))}

        {!(data.branches || []).some(
          (branch) => branch.active === true
        ) && (
          <p style={{ color: "#64748b" }}>
            No active branches available.
          </p>
        )}
      </section>
    </div>
  );
}
