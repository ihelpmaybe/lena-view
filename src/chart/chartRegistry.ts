type Converter = (clientY: number) => number | null;

const converters = new WeakMap<Element, Converter>();

export function registerChartConverter(element: Element, converter: Converter): () => void {
  converters.set(element, converter);
  return () => {
    converters.delete(element);
  };
}

const navigators = new WeakMap<Element, (index: number, count: number) => void>();

export function registerChartNavigator(
  element: Element,
  navigate: (index: number, count: number) => void,
): () => void {
  navigators.set(element, navigate);
  return () => {
    navigators.delete(element);
  };
}

export function revealChartIndex(root: Element, index: number, count: number): void {
  const chart = root.querySelector(".lena-canvas-chart");
  if (chart) navigators.get(chart)?.(index, count);
}

const timeNavigators = new WeakMap<Element, (time: number, step: number) => boolean>();

export function registerChartTimeNavigator(
  element: Element,
  navigate: (time: number, step: number) => boolean,
): () => void {
  timeNavigators.set(element, navigate);
  return () => {
    timeNavigators.delete(element);
  };
}

export function revealChartTime(root: Element, time: number, step: number): boolean {
  const chart = root.querySelector(".lena-canvas-chart");
  return chart ? timeNavigators.get(chart)?.(time, step) ?? false : false;
}

const timeLocators = new WeakMap<Element, (clientX: number, count: number) => number | null>();

export function registerChartTimeLocator(
  element: Element,
  locate: (clientX: number, count: number) => number | null,
): () => void {
  timeLocators.set(element, locate);
  return () => {
    timeLocators.delete(element);
  };
}

/** Convert a horizontal chart position to a bar index, independent of price or symbol. */
export function chartIndexAtClientX(root: Element, clientX: number, count: number): number | null {
  const chart = root.querySelector(".lena-canvas-chart");
  return chart ? timeLocators.get(chart)?.(clientX, count) ?? null : null;
}

export function chartPriceAtClientY(sibling: Element, clientY: number): number | null {
  const root = sibling.parentElement;
  const chart = root?.querySelector(".lena-canvas-chart");
  return chart ? converters.get(chart)?.(clientY) ?? null : null;
}
