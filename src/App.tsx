import { useEffect, useRef } from "react";
import { AboutModal } from "./components/AboutModal";
import { BottomDock } from "./components/BottomDock";
import { ChartStage } from "./components/ChartStage";
import { HeaderBar } from "./components/HeaderBar";
import { IndicatorModal } from "./components/IndicatorModal";
import { LeftToolbar } from "./components/LeftToolbar";
import { RightSidebar } from "./components/RightSidebar";
import { SettingsModal } from "./components/SettingsModal";
import { StatusBar } from "./components/StatusBar";
import { CompareSymbolPickerModal } from "./components/CompareSymbolPickerModal";
import { SymbolSearchModal } from "./components/SymbolSearchModal";
import { ToolsCatalogModal } from "./components/ToolsCatalogModal";
import { TopToolbar } from "./components/TopToolbar";
import { TweetPasteModal } from "./components/TweetPasteModal";
import { HotkeyHelpModal } from "./components/HotkeyHelpModal";
import { GoToDateModal } from "./components/GoToDateModal";
import { useDeskState, type DeskState } from "./hooks/useDeskState";
import { useSeriesBars } from "./hooks/useSeriesBars";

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
  const bars = useSeriesBars(desk);
  const deskRef = useRef(desk);
  deskRef.current = desk;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
        d.setShowSymbolSearch(true);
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
        "/": () => d.setShowSymbolSearch(true),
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
        onSearch={() => desk.setShowSymbolSearch(true)}
        onAbout={() => desk.setShowAbout(true)}
      />
      <TopToolbar desk={desk} />

      <div className="lena-stage">
        <LeftToolbar desk={desk} />
        <div className="lena-center">
          <button
            type="button"
            className="mobile-rail-toggle"
            aria-label={desk.mobileLeftRailOpen ? "Hide drawing tools" : "Show drawing tools"}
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

      {desk.showSymbolSearch && <SymbolSearchModal desk={desk} />}
      {desk.showComparePicker && <CompareSymbolPickerModal desk={desk} />}
      {desk.showIndicatorMenu && <IndicatorModal desk={desk} bars={bars} />}
      {desk.showSettings && <SettingsModal desk={desk} />}
      {desk.showAbout && <AboutModal onClose={() => desk.setShowAbout(false)} />}
      {desk.showTweetPaste && (
        <TweetPasteModal
          bars={bars}
          onClose={() => desk.setShowTweetPaste(false)}
          onPlace={(d) => desk.addDrawing(d)}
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
