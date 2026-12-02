"use client";
import { useEffect } from "react";
import { logEvent } from "./log-event";

type Props = {
  location: string;
  way: string;
  disaster: string;
  remote: boolean;
  queryLength: number;
  count: number;
  refParam?: string;
};

/** Logs a "search" event when the home page renders results. Raw query text is never sent. */
export default function SearchLogger({ location, way, disaster, remote, queryLength, count, refParam }: Props) {
  useEffect(() => {
    logEvent({ event: "search", location, way, disaster, remote, query_length: queryLength, count, ref: refParam ?? "" });
  }, [location, way, disaster, remote, queryLength, count, refParam]);
  return null;
}
