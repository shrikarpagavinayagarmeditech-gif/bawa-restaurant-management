
import React, { useEffect, useMemo, useState } from "react";
import api from "../../api/api";

const sections = [
  {
    id: "GENERAL",
    title: "General & Branding",
    description: "Application identity and platform contact information",
    icon: "⚙",
    fields: [
      { key: "general.app_name", label: "Application name", type: "text", defaultValue: "Bawa Restaurant", required: true },
      { key: "general.app_tagline", label: "Application tagline", type: "text", defaultValue: "Restaurant Management Platform" },
      { key: "general.app_url", label: "Application URL", type: "url", defaultValue: "" },
      { key: "general.logo_url", label: "Logo URL", type: "text", defaultValue: "/images/bawa-logo.png" },
      { key: "general.favicon_url", label: "Favicon URL", type: "text", defaultValue: "" },
      { key: "general.support_email", label: "Support email", type: "email", defaultValue: "" },
      { key: "general.support_phone", label: "Support phone", type: "text", defaultValue: "" },
    ],
  },
  {
    id: "COMPANY",
    title: "Company Information",
    description: "Platform owner and company details",
    icon: "🏢",
    fields: [
      { key: "company.name", label: "Company / legal name", type: "text", defaultValue: "" },
      { key: "company.address", label: "Address", type: "textarea", defaultValue: "" },
      { key: "company.city", label: "City", type: "text", defaultValue: "" },
      { key: "company.state", label: "State", type: "text", defaultValue: "Tamil Nadu" },
      { key: "company.country", label: "Country", type: "text", defaultValue: "India" },
      { key: "company.postal_code", label: "Postal code", type: "text", defaultValue: "" },
      { key: "company.email", label: "Company email", type: "email", defaultValue: "" },
      { key: "company.phone", label: "Company phone", type: "text", defaultValue: "" },
      { key: "company.website", label: "Website", type: "url", defaultValue: "" },
    ],
  },
  {
    id: "TAX",
    title: "GST & Tax",
    description: "Default tax preferences for the platform",
    icon: "₹",
    fields: [
      { key: "tax.gst_enabled", label: "Enable GST by default", type: "checkbox", defaultValue: true },
      { key: "tax.gstin", label: "Company GSTIN", type: "text", defaultValue: "" },
      { key: "tax.default_gst_rate", label: "Default GST rate (%)", type: "number", defaultValue: 5, min: 0, max: 100 },
      { key: "tax.tax_inclusive", label: "Prices are tax inclusive by default", type: "checkbox", defaultValue: false },
      { key: "tax.default_state", label: "Default state for tax", type: "text", defaultValue: "Tamil Nadu" },
      { key: "tax.invoice_prefix", label: "Default invoice prefix", type: "text", defaultValue: "INV" },
    ],
  },
  {
    id: "REGIONAL",
    title: "Regional Preferences",
    description: "Currency, timezone, language and date formats",
    icon: "🌐",
    fields: [
      { key: "regional.currency", label: "Currency code", type: "select", defaultValue: "INR", options: ["INR", "USD", "EUR", "GBP", "AED", "SGD"] },
      { key: "regional.currency_symbol", label: "Currency symbol", type: "text", defaultValue: "₹" },
      { key: "regional.timezone", label: "Timezone", type: "select", defaultValue: "Asia/Kolkata", options: ["Asia/Kolkata", "UTC", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York"] },
      { key: "regional.date_format", label: "Date format", type: "select", defaultValue: "DD-MM-YYYY", options: ["DD-MM-YYYY", "MM-DD-YYYY", "YYYY-MM-DD"] },
      { key: "regional.time_format", label: "Time format", type: "select", defaultValue: "12-hour", options: ["12-hour", "24-hour"] },
      { key: "regional.language", label: "Default language", type: "select", defaultValue: "en", options: ["en", "ta", "hi"] },
    ],
  },
  {
    id: "SYSTEM",
    title: "System Preferences",
    description: "Platform-wide defaults and operational preferences",
    icon: "🛠",
    fields: [
      { key: "system.maintenance_mode", label: "Maintenance mode", type: "checkbox", defaultValue: false },
      { key: "system.allow_registration", label: "Allow new restaurant registration", type: "checkbox", defaultValue: true },
      { key: "system.default_receipt_footer", label: "Default receipt footer", type: "textarea", defaultValue: "Thank you! Visit again." },
      { key: "system.session_timeout_minutes", label: "Session timeout (minutes)", type: "number", defaultValue: 60, min: 5, max: 1440 },
      { key: "system.items_per_page", label: "Default records per page", type: "select", defaultValue: 25, options: [10, 25, 50, 100] },
    ],
  },
];

const styles = {
  page: { display: "grid", gap: 20, color: "#172033" },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 20,
    boxShadow: "0 2px 10px rgba(15,23,42,.035)",
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 650,
    color: "#374151",
    marginBottom: 7,
  },
  input: {
    width: "100%",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    background: "#fff",
    color: "#111827",
    boxSizing: "border-box",
    outlineColor: "#2563eb",
  },
  primaryButton: {
    border: 0,
    borderRadius: 9,
    padding: "11px 18px",
    background: "#1d4ed8",
    color: "#fff",
    fontWeight: 650,
    cursor: "pointer",
  },
  secondaryButton: {
    border: "1px solid #d1d5db",
    borderRadius: 9,
    padding: "10px 15px",
    background: "#fff",
    color: "#374151",
    fontWeight: 600,
    cursor: "pointer",
  },
};

function Field({ field, value, onChange }) {
  const common = {
    id: field.key,
    name: field.key,
    value: value ?? "",
    onChange: (event) => onChange(
      field.type === "number"
        ? (event.target.value === "" ? "" : Number(event.target.value))
        : event.target.value
    ),
    style: styles.input,
  };

  return (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={field.key} style={styles.label}>
        {field.label}
        {field.required && <span style={{ color: "#dc2626" }}> *</span>}
      </label>

      {field.type === "checkbox" ? (
        <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 42, cursor: "pointer" }}>
          <input
            id={field.key}
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(event.target.checked)}
            style={{ width: 17, height: 17 }}
          />
          <span style={{ fontSize: 14, color: "#475569" }}>
            {value ? "Enabled" : "Disabled"}
          </span>
        </label>
      ) : field.type === "textarea" ? (
        <textarea {...common} rows={3} />
      ) : field.type === "select" ? (
        <select {...common}>
          {field.options.map((option) => (
            <option key={String(option)} value={option}>
              {String(option)}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.type}
          min={field.min}
          max={field.max}
          required={field.required}
        />
      )}
    </div>
  );
}

