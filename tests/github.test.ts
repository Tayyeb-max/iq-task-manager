import { describe, expect, it, vi } from "vitest";
import { GitHubError, getGitHubOverview, githubUsernameSchema } from "@/lib/github";

const user = {
  login: "octo",
  name: "Octo Cat",
  type: "User",
  avatar_url: "https://avatars.githubusercontent.com/u/1",
  html_url: "https://github.com/octo",
  bio: "Hello",
  location: null,
  public_repos: 3,
  followers: 10,
};

function repo(name: string, stars: number, extra: Partial<Record<string, unknown>> = {}) {
  return {
    name,
    html_url: `https://github.com/octo/${name}`,
    description: null,
    language: "TypeScript",
    stargazers_count: stars,
    forks_count: 1,
    fork: false,
    archived: false,
    pushed_at: "2026-11-01T00:00:00Z",
    ...extra,
  };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "x-ratelimit-remaining": "59", ...headers },
  });
}

function mockFetch(handler: (url: string) => Response) {
  return vi.fn(async (url: string) => handler(url));
}

describe("getGitHubOverview", () => {
  it("summarizes the profile, skipping forks in stats and top repos", async () => {
    const fetchImpl = mockFetch((url) =>
      url.includes("/repos")
        ? jsonResponse([
            repo("small", 2),
            repo("big", 50, { language: "Go" }),
            repo("forked", 9999, { fork: true }),
            repo("mid", 10),
          ])
        : jsonResponse(user),
    );

    const overview = await getGitHubOverview("octo", { fetchImpl });

    expect(overview.profile).toMatchObject({ login: "octo", name: "Octo Cat", publicRepos: 3 });
    expect(overview.topRepos.map((r) => r.name)).toEqual(["big", "mid", "small"]);
    expect(overview.stats).toMatchObject({ reposAnalyzed: 4, ownRepos: 3, totalStars: 62, totalForks: 3 });
    expect(overview.stats.languages).toEqual([
      { name: "TypeScript", repos: 2 },
      { name: "Go", repos: 1 },
    ]);
    expect(overview.rateLimit.remaining).toBe(59);
  });

  it("sends the GitHub API headers and an auth token when given", async () => {
    const fetchImpl = mockFetch((url) => (url.includes("/repos") ? jsonResponse([]) : jsonResponse(user)));
    await getGitHubOverview("octo", { fetchImpl, token: "abc" });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.github.com/users/octo");
    expect(init.headers).toMatchObject({
      Accept: "application/vnd.github+json",
      Authorization: "Bearer abc",
    });
  });

  it("turns a 404 into a friendly not-found error", async () => {
    const fetchImpl = mockFetch(() => jsonResponse({ message: "Not Found" }, 404));
    await expect(getGitHubOverview("ghost", { fetchImpl })).rejects.toMatchObject({
      status: 404,
      message: 'No GitHub user or organization named "ghost" was found.',
    });
  });

  it("reports rate limiting as 429", async () => {
    const fetchImpl = mockFetch(() =>
      jsonResponse({ message: "API rate limit exceeded" }, 403, {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": "1798761600",
      }),
    );
    const error = await getGitHubOverview("octo", { fetchImpl }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GitHubError);
    expect((error as GitHubError).status).toBe(429);
    expect((error as GitHubError).message).toMatch(/rate limit/);
  });

  it("reports network failures as 502", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(getGitHubOverview("octo", { fetchImpl })).rejects.toMatchObject({ status: 502 });
  });
});

describe("githubUsernameSchema", () => {
  it.each(["octo", "Tayyeb-max", "a1-b2"])("accepts %s", (name) => {
    expect(githubUsernameSchema.safeParse(name).success).toBe(true);
  });

  it.each(["-octo", "octo-", "oc--to", "octo/repo", "a".repeat(40), ""])("rejects %j", (name) => {
    expect(githubUsernameSchema.safeParse(name).success).toBe(false);
  });
});
