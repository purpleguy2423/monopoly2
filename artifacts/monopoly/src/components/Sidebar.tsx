import { useState, useEffect, useRef } from "react";
import { useSocket } from "@/context/SocketContext";
import { BOARD_SPACES, COLOR_HEX } from "@/lib/monopoly-data";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Home, Building, Lock, ArrowLeftRight, Loader2 } from "lucide-react";
import { TradeModal } from "./TradeModal";

export function Sidebar() {
  const { gameState, myPlayer, rollDice, buyProperty, declineBuy, buildHouse, useJailCard, acceptTrade, rejectTrade } = useSocket();
  const [tradeOpen, setTradeOpen] = useState(false);
  const [isActing, setIsActing] = useState(false);
  const prevStateKeyRef = useRef<string | null>(null);

  // Unlock after any meaningful game state change: turn advance, new dice, or pending action appearing
  useEffect(() => {
    if (!gameState) return;
    const key = `${gameState.currentPlayerIndex}|${gameState.lastDice?.join(",")}|${gameState.pendingAction?.type ?? ""}`;
    if (prevStateKeyRef.current !== null && prevStateKeyRef.current !== key) {
      setIsActing(false);
    }
    prevStateKeyRef.current = key;
  }, [gameState]);

  const act = (fn: () => void) => {
    setIsActing(true);
    fn();
  };

  if (!gameState) return null;

  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const isMyTurn = myPlayer?.id === currentPlayer?.id;

  const pendingTrade = gameState.pendingTrade;
  const isIncomingTrade = pendingTrade?.toPlayerId === myPlayer?.id;
  const isOutgoingTrade = pendingTrade?.fromPlayerId === myPlayer?.id;

  const fromTrader = pendingTrade ? gameState.players.find(p => p.id === pendingTrade.fromPlayerId) : null;
  const toTrader = pendingTrade ? gameState.players.find(p => p.id === pendingTrade.toPlayerId) : null;

  const canTrade = gameState.phase === "playing" && myPlayer && !myPlayer.bankrupt && !pendingTrade && !gameState.pendingAction;

  return (
    <div className="w-full lg:w-80 flex flex-col gap-4 h-[90vh]">

      {/* Action Panel */}
      <div className="glass-panel rounded-2xl p-5 flex flex-col gap-4">
        <h2 className="font-display text-2xl font-bold text-center text-emerald-950">Action Panel</h2>

        {/* Incoming trade offer */}
        {isIncomingTrade && fromTrader && (
          <div className="bg-amber-50 border-2 border-amber-400 p-4 rounded-xl flex flex-col gap-3 animate-pulse-slow">
            <p className="font-bold text-amber-800 text-sm text-center">
              Trade offer from <span className="text-amber-900">{fromTrader.name}</span>!
            </p>
            <div className="text-xs text-slate-700 space-y-1 bg-white/60 rounded-lg p-2">
              <div>
                <span className="font-semibold text-emerald-700">They offer: </span>
                {pendingTrade!.offerMoney > 0 && <span>${pendingTrade!.offerMoney} </span>}
                {pendingTrade!.offerProperties.map(id => (
                  <span key={id} className="inline-flex items-center gap-0.5 mr-1">
                    {BOARD_SPACES[id].color && (
                      <span className="inline-block w-2 h-2 rounded-sm" style={{ backgroundColor: COLOR_HEX[BOARD_SPACES[id].color!] }} />
                    )}
                    {BOARD_SPACES[id].name}
                  </span>
                ))}
                {pendingTrade!.offerMoney === 0 && pendingTrade!.offerProperties.length === 0 && <span className="text-slate-400">Nothing</span>}
              </div>
              <div>
                <span className="font-semibold text-rose-700">They want: </span>
                {pendingTrade!.requestMoney > 0 && <span>${pendingTrade!.requestMoney} </span>}
                {pendingTrade!.requestProperties.map(id => (
                  <span key={id} className="inline-flex items-center gap-0.5 mr-1">
                    {BOARD_SPACES[id].color && (
                      <span className="inline-block w-2 h-2 rounded-sm" style={{ backgroundColor: COLOR_HEX[BOARD_SPACES[id].color!] }} />
                    )}
                    {BOARD_SPACES[id].name}
                  </span>
                ))}
                {pendingTrade!.requestMoney === 0 && pendingTrade!.requestProperties.length === 0 && <span className="text-slate-400">Nothing</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold" onClick={acceptTrade}>Accept</Button>
              <Button className="flex-1" variant="outline" onClick={rejectTrade}>Reject</Button>
            </div>
          </div>
        )}

        {/* Outgoing trade waiting */}
        {isOutgoingTrade && toTrader && (
          <div className="bg-indigo-50 border border-indigo-300 p-4 rounded-xl flex flex-col gap-2">
            <p className="font-semibold text-indigo-700 text-sm text-center animate-pulse">
              Waiting for {toTrader.name} to respond...
            </p>
            <Button variant="outline" size="sm" className="w-full text-xs" onClick={rejectTrade}>
              Cancel Trade
            </Button>
          </div>
        )}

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
                  <Button className="flex-1" variant="default" disabled={isActing} onClick={() => act(buyProperty)}>
                    {isActing ? <Loader2 className="w-4 h-4 animate-spin" /> : "Buy"}
                  </Button>
                  <Button className="flex-1" variant="outline" disabled={isActing} onClick={() => act(declineBuy)}>Pass</Button>
                </div>
              </div>
            ) : (
              <Button
                size="lg"
                disabled={isActing}
                className="w-full font-bold text-lg h-14 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-xl shadow-emerald-500/20 disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={() => act(rollDice)}
              >
                {isActing
                  ? <><Loader2 className="w-5 h-5 animate-spin mr-2" /> Rolling...</>
                  : "Roll Dice"
                }
              </Button>
            )}

            {myPlayer?.inJail && myPlayer.getOutOfJailCards > 0 && (
              <Button variant="secondary" onClick={useJailCard} className="w-full flex items-center gap-2">
                <Lock className="w-4 h-4" /> Use Jail Card ({myPlayer.getOutOfJailCards})
              </Button>
            )}
          </div>
        )}

        {/* Trade button — available any time during play */}
        {canTrade && (
          <Button
            variant="outline"
            className="w-full flex items-center gap-2 border-indigo-300 text-indigo-700 hover:bg-indigo-50 font-semibold"
            onClick={() => setTradeOpen(true)}
          >
            <ArrowLeftRight className="w-4 h-4" />
            Propose Trade
          </Button>
        )}
      </div>

      {/* Players List */}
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

      <TradeModal open={tradeOpen} onClose={() => setTradeOpen(false)} />
    </div>
  );
}
