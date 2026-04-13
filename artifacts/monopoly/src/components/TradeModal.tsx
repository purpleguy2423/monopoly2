import { useState } from "react";
import { useSocket } from "@/context/SocketContext";
import { BOARD_SPACES, COLOR_HEX } from "@/lib/monopoly-data";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ArrowLeftRight } from "lucide-react";

interface TradeModalProps {
  open: boolean;
  onClose: () => void;
}

export function TradeModal({ open, onClose }: TradeModalProps) {
  const { gameState, myPlayer, proposeTrade } = useSocket();

  const [targetPlayerId, setTargetPlayerId] = useState<string>("");
  const [offerMoney, setOfferMoney] = useState(0);
  const [requestMoney, setRequestMoney] = useState(0);
  const [offerProperties, setOfferProperties] = useState<number[]>([]);
  const [requestProperties, setRequestProperties] = useState<number[]>([]);

  if (!gameState || !myPlayer) return null;

  const otherPlayers = gameState.players.filter(
    p => p.id !== myPlayer.id && !p.bankrupt
  );

  const targetPlayer = gameState.players.find(p => p.id === targetPlayerId) || null;

  const toggleProperty = (spaceId: number, list: number[], setList: (v: number[]) => void) => {
    setList(list.includes(spaceId) ? list.filter(id => id !== spaceId) : [...list, spaceId]);
  };

  const handleSubmit = () => {
    if (!targetPlayerId) return;
    proposeTrade({
      toPlayerId: targetPlayerId,
      offerMoney,
      offerProperties,
      requestMoney,
      requestProperties,
    });
    handleClose();
  };

  const handleClose = () => {
    setTargetPlayerId("");
    setOfferMoney(0);
    setRequestMoney(0);
    setOfferProperties([]);
    setRequestProperties([]);
    onClose();
  };

  const isValid = targetPlayerId !== "" && (offerMoney > 0 || offerProperties.length > 0 || requestMoney > 0 || requestProperties.length > 0);

  return (
    <Dialog open={open} onOpenChange={v => !v && handleClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <ArrowLeftRight className="w-5 h-5 text-indigo-600" />
            Propose a Trade
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Target player */}
          <div className="space-y-2">
            <Label className="font-bold text-slate-700">Trade with</Label>
            <div className="flex flex-wrap gap-2">
              {otherPlayers.map(p => (
                <button
                  key={p.id}
                  onClick={() => { setTargetPlayerId(p.id); setRequestProperties([]); }}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-xl border-2 font-semibold text-sm transition-all",
                    targetPlayerId === p.id
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
                  )}
                >
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}
                  <span className="text-xs font-mono text-slate-400">${p.money}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* YOU OFFER */}
            <div className="space-y-3">
              <div className="text-center font-bold text-sm text-slate-500 uppercase tracking-wide border-b pb-1">You Offer</div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-600">Money ($)</Label>
                <Input
                  type="number"
                  min={0}
                  max={myPlayer.money}
                  value={offerMoney}
                  onChange={e => setOfferMoney(Math.max(0, Math.min(myPlayer.money, Number(e.target.value))))}
                  className="h-9 text-sm font-mono"
                />
                <p className="text-xs text-slate-400">You have ${myPlayer.money}</p>
              </div>

              {myPlayer.properties.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Properties</Label>
                  <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-1">
                    {myPlayer.properties.map(spaceId => {
                      const space = BOARD_SPACES[spaceId];
                      const selected = offerProperties.includes(spaceId);
                      return (
                        <button
                          key={spaceId}
                          onClick={() => toggleProperty(spaceId, offerProperties, setOfferProperties)}
                          className={cn(
                            "flex items-center gap-2 px-2 py-1.5 rounded-lg border text-xs font-semibold text-left transition-all",
                            selected ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                          )}
                        >
                          {space.color && (
                            <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: COLOR_HEX[space.color] }} />
                          )}
                          <span className="truncate">{space.name}</span>
                          {selected && <span className="ml-auto text-indigo-500">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {myPlayer.properties.length === 0 && (
                <p className="text-xs text-slate-400 italic">No properties owned</p>
              )}
            </div>

            {/* YOU REQUEST */}
            <div className="space-y-3">
              <div className="text-center font-bold text-sm text-slate-500 uppercase tracking-wide border-b pb-1">You Request</div>

              <div className="space-y-1">
                <Label className="text-xs text-slate-600">Money ($)</Label>
                <Input
                  type="number"
                  min={0}
                  max={targetPlayer?.money ?? 0}
                  value={requestMoney}
                  onChange={e => setRequestMoney(Math.max(0, Math.min(targetPlayer?.money ?? 0, Number(e.target.value))))}
                  disabled={!targetPlayer}
                  className="h-9 text-sm font-mono"
                />
                {targetPlayer && <p className="text-xs text-slate-400">They have ${targetPlayer.money}</p>}
              </div>

              {targetPlayer && targetPlayer.properties.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Properties</Label>
                  <div className="flex flex-col gap-1 max-h-36 overflow-y-auto pr-1">
                    {targetPlayer.properties.map(spaceId => {
                      const space = BOARD_SPACES[spaceId];
                      const selected = requestProperties.includes(spaceId);
                      return (
                        <button
                          key={spaceId}
                          onClick={() => toggleProperty(spaceId, requestProperties, setRequestProperties)}
                          className={cn(
                            "flex items-center gap-2 px-2 py-1.5 rounded-lg border text-xs font-semibold text-left transition-all",
                            selected ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300"
                          )}
                        >
                          {space.color && (
                            <div className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: COLOR_HEX[space.color] }} />
                          )}
                          <span className="truncate">{space.name}</span>
                          {selected && <span className="ml-auto text-emerald-500">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {targetPlayer && targetPlayer.properties.length === 0 && (
                <p className="text-xs text-slate-400 italic">They own no properties</p>
              )}
              {!targetPlayer && (
                <p className="text-xs text-slate-400 italic">Select a player first</p>
              )}
            </div>
          </div>

          {/* Summary */}
          {isValid && targetPlayer && (
            <div className="bg-slate-50 rounded-xl p-3 text-sm text-slate-600 border border-slate-200">
              <span className="font-semibold">Summary: </span>
              You give {offerMoney > 0 ? `$${offerMoney}` : ""}{offerProperties.length > 0 ? ` + ${offerProperties.length} property(ies)` : ""} 
              {" "}in exchange for{" "}
              {requestMoney > 0 ? `$${requestMoney}` : ""}{requestProperties.length > 0 ? ` + ${requestProperties.length} property(ies)` : ""} from {targetPlayer.name}.
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={!isValid}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
          >
            <ArrowLeftRight className="w-4 h-4 mr-2" />
            Send Offer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
