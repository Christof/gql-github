import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Markdown } from "../../src/components/markdown";
import { shallow } from "enzyme";

describe("Markdown", function () {
  it("passes the source to ReactMarkdown", function () {
    const source = "# heading\nsome text";
    const wrapper = shallow(<Markdown source={source} />);

    expect(wrapper.find(ReactMarkdown).prop("children")).toEqual(source);
    expect(wrapper.find(ReactMarkdown).prop("remarkPlugins")).toEqual([
      remarkGfm
    ]);
  });

  it("sets the fontFamiliy on the outer div", function () {
    const wrapper = shallow(<Markdown source="# heading" />);

    const div = wrapper.find("div");
    expect(div).toHaveLength(1);
    expect(div.prop("style").fontFamily).toBe(
      "Roboto, Helvetica, Arial, sans-serif"
    );
  });

  it("supports a custom font", function () {
    const wrapper = shallow(<Markdown source="" fontFamily="gilroy-light" />);
    expect(wrapper.find("div").prop("style").fontFamily).toBe("gilroy-light");
  });
});
