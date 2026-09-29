/** 404 page: the same paper style as the archive workbench, with English copy. */
import { Archive, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="error-screen">
      <div className="error-card">
        <Archive size={34} />
        <h1>404</h1>
        <h2>Page not found</h2>
        <p>The page you're looking for may have been moved or deleted.</p>
        <button className="primary-button" onClick={() => setLocation("/")}>
          <ArrowLeft size={15} /> Back to the workbench
        </button>
      </div>
    </div>
  );
}
