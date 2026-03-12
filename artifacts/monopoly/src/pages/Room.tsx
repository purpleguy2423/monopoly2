import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { useSocket } from "@/context/SocketContext";
import { Lobby } from "./Lobby";
import { Game } from "./Game";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function Room() {
  const [, params] = useRoute("/room/:id");
  const roomId = params?.id;
  const { gameState, connected, joinRoom } = useSocket();
  const { toast } = useToast();
  
  const [name, setName] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  // If connected but no game state, it means user navigated directly to /room/:id without joining via Home.
  // We need to prompt for their name to join.
  
  const handleJoin = async () => {
    if (!name.trim() || !roomId) return;
    setIsJoining(true);
    try {
      await joinRoom(roomId, name);
    } catch (err: any) {
      toast({ title: "Error joining", description: err.toString(), variant: "destructive" });
    } finally {
      setIsJoining(false);
    }
  };

  if (!connected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center text-slate-500">
          <Loader2 className="w-10 h-10 animate-spin mb-4 text-primary" />
          <p className="font-semibold">Connecting to game server...</p>
        </div>
      </div>
    );
  }

  if (!gameState) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[url('/images/hero-bg.png')] bg-cover bg-center">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
        <Card className="relative z-10 w-full max-w-sm glass-panel shadow-2xl">
          <CardHeader>
            <CardTitle className="text-2xl text-center">Join Room {roomId}</CardTitle>
            <CardDescription className="text-center">Enter your name to join this game</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input 
              placeholder="Your Name" 
              value={name} 
              onChange={e => setName(e.target.value)}
              className="h-12 text-lg font-bold"
              maxLength={15}
            />
            <Button 
              onClick={handleJoin} 
              disabled={isJoining || !name.trim()} 
              className="w-full h-12 text-lg font-bold bg-primary hover:bg-primary/90"
            >
              {isJoining ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
              Join Game
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (gameState.phase === "waiting") {
    return <Lobby />;
  }

  return <Game />;
}
