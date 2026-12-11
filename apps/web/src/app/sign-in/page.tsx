import { redirect } from "next/navigation";
import { getSignedInUser } from "../_components/server-api";
import { SignInForm } from "./sign-in-form";

type SignInPageProps = {
  /** The sign-in email's button opens this page with ?email=…&code=… , which signs in straight away. */
  searchParams: Promise<{ email?: string | string[]; code?: string | string[] }>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  let isApiReachable = true;
  const user = await getSignedInUser().catch(() => {
    isApiReachable = false;
    return null;
  });
  if (user) redirect("/");

  const params = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-4">
      <SignInForm
        initialEmail={first(params.email)}
        initialCode={first(params.code)}
        serverError={
          isApiReachable ? undefined : "Can't reach the server right now, so signing in won't work. Is the API running?"
        }
      />
    </main>
  );
}
