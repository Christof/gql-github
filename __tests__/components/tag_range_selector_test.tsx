import * as React from "react";
import { shallow } from "enzyme";
import { Button } from "@material-ui/core";
import { Dropdown } from "../../src/components/dropdown";
import { TagRangeSelector } from "../../src/components/tag_range_selector";

describe("TagRangeSelector", () => {
  const tags = [{ name: "v1" }, { name: "v2" }, { name: "v3" }];

  it("uses the default end tag after selecting a start tag", () => {
    const onSelect = jest.fn();
    const wrapper = shallow(
      <TagRangeSelector tags={tags} defaultEndTag="v2" onSelect={onSelect} />
    );
    expect(wrapper.find(Dropdown).at(1).prop("initialSelection")).toBe("v2");
    expect(wrapper.find(Button).prop("disabled")).toBe(true);
    wrapper.find(Dropdown).at(0).prop("onSelect")("v1");
    expect(wrapper.find(Button).prop("disabled")).toBe(false);
    (wrapper.find(Button).prop("onClick") as any)();
    expect(onSelect).toHaveBeenCalledWith("v1", "v2");
  });

  it("requires both tags and submits changes over defaults", () => {
    const onSelect = jest.fn();
    const wrapper = shallow(
      <TagRangeSelector
        tags={tags}
        defaultStartTag="v1"
        defaultEndTag="v2"
        onSelect={onSelect}
      />
    );
    expect(wrapper.find(Button).prop("disabled")).toBe(false);
    (wrapper.find(Button).prop("onClick") as any)();
    expect(onSelect).toHaveBeenLastCalledWith("v1", "v2");
    wrapper.find(Dropdown).at(0).prop("onSelect")("v2");
    wrapper.find(Dropdown).at(1).prop("onSelect")("v3");
    (wrapper.find(Button).prop("onClick") as any)();
    expect(onSelect).toHaveBeenLastCalledWith("v2", "v3");

    const missingEnd = shallow(
      <TagRangeSelector tags={tags} defaultStartTag="v1" onSelect={onSelect} />
    );
    expect(missingEnd.find(Button).prop("disabled")).toBe(true);
  });
});
