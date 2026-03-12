import { useState } from "react";
import { useLocation } from "wouter";
import { useSocket } from "@/context/SocketContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export function Home() {
  const [, setLocation] = useLocation();
  const { createRoom, joinRoom } = useSocket();
  const { toast } = useToast();
  
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return toast({ title: "Name required", variant: "destructive" });
    setIsCreating(true);
    try {
      const roomId = await createRoom(name);
      setLocation(`/room/${roomId}`);
    } catch (err: any) {
      toast({ title: "Failed to create room", description: err.toString(), variant: "destructive" });
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async () => {
    if (!name.trim() || !roomCode.trim()) return toast({ title: "Name and Room Code required", variant: "destructive" });
    setIsJoining(true);
    try {
      await joinRoom(roomCode.toUpperCase(), name);
      setLocation(`/room/${roomCode.toUpperCase()}`);
    } catch (err: any) {
      toast({ title: "Failed to join room", description: err.toString(), variant: "destructive" });
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[url('/images/hero-bg.png')] bg-cover bg-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      
      <div className="relative z-10 w-full max-w-md px-4 flex flex-col items-center">
        
        <h1 className="font-display font-black text-6xl md:text-7xl text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.5)] tracking-tighter uppercase mb-2 text-center">
          Monopoly
        </h1>
        <p className="text-white/90 font-medium text-lg mb-8 drop-shadow-md text-center">
          Gather your friends. Bankrupt them all.
        </p>

        <Card className="w-full glass-panel border-white/40 shadow-2xl">
          <CardHeader>
            <CardTitle className="text-2xl text-center text-slate-800">Play Online</CardTitle>
            <CardDescription className="text-center text-slate-600">Enter your name to start playing</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            
            <div className="space-y-2">
              <Label htmlFor="playerName" className="text-slate-700 font-bold">Your Name</Label>
              <Input 
                id="playerName" 
                placeholder="Rich Uncle Pennybags" 
                value={name}
                onChange={e => setName(e.target.value)}
                className="bg-white/80 h-12 text-lg font-semibold"
                maxLength={15}
              />
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-200/50">
              <Button 
                onClick={handleCreate} 
                disabled={isCreating || isJoining}
                className="w-full h-12 text-lg font-bold bg-primary hover:bg-primary/90 shadow-lg"
              >
                {isCreating ? <Loader2 className="w-5 h-5 animate-spin mr-2"/> : null}
                Host New Game
              </Button>
              
              <div className="relative flex items-center py-2">
                <div className="flex-grow border-t border-slate-300"></div>
                <span className="flex-shrink-0 mx-4 text-slate-500 font-semibold text-sm">OR</span>
                <div className="flex-grow border-t border-slate-300"></div>
              </div>

              <div className="flex gap-2">
                <Input 
                  placeholder="Room Code" 
                  value={roomCode}
                  onChange={e => setRoomCode(e.target.value.toUpperCase())}
                  className="bg-white/80 h-12 text-lg font-bold text-center uppercase tracking-widest"
                  maxLength={6}
                />
                <Button 
                  onClick={handleJoin} 
                  disabled={isCreating || isJoining}
                  variant="secondary"
                  className="h-12 px-8 font-bold text-lg"
                >
                  {isJoining ? <Loader2 className="w-5 h-5 animate-spin"/> : "Join"}
                </Button>
              </div>
            </div>

          </CardContent>
        </Card>

      </div>
    </div>
  );
}
