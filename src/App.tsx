import { useEffect } from "react";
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
import { useDeskState } from "./hooks/useDeskState";
import { useSeriesBars } from "./hooks/useSeriesBars";

export function App() {
  const desk = useDeskState();
  const bars = useSeriesBars(desk);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        (e.target as HTMLElement)?.isContentEditable;

      if (e.key === "Escape") {
        desk.setShowSymbolSearch(false);
        desk.setShowIntervalMenu(false);
        desk.setShowStyleMenu(false);
        desk.setShowIndicatorMenu(false);
        desk.setShowSettings(false);
        desk.setShowAbout(false);
        desk.setShowTweetPaste(false);
        desk.setShowToolsCatalog(false);
        desk.setShowComparePicker(false);
        desk.setShowLayoutMenu(false);
        desk.setShowHotkeyHelp(false);
        desk.setShowGoToDate(false);
        desk.setTool("cursor");
        desk.setSelectedDrawing(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        desk.setShowSymbolSearch(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "g") {
        e.preventDefault();
        desk.setShowGoToDate(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        desk.setShowTweetPaste(true);
        return;
      }

      if (typing) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) desk.redoDraw();
        else desk.undoDraw();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        desk.redoDraw();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (desk.selectedDrawing) {
          e.preventDefault();
          desk.removeDrawing(desk.selectedDrawing);
        }
        return;
      }

      if (e.altKey) return;

      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        desk.setShowHotkeyHelp(true);
        return;
      }

      if (e.key.toLowerCase() === "l" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        desk.setLogScale((v) => !v);
        desk.setPctScale(false);
        return;
      }

      const map: Record<string, () => void> = {
        v: () => desk.setTool("cursor"),
        t: () => desk.setTool("trend"),
        h: () => desk.setTool("horz"),
        j: () => desk.setTool("vert"),
        f: () => desk.setTool("fibRetrace"),
        r: () => desk.setTool("rect"),
        e: () => desk.setTool("ellipse"),
        x: () => desk.setTool("text"),
        m: () => desk.setTool("measure"),
        a: () => desk.setShowIndicatorMenu(true),
        "/": () => desk.setShowSymbolSearch(true),
      };
      const fn = map[e.key.toLowerCase()];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [desk]);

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
            desk.enableReplay();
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
