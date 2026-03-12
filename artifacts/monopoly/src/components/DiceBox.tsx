import { motion, AnimatePresence } from "framer-motion";
import { useSocket } from "@/context/SocketContext";
import { useState, useEffect } from "react";
import { Dices } from "lucide-react";

export function DiceBox() {
  const { gameState } = useSocket();
  const [rolling, setRolling] = useState(false);
  const [displayDice, setDisplayDice] = useState<[number, number]>([1, 1]);

  useEffect(() => {
    if (gameState?.lastDice) {
      setRolling(true);
      // Faux rolling animation effect
      let rolls = 0;
      const interval = setInterval(() => {
        setDisplayDice([Math.ceil(Math.random() * 6), Math.ceil(Math.random() * 6)]);
        rolls++;
        if (rolls > 10) {
          clearInterval(interval);
          setDisplayDice(gameState.lastDice!);
          setRolling(false);
        }
      }, 50);
      return () => clearInterval(interval);
    }
  }, [gameState?.lastDice]);

  if (!gameState?.lastDice && !rolling) {
    return (
      <div className="flex items-center text-emerald-800/50 gap-2 font-semibold">
        <Dices className="w-8 h-8" />
        <span>Waiting for rolls...</span>
      </div>
    );
  }

  const renderFace = (val: number) => {
    // A simple CSS dice face renderer using grid
    const dots = Array.from({ length: 9 });
    const activeDots: Record<number, number[]> = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8]
    };
    return (
      <div className="w-12 h-12 bg-white rounded-xl shadow-inner border border-gray-200 grid grid-cols-3 grid-rows-3 p-2 gap-1">
        {dots.map((_, i) => (
          <div key={i} className="flex items-center justify-center">
            {activeDots[val]?.includes(i) && (
              <div className="w-2.5 h-2.5 rounded-full bg-slate-800 shadow-sm" />
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="flex gap-4">
      <motion.div
        animate={rolling ? { rotate: [0, -45, 90, 180, 360], scale: [1, 1.2, 1] } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        {renderFace(displayDice[0])}
      </motion.div>
      <motion.div
        animate={rolling ? { rotate: [0, 45, -90, -180, -360], scale: [1, 1.2, 1] } : { rotate: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        {renderFace(displayDice[1])}
      </motion.div>
    </div>
  );
}
