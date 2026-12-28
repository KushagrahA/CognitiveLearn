import { useEffect, useState, type ReactNode } from "react";
import { Layers, LockKeyhole, LogOut } from "lucide-react";
import "./pilot.css";
export const pilot = import.meta.env.VITE_PILOT === "true";
type Session = { access: string; role: string; alias: string; device: string };
let active: Session | undefined;
let refreshing: Promise<Session> | undefined;
const channel = pilot ? new BroadcastChannel("pilot-session") : undefined;
if (channel) channel.onmessage = () => location.replace("/");
async function auth(action: string, body: object = {}) {
  const csrf =
    document.cookie
      .split("; ")
      .find((x) => x.startsWith("__Host-cl-csrf="))
      ?.split("=")[1] || "";
  const res = await fetch("/api/v1/auth/" + action, {
    method: "POST",
    headers: {
      "X-Practice": "1",
      "X-CSRF": csrf,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Too many attempts. Try again in a minute."
        : res.status === 401
          ? "Check your class, alias and credentials."
          : "Unable to sign in. Check the connection and try again.",
    );
  return await res.json();
}
function renew(): Promise<Session> {
  return (refreshing ??= navigator.locks
    .request("pilot-refresh", async () => {
      const next: Session = await auth("refresh");
      if (active && active.device !== next.device)
        throw Error("Device session changed.");
      return (active = next);
    })
    .finally(() => {
      refreshing = undefined;
    }));
}
export async function apiFetch(url: string, init: RequestInit) {
  if (!pilot) return fetch(url, init);
  const send = (token: string) =>
    fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: "Bearer " + token },
    });
  if (!active) throw Error("Sign in again.");
  const token = active.access;
  const res = await send(token);
  if (res.status !== 401) return res;
  try {
    if (active.access === token) await renew();
    return await send(active.access);
  } catch {
    location.replace("/");
    throw Error("Sign in again.");
  }
}
export function SignOut() {
  const [error, set] = useState(false);
  if (!pilot) return null;
  return (
    <button
      aria-label="Sign out"
      title={"Sign out · " + active?.alias}
      onClick={async () => {
        try {
          await navigator.locks.request("pilot-refresh", () => auth("logout"));
          channel?.postMessage("logout");
          location.replace("/");
        } catch {
          set(true);
        }
      }}
    >
      <LogOut />
      {error ? "Retry logout" : "Sign out"}
    </button>
  );
}
export function Pilot({
  student,
  staff,
}: {
  student: ReactNode;
  staff: ReactNode;
}) {
  const [current, set] = useState<Session>();
  const [busy, wait] = useState(true);
  const [register, change] = useState(false);
  const [message, warn] = useState("");
  useEffect(() => {
    if (!pilot) return;
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    if (
      !document.cookie.split("; ").some((v) => v.startsWith("__Host-cl-csrf="))
    ) {
      wait(false);
      return () => window.removeEventListener("pageshow", restore);
    }
    renew()
      .then(set)
      .catch(() => set(undefined))
      .finally(() => wait(false));
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  if (!pilot)
    return ["/staff", "/staff/problems", "/staff/quality"].includes(
      location.pathname,
    )
      ? staff
      : student;
  if (busy && !current)
    return <p role="status">Opening your private workspace…</p>;
  if (current) return current.role === "student" ? student : staff;
  return (
    <div className="portal">
      <section>
        <strong>
          <Layers />
          CognitiveLearn
        </strong>
        <small>
          <LockKeyhole size={15} /> PRIVATE CLASSROOM
        </small>
        <p>
          Student registration is closed. Staff can activate with an invitation.
        </p>
        <h1>{register ? "Set your password" : "Welcome back"}</h1>
        <p>
          {register
            ? "Enter the code from your organiser to activate your account or reset your password."
            : "Sign in to open your practice or staff workspace."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            warn("");
            try {
              const login = await navigator.locks.request("pilot-refresh", () =>
                auth(register ? "register" : "login", data),
              );
              active = login;
              channel?.postMessage("changed");
              set(login);
            } catch (e) {
              warn((e as Error).message);
            }
          }}
        >
          <label>
            Class
            <input
              name="cohort"
              required
              maxLength={40}
              autoCapitalize="none"
              placeholder="ArraysLab"
            />
          </label>
          <label>
            Alias
            <input
              name="alias"
              required
              maxLength={40}
              autoCapitalize="none"
              autoComplete="username"
            />
          </label>
          {register && (
            <label>
              One-time code
              <input
                name="code"
                required
                type="password"
                autoComplete="one-time-code"
                minLength={32}
                maxLength={90}
              />
            </label>
          )}
          <label>
            {register ? "Choose a password" : "Password"}
            <input
              name="password"
              required
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          {register && <p>Use at least 12 characters and a unique password.</p>}
          {message && <p role="alert">{message}</p>}
          <button className="primary">
            {register ? "Save and sign in" : "Sign in"}
          </button>
        </form>
        <button
          onClick={() => {
            change(!register);
            warn("");
          }}
        >
          {register ? "Back to sign in" : "Activate account or reset password"}
        </button>
      </section>
    </div>
  );
}
