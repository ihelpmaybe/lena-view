import { useEffect, useRef } from "react";
import { ChartStage } from "./components/ChartStage";
import { TweetDropHandler } from "./components/TweetDropHandler";
import { HeaderBar } from "./components/HeaderBar";
import { LeftToolbar } from "./components/LeftToolbar";
import { RightSidebar } from "./components/RightSidebar";
import { StatusBar } from "./components/StatusBar";
import { TopToolbar } from "./components/TopToolbar";
import {
  AboutModal,
  BottomDock,
  CompareSymbolPickerModal,
  GoToDateModal,
  HotkeyHelpModal,
  IndicatorModal,
  SettingsModal,
  SymbolSearchModal,
  ToolsCatalogModal,
  TweetPasteModal,
} from "./components/lazyComponents";
import { useDeskState, type DeskState } from "./hooks/useDeskState";
import { useSeriesBars } from "./hooks/useSeriesBars";
import { useTweetChartBars } from "./hooks/useTweetChartBars";
import { duplicateDrawing, isDuplicateDrawingHotkey } from "./lib/duplicateDrawing";
import { newDrawingId } from "./chart/types";
import { intervalToSeconds } from "./data/intervals";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

function hasOpenModal(d: DeskState): boolean {
  return (
    d.showSymbolSearch ||
    d.showComparePicker ||
    d.showIndicatorMenu ||
    d.showSettings ||
    d.showAbout ||
    d.showTweetPaste ||
    d.showToolsCatalog ||
    d.showGoToDate ||
    d.showHotkeyHelp
  );
}

function hasOpenMenu(d: DeskState): boolean {
  return d.showIntervalMenu || d.showStyleMenu || d.showLayoutMenu;
}

