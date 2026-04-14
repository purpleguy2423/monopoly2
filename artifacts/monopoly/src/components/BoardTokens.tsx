import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useSocket, type Player } from "@/context/SocketContext";

// Map each board space to its center as a percentage of the board
function getSpaceCenter(spaceId: number): { x: number; y: number } {
  let colStart: number, colSpan: number, rowStart: number, rowSpan: number;

  if (spaceId === 0)                        { colStart=12; colSpan=2; rowStart=12; rowSpan=2; }
  else if (spaceId >= 1  && spaceId <= 9)   { colStart=12-spaceId; colSpan=1; rowStart=12; rowSpan=2; }
  else if (spaceId === 10)                  { colStart=1;  colSpan=2; rowStart=12; rowSpan=2; }
  else if (spaceId >= 11 && spaceId <= 19)  { colStart=1;  colSpan=2; rowStart=12-(spaceId-10); rowSpan=1; }
  else if (spaceId === 20)                  { colStart=1;  colSpan=2; rowStart=1;  rowSpan=2; }
  else if (spaceId >= 21 && spaceId <= 29)  { colStart=3+(spaceId-21); colSpan=1; rowStart=1; rowSpan=2; }
  else if (spaceId === 30)                  { colStart=12; colSpan=2; rowStart=1;  rowSpan=2; }
  else                                       { colStart=12; colSpan=2; rowStart=3+(spaceId-31); rowSpan=1; }

  return {
    x: (colStart - 1 + colSpan / 2) / 13 * 100,
    y: (rowStart - 1 + rowSpan / 2) / 13 * 100,
  };
}

// Returns the path of spaces to step through (max 12 for a dice roll, else jump directly)
function stepsForMove(from: number, to: number): number[] {
  if (from === to) return [];
  const path: number[] = [];
  let cur = from;
  while (cur !== to && path.length <= 12) {
    cur = (cur + 1) % 40;
    path.push(cur);
  }
  // If we looped too far it's a jump (e.g. Go to Jail), skip stepping
  return path[path.length - 1] === to ? path : [to];
}

interface TokenProps {
  player: Player;
  offsetAngle: number;
  offsetRadius: number;
}

function SingleToken({ player, offsetAngle, offsetRadius }: TokenProps) {
  const displayPosRef = useRef(player.position);
  const [displayPos, setDisplayPos] = useState(player.position);

  useEffect(() => {
    if (player.position === displayPosRef.current) return;

    const steps = stepsForMove(displayPosRef.current, player.position);
    let i = 0;
    let timeout: ReturnType<typeof setTimeout>;

    function tick() {
      displayPosRef.current = steps[i];
      setDisplayPos(steps[i]);
      i++;
      if (i < steps.length) {
        timeout = setTimeout(tick, 130);
      }
    }

    timeout = setTimeout(tick, 0);
    return () => clearTimeout(timeout);
  }, [player.position]);

  const center = getSpaceCenter(displayPos);
  const ox = Math.cos(offsetAngle) * offsetRadius;
  const oy = Math.sin(offsetAngle) * offsetRadius;

  return (
    <motion.div
      animate={{
        left: `${center.x + ox}%`,
        top: `${center.y + oy}%`,
      }}
      transition={{ duration: 0.13, ease: "easeOut" }}
      className="absolute w-5 h-5 rounded-full shadow-md border-2 border-white z-20"
      style={{
        transform: "translate(-50%, -50%)",
        backgroundColor: player.color,
        willChange: "left, top",
      }}
      title={player.name}
    />
  );
}

export function BoardTokens() {
  const { gameState } = useSocket();
  if (!gameState) return null;

  const activePlayers = gameState.players.filter(p => !p.bankrupt);

  return (
    <div className="absolute inset-0 pointer-events-none z-20">
      {activePlayers.map((player, idx) => {
        // Give each player a fixed radial offset so tokens on the same space fan out
        const totalPlayers = activePlayers.length;
        const offsetAngle = totalPlayers > 1 ? (idx / totalPlayers) * Math.PI * 2 : 0;
        const offsetRadius = totalPlayers > 1 ? 3.8 : 0;

        return (
          <SingleToken
            key={player.id}
            player={player}
            offsetAngle={offsetAngle}
            offsetRadius={offsetRadius}
          />
        );
      })}
    </div>
  );
}
