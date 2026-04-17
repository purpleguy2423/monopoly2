import { Space } from "./Space";
import { useSocket } from "@/context/SocketContext";
import { DiceBox } from "./DiceBox";
import { BoardTokens } from "./BoardTokens";
import { CardDrawnModal } from "./CardDrawnModal";
import { Sparkles } from "lucide-react";

export function Board() {
  const { gameState } = useSocket();

  // Create an array of 40 indices for the board spaces
  const spaces = Array.from({ length: 40 }, (_, i) => i);

  return (
    <div className="relative w-full aspect-square max-w-3xl xl:max-w-4xl mx-auto rounded-xl overflow-hidden board-shadow bg-[var(--color-board-bg)] font-sans">
      <div className="absolute inset-0 grid grid-cols-[repeat(13,minmax(0,1fr))] grid-rows-[repeat(13,minmax(0,1fr))] p-2 sm:p-4 gap-[1px]">
        {/* Render all 40 spaces into the grid */}
        {spaces.map(id => (
          <Space key={id} spaceId={id} />
        ))}

        {/* Tokens rendered as a single overlay so they can animate smoothly */}
        <div className="absolute inset-2 sm:inset-4 pointer-events-none">
          <BoardTokens />
        </div>

        {/* Card drawn popup overlay */}
        <div className="absolute inset-0 pointer-events-none">
          <CardDrawnModal />
        </div>
        
        {/* Center Logo and Info Area */}
        <div className="col-start-3 col-span-9 row-start-3 row-span-9 flex flex-col items-center justify-center p-8 bg-transparent text-emerald-900 pointer-events-none">
          
          <div className="absolute top-12 left-12 w-32 h-20 bg-orange-400/20 border-4 border-dashed border-orange-500/40 rounded-xl transform -rotate-12 flex items-center justify-center font-display font-bold text-orange-600/50 text-xl">
            CHANCE
          </div>

          <div className="absolute bottom-12 right-12 w-32 h-20 bg-blue-400/20 border-4 border-dashed border-blue-500/40 rounded-xl transform -rotate-12 flex items-center justify-center font-display font-bold text-blue-600/50 text-xl text-center px-2">
            COMMUNITY CHEST
          </div>

          <div className="bg-white/80 backdrop-blur-sm px-10 py-6 rounded-3xl shadow-xl border-4 border-emerald-800/20 transform -rotate-2">
            <h1 className="font-display font-black text-5xl md:text-7xl text-red-500 drop-shadow-md tracking-tighter uppercase text-center">
              Monopoly
            </h1>
            <div className="bg-emerald-900 text-white font-bold tracking-[0.3em] uppercase py-1 px-4 mt-2 text-center rounded-sm text-sm">
              Multiplayer Web Edition
            </div>
          </div>

          {/* Real-time Dice & Status Layer */}
          <div className="mt-12 flex flex-col items-center gap-4 bg-white/60 p-4 rounded-2xl shadow-lg backdrop-blur-md border border-white">
            <DiceBox />
            
            {gameState?.lastMessage && (
              <div className="flex items-center gap-2 text-sm font-semibold bg-white/80 px-4 py-2 rounded-full text-emerald-900 max-w-sm text-center">
                <Sparkles className="w-4 h-4 text-accent shrink-0" />
                <span>{gameState.lastMessage}</span>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
