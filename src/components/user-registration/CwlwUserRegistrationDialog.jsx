import { useEffect, useRef, useState } from "react";
import { apiUrls } from "../../api/urls";
import buffaloImage from "../../assets/wild_bufaalo.jpg";

const initialForm = {
  email: "",
  stateFund: ""
};

export default function CwlwUserRegistrationDialog({ open, onClose, onRegistered, schemeId, stateCode }) {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const closeTimeoutRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || success) return;
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const numericSchemeId = Number(schemeId);
      const numericStateFund = Number(form.stateFund);
      const accessToken = sessionStorage.getItem("campaJwt")?.trim();
      if (!Number.isSafeInteger(numericSchemeId) || numericSchemeId <= 0 || !stateCode) {
        throw new Error("A valid scheme ID and state code are required.");
      }
      if (!form.stateFund.trim() || !Number.isFinite(numericStateFund) || numericStateFund < 0) {
        throw new Error("Enter a valid state fund amount.");
      }
      if (!accessToken) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(apiUrls.register, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          roleCode: "STATE_HOD",
          schemeId: numericSchemeId,
          email: form.email.trim(),
          stateCode: String(stateCode),
          stateFund: numericStateFund
        })
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Request failed with status ${response.status}`);
      }

      const registrationResult = await response.json();
      onRegistered?.(registrationResult);
      setForm(initialForm);
      setSuccess("CWLW user registered successfully.");
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
      closeTimeoutRef.current = setTimeout(onClose, 3000);
    } catch (submitError) {
      setError(`Unable to register CWLW user: ${submitError.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (!saving) {
      onClose();
    }
  };

  return (
    <div
      className="login-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <section
        className="login-modal login-modal--role-login"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cwlw-registration-title"
      >
        <button
          className="login-modal-close"
          type="button"
          onClick={handleClose}
          aria-label="Close registration"
          disabled={saving}
        >
          ×
        </button>
        <aside className="login-selected-role" aria-label="CWLW user role">
          <img className="login-selected-role-background" src={buffaloImage} alt="" aria-hidden="true" />
          <strong>Chief Wildlife Warden (CWLW)</strong>
          <span>State Level</span>
        </aside>
        <div className="login-modal-content">
          <h1 id="cwlw-registration-title">CWLW User Registration</h1>
          <form onSubmit={handleSubmit}>
            {error && <p className="captcha-error" role="alert">{error}</p>}
            {success && <p className="registration-success" role="status">{success}</p>}
            <label className="visually-hidden" htmlFor="cwlw-registration-email">Email</label>
            <input
              id="cwlw-registration-email"
              className="login-modal-input"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              placeholder="Email"
              autoComplete="email"
              required
            />
            <label className="visually-hidden" htmlFor="cwlw-registration-state-fund">State Fund</label>
            <input
              id="cwlw-registration-state-fund"
              className="login-modal-input"
              name="stateFund"
              type="number"
              value={form.stateFund}
              onChange={handleChange}
              placeholder="State Fund"
              min="0"
              step="any"
              required
            />
            <button className="login-submit" type="submit" disabled={saving || Boolean(success)}>
              {saving ? "Registering..." : "Register"}
            </button>
          </form>
          <p className="login-register-prompt">
            <button type="button" onClick={handleClose} disabled={saving}>
              Back to User Management
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
