import { PullRequest, ChangeCategory } from "../src/pull_request";

describe("PullRequest", function () {
  const pullRequest = new PullRequest(
    "PR Description",
    "123",
    ChangeCategory.Breaking
  );

  describe("toString", function () {
    it("returns a dash, the text and issue id reference", function () {
      expect(pullRequest.toString()).toEqual("- PR Description (#123)");
    });
  });

  describe("toText", function () {
    it("returns the text and issue id reference", function () {
      expect(pullRequest.toText()).toEqual("PR Description (#123)");
    });
  });

  describe("parseFrom", function () {
    it("Parses fields from Commit Message", function () {
      const parsed = PullRequest.parseFrom(
        "Merge pull request #123 from branch\n\nPR Description"
      );

      expect(parsed.id).toEqual("123");
      expect(parsed.text).toEqual("PR Description");
      expect(parsed.changeCategory).toEqual(ChangeCategory.Basic);
    });

    it("preserves multiline merge descriptions", function () {
      const parsed = PullRequest.parseFrom(
        "Merge pull request #42 from branch\n\nFirst line\nSecond line"
      );
      expect(parsed.id).toBe("42");
      expect(parsed.text).toBe("First line\nSecond line");
    });

    it("parses squash commit references", function () {
      const parsed = PullRequest.parseFrom("Add feature (#123)");
      expect(parsed.id).toBe("123");
      expect(parsed.text).toBe("Add feature");
      expect(parsed.changeCategory).toBe(ChangeCategory.Basic);
    });

    it.each(["", "ordinary commit", "Merge pull request # from branch"])(
      "returns null for unmatched message %p",
      message => expect(PullRequest.parseFrom(message)).toBeNull()
    );
  });
});
