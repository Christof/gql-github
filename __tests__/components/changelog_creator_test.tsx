import * as React from "react";
import { mount, ReactWrapper } from "enzyme";
import { Button, LinearProgress } from "@material-ui/core";
import {
  ChangelogCreator,
  ChangeLogCreatorSections
} from "../../src/components/changelog_creator";
import { RepositorySelector } from "../../src/components/repository_selector";
import { TagRangeSelector } from "../../src/components/tag_range_selector";
import { Dropdown } from "../../src/components/dropdown";
import { Markdown } from "../../src/components/markdown";
import { Github } from "../../src/github";
import { waitImmediate } from "../helper";

jest.mock("../../src/github");

const tags = [{ name: "v1" }, { name: "v2" }];
const commit = (message: string) => ({
  author: { login: "author" },
  commit: { message }
});
const makePR = (
  id: number,
  title: string,
  labels: string[],
  body = "# Description\n\nContent\n\n# Other\nIgnored",
  bodyHTML = ""
) => ({
  id,
  title,
  body,
  bodyHTML,
  labels: labels.map(name => ({ name, color: "000000" }))
});

describe("ChangelogCreator", () => {
  let github: Github;
  let wrapper: ReactWrapper;
  let container: HTMLDivElement;

  beforeEach(() => {
    github = new Github("token", {} as any, undefined);
    (github.getRepositoryNames as jest.Mock).mockResolvedValue(["repo"]);
    (github.getOwnersWithAvatar as jest.Mock).mockResolvedValue([
      { login: "owner", avatarUrl: "avatar" }
    ]);
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    if (container) container.remove();
    wrapper = undefined;
    container = undefined;
    jest.restoreAllMocks();
  });

  async function flush() {
    await waitImmediate();
    wrapper.update();
  }

  async function loadRepository(
    repoTags = tags,
    lastMasterReleaseTag: string = "v2"
  ) {
    (github.loadTags as jest.Mock).mockResolvedValue({
      github,
      repo: "repo",
      tags: repoTags,
      lastMasterReleaseTag
    });
    container = document.createElement("div");
    document.body.appendChild(container);
    wrapper = mount(<ChangelogCreator github={github} />, {
      attachTo: container
    });
    (wrapper.find(RepositorySelector).prop("onRepositorySelect") as any)(
      "repo"
    );
    await flush();
  }

  async function generate(commits: ReturnType<typeof commit>[]) {
    (github.compare as jest.Mock).mockResolvedValue({ commits });
    wrapper.find(TagRangeSelector).find(Dropdown).at(0).prop("onSelect")("v1");
    wrapper.update();
    const range = wrapper.find(TagRangeSelector);
    expect(range.find(Button).prop("disabled")).toBe(false);
    (range.find(Button).prop("onClick") as any)();
    await flush();
    await flush();
  }

  it("loads the selected repository and displays a pending indicator", async () => {
    let resolveTags: (value: any) => void;
    (github.loadTags as jest.Mock).mockReturnValue(
      new Promise(resolve => {
        resolveTags = resolve;
      })
    );
    wrapper = mount(<ChangelogCreator github={github} />);
    expect(wrapper.find(RepositorySelector)).toHaveLength(1);
    (wrapper.find(RepositorySelector).prop("onRepositorySelect") as any)(
      "repo"
    );
    wrapper.update();
    expect(github.loadTags).toHaveBeenCalledWith("repo");
    expect(wrapper.find(LinearProgress)).toHaveLength(1);
    resolveTags({ github, repo: "repo", tags, lastMasterReleaseTag: "v2" });
    await flush();
    expect(wrapper.find(LinearProgress)).toHaveLength(0);
    expect(wrapper.find(TagRangeSelector)).toHaveLength(1);
    expect(
      wrapper
        .find(TagRangeSelector)
        .find(Dropdown)
        .at(1)
        .prop("initialSelection")
    ).toBe("v2");
    expect(wrapper.find(TagRangeSelector).find(Button).prop("disabled")).toBe(
      true
    );
  });

  it.each([
    [[], "no existing tags"],
    [[{ name: "v1" }], "only one tag"]
  ])("shows a notice for %p", async (repoTags, notice) => {
    await loadRepository(repoTags);
    expect(wrapper.text()).toContain(notice);
    expect(wrapper.find(TagRangeSelector)).toHaveLength(0);
  });

  it("compares the range, filters and groups PRs, and renders cleaned content", async () => {
    await loadRepository();
    const body =
      "# 📝 Description\n\nNew feature\n- [x] Done\n- [ ] Todo\n" +
      "https://jira.anton-paar.com/browse/ABC-1\n" +
      "[existing](https://jira.anton-paar.com/browse/ABC-2)\n\n# Other\nIgnore";
    const prs = [
      makePR(1, "Feature one", [], body),
      makePR(2, "Bug one", ["bug"]),
      makePR(3, "Dependency", ["dependencies"]),
      makePR(4, "Hidden", ["ignore-for-changelog"]),
      makePR(5, "Feature two", ["enhancement"]),
      makePR(6, "Bug two", ["bugfix"])
    ];
    (github.getPullRequestWithLabels as jest.Mock).mockImplementation(
      (_repo, id) => Promise.resolve(prs.find(pr => pr.id === id))
    );
    await generate([
      commit("Merge pull request #1 from branch\n\nFeature one"),
      commit("Bug one (#2)"),
      commit("Dependency (#3)"),
      commit("Hidden (#4)"),
      commit("Feature two (#5)"),
      commit("Bug two (#6)"),
      commit("Unrelated commit")
    ]);

    expect(github.compare).toHaveBeenCalledWith("repo", "v1", "v2");
    expect((github.getPullRequestWithLabels as jest.Mock).mock.calls).toEqual(
      [1, 2, 3, 4, 5, 6].map(id => ["repo", id])
    );
    const source = wrapper.find(Markdown).prop("source");
    expect(source).toContain("# Changelog for repo");
    expect(source).toContain("from version v1 to v2");
    expect(source).toContain("## New features");
    expect(source).toContain("## Bugfixes");
    expect(source.indexOf("Feature two")).toBeLessThan(
      source.indexOf("Feature one")
    );
    expect(source.indexOf("Bug two")).toBeLessThan(source.indexOf("Bug one"));
    expect(source).not.toContain("Dependency");
    expect(source).not.toContain("Hidden");
    expect(source).not.toContain("Done");
    expect(source).not.toContain("Todo");
    expect(source).not.toContain("Ignore");
    expect(source).toContain(
      "[ABC-1](https://jira.anton-paar.com/browse/ABC-1)"
    );
    expect(source).toContain(
      "[existing](https://jira.anton-paar.com/browse/ABC-2)"
    );
    expect(source).not.toContain("[ABC-2](https://jira.anton-paar.com");
    expect(wrapper.find("textarea").prop("defaultValue")).toBe(source);
  });

  it.each([[[]], [[commit("ordinary commit")]], [[commit("Ignored (#1)")]]])(
    "handles empty, unmatched, and excluded results: %p",
    async commits => {
      await loadRepository();
      (github.getPullRequestWithLabels as jest.Mock).mockResolvedValue(
        makePR(1, "Ignored", ["ignore-for-changelog"])
      );
      await generate(commits);
      const source = wrapper.find(Markdown).prop("source");
      expect(source).not.toContain("## New features");
      expect(source).not.toContain("## Bugfixes");
      expect(github.getPullRequestWithLabels).toHaveBeenCalledTimes(
        commits.length && commits[0].commit.message.includes("(#") ? 1 : 0
      );
    }
  );

  it("omits unextractable descriptions without throwing", async () => {
    await loadRepository();
    const section = wrapper
      .find(ChangeLogCreatorSections)
      .instance() as ChangeLogCreatorSections;
    expect(section.createPRContent("")).toBe("");
    expect(section.createPRContent("No heading")).toBe("");
    expect(section.createPRContent("# Description\nNo following heading")).toBe(
      ""
    );
    (github.getPullRequestWithLabels as jest.Mock).mockResolvedValue(
      makePR(1, "Feature without description", [], "No heading")
    );
    await generate([commit("Feature (#1)")]);
    const source = wrapper.find(Markdown).prop("source");
    expect(source).toContain("### Feature without description");
    expect(source).not.toContain("No heading");
    expect(source).not.toContain("## Bugfixes");
  });

  it("replaces matched asset links while preserving unmatched links", async () => {
    await loadRepository();
    const original = "https://github.com/org/repo/assets/123/abc";
    const unmatched = "https://github.com/org/repo/assets/456/def";
    const replacement =
      "https://private-user-images.githubusercontent.com/123/file-abc?token=test";
    (github.getPullRequestWithLabels as jest.Mock).mockResolvedValue(
      makePR(
        1,
        "Images",
        [],
        `# Description\n\n![one](${original})\n![two](${unmatched})\n\n# End`,
        `<a href="${replacement}">image</a>`
      )
    );
    await generate([commit("Images (#1)")]);
    const source = wrapper.find(Markdown).prop("source");
    expect(source).toContain(`![one](${replacement})`);
    expect(source).toContain(`![two](${unmatched})`);
  });

  it("opens a print tab with preview content and styles", async () => {
    await loadRepository();
    (github.getPullRequestWithLabels as jest.Mock).mockResolvedValue(
      makePR(1, "Feature", [])
    );
    await generate([commit("Feature (#1)")]);
    const tabDocument = document.implementation.createHTMLDocument("print");
    const open = jest
      .spyOn(window, "open")
      .mockReturnValue({ document: tabDocument } as Window);
    wrapper
      .find(Button)
      .filterWhere(button => button.text() === "Print")
      .simulate("click");
    expect(open).toHaveBeenCalledWith("about:blank", "_blank");
    expect(tabDocument.body.textContent).toContain("Changelog for repo");
    expect(tabDocument.head.querySelector("link").href).toBe(
      "https://fonts.cdnfonts.com/css/gilroy-bold"
    );
    expect(tabDocument.head.querySelector("style").textContent).toContain(
      "@media print"
    );
  });

  it("clears the previous output when another repository is selected", async () => {
    await loadRepository();
    await generate([]);
    expect(wrapper.find(Markdown)).toHaveLength(1);
    (github.loadTags as jest.Mock).mockReturnValue(new Promise(() => {}));
    (wrapper.find(RepositorySelector).prop("onRepositorySelect") as any)(
      "other"
    );
    wrapper.update();
    expect(github.loadTags).toHaveBeenLastCalledWith("other");
    expect(wrapper.find(Markdown)).toHaveLength(0);
    expect(wrapper.find(LinearProgress)).toHaveLength(1);
  });
});
