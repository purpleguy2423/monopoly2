import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Heart } from "lucide-react";
import { useSocket } from "@/context/SocketContext";

export function CardDrawnModal() {
  const { gameState } = useSocket();
  const [visible, setVisible] = useState(false);
  const lastCardRef = useRef<string | null>(null);

  const card = gameState?.lastDrawnCard ?? null;

  useEffect(() => {
    if (!card) return;
    const key = `${card.playerName}|${card.cardText}`;
    if (key !== lastCardRef.current) {
      lastCardRef.current = key;
      setVisible(true);

      const timer = setTimeout(() => setVisible(false), 6000);
      return () => clearTimeout(timer);
    }
  }, [card]);

  const isChance = card?.isChance ?? false;

  return (
    <AnimatePresence>
      {visible && card && (
        <motion.div
          initial={{ opacity: 0, scale: 0.7, y: 40 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: -20 }}
          transition={{ type: "spring", stiffness: 340, damping: 28 }}
          className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none"
        >
          <div
            className="pointer-events-auto relative w-56 rounded-2xl shadow-2xl border-4 overflow-hidden"
            style={{
              borderColor: isChance ? "#f97316" : "#3b82f6",
              background: isChance
                ? "linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)"
                : "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
            }}
          >
            {/* Header band */}
            <div
              className="flex items-center justify-center gap-1.5 py-2 px-3"
              style={{ backgroundColor: isChance ? "#f97316" : "#3b82f6" }}
            >
              {isChance ? (
                <Zap className="w-4 h-4 text-white" fill="white" />
              ) : (
                <Heart className="w-4 h-4 text-white" fill="white" />
              )}
              <span className="text-white font-black text-sm tracking-widest uppercase">
                {isChance ? "Chance" : "Community Chest"}
              </span>
            </div>

            {/* Card body */}
            <div className="px-4 py-4 flex flex-col items-center gap-3">
              {/* Player indicator */}
              <div className="flex items-center gap-1.5">
                <div
                  className="w-3 h-3 rounded-full border-2 border-white shadow"
                  style={{ backgroundColor: card.playerColor }}
                />
                <span className="text-xs font-semibold text-slate-500">
                  {card.playerName}
                </span>
              </div>

              {/* Card text */}
              <p
                className="text-center font-bold text-sm leading-snug"
                style={{ color: isChance ? "#9a3412" : "#1e40af" }}
              >
                {card.cardText}
              </p>
            </div>

            {/* Dismiss button */}
            <button
              onClick={() => setVisible(false)}
              className="absolute top-1.5 right-1.5 rounded-full p-1 transition-colors hover:bg-black/10"
              style={{ color: "white" }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
