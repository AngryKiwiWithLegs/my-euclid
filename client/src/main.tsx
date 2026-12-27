import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// The Mac window draws the sidebar material itself, so the page leaves that area transparent
if (window.myEuclid?.app.hasVibrancy)
  document.documentElement.classList.add("has-vibrancy");

createRoot(document.getElementById("root")!).render(<App />);
