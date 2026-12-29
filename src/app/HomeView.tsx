"use client";

import Dashboard from "./Dashboard";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { StreakDisplay } from "@/lib/streaks";
import { verifyEmailAction, changePasswordAction, loginAction, setSiteDescriptionAction, setThemeAction } from "./actions";
import LogoutButton from "./LogoutButton";
import PasswordSetup from "./PasswordSetup";
import Footer from "./Footer";
import { GO_HOME_EVENT } from "./Nav";

type Streak = StreakDisplay & { checkedInToday: boolean };

type Props = {
  authenticated: boolean;
  handle: string;
  siteDescription: string;
  streaks: Streak[];
};

// Settings, password recovery and streak creation all share the / route.
// Reset the entire view so nested forms also return to their initial state.
export default function HomeView(props: Props) {
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    function handleGoHome() {
      setRevision(value => value + 1);
      window.scrollTo(0, 0);
    }
    window.addEventListener(GO_HOME_EVENT, handleGoHome);
    return () => window.removeEventListener(GO_HOME_EVENT, handleGoHome);
  }, []);

  return <HomeContent key={revision} {...props} />;
}

function HomeContent({ authenticated, handle, siteDescription, streaks }: Props) {
  const key = useSearchParams().get("key");

  const router = useRouter();

  const [verify, setVerify] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [passwordPending, setPasswordPending] = useState(false);
  const [passwordChangeMsg, setPasswordChangeMsg] = useState<{ text: string; tone: "ok" | "err" } | null>(null);
  const [descDraft, setDescDraft] = useState(siteDescription);
  const [descPending, setDescPending] = useState(false);

  useEffect(() => {
    setDescDraft(siteDescription);
  }, [siteDescription]);

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setPending(true);
    try {
      if (verify) {
        const data = new FormData(e.currentTarget as HTMLFormElement);
        if (!await verifyEmailAction(email, String(data.get("otp")))) {
          setLoginError("Check your verification code.");
          return;
        }
        setVerify(false);
      }
      const { ok, verify: needsCode } = await loginAction(email, password);
      if (needsCode) {
        setVerify(true);
        setLoginError("Enter the verification code sent to your email.");
        return;
      }
      if (!ok) {
        setLoginError("Could not sign in. Check your email and password.");
        return;
      }
      setPassword("");
      setSettingsOpen(false);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (passwordPending) return;
    setPasswordChangeMsg(null);
    if (newPassword.length < 12) {
      setPasswordChangeMsg({ text: "Use at least 12 characters.", tone: "err" });
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setPasswordChangeMsg({ text: "Passwords don't match.", tone: "err" });
      return;
    }
    setPasswordPending(true);
    try {
      if (!(await changePasswordAction(currentPassword, newPassword))) {
        setPasswordChangeMsg({
          text: "Could not update password. Check your current password or sign in again.",
          tone: "err",
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
      setPasswordChangeMsg({ text: "Password updated.", tone: "ok" });
    } catch {
      setPasswordChangeMsg({ text: "Could not reach the sign-in service. Please retry.", tone: "err" });
    } finally {
      setPasswordPending(false);
    }
  }

  async function handleDescriptionSave() {
    if (descDraft === siteDescription) return;
    setDescPending(true);
    try {
      await setSiteDescriptionAction(descDraft);
      router.refresh();
    } finally {
      setDescPending(false);
    }
  }

  async function handleThemeChange(theme: "light" | "dark" | "system") {
    await setThemeAction(theme);
    router.refresh();
  }

  function handleLoggedOut() {
    setSettingsOpen(false);
    setSettingUp(false);
    setVerify(false);
    setPassword("");
    setCurrentPassword("");
    setNewPassword("");
    setNewPasswordConfirm("");
    setPasswordChangeMsg(null);
    setLoginError(null);
  }


  return (
    <div className="page home-page">
      {authenticated ? (
        <>
          <button
            type="button"
            className="gear-btn"
            aria-label={settingsOpen ? "Close settings" : "Settings"}
            onClick={() => setSettingsOpen((open) => !open)}
          >
            ⚙
          </button>
          {!settingsOpen && <LogoutButton variant="icon" onLoggedOut={handleLoggedOut} />}
        </>
      ) : null}

      <div className="wrap home-wrap">
        {settingsOpen && authenticated ? (
          <div className="settings-panel page-fade">
            <button type="button" className="back-btn" onClick={() => setSettingsOpen(false)}>
              ← Back
            </button>
            <h2 className="settings-title">Settings</h2>

            <div style={{ width: "100%", marginBottom: 20, textAlign: "left" }}>
              <div className="settings-label">Your streak URL</div>
              <code className="user-url-badge">/{handle}/</code>
            </div>

            <form className="settings-form" onSubmit={handleChangePassword}>
              <label className="settings-label" htmlFor="new-password">
                Change password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={passwordPending}
              />
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (12+ characters)"
                disabled={passwordPending}
              />
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                placeholder="Confirm new password"
                disabled={passwordPending}
              />
              <button type="submit" style={{ width: "100%", marginTop: 4 }} disabled={passwordPending}>
                {passwordPending ? "Updating…" : "Update password"}
              </button>
              {passwordChangeMsg ? (
                <div
                  role={passwordChangeMsg.tone === "err" ? "alert" : "status"}
                  className={passwordChangeMsg.tone === "err" ? "login-error" : "status-ok"}
                >
                  {passwordChangeMsg.text}
                </div>
              ) : null}
            </form>

            <label className="settings-label" htmlFor="site-desc" style={{ marginTop: 20 }}>
              Site description
            </label>
            <textarea
              id="site-desc"
              className="no-resize"
              value={descDraft}
              onChange={(e) => setDescDraft(e.target.value)}
              onBlur={handleDescriptionSave}
              disabled={descPending}
              rows={4}
              placeholder="Shown on the home page. Leave empty to hide."
            />

            <label className="settings-label" style={{ marginTop: 20 }}>
              Theme
            </label>
            <div className="theme-buttons">
              <button type="button" onClick={() => handleThemeChange("system")}>
                System
              </button>
              <button type="button" onClick={() => handleThemeChange("light")}>
                Light
              </button>
              <button type="button" onClick={() => handleThemeChange("dark")}>
                Dark
              </button>
            </div>

            <LogoutButton variant="panel" onLoggedOut={handleLoggedOut} />
          </div>
        ) : (
          <div className="page-fade home-main">
            {!authenticated && <h1 className="home-title">Daily Streak Counter</h1>}

            {!authenticated ? (
              <div className="landing-choice">
                {settingUp ? (
                  <PasswordSetup
                    initialEmail={email}
                    onClose={(updatedEmail) => {
                      if (updatedEmail) setEmail(updatedEmail);
                      setPassword("");
                      setLoginError(null);
                      setSettingUp(false);
                    }}
                  />
                ) : (
                  <form className="password-inline" onSubmit={handleLoginSubmit}>
                    <input type="email" autoComplete="username" required autoFocus
                      aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <input autoComplete="current-password" required aria-label="Password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                    />
                    {verify && <input type="text" name="otp" required autoComplete="one-time-code" placeholder="Verification code" />}
                    <div className="password-inline-actions">
                      <button type="submit" disabled={pending || !email || !password}>
                        Sign in
                      </button>
                    </div>
                    <button type="button" className="password-cancel" onClick={() => {
                      setLoginError(null);
                      setPassword("");
                      setVerify(false);
                      setSettingUp(true);
                    }}>Forgot or reset password?</button>
                    {loginError ? <div className="login-error">{loginError}</div> : null}
                  </form>
                )}
              </div>
            ) : null}

            {authenticated ? <Dashboard handle={handle} streaks={streaks} accessKey={key} description={siteDescription} />
              : siteDescription && <div className="site-description">{siteDescription}</div>}

          </div>
        )}
        <Footer />
      </div>
    </div>
  );
}
