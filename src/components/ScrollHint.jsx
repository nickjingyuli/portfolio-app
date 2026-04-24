import { useEffect, useState } from "react";

export default function ScrollHint() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY < 80);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!visible) return null;
  return (
    <div className="scroll-hint">
      <span className="tick" />
      Scroll to ride
      <span className="tick" />
    </div>
  );
}
