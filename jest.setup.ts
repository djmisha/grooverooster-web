import "@testing-library/jest-dom";

// jsdom does not implement element scrolling. Filters call scrollIntoView.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
