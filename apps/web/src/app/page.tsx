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
      <p className="text-neutral-600">Upload your docs and chat with them.</p>
      <p className="text-sm">
        API status:{" "}
        <span className={apiStatus === "ok" ? "text-green-600" : "text-red-600"}>{apiStatus}</span>
      </p>
    </main>
  );
}
