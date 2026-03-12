import { useSocket } from "@/context/SocketContext";
import { Board } from "@/components/Board";
import { Sidebar } from "@/components/Sidebar";
import Confetti from "react-confetti";
import { useWindowSize } from "react-use"; // we'll inline a minimal version since we didn't add it to reqs

import { useState, useEffect } from "react";

// Minimal hook for window size
function useViewport() {
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const cb = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", cb);
    return () => window.removeEventListener("resize", cb);
  }, []);
  return size;
}

export function Game() {
  const { gameState } = useSocket();
  const { width, height } = useViewport();

  if (!gameState) return null;

  return (
    <div className="min-h-screen bg-[url('/images/hero-bg.png')] bg-cover bg-center bg-fixed w-full flex flex-col lg:flex-row items-center justify-center p-4 gap-6 overflow-hidden">
      {gameState.phase === "ended" && <Confetti width={width} height={height} recycle={false} numberOfPieces={500} />}
      
      <div className="absolute inset-0 bg-emerald-900/60 backdrop-blur-[2px]" />
      
      <div className="relative z-10 flex-1 w-full max-w-full flex items-center justify-center h-full max-h-screen py-4">
        <Board />
      </div>
      
      <div className="relative z-10 w-full lg:w-auto shrink-0 flex items-center">
        <Sidebar />
      </div>
    </div>
  );
}
