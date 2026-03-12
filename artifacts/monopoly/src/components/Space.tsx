import { BOARD_SPACES, COLOR_HEX, type BoardSpace } from "@/lib/monopoly-data";
import { useSocket } from "@/context/SocketContext";
import { PlayerToken } from "./PlayerToken";
import { cn } from "@/lib/utils";

// Helper to determine CSS Grid position on a 13x13 grid
function getGridPosition(index: number) {
  if (index === 0) return { gridColumn: "12 / 14", gridRow: "12 / 14" }; // Bottom Right
  if (index >= 1 && index <= 9) return { gridColumn: `${12 - index} / ${13 - index}`, gridRow: "12 / 14" }; // Bottom Edge
  if (index === 10) return { gridColumn: "1 / 3", gridRow: "12 / 14" }; // Bottom Left
  if (index >= 11 && index <= 19) return { gridColumn: "1 / 3", gridRow: `${12 - (index - 10)} / ${13 - (index - 10)}` }; // Left Edge
  if (index === 20) return { gridColumn: "1 / 3", gridRow: "1 / 3" }; // Top Left
  if (index >= 21 && index <= 29) return { gridColumn: `${3 + (index - 21)} / ${4 + (index - 21)}`, gridRow: "1 / 3" }; // Top Edge
  if (index === 30) return { gridColumn: "12 / 14", gridRow: "1 / 3" }; // Top Right
  if (index >= 31 && index <= 39) return { gridColumn: "12 / 14", gridRow: `${3 + (index - 31)} / ${4 + (index - 31)}` }; // Right Edge
  return {};
}

// Orientation classes for the text inside
function getOrientation(index: number) {
  if (index === 0 || index === 10 || index === 20 || index === 30) return "rotate-0 p-2 text-center"; // corners
  if (index > 0 && index < 10) return "flex-col rotate-0"; // bottom
  if (index > 10 && index < 20) return "flex-row-reverse rotate-90 origin-center"; // left
  if (index > 20 && index < 30) return "flex-col-reverse rotate-180"; // top
  if (index > 30 && index < 40) return "flex-row -rotate-90 origin-center"; // right
  return "";
}

export function Space({ spaceId }: { spaceId: number }) {
  const { gameState } = useSocket();
  const space = BOARD_SPACES[spaceId];
  const ownership = gameState?.ownership[spaceId];
  
  const playersOnSpace = gameState?.players.filter(p => p.position === spaceId && !p.bankrupt) || [];

  const gridStyle = getGridPosition(spaceId);
  const orientation = getOrientation(spaceId);
  
  const isCorner = spaceId % 10 === 0;
  const hasColorStrip = space.type === "property" && space.color;
  
  // Need to adjust dimensions for rotated edge spaces so they fit perfectly in the grid square while rotated
  const innerClasses = cn(
    "w-full h-full flex items-center justify-between text-[10px] sm:text-xs font-semibold uppercase relative",
    orientation
  );

  return (
    <div 
      className={cn(
        "bg-[var(--color-space-bg)] border border-black/20 flex relative overflow-hidden group",
        isCorner ? "items-center justify-center text-center" : "items-center justify-center"
      )}
      style={gridStyle}
    >
      <div className={innerClasses} style={!isCorner ? { width: '100%', height: '100%' } : {}}>
        
        {/* Color Strip for Properties */}
        {hasColorStrip && (
          <div 
            className="w-full shrink-0 border-b-2 border-black/20"
            style={{ 
              backgroundColor: COLOR_HEX[space.color!],
              height: '25%'
            }}
          />
        )}

        {/* Content Area */}
        <div className="flex-1 flex flex-col items-center justify-center p-1 w-full text-center leading-tight">
          {isCorner ? (
            <span className="text-sm md:text-xl font-bold">{space.name}</span>
          ) : (
            <>
              <span className="line-clamp-2">{space.name}</span>
              {space.price && <span className="mt-1 font-bold text-black/60">${space.price}</span>}
            </>
          )}
        </div>

      </div>

      {/* Houses / Hotel Indicator */}
      {ownership && (ownership.houses > 0 || ownership.hotel) && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
          <span className="text-2xl font-bold text-red-600 drop-shadow-md">
            {ownership.hotel ? "🏨" : Array(ownership.houses).fill("🏠").join("")}
          </span>
        </div>
      )}

      {/* Owner Color Indicator Line */}
      {ownership && (
        <div 
          className="absolute inset-0 border-4 pointer-events-none z-0 opacity-50"
          style={{ borderColor: gameState.players.find(p => p.id === ownership.ownerId)?.color || 'transparent' }}
        />
      )}

      {/* Player Tokens Container */}
      {playersOnSpace.length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="relative w-0 h-0">
            {playersOnSpace.map((p, i) => (
              <PlayerToken key={p.id} player={p} index={i} totalOnSpace={playersOnSpace.length} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
