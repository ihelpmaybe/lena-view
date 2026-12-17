import { useCallback, useState } from "react";

export function useDeskModals() {
  const [showComparePicker, setShowComparePicker] = useState(false);
  const [showLayoutMenu, setShowLayoutMenu] = useState(false);
  const [showSymbolSearch, setShowSymbolSearch] = useState(false);
  const [showIntervalMenu, setShowIntervalMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showIndicatorMenu, setShowIndicatorMenu] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showTweetPaste, setShowTweetPaste] = useState(false);
  const [showToolsCatalog, setShowToolsCatalog] = useState(false);
  const [showGoToDate, setShowGoToDate] = useState(false);
  const [showHotkeyCheatSheet, setShowHotkeyCheatSheet] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  /** Narrow viewports: left drawing rail is an overlay; chart keeps full width. */
  const [mobileLeftRailOpen, setMobileLeftRailOpen] = useState(false);

  const closeMenus = useCallback(() => {
    setShowIntervalMenu(false);
    setShowStyleMenu(false);
    setShowLayoutMenu(false);
  }, []);

  return {
    showComparePicker,
    setShowComparePicker,
    showLayoutMenu,
    setShowLayoutMenu,
    showSymbolSearch,
    setShowSymbolSearch,
    showIntervalMenu,
    setShowIntervalMenu,
    showStyleMenu,
    setShowStyleMenu,
    showIndicatorMenu,
    setShowIndicatorMenu,
    showSettings,
    setShowSettings,
    showAbout,
    setShowAbout,
    showTweetPaste,
    setShowTweetPaste,
    showToolsCatalog,
    setShowToolsCatalog,
    showGoToDate,
    setShowGoToDate,
    showHotkeyCheatSheet,
    setShowHotkeyCheatSheet,
    showHotkeyHelp: showHotkeyCheatSheet,
    setShowHotkeyHelp: setShowHotkeyCheatSheet,
    fullscreen,
    setFullscreen,
    mobileLeftRailOpen,
    setMobileLeftRailOpen,
    closeMenus,
  };
}
