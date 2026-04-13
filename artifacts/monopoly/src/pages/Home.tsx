import { useState } from "react";
import { useLocation } from "wouter";
import { useSocket } from "@/context/SocketContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Bot, Users, Shuffle } from "lucide-react";

const RANDOM_NAMES = [
  "Rich Uncle", "Top Hat", "Iron Man", "Thimble Boss", "Wheelbarrow",
  "Scottie Dog", "Battleship", "Race Car", "Boot King", "Mr. Moneybags",
  "Park Place", "Boardwalk Baron", "Tax Dodger", "Hotel Mogul", "Rail Tycoon",
  "Chance Taker", "Free Parker", "Jail Bird", "Go Getter", "Landlord",
  "Penny Bags", "Deed Holder", "Rent Collector", "Utility King", "Token Tosser",
];

function randomName() {
  return RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
}

export function Home() {
  const [, setLocation] = useLocation();
  const { createRoom, joinRoom, addAI } = useSocket();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isPlayingAI, setIsPlayingAI] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [aiCount, setAiCount] = useState(1);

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

  const handlePlayVsAI = async () => {
    if (!name.trim()) return toast({ title: "Name required", variant: "destructive" });
    setIsPlayingAI(true);
    try {
      const roomId = await createRoom(name);
      // Add the selected number of AI players
      for (let i = 0; i < aiCount; i++) {
        await addAI();
      }
      setLocation(`/room/${roomId}`);
    } catch (err: any) {
      toast({ title: "Error", description: err.toString(), variant: "destructive" });
    } finally {
      setIsPlayingAI(false);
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

  const isLoading = isCreating || isPlayingAI || isJoining;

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
          <CardContent className="space-y-5">

            <div className="space-y-2">
              <Label htmlFor="playerName" className="text-slate-700 font-bold">Your Name</Label>
              <div className="flex gap-2">
                <Input
                  id="playerName"
                  placeholder="Rich Uncle Pennybags"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handlePlayVsAI()}
                  className="bg-white/80 h-12 text-lg font-semibold"
                  maxLength={15}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-12 w-12 shrink-0 bg-white/80 border-slate-300 hover:bg-indigo-50 hover:border-indigo-400"
                  title="Random name"
                  onClick={() => setName(randomName())}
                >
                  <Shuffle className="w-5 h-5 text-indigo-600" />
                </Button>
              </div>
            </div>

            {/* Play vs AI */}
            <div className="space-y-3 p-4 bg-indigo-50/80 rounded-xl border border-indigo-200">
              <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm uppercase tracking-wide">
                <Bot className="w-4 h-4" />
                Play vs AI (Solo)
              </div>
              <div className="flex items-center gap-3">
                <Label className="text-slate-600 text-sm font-medium whitespace-nowrap">AI opponents:</Label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      onClick={() => setAiCount(n)}
                      className={`w-9 h-9 rounded-lg font-bold text-sm transition-colors ${
                        aiCount === n
                          ? "bg-indigo-600 text-white shadow"
                          : "bg-white text-slate-600 border border-slate-200 hover:bg-indigo-100"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <Button
                onClick={handlePlayVsAI}
                disabled={isLoading}
                className="w-full h-11 font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow"
              >
                {isPlayingAI ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Bot className="w-5 h-5 mr-2" />}
                Play vs {aiCount} AI Opponent{aiCount > 1 ? "s" : ""}
              </Button>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-300"></div>
              <span className="flex-shrink-0 mx-4 text-slate-500 font-semibold text-sm">OR MULTIPLAYER</span>
              <div className="flex-grow border-t border-slate-300"></div>
            </div>

            <Button
              onClick={handleCreate}
              disabled={isLoading}
              variant="outline"
              className="w-full h-11 text-base font-bold border-slate-300"
            >
              {isCreating ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Users className="w-5 h-5 mr-2" />}
              Host Online Game
            </Button>

            <div className="flex gap-2">
              <Input
                placeholder="Room Code"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                className="bg-white/80 h-11 text-lg font-bold text-center uppercase tracking-widest"
                maxLength={6}
              />
              <Button
                onClick={handleJoin}
                disabled={isLoading}
                variant="secondary"
                className="h-11 px-8 font-bold text-base"
              >
                {isJoining ? <Loader2 className="w-5 h-5 animate-spin" /> : "Join"}
              </Button>
            </div>

          </CardContent>
        </Card>

      </div>
    </div>
  );
}
