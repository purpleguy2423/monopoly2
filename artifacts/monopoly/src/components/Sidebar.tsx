import { useSocket } from "@/context/SocketContext";
import { BOARD_SPACES, COLOR_HEX } from "@/lib/monopoly-data";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Home, Building, Lock } from "lucide-react";

export function Sidebar() {
  const { gameState, myPlayer, rollDice, buyProperty, declineBuy, buildHouse, useJailCard } = useSocket();

  if (!gameState) return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isMyTurn = myPlayer?.id === currentPlayer?.id;

  return (
    <div className="w-full lg:w-80 flex flex-col gap-4 h-[90vh]">
      
      {/* Action Panel (Top) */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col gap-4">
        <h2 className="font-display text-2xl font-bold text-center text-emerald-950">Action Panel</h2>
        
        {gameState.phase === "ended" ? (
          <div className="text-center p-4 bg-accent/20 text-accent-foreground font-bold rounded-xl border border-accent">
            🎉 {gameState.players.find(p => p.id === gameState.winner)?.name} won the game! 🎉
          </div>
        ) : !isMyTurn ? (
          <div className="text-center p-4 bg-slate-100 rounded-xl border border-slate-200 text-slate-500 font-semibold animate-pulse">
            Waiting for {currentPlayer?.name} to play...
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {gameState.pendingAction?.type === "buy_property" ? (
              <div className="bg-primary/10 border border-primary/30 p-4 rounded-xl flex flex-col gap-3">
                <p className="font-bold text-sm text-center">
                  Do you want to buy <br/>
                  <span className="text-primary text-lg">
                    {BOARD_SPACES[gameState.pendingAction.spaceId!].name}
                  </span><br/>
                  for ${gameState.pendingAction.amount}?
                </p>
                <div className="flex gap-2">
                  <Button className="flex-1" variant="default" onClick={buyProperty}>Buy</Button>
                  <Button className="flex-1" variant="outline" onClick={declineBuy}>Pass</Button>
                </div>
              </div>
            ) : (
              <Button size="lg" className="w-full font-bold text-lg h-14 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-xl shadow-emerald-500/20" onClick={rollDice}>
                Roll Dice
              </Button>
            )}

            {myPlayer?.inJail && myPlayer.getOutOfJailCards > 0 && (
              <Button variant="secondary" onClick={useJailCard} className="w-full flex items-center gap-2">
                <Lock className="w-4 h-4" /> Use Jail Card ({myPlayer.getOutOfJailCards})
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Players List (Scrollable) */}
      <ScrollArea className="flex-1 glass-panel rounded-2xl p-4">
        <h3 className="font-display font-semibold text-lg text-slate-700 mb-3 px-2">Players in Room</h3>
        
        <div className="flex flex-col gap-3">
          {gameState.players.map((player, idx) => {
            const isCurrent = idx === gameState.currentPlayerIndex;
            return (
              <div 
                key={player.id} 
                className={cn(
                  "p-3 rounded-xl border transition-all duration-300",
                  isCurrent ? "bg-white shadow-md border-emerald-400 scale-100" : "bg-slate-50/50 border-transparent opacity-75 scale-[0.98]",
                  player.bankrupt && "opacity-40 grayscale"
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full shadow-sm" style={{ backgroundColor: player.color }} />
                    <span className="font-bold text-slate-800">{player.name} {player.id === myPlayer?.id && "(You)"}</span>
                  </div>
                  <Badge variant={player.bankrupt ? "destructive" : "secondary"} className="font-mono text-base font-bold bg-green-100 text-green-800 hover:bg-green-200 border-green-200">
                    ${player.money}
                  </Badge>
                </div>
                
                {player.inJail && (
                  <Badge variant="outline" className="mb-2 bg-slate-100 text-slate-600">In Jail (Turns: {player.jailTurns})</Badge>
                )}

                {/* Properties */}
                <div className="flex flex-wrap gap-1 mt-2">
                  {player.properties.length === 0 ? (
                    <span className="text-xs text-slate-400">No properties</span>
                  ) : (
                    player.properties.map(spaceId => {
                      const space = BOARD_SPACES[spaceId];
                      const owns = gameState.ownership[spaceId];
                      return (
                        <button
                          key={spaceId}
                          onClick={() => { if(myPlayer?.id === player.id && isMyTurn) buildHouse(spaceId) }}
                          className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded border border-black/10 text-white font-semibold flex items-center gap-1",
                            myPlayer?.id === player.id && isMyTurn && space.color ? "hover:scale-105 cursor-pointer shadow-sm" : "cursor-default"
                          )}
                          style={{ backgroundColor: space.color ? COLOR_HEX[space.color] : '#475569' }}
                          title={myPlayer?.id === player.id ? "Click to build house" : space.name}
                        >
                          {space.name.substring(0, 4)}...
                          {owns?.houses > 0 && <span className="flex items-center"><Home className="w-2 h-2 ml-0.5"/>{owns.houses}</span>}
                          {owns?.hotel && <Building className="w-2 h-2 ml-0.5"/>}
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
