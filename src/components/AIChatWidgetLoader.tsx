"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const AIChatWidget = dynamic(() => import("@/components/AIChatWidget"), { ssr: false });

export function AIChatWidgetLoader({ compact = false }: { compact?: boolean }) {
  // Keep requests made while the chat bundle is still loading.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("funchinese:open-chat", show);
    return () => window.removeEventListener("funchinese:open-chat", show);
  }, []);
  return <AIChatWidget compact={compact} open={open} setOpen={setOpen} />;
}
