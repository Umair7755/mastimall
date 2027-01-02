"use client";

import { useEffect, useRef, useState } from "react";
import { readyGoogle, signInWithCredential } from "@/lib/googleSignIn";
import { trackPixel } from "@/lib/metaPixel";

/** "Continue with Google" button for the sign-in page. Hidden when Google sign-in is not set up. */
export function GoogleButton({ onSignedIn }) {
  const box = useRef(null);
  const [available, setAvailable] = useState(true);
  const [problem, setProblem] = useState("");
  const done = useRef(onSignedIn);
  useEffect(() => {
    done.current = onSignedIn;
  }, [onSignedIn]);

  useEffect(() => {
    let alive = true;
    readyGoogle(async (credential) => {
      if (!credential) return;
      setProblem("");
      try {
        const result = await signInWithCredential(credential);
        if (result?.created) {
          trackPixel("CompleteRegistration");
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
        done.current?.();
      } catch (error) {
        setProblem(error.message);
      }
    }).then((api) => {
      if (!alive) return;
      if (!api || !box.current) {
        setAvailable(false);
        return;
      }
      api.renderButton(box.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "center",
        width: Math.min(400, box.current.offsetWidth || 320),
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!available) return null;
  return (
    <div className="grid gap-2">
      <div ref={box} className="flex min-h-11 w-full justify-center" />
      {problem ? <p className="text-center text-sm text-red-600">{problem}</p> : null}
      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
