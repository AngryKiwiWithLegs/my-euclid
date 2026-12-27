/** App shell: the main window, or the Settings window when the desktop app opens it. */
import NotFound from "@/pages/NotFound";
import { Route, Router as WouterRouter, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import ErrorBoundary from "./components/ErrorBoundary";
import { ToastHost } from "./components/ToastHost";
import { SettingsWindow } from "./components/SettingsWindow";
import { useLanguage } from "./lib/i18n";
import Home from "./pages/Home";

function AppRoutes() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  useLanguage();
  const isDesktop = typeof window !== "undefined" && Boolean(window.myEuclid);
  const isSettings =
    new URLSearchParams(window.location.search).get("window") === "settings";
  const routes = isSettings ? (
    <SettingsWindow />
  ) : isDesktop ? (
    <WouterRouter hook={useHashLocation}>
      <AppRoutes />
    </WouterRouter>
  ) : (
    <AppRoutes />
  );
  return (
    <ErrorBoundary>
      {routes}
      <ToastHost />
    </ErrorBoundary>
  );
}
