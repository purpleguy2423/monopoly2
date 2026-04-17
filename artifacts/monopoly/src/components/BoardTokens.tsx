import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useSocket, type Player, type DrawnCard } from "@/context/SocketContext";

const CHANCE_SPACES = new Set([7, 22, 36]);
const COMMUNITY_CHEST_SPACES = new Set([2, 17, 33]);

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

function stepsForMove(from: number, to: number): number[] {
  if (from === to) return [];
  const path: number[] = [];
  let cur = from;
  while (cur !== to && path.length <= 12) {
    cur = (cur + 1) % 40;
    path.push(cur);
  }
  return path[path.length - 1] === to ? path : [to];
}

// Find the first chance or community chest space going forward from `from`
function findCardSpace(from: number, isChance: boolean): number | null {
  const spaces = isChance ? CHANCE_SPACES : COMMUNITY_CHEST_SPACES;
  let cur = from;
  for (let i = 0; i < 40; i++) {
    cur = (cur + 1) % 40;
    if (spaces.has(cur)) return cur;
  }
  return null;
}

interface TokenProps {
  player: Player;
  offsetAngle: number;
  offsetRadius: number;
  drawnCard: DrawnCard | null;
}

function SingleToken({ player, offsetAngle, offsetRadius, drawnCard }: TokenProps) {
  const displayPosRef = useRef(player.position);
  const [displayPos, setDisplayPos] = useState(player.position);
  const lastUsedCardKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (player.position === displayPosRef.current) return;

    const prevPos = displayPosRef.current;
    const newPos = player.position;

    // Check if a card was NEWLY drawn for this specific player
    const cardKey = drawnCard ? `${drawnCard.playerName}|${drawnCard.cardText}` : null;
    const isNewCardForMe =
      cardKey !== null &&
      cardKey !== lastUsedCardKeyRef.current &&
      drawnCard?.playerName === player.name;

    let animSteps: number[];
    let pauseAtCard = false;

    if (isNewCardForMe && drawnCard) {
      lastUsedCardKeyRef.current = cardKey;

      // Find the card space between prevPos and final position
      const cardSpace = findCardSpace(prevPos, drawnCard.isChance);

      if (cardSpace !== null && cardSpace !== newPos) {
        // Phase 1: step to the card space
        animSteps = stepsForMove(prevPos, cardSpace);
        pauseAtCard = true;
      } else {
        animSteps = stepsForMove(prevPos, newPos);
      }
    } else {
      animSteps = stepsForMove(prevPos, newPos);
    }

    let i = 0;
    let hasPaused = false;
    let timeout: ReturnType<typeof setTimeout>;

    function tick() {
      if (i < animSteps.length) {
        displayPosRef.current = animSteps[i];
        setDisplayPos(animSteps[i]);
        i++;
        timeout = setTimeout(tick, 130);
      } else if (pauseAtCard && !hasPaused) {
        // Arrived at card space — pause so the card popup can be seen, then jump
        hasPaused = true;
        timeout = setTimeout(() => {
          displayPosRef.current = newPos;
          setDisplayPos(newPos);
        }, 1200);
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
  const drawnCard = gameState.lastDrawnCard ?? null;

  return (
    <div className="absolute inset-0 pointer-events-none z-20">
      {activePlayers.map((player, idx) => {
        const totalPlayers = activePlayers.length;
        const offsetAngle = totalPlayers > 1 ? (idx / totalPlayers) * Math.PI * 2 : 0;
        const offsetRadius = totalPlayers > 1 ? 1.8 : 0;

        return (
          <SingleToken
            key={player.id}
            player={player}
            offsetAngle={offsetAngle}
            offsetRadius={offsetRadius}
            drawnCard={drawnCard}
          />
        );
      })}
    </div>
  );
}
