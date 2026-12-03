import { Github, GithubData } from "../src/github";

describe("Github", () => {
  const fetchMock = jest.fn();
  const clientQueryMock = jest.fn();
  let github: Github;

  beforeEach(() => {
    fetchMock.mockReset();
    clientQueryMock.mockReset();
    github = new Github(
      "secret-token",
      { query: clientQueryMock } as any,
      fetchMock
    );
    github.owner = "owner";
  });

  describe("copyFor", function () {
    it("sets the new owner", function () {
      const copy = github.copyFor("other-owner");

      expect(copy.owner).toEqual("other-owner");
    });

    it("copies token and fetch function", async () => {
      const copy = github.copyFor("other-owner");

      expect(copy.owner).toEqual("other-owner");
      fetchMock.mockReturnValue({});
      await github.getGithubRequest("specific-path");

      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/specific-path"
      );
      const params = fetchMock.mock.calls[0][1];
      expect(params.headers).toEqual([["Authorization", "token secret-token"]]);
    });
  });

  describe("getGithubRequest", () => {
    it("sends request to github api, with cors and headers", async () => {
      fetchMock.mockReturnValue({});
      await github.getGithubRequest("specific-path");

      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/specific-path"
      );
      const params = fetchMock.mock.calls[0][1];
      expect(params.method).toBe("GET");
      expect(params.mode).toBe("cors");
      expect(params.headers).toEqual([["Authorization", "token secret-token"]]);
    });
  });

  describe("getUser", () => {
    it("returns authenticated user", async () => {
      const expectedUser = { login: "username", avatarUrl: "uavatar url" };
      clientQueryMock.mockReturnValue({
        viewer: expectedUser
      });
      const user = await github.getUser();

      expect(clientQueryMock).toHaveBeenCalled();
      expect(user).toEqual(expectedUser);
    });
  });

  describe("getOrganization", () => {
    it("returns organization that are accessible for the user", async () => {
      const expectedOrgs = [
        { login: "org1", avatarUrl: "url1" },
        { login: "org2", avatarUrl: "url2" }
      ];
      clientQueryMock.mockReturnValue({
        viewer: {
          organizations: {
            nodes: expectedOrgs
          }
        }
      });
      const orgs = await github.getOrganizations();

      expect(clientQueryMock).toHaveBeenCalled();
      expect(orgs).toEqual(expectedOrgs);
    });
  });

  describe("getOwners", function () {
    it("returns name of possible owners", async () => {
      clientQueryMock.mockReturnValueOnce({
        viewer: { login: "user", avatarUrl: "url" }
      });
      clientQueryMock.mockReturnValueOnce({
        viewer: {
          organizations: {
            nodes: [{ login: "org1" }, { login: "org2" }]
          }
        }
      });

      const owners = await github.getOwners();
      expect(owners).toEqual(["user", "org1", "org2"]);
    });
  });

  describe("getOwnersWithAvatar", function () {
    it("returns name and avatarUrl of possible owners", async () => {
      const userOwner = { login: "user", avatarUrl: "url" };
      clientQueryMock.mockReturnValueOnce({
        viewer: userOwner
      });

      const orgOwners = [
        { login: "org1", avatarUrl: "org1Avatar" },
        { login: "org2", avatarUrl: "org2Avatar" }
      ];
      clientQueryMock.mockReturnValueOnce({
        viewer: {
          organizations: {
            nodes: orgOwners
          }
        }
      });

      const owners = await github.getOwnersWithAvatar();
      expect(owners).toEqual([userOwner, ...orgOwners]);
    });
  });

  describe("getRepositoryNames", () => {
    beforeEach(function () {
      clientQueryMock.mockReturnValueOnce({
        viewer: {
          organizations: {
            nodes: [{ login: "org1" }, { login: "org2" }]
          }
        }
      });
    });

    it("requests repositories from organization named org1", async () => {
      clientQueryMock.mockReturnValueOnce({
        organization: {
          repositories: {
            edges: [{ node: { name: "repo1" } }, { node: { name: "repo2" } }]
          }
        }
      });

      github.owner = "org1";

      const repositories = await github.getRepositoryNames({
        includeForks: false
      });

      expect(clientQueryMock).toHaveBeenCalledTimes(2);
      expect(repositories).toEqual(["repo1", "repo2"]);
    });

    it("if owner is no org requests repositories from logged in user", async () => {
      clientQueryMock.mockReturnValueOnce({
        viewer: {
          repositories: {
            nodes: [{ name: "repo1" }, { name: "repo2" }]
          }
        }
      });
      const repositories = await github.getRepositoryNames();

      expect(clientQueryMock).toHaveBeenCalledTimes(2);
      expect(repositories).toEqual(["repo1", "repo2"]);
    });
  });

  describe("getOwnedRepositores with forks", function () {
    it("calls to client.query passing null as isFork variable", function () {
      clientQueryMock.mockReturnValueOnce({
        viewer: {
          repositories: {
            nodes: [{ name: "repo1" }, { name: "repo2" }]
          }
        }
      });
      github.getOwnedRepositories({ includeForks: true });

      expect(clientQueryMock).toHaveBeenCalled();
      expect(clientQueryMock.mock.calls[0][1]).toEqual({
        isFork: null
      });
    });
  });

  describe("getOrgRepositores with forks", function () {
    it("calls to client.query passing null as isFork variable", function () {
      clientQueryMock.mockReturnValueOnce({
        organization: {
          repositories: {
            edges: [{ node: { name: "repo1" } }, { node: { name: "repo2" } }]
          }
        }
      });
      github.getOrgRepositories({ includeForks: true });

      expect(clientQueryMock).toHaveBeenCalled();
      expect(clientQueryMock.mock.calls[0][1]).toEqual({
        isFork: null,
        org: "owner"
      });
    });
  });

  describe("compare", function () {
    it("returns compare result", async function () {
      fetchMock.mockReturnValue({
        status: 200,
        json() {
          return { commits: [] as any };
        }
      });
      await github.compare("repoName", "startTag", "endTag");

      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/repos/owner/repoName/compare/startTag...endTag?per_page=100&page=1"
      );
    });
  });

  describe("getCommits", function () {
    it("returns the last 100 commits", async function () {
      fetchMock.mockReturnValue({
        status: 200,
        json() {
          return [] as any[];
        }
      });
      await github.getCommits("repoName");

      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/repos/owner/repoName/commits?per_page=100"
      );
    });
  });

  describe("getTags", function () {
    it("returns list of tags", async function () {
      const expectedTags = [{ name: "v0.0.1" }, { name: "v0.0.2" }];
      clientQueryMock.mockReturnValue({
        repository: { refs: { nodes: expectedTags } }
      });
      const tags = await github.getTags("repoName");

      expect(clientQueryMock).toHaveBeenCalled();
      expect(tags).toEqual(expectedTags);
    });
  });

  describe("getReleases", function () {
    it("returns list of releases", async function () {
      const expectedReleases = [
        { tagName: "v0.0.1", description: "desc1" },
        { tagName: "v0.0.2", description: "desc2" }
      ];
      clientQueryMock.mockReturnValue({
        repository: {
          releases: {
            nodes: [
              { tag: { name: "v0.0.1" }, description: "desc1" },
              { tag: { name: "v0.0.2" }, description: "desc2" }
            ]
          }
        }
      });
      const releases = await github.getReleases("repoName");

      expect(clientQueryMock).toHaveBeenCalled();
      expect(releases).toEqual(expectedReleases);
    });

    it("handles releases without a tag", async () => {
      clientQueryMock.mockReturnValue({
        repository: {
          releases: {
            nodes: [{ tag: null, description: "untagged" }]
          }
        }
      });
      expect(await github.getReleases("repoName")).toEqual([
        { tagName: "no tag", description: "untagged" }
      ]);
    });
  });

  describe("getPullRequestWithLabels", () => {
    it.each([[[]], [[{ node: { name: "bug", color: "ff0000" } }]]])(
      "maps PR fields and labels for edges %p",
      async edges => {
        clientQueryMock.mockReturnValue({
          repository: {
            pullRequest: {
              title: "Title",
              body: "Body",
              bodyHTML: "<p>Body</p>",
              labels: { edges }
            }
          }
        });
        expect(await github.getPullRequestWithLabels("repo", 42)).toEqual({
          id: 42,
          title: "Title",
          body: "Body",
          bodyHTML: "<p>Body</p>",
          labels: edges.map(edge => edge.node)
        });
        expect(clientQueryMock.mock.calls[0][1]).toEqual({
          owner: "owner",
          repository: "repo",
          number: 42
        });
      }
    );
  });

  describe("loadTags", () => {
    it.each([
      [
        [
          { tagName: "v2_branch", description: "" },
          { tagName: "v1", description: "" },
          { tagName: "v0", description: "" }
        ],
        "v1"
      ],
      [[{ tagName: "v2_branch", description: "" }], undefined],
      [[], undefined]
    ])("chooses the first eligible release from %p", async (releases, tag) => {
      const tags = [{ name: "v1" }];
      const getTags = jest.spyOn(github, "getTags").mockResolvedValue(tags);
      const getReleases = jest
        .spyOn(github, "getReleases")
        .mockResolvedValue(releases);
      expect(await github.loadTags("repo")).toEqual({
        repo: "repo",
        tags,
        lastMasterReleaseTag: tag,
        github
      });
      expect(getTags).toHaveBeenCalledWith("repo");
      expect(getReleases).toHaveBeenCalledWith("repo");
    });
  });

  describe("getStats", function () {
    it("returns contribution statistic", async function () {
      const expectedStats: GithubData = [
        {
          author: { login: "author name" },
          total: 2,
          weeks: [{ w: 51, a: 1, d: 1, c: 2 }]
        }
      ];
      fetchMock.mockReturnValue({
        status: 200,
        json() {
          return expectedStats;
        }
      });
      const stats = await github.getStats("repoName");

      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/repos/owner/repoName/stats/contributors"
      );
      expect(stats).toEqual(expectedStats);
    });

    it("retries after receiving a 202 response", async function () {
      github.retryWaitSeconds = 0.001;
      const expectedStats: GithubData = [
        {
          author: { login: "author name" },
          total: 2,
          weeks: [{ w: 51, a: 1, d: 1, c: 2 }]
        }
      ];

      fetchMock.mockReturnValueOnce({
        status: 202
      });
      fetchMock.mockReturnValueOnce({
        status: 200,
        json() {
          return expectedStats;
        }
      });
      const stats = await github.getStats("repoName");

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/repos/owner/repoName/stats/contributors"
      );
      expect(stats).toEqual(expectedStats);
    });

    it("returns undefined if json() throws an error", async function () {
      fetchMock.mockReturnValue({
        status: 200,
        json() {
          throw new Error("simulated error during response.json()");
        }
      });

      const stats = await github.getStats("repoName");

      expect(fetchMock).toHaveBeenCalled();
      expect(stats).toBeUndefined();
    });

    it("returns undefined if status is 204 (no content)", async function () {
      fetchMock.mockReturnValue({
        status: 204,
        json() {
          return "some value that should never be read";
        }
      });

      const stats = await github.getStats("repoName");

      expect(fetchMock).toHaveBeenCalled();
      expect(stats).toBeUndefined();
    });

    it("returns undefined if status is 404 (not found)", async function () {
      fetchMock.mockReturnValue({
        status: 404,
        json() {
          return "some value that should never be read";
        }
      });

      const stats = await github.getStats("repoName");

      expect(fetchMock).toHaveBeenCalled();
      expect(stats).toBeUndefined();
    });
  });

  describe("getStatsForRepositories", function () {
    it("gets stats for multiple repositories", async function () {
      const expectedStats: GithubData = [
        {
          author: { login: "author name" },
          total: 2,
          weeks: [{ w: 51, a: 1, d: 1, c: 2 }]
        }
      ];
      fetchMock.mockReturnValue({
        status: 200,
        json() {
          return expectedStats;
        }
      });
      const stats = await github.getStatsForRepositories(["repo1", "repo2"]);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/repos/owner/repo1/stats/contributors"
      );
      expect(fetchMock.mock.calls[1][0]).toBe(
        "https://api.github.com/repos/owner/repo2/stats/contributors"
      );
      expect(stats).toEqual([expectedStats, expectedStats]);
    });
  });

  describe("getPullRequestsWithReviews", function () {
    it("returns list of pull requests with reviews", async function () {
      const date1 = "2018-04-20T06:36:15Z";
      const date2 = "2018-04-20T06:36:49Z";
      const expectedPullRequests = [
        {
          author: "author1",
          createdAt: date1,
          reviews: [],
          headRefName: "PR1"
        },
        {
          author: "author2",
          createdAt: date1,
          reviews: [{ author: "author3", createdAt: date2 }],
          headRefName: "PR2"
        }
      ];
      clientQueryMock.mockReturnValue({
        repository: {
          pullRequests: {
            nodes: [
              {
                author: { login: "author1" },
                createdAt: date1,
                reviews: { nodes: [] },
                headRefName: "PR1"
              },
              {
                author: { login: "author2" },
                createdAt: date1,
                reviews: {
                  nodes: [{ author: { login: "author3" }, createdAt: date2 }]
                },
                headRefName: "PR2"
              }
            ]
          }
        }
      });
      const pullRquests = await github.getPullRequestsWithReviews("repoName");

      expect(clientQueryMock).toHaveBeenCalled();
      expect(pullRquests).toEqual(expectedPullRequests);
    });
  });

  describe("getOpenPullRequests", function () {
    it("returns list of open pull requests", async function () {
      const date1 = "2018-04-20T06:36:15Z";
      const date2 = "2018-04-20T06:36:49Z";
      const expectedPullRequests = [
        { author: "author1", createdAt: date1, headRefName: "PR1" },
        { author: "author2", createdAt: date2, headRefName: "PR2" }
      ];
      clientQueryMock.mockReturnValue({
        repository: {
          pullRequests: {
            nodes: [
              {
                author: { login: "author1" },
                createdAt: date1,
                headRefName: "PR1"
              },
              {
                author: { login: "author2" },
                createdAt: date2,
                headRefName: "PR2"
              }
            ]
          }
        }
      });
      const pullRquests = await github.getOpenPullRequests("repoName");

      expect(clientQueryMock).toHaveBeenCalled();
      expect(pullRquests).toEqual(expectedPullRequests);
    });
  });

  describe("postRelease", function () {
    it("sends post request", async function () {
      const release = {
        tag_name: "v0.0.1",
        target_commitish: "master",
        name: "v0.0.1",
        body: "release description",
        draft: false,
        prerelease: false
      };
      fetchMock.mockReturnValue({});
      await github.postRelease("repoName", release);

      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe(
        "https://api.github.com/repos/owner/repoName/releases"
      );
      const params = fetchMock.mock.calls[0][1];
      expect(params.method).toBe("POST");
      expect(params.mode).toBe("cors");
      expect(params.headers).toEqual([["Authorization", "token secret-token"]]);
    });
  });
});
