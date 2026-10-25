/** Global toast host: the only component that subscribes to notification state. */
import { GraduationCap } from "lucide-react";
import { useToastStore } from "@/lib/toast";

export function ToastHost() {
  const message = useToastStore(state => state.message);
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <GraduationCap size={17} /> {message}
    </div>
  );
}