export function App() {
  const desk = useDeskState();
  const sourceBars = useSeriesBars(desk);
  const bars = useTweetChartBars(sourceBars, desk);
  const deskRef = useRef(desk);
  deskRef.current = desk;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const d = deskRef.current;
      const typing = isEditableTarget(e.target);

      if (e.key === "Escape") {
        if (hasOpenModal(d) || hasOpenMenu(d)) {
          d.setShowSymbolSearch(false);
          d.setShowIntervalMenu(false);
          d.setShowStyleMenu(false);
          d.setShowIndicatorMenu(false);
          d.setShowSettings(false);
          d.setShowAbout(false);
          d.setShowTweetPaste(false);
          d.setShowToolsCatalog(false);
          d.setShowComparePicker(false);
          d.setShowLayoutMenu(false);
          d.setShowHotkeyHelp(false);
          d.setShowGoToDate(false);
          return;
        }
        if (d.mobileLeftRailOpen) {
          d.setMobileLeftRailOpen(false);
          return;
        }
        if (!typing) {
          d.setTool("cursor");
          d.setSelectedDrawing(null);
        }
        return;
      }

      if (typing || hasOpenModal(d)) return;

      const key = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault();
        d.openSymbolSearch("main");
        return;
      }

      if ((e.ctrlKey || e.metaKey) && key === "g") {
        e.preventDefault();
        d.setShowGoToDate(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === "t") {
        e.preventDefault();
        d.setShowTweetPaste(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) d.redoDraw();
        else d.undoDraw();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === "y") {
        e.preventDefault();
        d.redoDraw();
        return;
      }

      if (isDuplicateDrawingHotkey(e) && d.selectedDrawing) {
        e.preventDefault();
        if (e.repeat || d.lockDrawings) return;
        const source = d.drawings.find((drawing) => drawing.id === d.selectedDrawing);
        if (source) {
          d.addDrawing(duplicateDrawing(source, newDrawingId(), intervalToSeconds(d.interval)));
        }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (d.selectedDrawing) {
          e.preventDefault();
          d.removeDrawing(d.selectedDrawing);
        }
        return;
      }

      if (e.altKey || e.ctrlKey || e.metaKey) return;

      if (e.key === "?") {
        e.preventDefault();
        d.setShowHotkeyHelp(true);
        return;
      }

      if (key === "l") {
        e.preventDefault();
        d.setLogScale((v) => !v);
        d.setPctScale(false);
        return;
      }

      const map: Record<string, () => void> = {
        v: () => d.setTool("cursor"),
        t: () => d.setTool("trend"),
        h: () => d.setTool("horz"),
        j: () => d.setTool("vert"),
        f: () => d.setTool("fibRetrace"),
        r: () => d.setTool("rect"),
        e: () => d.setTool("ellipse"),
        x: () => d.setTool("text"),
        m: () => d.setTool("measure"),
        a: () => d.setShowIndicatorMenu(true),
        "/": () => d.openSymbolSearch("main"),
      };
      const fn = map[key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className={`desk${desk.fullscreen ? " is-fullscreen" : ""}${desk.mobileLeftRailOpen ? " left-rail-open" : ""}`}
    >
      <HeaderBar
        layoutName={desk.layoutName}
        onSearch={() => desk.openSymbolSearch("main")}
        onAbout={() => desk.setShowAbout(true)}
        onLayoutClick={() => {
          desk.setShowIntervalMenu(false);
          desk.setShowStyleMenu(false);
          desk.setShowLayoutMenu((v) => !v);
        }}
      />
      <TopToolbar desk={desk} />

      <div className="lena-stage">
        <LeftToolbar desk={desk} />
        <div className="lena-center">
          <button
            type="button"
            className="mobile-rail-toggle"
            aria-label={desk.mobileLeftRailOpen ? "Hide drawing tools" : "Show drawing tools"}
            aria-expanded={desk.mobileLeftRailOpen}
            onClick={() => desk.setMobileLeftRailOpen((v) => !v)}
          >
            {desk.mobileLeftRailOpen ? "✕" : "⚒"}
          </button>
          <ChartStage desk={desk} />
          <BottomDock desk={desk} />
        </div>
        <RightSidebar desk={desk} />
      </div>

      <StatusBar desk={desk} onAbout={() => desk.setShowAbout(true)} />
      <TweetDropHandler desk={desk} bars={bars} />

      {desk.showSymbolSearch && <SymbolSearchModal desk={desk} />}
      {desk.showComparePicker && <CompareSymbolPickerModal desk={desk} />}
      {desk.showIndicatorMenu && <IndicatorModal desk={desk} bars={bars} />}
      {desk.showSettings && <SettingsModal desk={desk} />}
      {desk.showAbout && <AboutModal onClose={() => desk.setShowAbout(false)} />}
      {desk.showTweetPaste && (
        <TweetPasteModal
          bars={bars}
          onClose={() => desk.setShowTweetPaste(false)}
          onPlace={(drawing) => {
            const event = new CustomEvent("lena-place-tweet", { cancelable: true, detail: drawing });
            window.dispatchEvent(event);
            if (!event.defaultPrevented) desk.addDrawing(drawing);
          }}
        />
      )}
      {desk.showToolsCatalog && (
        <ToolsCatalogModal
          onClose={() => desk.setShowToolsCatalog(false)}
          onPickTool={(id) => {
            if (id === "tweetPin") desk.setShowTweetPaste(true);
            else desk.setTool(id);
          }}
        />
      )}
      {desk.showHotkeyHelp && (
        <HotkeyHelpModal onClose={() => desk.setShowHotkeyHelp(false)} />
      )}
      {desk.showGoToDate && (
        <GoToDateModal
          desk={desk}
          bars={bars}
          onJump={(barIndex) => {
            desk.patchReplay({
              enabled: true,
              playing: false,
              cursor: barIndex,
              hideFuture: true,
            });
            desk.setBottomOpen(true);
            desk.setBottomTab("replay");
          }}
        />
      )}
    </div>
  );
}
