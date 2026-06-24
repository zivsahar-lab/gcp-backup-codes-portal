import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

export type DirectoryUser = {
  id: string;
  primaryEmail: string;
  name?: {
    fullName?: string;
  };
  suspended?: boolean;
  isAdmin?: boolean;
  isEnrolledIn2Sv?: boolean;
  isEnforcedIn2Sv?: boolean;
};

export type VerificationCode = {
  userId: string;
  verificationCode: string;
};

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function requireAccessToken(): Promise<string> {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken) {
    throw new ApiError("Sign in with a Google Workspace admin account first.", 401);
  }

  if (session.error) {
    throw new ApiError(`Google session error: ${session.error}`, 401);
  }

  return session.accessToken;
}

async function googleFetch<T>(accessToken: string, url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers
    }
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const json = await response.json();
      detail = json.error?.message ?? detail;
    } catch {
      // Keep the HTTP status text when Google returns an empty body.
    }

    throw new ApiError(detail, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export async function searchUsers(accessToken: string, query: string): Promise<DirectoryUser[]> {
  const trimmed = query.trim();
  const params = new URLSearchParams({
    customer: "my_customer",
    maxResults: "10",
    orderBy: "email",
    projection: "full",
    viewType: "admin_view"
  });

  if (trimmed) {
    params.set("query", `email:${trimmed}*`);
  }

  const url = `https://admin.googleapis.com/admin/directory/v1/users?${params.toString()}`;
  const data = await googleFetch<{ users?: DirectoryUser[] }>(accessToken, url);
  return data.users ?? [];
}

export async function getUser(accessToken: string, userKey: string): Promise<DirectoryUser> {
  const url = `https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(userKey)}?projection=full&viewType=admin_view`;
  return googleFetch<DirectoryUser>(accessToken, url);
}

export async function generateBackupCodes(accessToken: string, userKey: string): Promise<void> {
  const url = `https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(userKey)}/verificationCodes/generate`;
  await googleFetch<void>(accessToken, url, { method: "POST" });
}

export async function listBackupCodes(accessToken: string, userKey: string): Promise<VerificationCode[]> {
  const url = `https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(userKey)}/verificationCodes`;
  const data = await googleFetch<{ items?: VerificationCode[] }>(accessToken, url);
  return data.items ?? [];
}
