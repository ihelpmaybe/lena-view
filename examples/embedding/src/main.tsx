import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "lena-view/tokens.css";
import "lena-view/styles.css";
import "./embedding.css";
import { BasicEmbed } from "./BasicEmbed";
import { IndicatorsEmbed } from "./IndicatorsEmbed";
import { CustomFeedEmbed } from "./CustomFeedEmbed";
import { DrawingsEmbed } from "./DrawingsEmbed";
import { ThemedEmbed } from "./ThemedEmbed";
import { ChartOnlyEmbed } from "./ChartOnlyEmbed";

const examples = [
  { id: "basic", title: "Basic chart", description: "Embed LenaChart and switch chart styles.", file: "BasicEmbed.tsx", Component: BasicEmbed },
  { id: "indicators", title: "Controlled indicators", description: "Keep indicator state in the host application.", file: "IndicatorsEmbed.tsx", Component: IndicatorsEmbed },
  { id: "feed", title: "Custom data feed", description: "Load local JSON through the BarFeed interface.", file: "CustomFeedEmbed.tsx", Component: CustomFeedEmbed },
  { id: "drawings", title: "Controlled drawings", description: "Store and manage drawings in the host application.", file: "DrawingsEmbed.tsx", Component: DrawingsEmbed },
  { id: "chart-only", title: "Chart only", description: "Remove the price-scale dock and time-range bar from an embedded chart.", file: "ChartOnlyEmbed.tsx", Component: ChartOnlyEmbed },
  { id: "theme", title: "Chart themes", description: "Customize the canvas background, text, and grid.", file: "ThemedEmbed.tsx", Component: ThemedEmbed },
];

function Gallery() {
  const [hash, setHash] = useState(() => window.location.hash.slice(1));
  useEffect(() => {
    const update = () => setHash(window.location.hash.slice(1));
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const example = examples.find((item) => item.id === hash) ?? examples[0];
  const { Component } = example;
  return (
    <div className="gallery">
      <header>
        <h1>Lena View embedding examples</h1>
        <p>React examples with local data. All examples work offline.</p>
      </header>
      <nav aria-label="Embedding examples">
        {examples.map((item) => (
          <a key={item.id} href={`#${item.id}`} aria-current={item.id === example.id ? "page" : undefined}>
            {item.title}
          </a>
        ))}
      </nav>
      <main>
        <h2>{example.title}</h2>
        <p>{example.description} Source: <code>src/{example.file}</code></p>
        <Component key={example.id} />
      </main>
    </div>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("#root missing");
createRoot(root).render(<StrictMode><Gallery /></StrictMode>);
