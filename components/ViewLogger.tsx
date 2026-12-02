"use client";
import { useEffect } from "react";

export default function ViewLogger({ id, refParam }: { id: string; refParam?: string }) {
  useEffect(() => {
    fetch("/api/log", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event: "view", id, ref: refParam ?? "" }),
      keepalive: true,
    }).catch(() => {});
  }, [id, refParam]);
  return null;
}
