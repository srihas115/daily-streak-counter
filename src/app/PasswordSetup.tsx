"use client";

import { useEffect, useState } from "react";
import { requestCodeAction, resetPasswordAction } from "./actions";

const RESEND_COOLDOWN_SECONDS = 30;

type Props = {
  initialEmail?: string;
  onClose: (email?: string) => void;
};

export default function PasswordSetup({ initialEmail = "", onClose }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "err" } | null>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  async function sendCode() {
    const trimmed = email.trim();
    if (!trimmed) {
      setMessage({ text: "Enter your email address.", tone: "err" });
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      const result = await requestCodeAction(trimmed);
      if (!result.ok) {
        setMessage({ text: result.error ?? "Could not send a reset code. Try again later.", tone: "err" });
        return;
      }
      setEmail(trimmed);
      setSent(true);
      setResendIn(RESEND_COOLDOWN_SECONDS);
      setMessage({ text: "Check your inbox for a reset code.", tone: "ok" });
    } catch {
      setMessage({ text: "Could not reach the sign-in service. Please retry.", tone: "err" });
    } finally {
      setPending(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!sent) {
      await sendCode();
      return;
    }

    const code = otp.trim();
    if (!code) {
      setMessage({ text: "Enter the reset code from your email.", tone: "err" });
      return;
    }
    if (password.length < 12) {
      setMessage({ text: "Use at least 12 characters.", tone: "err" });
      return;
    }
    if (password !== confirmPassword) {
      setMessage({ text: "Passwords don't match.", tone: "err" });
      return;
    }

    setPending(true);
    setMessage(null);
    try {
      const result = await resetPasswordAction(email, code, password);
      if (!result.ok) {
        setMessage({ text: result.error ?? "Invalid or expired code.", tone: "err" });
        return;
      }
      setDone(true);
      setOtp("");
      setPassword("");
      setConfirmPassword("");
      setMessage({ text: "Password updated. Sign in with your new password.", tone: "ok" });
    } catch {
      setMessage({ text: "Could not reach the sign-in service. Please retry.", tone: "err" });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="password-inline" onSubmit={handleSubmit}>
      <div className="reset-heading">Reset password</div>
      {!sent && (
        <>
          <p className="reset-note">Enter your account email and we&apos;ll send a reset code.</p>
          <input
            type="email"
            autoComplete="username"
            required
            autoFocus
            aria-label="Email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={pending}
          />
        </>
      )}
      {sent && !done && (
        <>
          <div className="reset-note">
            Code sent to <strong>{email}</strong>.{" "}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setSent(false);
                setOtp("");
                setPassword("");
                setConfirmPassword("");
                setMessage(null);
                setResendIn(0);
              }}
            >
              Change
            </button>
          </div>
          <input
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            aria-label="Reset code"
            placeholder="Reset code"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            disabled={pending}
          />
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            aria-label="New password"
            placeholder="New password (12+ characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
          />
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            aria-label="Confirm new password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={pending}
          />
        </>
      )}
      {message && (
        <div
          role={message.tone === "err" ? "alert" : "status"}
          className={message.tone === "err" ? "login-error" : "status-ok"}
        >
          {message.text}
        </div>
      )}
      {!done && (
        <button type="submit" disabled={pending}>
          {pending ? (sent ? "Saving…" : "Sending…") : sent ? "Reset password" : "Send reset code"}
        </button>
      )}
      {sent && !done && (
        <button
          type="button"
          className="password-cancel"
          disabled={pending || resendIn > 0}
          onClick={sendCode}
        >
          {resendIn > 0 ? `Resend code (${resendIn}s)` : "Resend code"}
        </button>
      )}
      <button
        type="button"
        className={done ? undefined : "password-cancel"}
        onClick={() => onClose(email.trim() || undefined)}
      >
        Back to sign in
      </button>
    </form>
  );
}
