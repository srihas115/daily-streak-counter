"use client";

import { useState } from "react";
import { requestCodeAction, resetPasswordAction } from "./actions";

export default function PasswordSetup({ email, onClose }: { email: string; onClose: () => void }) {
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <form className="password-inline" onSubmit={async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      setPending(true);
      try {
        if (!sent) {
          const ok = await requestCodeAction(email);
          setSent(ok);
          setMessage(ok ? "Check your inbox for the code." : "Could not send the code. Try again later.");
        } else {
          const ok = await resetPasswordAction(email, String(data.get("otp")), String(data.get("password")));
          setDone(ok);
          setMessage(ok ? "Password saved. Sign in with your new password." : "Check the code and password or request a new code.");
        }
      } catch {
        setMessage("Could not reach the sign-in service. Please retry.");
      } finally {
        setPending(false);
      }
    }}>
      <div className="settings-note">{email}</div>
      {message && <div role="status">{message}</div>}
      {sent && !done && <>
        <input name="otp" type="text" autoComplete="one-time-code" required placeholder="Email code" />
        <input name="password" type="password" autoComplete="new-password" required minLength={12}
          placeholder="New password (12+ characters)" />
      </>}
      {!done && <button type="submit" disabled={pending}>{sent ? "Save password" : "Send email code"}</button>}
      <button type="button" className="password-cancel" onClick={onClose}>Back to sign in</button>
    </form>
  );
}
