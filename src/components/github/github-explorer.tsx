"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import type { GitHubOverview } from "@/lib/github";

type State =
  | { status: "loading" }
  | { status: "ready"; data: GitHubOverview }
  | { status: "error"; message: string };

const suggestions = ["vercel", "prisma", "Tayyeb-max"];
const numberFormat = new Intl.NumberFormat("en", { notation: "compact" });
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function GitHubExplorer({ initialUser }: { initialUser: string }) {
  const [query, setQuery] = useState(initialUser);
  const [username, setUsername] = useState(initialUser);
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/github/${encodeURIComponent(username)}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) {
          setState({ status: "error", message: body?.error?.message ?? `Request failed (${response.status}).` });
        } else {
          setState({ status: "ready", data: body.data });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error", message: "Could not reach the server. Check your connection." });
      });
    return () => {
      cancelled = true;
    };
  }, [username]);

  function lookUp(name: string) {
    const value = name.trim();
    if (!value) return;
    setQuery(value);
    if (value === username && state.status !== "loading") {
      return;
    }
    setState({ status: "loading" });
    setUsername(value);
    window.history.replaceState(null, "", `?user=${encodeURIComponent(value)}`);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    lookUp(query);
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <label htmlFor="github-user" className="sr-only">
          GitHub username
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex min-w-0 flex-1 items-center rounded-lg border border-slate-300 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100">
            <span className="pl-3 text-slate-400">github.com/</span>
            <input
              id="github-user"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="username"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-lg py-2 pr-3 text-base outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!query.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700 disabled:bg-slate-300"
          >
            Look up
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-slate-500">Try:</span>
          {suggestions.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => lookUp(name)}
              className="rounded-full border border-slate-200 px-2.5 py-0.5 text-slate-600 hover:border-indigo-300 hover:text-indigo-600"
            >
              {name}
            </button>
          ))}
        </div>
      </form>

      {state.status === "loading" && (
        <div className="flex flex-col gap-3" aria-busy>
          <div className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="h-28 animate-pulse rounded-xl bg-slate-200/70" />
            ))}
          </div>
        </div>
      )}

      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {state.message}
        </div>
      )}

      {state.status === "ready" && <Overview data={state.data} />}
    </div>
  );
}

function Overview({ data }: { data: GitHubOverview }) {
  const { profile, stats, topRepos } = data;
  const partial = profile.publicRepos > stats.reposAnalyzed;

  return (
    <>
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-4">
          <Image
            src={profile.avatarUrl}
            alt={`${profile.login} avatar`}
            width={64}
            height={64}
            className="h-14 w-14 shrink-0 rounded-full border border-slate-200 sm:h-16 sm:w-16"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h2 className="text-lg font-semibold">{profile.name ?? profile.login}</h2>
              <a href={profile.url} target="_blank" rel="noreferrer" className="text-sm text-indigo-600 hover:underline">
                @{profile.login}
              </a>
              {profile.type === "Organization" && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Organization</span>
              )}
            </div>
            {profile.bio && <p className="mt-1 text-sm text-slate-600">{profile.bio}</p>}
            {profile.location && <p className="mt-1 text-xs text-slate-400">{profile.location}</p>}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Public repos" value={profile.publicRepos} />
          <Stat label="Followers" value={profile.followers} />
          <Stat label="Stars (own repos)" value={stats.totalStars} />
          <Stat label="Forks (own repos)" value={stats.totalForks} />
        </dl>

        {stats.languages.length > 0 && (
          <div className="mt-4">
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">Top languages</h3>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {stats.languages.map((language) => (
                <li key={language.name} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-sm text-indigo-700">
                  {language.name} <span className="text-indigo-400">· {language.repos}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-4 text-xs text-slate-400">
          Stats cover {stats.ownRepos} non-fork repositories
          {partial ? ` among the ${stats.reposAnalyzed} most recently pushed` : ""}.
          {data.rateLimit.remaining !== null && ` GitHub API requests left this hour: ${data.rateLimit.remaining}.`}
        </p>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-slate-700">Top repositories</h3>
        {topRepos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No public repositories of their own yet.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {topRepos.map((repo) => (
              <li key={repo.name} className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <a href={repo.url} target="_blank" rel="noreferrer" className="break-all font-medium text-indigo-600 hover:underline">
                  {repo.name}
                </a>
                <p className="mt-1 line-clamp-2 flex-1 text-sm text-slate-600">{repo.description ?? "No description."}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  {repo.language && <span>{repo.language}</span>}
                  <span>★ {numberFormat.format(repo.stars)}</span>
                  <span>⑂ {numberFormat.format(repo.forks)}</span>
                  <span>Pushed {dateFormat.format(new Date(repo.pushedAt))}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-lg font-semibold">{numberFormat.format(value)}</dd>
    </div>
  );
}