export default function SystemSettings() {
  const [activeSection, setActiveSection] = useState("GENERAL");
  const [values, setValues] = useState({});
  const [originalValues, setOriginalValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const currentSection = sections.find((item) => item.id === activeSection);

  const allFields = useMemo(
    () => sections.flatMap((section) => section.fields),
    []
  );

  const loadSettings = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await api.get("/superadmin/system-settings");
      const records = response.data?.data || [];
      const loaded = {};

      allFields.forEach((field) => {
        loaded[field.key] = field.defaultValue;
      });

      records.forEach((record) => {
        if (Object.prototype.hasOwnProperty.call(loaded, record.settingKey)) {
          loaded[record.settingKey] = record.settingValue;
        }
      });

      setValues(loaded);
      setOriginalValues(loaded);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load system settings. Please check your connection and login."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // Load settings once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateValue = (key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    setMessage("");
  };

  const isDirty = (field) =>
    JSON.stringify(values[field.key]) !== JSON.stringify(originalValues[field.key]);

  const saveSection = async () => {
    if (!currentSection) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const changedFields = currentSection.fields.filter(isDirty);

      if (changedFields.length === 0) {
        setMessage("There are no changes to save.");
        return;
      }

      for (const field of changedFields) {
        if (field.required && !String(values[field.key] ?? "").trim()) {
          throw new Error(`${field.label} is required.`);
        }

        if (field.type === "number" && values[field.key] !== "") {
          const number = Number(values[field.key]);

          if (!Number.isFinite(number)) {
            throw new Error(`${field.label} must be a valid number.`);
          }

          if (field.min !== undefined && number < field.min) {
            throw new Error(`${field.label} cannot be less than ${field.min}.`);
          }

          if (field.max !== undefined && number > field.max) {
            throw new Error(`${field.label} cannot be greater than ${field.max}.`);
          }
        }
      }

      const saved = [];

      for (const field of changedFields) {
        const response = await api.put(
          `/superadmin/system-settings/${encodeURIComponent(field.key)}`,
          {
            settingGroup: currentSection.id,
            settingValue: values[field.key],
            description: field.label,
          }
        );

        if (!response.data?.success) {
          throw new Error(response.data?.message || `Unable to save ${field.label}.`);
        }

        saved.push(field.key);
      }

      setOriginalValues((previous) => {
        const next = { ...previous };
        saved.forEach((key) => {
          next[key] = values[key];
        });
        return next;
      });

      setMessage(`${saved.length} setting(s) saved successfully.`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const resetSection = () => {
    setValues((previous) => {
      const next = { ...previous };
      currentSection.fields.forEach((field) => {
        next[field.key] = originalValues[field.key];
      });
      return next;
    });
    setError("");
    setMessage("Unsaved changes have been discarded.");
  };

  const changedCount = currentSection?.fields.filter(isDirty).length || 0;

  return (
    <div style={styles.page}>
      <div>
        <div style={{ color: "#64748b", fontSize: 12, fontWeight: 750, letterSpacing: 1 }}>
          SUPER ADMIN CONTROL CENTER
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ margin: "7px 0 4px", fontSize: 28 }}>System Settings</h1>
            <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
              Configure global platform preferences and default values.
            </p>
          </div>
          <button type="button" style={styles.secondaryButton} onClick={loadSettings} disabled={loading || saving}>
            ↻ Refresh settings
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ ...styles.card, borderColor: "#fecaca", color: "#b91c1c", background: "#fffafa" }}>
          {error}
        </div>
      )}

      {message && (
        <div role="status" style={{ ...styles.card, borderColor: "#bbf7d0", color: "#166534", background: "#f7fff9" }}>
          {message}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,210px),1fr))", gap: 12 }}>
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => {
              setActiveSection(section.id);
              setError("");
              setMessage("");
            }}
            style={{
              ...styles.card,
              textAlign: "left",
              cursor: "pointer",
              borderColor: activeSection === section.id ? "#2563eb" : "#e5e7eb",
              background: activeSection === section.id ? "#eff6ff" : "#fff",
              padding: 15,
            }}
          >
            <div style={{ fontSize: 22, marginBottom: 9 }}>{section.icon}</div>
            <strong style={{ display: "block", fontSize: 14, color: "#172033" }}>{section.title}</strong>
            <span style={{ display: "block", fontSize: 12, color: "#64748b", marginTop: 5 }}>
              {section.fields.length} settings
            </span>
          </button>
        ))}
      </div>

      <section style={styles.card}>
        {loading ? (
          <div style={{ padding: 35, textAlign: "center", color: "#64748b" }}>
            Loading system settings…
          </div>
        ) : (
          <>
            <div style={{ borderBottom: "1px solid #e5e7eb", paddingBottom: 16, marginBottom: 20 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>{currentSection.title}</h2>
              <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: 13 }}>
                {currentSection.description}
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 18 }}>
              {currentSection.fields.map((field) => (
                <Field
                  key={field.key}
                  field={field}
                  value={values[field.key]}
                  onChange={(value) => updateValue(field.key, value)}
                />
              ))}
            </div>

            {activeSection === "GENERAL" && values["general.logo_url"] && (
              <div style={{ marginTop: 22, padding: 14, background: "#f8fafc", borderRadius: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 10 }}>
                  LOGO PREVIEW
                </div>
                <img
                  src={values["general.logo_url"]}
                  alt="Application logo preview"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                  style={{ maxWidth: 190, maxHeight: 75, objectFit: "contain" }}
                />
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, borderTop: "1px solid #e5e7eb", marginTop: 24, paddingTop: 18 }}>
              <span style={{ color: changedCount ? "#b45309" : "#64748b", fontSize: 13 }}>
                {changedCount ? `${changedCount} unsaved change(s)` : "All changes saved"}
              </span>

              <div style={{ display: "flex", gap: 9 }}>
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={resetSection}
                  disabled={saving || changedCount === 0}
                >
                  Discard changes
                </button>
                <button
                  type="button"
                  style={{ ...styles.primaryButton, opacity: saving ? 0.7 : 1 }}
                  onClick={saveSection}
                  disabled={saving || changedCount === 0}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <div style={{ fontSize: 12, color: "#64748b" }}>
        Note: These are platform-level defaults. Existing restaurant and branch settings remain separate.
      </div>
    </div>
  );
}
