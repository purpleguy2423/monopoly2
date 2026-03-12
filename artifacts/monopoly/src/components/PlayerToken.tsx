import { motion } from "framer-motion";
import { Player } from "@/context/SocketContext";

interface PlayerTokenProps {
  player: Player;
  index: number;
  totalOnSpace: number;
}

export function PlayerToken({ player, index, totalOnSpace }: PlayerTokenProps) {
  // Compute some offset so tokens don't stack perfectly on top of each other
  const angle = (index / totalOnSpace) * Math.PI * 2;
  const radius = totalOnSpace > 1 ? 12 : 0;
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;

  return (
    <motion.div
      layoutId={`player-token-${player.id}`}
      initial={false}
      animate={{ x, y }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="absolute w-5 h-5 rounded-full shadow-md border-2 border-white z-10"
      style={{ backgroundColor: player.color }}
      title={player.name}
    />
  );
}
