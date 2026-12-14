const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000";

export type ReviewStatus = "queued" | "running" | "done" | "failed";

export interface Review {
  id: string;
  status: ReviewStatus;
  stage?: string;
  report: string | null;
  error: string | null;
  cached?: boolean;
}

async function readError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail) && data.detail[0]?.msg) {
      return String(data.detail[0].msg).replace(/^Value error, /, "");
    }
  } catch {
    // fall through to the generic message
  }
  return "Something went wrong. Please try again.";
}

async function request(path: string, init?: RequestInit): Promise<Review> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new Error("Could not reach the server. Is it running?");
  }
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export const startReview = (url: string) =>
  request("/reviews", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });

export const getReview = (id: string) => request(`/reviews/${id}`);