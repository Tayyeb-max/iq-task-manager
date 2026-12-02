import type { Metadata } from "next";
import { GitHubExplorer } from "@/components/github/github-explorer";

export const metadata: Metadata = {
  title: "GitHub integration · Task Manager",
};

type Props = { searchParams: Promise<{ user?: string | string[] }> };

export default async function IntegrationsPage({ searchParams }: Props) {
  const { user } = await searchParams;
  const initialUser = (Array.isArray(user) ? user[0] : user) || "vercel";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">GitHub integration</h1>
        <p className="mt-1 text-sm text-slate-500">
          Look up any public GitHub user or organization. Data comes from the{" "}
          <a
            href="https://docs.github.com/en/rest"
            className="text-indigo-600 hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            GitHub REST API
          </a>{" "}
          through this app&apos;s <code className="rounded bg-slate-200/70 px-1 py-0.5 text-xs">/api/github/:username</code>{" "}
          route and is cached for 10 minutes.
        </p>
      </div>
      <GitHubExplorer initialUser={initialUser} />
    </div>
  );
}
