import Link from "next/link";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

type HealthResponse = { status: string };

async function getApiStatus(): Promise<string> {
  try {
    const res = await fetch(`${API_URL}/api/health`, { cache: "no-store" });
    const data: HealthResponse = await res.json();
    return data.status;
  } catch {
    return "unreachable";
  }
}

export default async function Home() {
  const apiStatus = await getApiStatus();

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-8">
      <h1 className="text-3xl font-semibold">Z-Chat</h1>
      <p className="text-muted-foreground">Upload your docs and chat with them.</p>
      <p className="text-sm">
        API status:{" "}
        <span className={apiStatus === "ok" ? "text-green-700" : "text-danger"}>{apiStatus}</span>
      </p>
      <Link href="/chat" className="text-sm font-medium underline underline-offset-4">
        Open the chat
      </Link>
      <Link href="/design-system" className="text-sm font-medium underline underline-offset-4">
        View the design system
      </Link>
    </main>
  );
}
