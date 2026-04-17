import { BOARD_SPACES, COLOR_HEX, type BoardSpace } from "@/lib/monopoly-data";
import { useSocket } from "@/context/SocketContext";
import { cn } from "@/lib/utils";

function getGridPosition(index: number) {
  if (index === 0) return { gridColumn: "12 / 14", gridRow: "12 / 14" };
  if (index >= 1  && index <= 9)  return { gridColumn: `${12 - index} / ${13 - index}`, gridRow: "12 / 14" };
  if (index === 10) return { gridColumn: "1 / 3", gridRow: "12 / 14" };
  if (index >= 11 && index <= 19) return { gridColumn: "1 / 3", gridRow: `${12 - (index - 10)} / ${13 - (index - 10)}` };
  if (index === 20) return { gridColumn: "1 / 3", gridRow: "1 / 3" };
  if (index >= 21 && index <= 29) return { gridColumn: `${3 + (index - 21)} / ${4 + (index - 21)}`, gridRow: "1 / 3" };
  if (index === 30) return { gridColumn: "12 / 14", gridRow: "1 / 3" };
  if (index >= 31 && index <= 39) return { gridColumn: "12 / 14", gridRow: `${3 + (index - 31)} / ${4 + (index - 31)}` };
  return {};
}

// For left/right edge cells the parent is landscape (2u × 1u).
// We give the inner div swapped dimensions (1u × 2u = 50%w × 200%h) so that
// after a 90° rotation the visual fills exactly 2u × 1u — no overflow, no clip.
// flex-col-reverse puts the color strip at the pre-rotation BOTTOM, which
// rotates onto the INTERIOR (board-center) side.
function getOrientation(index: number) {
  if (index === 0 || index === 10 || index === 20 || index === 30)
    return "rotate-0 p-2 text-center";                          // corners
  if (index > 0  && index < 10)  return "flex-col rotate-0";   // bottom edge
  if (index > 10 && index < 20)  return "flex-col-reverse rotate-90  origin-center"; // left edge
  if (index > 20 && index < 30)  return "flex-col-reverse rotate-180";              // top edge
  if (index > 30 && index < 40)  return "flex-col-reverse -rotate-90 origin-center"; // right edge
  return "";
}

export function Space({ spaceId }: { spaceId: number }) {
  const { gameState } = useSocket();
  const space = BOARD_SPACES[spaceId];
  const ownership = gameState?.ownership[spaceId];

  const gridStyle = getGridPosition(spaceId);
  const orientation = getOrientation(spaceId);

  const isCorner      = spaceId % 10 === 0;
  const isRotatedEdge = (spaceId >= 11 && spaceId <= 19) || (spaceId >= 31 && spaceId <= 39);
  const hasColorStrip = space.type === "property" && space.color;

  // Base classes for the inner layout div
  const innerClasses = cn(
    "flex items-center justify-between text-[10px] sm:text-xs font-semibold uppercase relative",
    orientation
  );

  // For rotated edges: 50% × 200% so the element fits exactly after 90° rotation.
  // For normal edges / corners: fill parent.
  const innerStyle: React.CSSProperties = isRotatedEdge
    ? { width: "50%", height: "200%" }
    : isCorner
    ? {}
    : { width: "100%", height: "100%" };

  return (
    <div
      className={cn(
        "bg-[var(--color-space-bg)] border border-black/20 flex relative",
        // clip-path clips in post-transform (visual) space — correct for rotated children.
        // overflow-hidden clips in pre-transform layout space — wrong for rotate-90.
        isRotatedEdge ? "[clip-path:inset(0)] items-center justify-center" : "overflow-hidden",
        isCorner && "items-center justify-center text-center"
      )}
      style={gridStyle}
    >
      <div className={innerClasses} style={innerStyle}>

        {/* Color Strip for Properties */}
        {hasColorStrip && (
          <div
            className="w-full shrink-0 border-b-2 border-black/20"
            style={{ backgroundColor: COLOR_HEX[space.color!], height: "25%" }}
          />
        )}

        {/* Content Area */}
        <div className="flex-1 flex flex-col items-center justify-center p-1 w-full text-center leading-tight">
          {isCorner ? (
            <span className="text-sm md:text-xl font-bold">{space.name}</span>
          ) : (
            <>
              <span className="line-clamp-3">{space.name}</span>
              {space.price && (
                <span className="mt-1 font-bold text-black/60">${space.price}</span>
              )}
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
          style={{
            borderColor:
              gameState.players.find((p) => p.id === ownership.ownerId)?.color ||
              "transparent",
          }}
        />
      )}
    </div>
  );
}
