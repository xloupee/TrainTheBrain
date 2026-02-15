"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, BrainCircuit, Terminal, Activity, Zap, Cpu } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TYPING_PHRASES = [
  "Initializing neural bridge...",
  "Syncing community directives...",
  "Connection established."
];

const TERMINAL_LOGS = [
  "> SYSTEM_CHECK: OK",
  "> MEMORY_ALLOC: 24TB",
  "> MODEL_STATUS: ONLINE",
  "> EPOCH: 6 [ACTIVE]",
  "> SIGNAL_STRENGTH: 98%"
];

export default function HomePage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [hasSession, setHasSession] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [typingIndex, setTypingIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [logs, setLogs] = useState<string[]>([]);

  // Auth check
  useEffect(() => {
    const existingUser = window.localStorage.getItem("train-ai-user");
    if (existingUser) {
      setUsername(existingUser);
      setHasSession(true);
    }
    setIsCheckingSession(false);
  }, []);

  // Typing effect for main headline
  useEffect(() => {
    if (typingIndex >= TYPING_PHRASES.length) return;

    let charIndex = 0;
    const currentPhrase = TYPING_PHRASES[typingIndex];
    
    const interval = setInterval(() => {
      setDisplayedText(currentPhrase.substring(0, charIndex + 1));
      charIndex++;

      if (charIndex === currentPhrase.length) {
        clearInterval(interval);
        setTimeout(() => {
          setTypingIndex((prev) => prev + 1);
        }, 400);
      }
    }, 25);

    return () => clearInterval(interval);
  }, [typingIndex]);

  // Terminal logs effect
  useEffect(() => {
    if (logs.length >= TERMINAL_LOGS.length) return;

    const timeout = setTimeout(() => {
      setLogs((prev) => [...prev, TERMINAL_LOGS[prev.length]]);
    }, 600 + Math.random() * 800);

    return () => clearTimeout(timeout);
  }, [logs]);

  const handleEnter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = username.trim();
    if (!cleaned) return;

    window.localStorage.setItem("train-ai-user", cleaned);
    router.push("/studio");
  };

  const handleSwitchUser = (e: React.MouseEvent) => {
    e.preventDefault();
    window.localStorage.removeItem("train-ai-user");
    setUsername("");
    setHasSession(false);
  };

  if (isCheckingSession) {
    return <div className="h-screen bg-black" />;
  }

  const showInput = typingIndex >= TYPING_PHRASES.length;

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden overflow-y-auto bg-black text-foreground selection:bg-emerald-500/30 selection:text-emerald-200 py-20">
      
      {/* Background Matrix Effect (CSS only for perf) */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(16,185,129,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.03)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_100%)]" />

      {/* Hero Content */}
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center gap-8 px-4 text-center mt-auto mb-20">
        
        {/* Animated Icon */}
        <div className="relative mb-6">
          <div className="absolute inset-0 animate-ping rounded-full bg-emerald-500/20 duration-1000" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-emerald-500/30 bg-black/50 backdrop-blur-sm">
            <BrainCircuit className="h-10 w-10 text-emerald-400" />
          </div>
        </div>

        {/* Typing Headline */}
        <div className="h-16 w-full">
           {!showInput ? (
             <h1 className="typing-cursor font-mono text-xl text-emerald-400 md:text-2xl">
               {displayedText}
             </h1>
           ) : (
             <div className="animate-fadeIn space-y-2">
               <h1 className="text-4xl font-bold tracking-tight text-white md:text-6xl">
                 TRAIN THE <span className="text-emerald-400">BRAIN</span>
               </h1>
               <p className="font-mono text-sm uppercase tracking-widest text-muted-foreground md:text-base">
                 Collective Intelligence Interface v1.0
               </p>
             </div>
           )}
        </div>

        {/* Input Form */}
        <div className={cn(
          "w-full max-w-sm transition-all duration-1000",
          showInput ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
        )}>
          <form onSubmit={handleEnter} className="group relative">
            <div className="absolute -inset-0.5 animate-pulse rounded-lg bg-gradient-to-r from-emerald-500/50 to-cyan-500/50 opacity-30 blur transition duration-1000 group-hover:opacity-60" />
            <div className="relative flex items-center rounded-lg bg-black p-1">
              <div className="flex h-12 items-center px-3 font-mono text-emerald-500">
                <Terminal className="mr-2 h-4 w-4" />
                <span className="mr-1 text-muted-foreground/50">user@brain:~$</span>
              </div>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-12 border-0 bg-transparent px-0 font-mono text-base text-foreground placeholder:text-muted-foreground/30 focus-visible:ring-0"
                placeholder="enter_alias"
                autoFocus={!hasSession}
              />
              <Button 
                type="submit" 
                size="icon"
                disabled={!username.trim()}
                className="h-10 w-10 shrink-0 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30"
              >
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            {hasSession && (
               <div className="absolute -bottom-8 left-0 right-0 text-center text-[10px] text-emerald-500/50">
                  <span className="cursor-pointer hover:text-emerald-400" onClick={handleSwitchUser}>
                     [ Switch User ]
                  </span>
               </div>
            )}
          </form>
          
          <div className="mt-6 flex justify-center gap-8 text-[10px] font-medium uppercase tracking-widest text-muted-foreground/60 md:text-xs">
            <div className="flex items-center gap-1.5">
              <Activity className="h-3 w-3 text-emerald-500/70" />
              <span>Live Signals</span>
            </div>
             <div className="flex items-center gap-1.5">
              <Cpu className="h-3 w-3 text-cyan-500/70" />
              <span>Epoch 6</span>
            </div>
             <div className="flex items-center gap-1.5">
              <Zap className="h-3 w-3 text-yellow-500/70" />
              <span>Low Latency</span>
            </div>
          </div>
        </div>

      </div>

      {/* Terminal Logs (Bottom Left) */}
      <div className="hidden max-w-xs font-mono text-[10px] text-emerald-500/40 md:block fixed bottom-6 left-6">
        {logs.map((log, i) => (
          <div key={i} className="mb-1 animate-fadeIn">{log}</div>
        ))}
        {logs.length === TERMINAL_LOGS.length && (
           <div className="typing-cursor mt-1">_</div>
        )}
      </div>

      {/* How it Works Section */}
      <div className={cn(
        "w-full pb-20 transition-all duration-1000 delay-500 mt-auto",
        showInput ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
      )}>
        <div className="container mx-auto max-w-5xl px-4 text-center">
          <div className="mb-12 flex items-center justify-center gap-4 text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-500/40">
             <div className="h-px w-24 bg-gradient-to-r from-transparent to-emerald-500/20" />
             <span>How It Works</span>
             <div className="h-px w-24 bg-gradient-to-l from-transparent to-emerald-500/20" />
          </div>
          
          <div className="grid gap-6 md:grid-cols-3 text-left">
            {[
              {
                step: "01",
                title: "Enter the Hive",
                desc: "Join with a username and become part of the collective. Every member shapes what the Brain becomes."
              },
              {
                step: "02",
                title: "Submit & Vote",
                desc: "Feed the Brain slang, memories, and opinions. Upvote the best submissions. Top voted content gets absorbed."
              },
              {
                step: "03",
                title: "Watch it Evolve",
                desc: "Every 3 minutes, the highest voted submission is adopted. Each epoch the Brain transforms based on the community."
              }
            ].map((item) => (
              <div key={item.step} className="group relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.02] p-8 transition-all hover:border-emerald-500/20 hover:bg-emerald-500/[0.02]">
                <div className="mb-6 font-mono text-4xl font-bold text-emerald-500/10 transition-colors group-hover:text-emerald-500/30">
                  {item.step}
                </div>
                <h3 className="mb-3 text-lg font-bold text-foreground group-hover:text-emerald-400 transition-colors">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground/80">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

    </main>
  );
}
