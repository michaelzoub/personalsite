"use client";
import { useEffect, useRef, useState } from "react";
import { mountStudio } from "./studio";

export default function Studio() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [notice, setNotice] = useState("Loading studio…");
  useEffect(() => mountStudio(canvas.current!, setNotice), []);
  return (
    <main
      style={{ position: "fixed", inset: 0, background: "#d9d6d0", zIndex: 20 }}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Record player. Space to play or pause, left and right to change tracks, up and down for volume."
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          touchAction: "none",
        }}
      />
      {notice && (
        <div
          role="status"
          style={{
            position: "absolute",
            bottom: 20,
            left: "50%",
            transform: "translateX(-50%)",
            fontSize: 13,
            background: "#ffffffec",
            padding: "6px 14px",
            borderRadius: 20,
          }}
        >
          {notice}
        </div>
      )}
    </main>
  );
}
