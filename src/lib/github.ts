import { z } from "zod";

const GITHUB_API = "https://api.github.com";
/** How long GitHub responses are cached by Next.js and by the CDN (seconds). */
export const GITHUB_CACHE_SECONDS = 600;
const MAX_REPOS = 100;

// GitHub usernames: 1-39 chars, alphanumeric or single hyphens, no leading/trailing hyphen.
export const githubUsernameSchema = z
  .string()
  .trim()
  .regex(/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, "That is not a valid GitHub username.");

export class GitHubError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "GitHubError";
  }
}

// Only the fields we use from the GitHub REST API.
type GitHubUser = {
  login: string;
  name: string | null;
  type: string;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  location: string | null;
  public_repos: number;
  followers: number;
};

type GitHubRepo = {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  fork: boolean;
  archived: boolean;
  pushed_at: string;
};

export type RepoSummary = {
  name: string;
  url: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string;
};

export type GitHubOverview = {
  profile: {
    login: string;
    name: string | null;
    type: string;
    avatarUrl: string;
    url: string;
    bio: string | null;
    location: string | null;
    publicRepos: number;
    followers: number;
  };
  stats: {
    reposAnalyzed: number;
    ownRepos: number;
    totalStars: number;
    totalForks: number;
    languages: { name: string; repos: number }[];
  };
  topRepos: RepoSummary[];
  rateLimit: { remaining: number | null; resetAt: string | null };
  fetchedAt: string;
};

type FetchLike = (input: string, init?: RequestInit & { next?: { revalidate?: number } }) => Promise<Response>;

type Options = {
  fetchImpl?: FetchLike;
  token?: string;
};

function rateLimitFrom(response: Response) {
  const remaining = response.headers.get("x-ratelimit-remaining");
  const reset = response.headers.get("x-ratelimit-reset");
  return {
    remaining: remaining === null ? null : Number(remaining),
    resetAt: reset === null ? null : new Date(Number(reset) * 1000).toISOString(),
  };
}

async function githubGet<T>(path: string, username: string, { fetchImpl = fetch, token }: Options) {
  let response: Response;
  try {
    response = await fetchImpl(`${GITHUB_API}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "iq-task-manager",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      // Cached in the Next.js data cache so repeat lookups don't spend rate limit.
      next: { revalidate: GITHUB_CACHE_SECONDS },
    });
  } catch {
    throw new GitHubError("Could not reach GitHub. Please try again in a moment.", 502);
  }

  if (response.status === 404) {
    throw new GitHubError(`No GitHub user or organization named "${username}" was found.`, 404);
  }

  const limit = rateLimitFrom(response);
  if ((response.status === 403 || response.status === 429) && limit.remaining === 0) {
    const when = limit.resetAt
      ? ` after ${new Date(limit.resetAt).toUTCString().slice(17, 22)} UTC`
      : " later";
    throw new GitHubError(`GitHub's rate limit was reached. Please try again${when}.`, 429);
  }

  if (!response.ok) {
    throw new GitHubError(`GitHub returned an unexpected error (${response.status}).`, 502);
  }

  return { data: (await response.json()) as T, rateLimit: limit };
}

export function summarize(user: GitHubUser, repos: GitHubRepo[]): Omit<GitHubOverview, "rateLimit" | "fetchedAt"> {
  // Forks are someone else's work, so they are left out of the stats.
  const own = repos.filter((repo) => !repo.fork);

  const languageCounts = new Map<string, number>();
  for (const repo of own) {
    if (repo.language) languageCounts.set(repo.language, (languageCounts.get(repo.language) ?? 0) + 1);
  }

  const topRepos = [...own]
    .sort((a, b) => b.stargazers_count - a.stargazers_count || b.pushed_at.localeCompare(a.pushed_at))
    .slice(0, 6)
    .map((repo) => ({
      name: repo.name,
      url: repo.html_url,
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      forks: repo.forks_count,
      pushedAt: repo.pushed_at,
    }));

  return {
    profile: {
      login: user.login,
      name: user.name,
      type: user.type,
      avatarUrl: user.avatar_url,
      url: user.html_url,
      bio: user.bio,
      location: user.location,
      publicRepos: user.public_repos,
      followers: user.followers,
    },
    stats: {
      reposAnalyzed: repos.length,
      ownRepos: own.length,
      totalStars: own.reduce((sum, repo) => sum + repo.stargazers_count, 0),
      totalForks: own.reduce((sum, repo) => sum + repo.forks_count, 0),
      languages: [...languageCounts.entries()]
        .map(([name, count]) => ({ name, repos: count }))
        .sort((a, b) => b.repos - a.repos || a.name.localeCompare(b.name))
        .slice(0, 6),
    },
    topRepos,
  };
}

/** Loads a public GitHub profile and its most recently pushed repositories. */
export async function getGitHubOverview(username: string, options: Options = {}): Promise<GitHubOverview> {
  const login = encodeURIComponent(username);
  const [user, repos] = await Promise.all([
    githubGet<GitHubUser>(`/users/${login}`, username, options),
    githubGet<GitHubRepo[]>(`/users/${login}/repos?per_page=${MAX_REPOS}&sort=pushed&type=owner`, username, options),
  ]);

  return {
    ...summarize(user.data, repos.data),
    rateLimit: repos.rateLimit,
    fetchedAt: new Date().toISOString(),
  };
}
