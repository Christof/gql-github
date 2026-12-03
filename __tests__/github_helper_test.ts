import {
  addLabelsToPullRequests,
  filterPullRequestMergeCommits,
  groupPullRequestsByLabels,
  PullRequestWithLabels
} from "../src/github_helper";
import { Github } from "../src/github";
import { PullRequest, ChangeCategory } from "../src/pull_request";

const commit = (message: string) => ({
  author: { login: "author" },
  commit: { message }
});

const pr = (id: number, labels: string[]): PullRequestWithLabels => ({
  id,
  title: `PR ${id}`,
  body: "",
  bodyHTML: "",
  labels: labels.map(name => ({ name, color: "000000" }))
});

describe("GitHub helpers", () => {
  it("filters only conventional pull request merge commits", () => {
    const merge = commit("Merge pull request #1 from branch\n\nTitle");
    expect(
      filterPullRequestMergeCommits([commit("Feature (#2)"), merge])
    ).toEqual([merge]);
    expect(filterPullRequestMergeCommits([])).toEqual([]);
  });

  it("enriches PRs with numeric IDs and preserves input order", async () => {
    let resolveFirst: (value: PullRequestWithLabels) => void;
    const first = new Promise<PullRequestWithLabels>(resolve => {
      resolveFirst = resolve;
    });
    const getPullRequestWithLabels = jest
      .fn()
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce(pr(2, []));
    const github = { getPullRequestWithLabels } as unknown as Github;
    const result = addLabelsToPullRequests(
      [
        new PullRequest("one", "1", ChangeCategory.Basic),
        new PullRequest("two", "2", ChangeCategory.Basic)
      ],
      github,
      "repo"
    );
    resolveFirst(pr(1, []));
    expect(await result).toEqual([pr(1, []), pr(2, [])]);
    expect(getPullRequestWithLabels.mock.calls).toEqual([
      ["repo", 1],
      ["repo", 2]
    ]);
  });

  it("avoids requests for empty input and propagates failures", async () => {
    const error = new Error("failed");
    const getPullRequestWithLabels = jest.fn().mockRejectedValue(error);
    const github = { getPullRequestWithLabels } as unknown as Github;
    await expect(addLabelsToPullRequests([], github, "repo")).resolves.toEqual(
      []
    );
    expect(getPullRequestWithLabels).not.toHaveBeenCalled();
    await expect(
      addLabelsToPullRequests(
        [new PullRequest("one", "1", ChangeCategory.Basic)],
        github,
        "repo"
      )
    ).rejects.toBe(error);
  });

  it("groups bug labels and reverses order without changing input", () => {
    const prs = [
      pr(1, []),
      pr(2, ["bug"]),
      pr(3, ["enhancement"]),
      pr(4, ["bugfix"])
    ];
    expect(groupPullRequestsByLabels(prs)).toEqual({
      features: [prs[2], prs[0]],
      bugfixes: [prs[3], prs[1]]
    });
    expect(prs.map(item => item.id)).toEqual([1, 2, 3, 4]);
    expect(groupPullRequestsByLabels([])).toEqual({});
  });
});
