"use client";

import { FormEvent, useMemo, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";

type RenewResult = {
  user: {
    primaryEmail: string;
    fullName?: string;
    suspended?: boolean;
    isEnrolledIn2Sv?: boolean;
    isEnforcedIn2Sv?: boolean;
  };
  codes: string[];
  emailedTo: string;
  gmailMessageId: string;
};

type UserResult = {
  id: string;
  primaryEmail: string;
  name?: { fullName?: string };
  suspended?: boolean;
  isEnrolledIn2Sv?: boolean;
};

export default function Home() {
  const { data: session, status } = useSession();
  const [email, setEmail] = useState("");
  const [users, setUsers] = useState<UserResult[]>([]);
  const [result, setResult] = useState<RenewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [showCodes, setShowCodes] = useState(false);

  const canSubmit = useMemo(() => /@/.test(email) && !loading, [email, loading]);

  async function searchUsers() {
    setError(null);
    setSearching(true);

    try {
      const response = await fetch(`/api/users?q=${encodeURIComponent(email)}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "User search failed.");
      }

      setUsers(data.users ?? []);
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "User search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function renewCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setShowCodes(false);
    setLoading(true);

    try {
      const response = await fetch("/api/backup-codes/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userEmail: email })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Backup-code renewal failed.");
      }

      setResult(data);
      setEmail(data.user.primaryEmail);
    } catch (renewError) {
      setError(renewError instanceof Error ? renewError.message : "Backup-code renewal failed.");
    } finally {
      setLoading(false);
    }
  }

  if (status === "loading") {
    return <main className="shell">Loading...</main>;
  }

  if (!session) {
    return (
      <main className="shell">
        <section className="loginPanel">
          <p className="eyebrow">Google Workspace Admin</p>
          <h1>Backup-code portal</h1>
          <p className="lede">
            Sign in with a Workspace admin account to renew an employee&apos;s 2-Step Verification backup codes,
            generate a PDF, and email it to that employee.
          </p>
          <button className="primaryButton" onClick={() => signIn("google")}>
            Sign in with Google
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Workspace security</p>
          <h1>Backup-code portal</h1>
        </div>
        <div className="account">
          <span>{session.user?.email}</span>
          <button className="ghostButton" onClick={() => signOut()}>
            Sign out
          </button>
        </div>
      </header>

      <section className="workspace">
        <form className="actionPanel" onSubmit={renewCodes}>
          <label htmlFor="employeeEmail">Employee email</label>
          <div className="inputRow">
            <input
              id="employeeEmail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="employee@example.com"
              autoComplete="off"
            />
            <button type="button" className="secondaryButton" onClick={searchUsers} disabled={searching}>
              {searching ? "Searching" : "Search"}
            </button>
          </div>

          {users.length > 0 && (
            <div className="results">
              {users.map((user) => (
                <button
                  type="button"
                  key={user.id}
                  className="userResult"
                  onClick={() => {
                    setEmail(user.primaryEmail);
                    setUsers([]);
                  }}
                >
                  <span>
                    <strong>{user.primaryEmail}</strong>
                    {user.name?.fullName && <small>{user.name.fullName}</small>}
                  </span>
                  <small>{user.suspended ? "Suspended" : user.isEnrolledIn2Sv ? "2SV enrolled" : "2SV not enrolled"}</small>
                </button>
              ))}
            </div>
          )}

          <button type="submit" className="primaryButton wide" disabled={!canSubmit}>
            {loading ? "Renewing and emailing..." : "Renew codes and email PDF"}
          </button>

          <p className="warning">
            Generating a new set invalidates the previous backup verification codes. The PDF is sent to the employee
            from the signed-in admin&apos;s Gmail account.
          </p>
        </form>

        <aside className="statusPanel">
          <h2>Result</h2>
          {!result && !error && (
            <p className="muted">Enter an employee email, then renew codes. The result appears here after Google confirms the operation.</p>
          )}

          {error && <p className="error">{error}</p>}

          {result && (
            <div className="success">
              <p className="successTitle">Codes renewed and emailed</p>
              <dl>
                <dt>Employee</dt>
                <dd>{result.user.fullName ? `${result.user.fullName} <${result.user.primaryEmail}>` : result.user.primaryEmail}</dd>
                <dt>Sent to</dt>
                <dd>{result.emailedTo}</dd>
                <dt>Gmail message ID</dt>
                <dd>{result.gmailMessageId}</dd>
                <dt>Codes generated</dt>
                <dd>{result.codes.length}</dd>
              </dl>
              <button className="secondaryButton" onClick={() => setShowCodes((value) => !value)}>
                {showCodes ? "Hide codes" : "Reveal codes"}
              </button>
              {showCodes && (
                <ol className="codes">
                  {result.codes.map((code) => (
                    <li key={code}>{code}</li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
