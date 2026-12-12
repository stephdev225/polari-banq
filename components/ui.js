"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "./Icon";
import { supabaseBrowser } from "@/lib/supabase/client";

/* ---------------- Toasts ---------------- */
const ToastCtx = createContext({ toast: () => {} });
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((message, type = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, message, type }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.type === "err" ? "err" : ""}`}>
            <Icon name={t.type === "err" ? "alerte" : "check"} size={18} />{t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx).toast;

/* ---------------- Action helper (RPC + toast + refresh) ---------------- */
export function useRpc() {
  const toast = useToast();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const run = useCallback(async (fn, args, { success, onSuccess, silent } = {}) => {
    setLoading(true);
    const { data, error } = await supabaseBrowser().rpc(fn, args);
    setLoading(false);
    if (error) {
      toast(cleanError(error.message), "err");
      return { error };
    }
    if (success && !silent) toast(typeof success === "function" ? success(data) : success);
    onSuccess?.(data);
    router.refresh();
    return { data };
  }, [toast, router]);
  return { run, loading };
}

export function cleanError(msg = "") {
  if (/JWT|session/i.test(msg)) return "Votre session a expiré. Reconnectez-vous.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Connexion impossible. Vérifiez votre réseau.";
  return msg.replace(/^ERROR:\s*/, "");
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={wide ? { maxWidth: 620 } : undefined}>
        <div className="modal-head">
          <h2 className="h2">{title}</h2>
          <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={onClose} aria-label="Fermer"><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Small pieces ---------------- */
export function BackLink({ href = "/", label = "Retour" }) {
  return <Link href={href} className="back no-print"><Icon name="retour" size={17} />{label}</Link>;
}

export function Toggle({ on, onChange, label, disabled }) {
  return (
    <button type="button" className={`toggle ${on ? "on" : ""}`} role="switch" aria-checked={!!on}
      aria-label={label} disabled={disabled} onClick={() => onChange?.(!on)} />
  );
}

export function PasswordMeter({ value = "" }) {
  const score = [value.length >= 10, /[A-Z]/.test(value) && /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value) || value.length >= 14]
    .filter(Boolean).length;
  const labels = ["Trop faible", "Faible", "Correct", "Bon", "Excellent"];
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div className="pw-meter">{[0, 1, 2, 3].map((i) => <span key={i} className={i < score ? "on" : ""} />)}</div>
      <span className="xs muted">{value ? labels[score] : "10 caractères minimum, avec majuscule, minuscule et chiffre."}</span>
    </div>
  );
}

export function MoneyInput({ value, onChange, id, autoFocus }) {
  return (
    <div className="input">
      <input id={id} inputMode="decimal" placeholder="0,00" value={value} autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} style={{ fontWeight: 700, fontSize: 17 }} />
      <span className="suffix">$</span>
    </div>
  );
}
export const parseMoney = (v) => Math.round((parseFloat(String(v).replace(/\s/g, "").replace(",", ".")) || 0) * 100) / 100;

export function Empty({ icon = "doc", title, children }) {
  return (
    <div className="empty">
      <span className="pastille brand"><Icon name={icon} size={24} /></span>
      <strong style={{ color: "var(--text)" }}>{title}</strong>
      {children && <span className="small">{children}</span>}
    </div>
  );
}
