import { useSocket } from "@/context/SocketContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Users, Copy, Play } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function Lobby() {
  const { gameState, startGame, myPlayer } = useSocket();
  const { toast } = useToast();

  if (!gameState) return null;

  const isHost = gameState.players[0]?.id === myPlayer?.id;
  const canStart = isHost && gameState.players.length >= 2;

  const copyRoomCode = () => {
    navigator.clipboard.writeText(gameState.roomId);
    toast({ title: "Copied!", description: "Room code copied to clipboard." });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-lg shadow-xl border-t-4 border-t-primary">
        <CardHeader className="text-center pb-2">
          <CardDescription className="font-semibold text-primary uppercase tracking-widest">Waiting Room</CardDescription>
          <CardTitle className="text-3xl font-display mt-2">
            Room Code: 
            <button 
              onClick={copyRoomCode}
              className="ml-3 inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-1 rounded-lg transition-colors font-mono tracking-wider"
            >
              {gameState.roomId}
              <Copy className="w-4 h-4 text-slate-500" />
            </button>
          </CardTitle>
        </CardHeader>

        <CardContent className="mt-6 space-y-6">
          <div className="space-y-3">
            <h3 className="font-semibold text-slate-700 flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Players ({gameState.players.length}/6)
            </h3>
            
            <div className="grid gap-2">
              {gameState.players.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3 bg-white border rounded-lg p-3 shadow-sm">
                  <div className="w-6 h-6 rounded-full shadow-inner" style={{ backgroundColor: p.color }} />
                  <span className="font-bold text-slate-800 text-lg">
                    {p.name} {p.id === myPlayer?.id && <span className="text-slate-400 text-sm font-normal ml-1">(You)</span>}
                  </span>
                  {i === 0 && <span className="ml-auto text-xs font-bold uppercase tracking-wider text-accent-foreground bg-accent/20 px-2 py-1 rounded">Host</span>}
                </div>
              ))}
              
              {/* Empty Slots */}
              {Array.from({ length: 6 - gameState.players.length }).map((_, i) => (
                <div key={`empty-${i}`} className="flex items-center gap-3 bg-slate-50 border border-dashed border-slate-200 rounded-lg p-3 opacity-50">
                  <div className="w-6 h-6 rounded-full border-2 border-dashed border-slate-300" />
                  <span className="font-medium text-slate-400 italic">Waiting for player...</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t">
            {isHost ? (
              <Button 
                className="w-full h-14 text-lg font-bold" 
                size="lg" 
                onClick={startGame} 
                disabled={!canStart}
              >
                <Play className="w-5 h-5 mr-2 fill-current" />
                {canStart ? "Start Game" : "Waiting for more players..."}
              </Button>
            ) : (
              <div className="text-center p-4 bg-primary/10 text-primary font-semibold rounded-lg animate-pulse">
                Waiting for host to start the game...
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
