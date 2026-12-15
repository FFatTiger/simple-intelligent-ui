import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./demo.css";
import "./motion.css";
import { CardThemeProvider } from "../src/react/index.js";
import { initialMotion, MotionPanel } from "./MotionPanel.js";
import { Playground } from "./Playground.js";
import { Logo, Preferences, useLang, useTheme } from "./Preferences.js";

function MotionPage() {
  const [lang, setLang] = useLang();
  const [theme, toggleTheme] = useTheme();
  const [motion, setMotion] = useState(initialMotion);
  const cardTheme = useMemo(() => ({ motion }), [motion]);
  const home = `./?lang=${lang}&theme=${theme}`;
  const back = lang === "zh" ? "返回演示页" : "Back to demo";
  useEffect(() => {
    document.title = `simple-intelligent-ui · ${lang === "zh" ? "动效调试" : "Motion playground"}`;
  }, [lang]);
  return <div className="d-page d-lab">
    <header className="d-bar">
      <nav className="d-wrap d-nav">
        <a className="d-brand" href={home} aria-label={back}><Logo />simple-intelligent-ui</a>
        <div className="d-settings">
          <Preferences lang={lang} setLang={setLang} dark={theme === "dark"} toggleTheme={toggleTheme} />
          <a className="d-back" href={home}>{back} ↗</a>
        </div>
      </nav>
    </header>
    <main className="d-wrap">
      <CardThemeProvider value={cardTheme}>
        <Playground lang={lang} editor={{ options: motion, change: setMotion, Controls: MotionPanel }} />
      </CardThemeProvider>
    </main>
  </div>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><MotionPage /></StrictMode>);
