"use client";
import { useEffect } from "react";
import { logEvent } from "./log-event";

export default function ViewLogger({ id, refParam }: { id: string; refParam?: string }) {
  useEffect(() => {
    logEvent({ event: "view", id, ref: refParam ?? "" });
  }, [id, refParam]);
  return null;
}
