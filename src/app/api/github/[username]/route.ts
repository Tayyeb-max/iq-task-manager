import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/http";
import { GITHUB_CACHE_SECONDS, GitHubError, getGitHubOverview, githubUsernameSchema } from "@/lib/github";

type Context = { params: Promise<{ username: string }> };

// GET /api/github/:username - public profile, repo stats and top repositories.
export async function GET(_request: Request, context: Context) {
  const { username } = await context.params;
  const parsed = githubUsernameSchema.safeParse(username);
  if (!parsed.success) {
    return errorResponse(400, parsed.error.issues[0]?.message ?? "Invalid username.");
  }

  try {
    const overview = await getGitHubOverview(parsed.data, { token: process.env.GITHUB_TOKEN || undefined });
    return NextResponse.json(
      { data: overview },
      {
        headers: {
          "Cache-Control": `public, s-maxage=${GITHUB_CACHE_SECONDS}, stale-while-revalidate=86400`,
        },
      },
    );
  } catch (error) {
    if (error instanceof GitHubError) {
      return errorResponse(error.status, error.message);
    }
    console.error(error);
    return errorResponse(500, "Something went wrong while loading GitHub data.");
  }
}
