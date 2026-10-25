/** Euclid Archive: the app shell keeps the quiet hierarchy of a paper workbench. */
import NotFound from "@/pages/NotFound";
import { Route, Router as WouterRouter, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import ErrorBoundary from "./components/ErrorBoundary";
import { ToastHost } from "./components/ToastHost";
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
  const isDesktop = typeof window !== "undefined" && Boolean(window.myEuclid);
  const routes = isDesktop ? (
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
