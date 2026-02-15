"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  BrainCircuit,
  ChevronUp,
  MessageSquare,
  Send,
  Zap,
  Activity,
  Check,
  Trash2
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// --- Types ---

type PollOption = {
  id: string;
  label: string;
  votes: number;
};

type Poll = {
  id: string;
  question: string;
  closesIn: string;
  options: PollOption[];
};

type TrainingType = "slang" | "meme" | "opinion";

type TrainingEntry = {
  id: string;
  text: string;
  type: TrainingType;
  upvotes: number;
  author: string;
  createdAt: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "brain";
  content: string;
};

type Signal = {
  topic: string;
  winner: string;
};

type StudioState = {
  polls: Poll[];
  entries: TrainingEntry[];
  messages: ChatMessage[];
};

// --- Constants ---

const POLL_KEY = "train-ai-polls";
const ENTRY_KEY = "train-ai-entries";
const CHAT_KEY = "train-ai-chat";
const MAX_ENTRIES = 240;
const MAX_MESSAGES = 160;
const MAX_VISIBLE_ENTRIES = 80;
const MAX_VISIBLE_MESSAGES = 100;

const defaultPolls: Poll[] = [
  {
    id: "p1",
    question: "How should $BRAIN respond to market FUD?",
    closesIn: "in 2d 6h",
    options: [
      { id: "o1", label: "Savage roasts", votes: 941 },
      { id: "o2", label: "Cold logic", votes: 712 },
      { id: "o3", label: "Meme replies only", votes: 488 },
      { id: "o4", label: "Ignore completely", votes: 214 }
    ]
  },
  {
    id: "p2",
    question: "Pick $BRAIN's chain preference",
    closesIn: "in 1d 11h",
    options: [
      { id: "o1", label: "SOL maxi", votes: 804 },
      { id: "o2", label: "ETH maxi", votes: 522 },
      { id: "o3", label: "Chain agnostic", votes: 356 },
      { id: "o4", label: "Both are mid", votes: 427 }
    ]
  }
];

const defaultEntries: TrainingEntry[] = [
  {
    id: "e1",
    text: "absolutely cooked take ser",
    type: "slang",
    upvotes: 87,
    author: "wave_runner",
    createdAt: "2h ago"
  },
  {
    id: "e2",
    text: "Conviction is loud, cope is louder.",
    type: "opinion",
    upvotes: 63,
    author: "depth_hunter",
    createdAt: "4h ago"
  },
  {
    id: "e3",
    text: 'Use the "it was priced in" face when someone panic sells.',
    type: "meme",
    upvotes: 41,
    author: "moonjanitor",
    createdAt: "8h ago"
  }
];

const defaultChat: ChatMessage[] = [
  {
    id: "m1",
    role: "brain",
    content: "gm. i'm the Brain — a collective consciousness forged by degens. what do you want to know? 🧠"
  }
];

const typeTone: Record<TrainingType, string> = {
  slang: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  meme: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  opinion: "text-orange-400 bg-orange-500/10 border-orange-500/20"
};

const typeIcon: Record<TrainingType, React.ReactNode> = {
  slang: <MessageSquare className="w-3 h-3" />,
  meme: <Zap className="w-3 h-3" />,
  opinion: <Activity className="w-3 h-3" />
};

// --- Page Component ---

export default function StudioPage() {
  const router = useRouter();

  const [isReady, setIsReady] = useState(false);
  const [view, setView] = useState<"chat" | "train">("chat");
  const [username, setUsername] = useState("");

  const [polls, setPolls] = useState<Poll[]>(defaultPolls);
  const [entries, setEntries] = useState<TrainingEntry[]>(defaultEntries);
  const [messages, setMessages] = useState<ChatMessage[]>(defaultChat);

  const [trainingType, setTrainingType] = useState<TrainingType>("slang");
  const [trainingInput, setTrainingInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [hasLoadedRemoteState, setHasLoadedRemoteState] = useState(false);

  // Hydration & Auth Check
  useEffect(() => {
    let cancelled = false;
    const localUser = window.localStorage.getItem("train-ai-user");

    if (!localUser) {
      router.replace("/");
      return;
    }

    const storedPolls = parseStorage<Poll[]>(window.localStorage.getItem(POLL_KEY));
    const storedEntries = parseStorage<TrainingEntry[]>(window.localStorage.getItem(ENTRY_KEY));
    const storedChat = parseStorage<ChatMessage[]>(window.localStorage.getItem(CHAT_KEY));

    const localState: StudioState = {
      polls: storedPolls?.length ? storedPolls : defaultPolls,
      entries: storedEntries?.length ? storedEntries.slice(0, MAX_ENTRIES) : defaultEntries,
      messages: storedChat?.length ? storedChat.slice(-MAX_MESSAGES) : defaultChat
    };

    setUsername(localUser);
    setPolls(localState.polls);
    setEntries(localState.entries);
    setMessages(localState.messages);

    const hydrateFromSupabase = async () => {
      try {
        const response = await fetch(`/api/state?username=${encodeURIComponent(localUser)}`, {
          cache: "no-store"
        });
        const payload = (await safeJson(response)) as {
          state?: Partial<StudioState> | null;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Failed to load remote state");
        }

        const remoteState = payload.state;
        if (remoteState) {
          if (cancelled) return;
          setPolls(Array.isArray(remoteState.polls) ? remoteState.polls : defaultPolls);
          setEntries(
            Array.isArray(remoteState.entries)
              ? remoteState.entries.slice(0, MAX_ENTRIES)
              : defaultEntries
          );
          setMessages(
            Array.isArray(remoteState.messages)
              ? remoteState.messages.slice(-MAX_MESSAGES)
              : defaultChat
          );
        } else {
          await saveRemoteState(localUser, localState);
        }
      } catch (error) {
        console.error("Remote state sync failed:", error);
      } finally {
        if (cancelled) return;
        setHasLoadedRemoteState(true);
        setIsReady(true);
      }
    };

    void hydrateFromSupabase();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // Persistence
  useDebouncedPersist(POLL_KEY, polls, isReady);
  useDebouncedPersist(ENTRY_KEY, entries, isReady);
  useDebouncedPersist(CHAT_KEY, messages, isReady);

  useEffect(() => {
    if (!isReady || !hasLoadedRemoteState || !username) return;

    const timer = window.setTimeout(() => {
      void saveRemoteState(username, { polls, entries, messages }).catch((error) => {
        console.error("Remote state save failed:", error);
      });
    }, 500);

    return () => window.clearTimeout(timer);
  }, [entries, hasLoadedRemoteState, isReady, messages, polls, username]);

  // Computed State
  const signals = useMemo<Signal[]>(() => {
    return polls.map((poll) => {
      const winner = [...poll.options].sort((a, b) => b.votes - a.votes)[0];
      return { topic: poll.question, winner: winner?.label ?? "No signal" };
    });
  }, [polls]);

  const strongestSlang = useMemo(() => {
    return [...entries]
      .filter((entry) => entry.type === "slang")
      .sort((a, b) => b.upvotes - a.upvotes)[0]?.text;
  }, [entries]);

  const topEntries = useMemo(() => {
     // Get top entry for each type
     const types: TrainingType[] = ["slang", "meme", "opinion"];
     const result: Partial<Record<TrainingType, string[]>> = {};
     
     types.forEach(type => {
        result[type] = entries
           .filter(e => e.type === type)
           .sort((a, b) => b.upvotes - a.upvotes)
           .slice(0, 3)
           .map(e => e.text);
     });
     return result;
  }, [entries]);

  const visibleEntries = useMemo(() => {
    return [...entries].sort((a, b) => b.upvotes - a.upvotes).slice(0, MAX_VISIBLE_ENTRIES);
  }, [entries]);

  const visibleMessages = useMemo(() => {
    return messages.slice(-MAX_VISIBLE_MESSAGES);
  }, [messages]);

  // Handlers
  const handleSubmitTraining = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const payload = trainingInput.trim();
      if (!payload) return;

      const next: TrainingEntry = {
        id: crypto.randomUUID(),
        text: payload,
        type: trainingType,
        upvotes: 1,
        author: username,
        createdAt: "now"
      };

      setEntries((current) => [next, ...current].slice(0, MAX_ENTRIES));
      setTrainingInput("");
    },
    [trainingInput, trainingType, username]
  );

  const handleUpvoteEntry = useCallback((entryId: string) => {
    setEntries((current) =>
      current.map((entry) =>
        entry.id === entryId ? { ...entry, upvotes: entry.upvotes + 1 } : entry
      )
    );
  }, []);

  const handleSendMessage = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isChatLoading) return;
      const content = chatInput.trim();
      if (!content) return;

      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content
      };

      const messageWindow = [...messages.slice(-16), userMessage];
      setMessages((current) => [...current, userMessage].slice(-MAX_MESSAGES));
      setChatInput("");
      setIsChatLoading(true);

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            strongestSlang,
            signals,
            messages: messageWindow
          })
        });

        const payload = (await safeJson(response)) as { reply?: string; error?: string };
        if (!response.ok) throw new Error(payload.error ?? "Model request failed");

        const reply = typeof payload.reply === "string" && payload.reply.trim()
          ? payload.reply
          : "Signal received. Give me another prompt.";

        const brainMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "brain",
          content: reply
        };
        setMessages((current) => [...current, brainMessage].slice(-MAX_MESSAGES));
      } catch (error) {
        const reason = error instanceof Error && error.message
          ? error.message
          : "I could not reach the model. Check OPENAI_API_KEY and try again.";
        const fallbackMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: "brain",
          content: reason
        };
        setMessages((current) => [...current, fallbackMessage].slice(-MAX_MESSAGES));
      } finally {
        setIsChatLoading(false);
      }
    },
    [chatInput, isChatLoading, messages, signals, strongestSlang, username]
  );

  const handleClearChat = useCallback(() => {
    setMessages(defaultChat);
  }, []);

  if (!isReady) {
    return <div className="h-screen bg-black" />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-black text-foreground">
      {/* Top Navigation */}
      <header className="fixed left-0 right-0 top-0 z-50 flex h-16 items-center justify-center border-b border-white/5 bg-black/80 backdrop-blur-md px-4">
         <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            <Button 
               variant="ghost" 
               size="sm" 
               className="h-9 rounded-full px-4 text-sm font-medium hover:bg-white/5 text-muted-foreground hover:text-foreground"
               onClick={() => router.push("/")}
            >
               Home
            </Button>
            <Button 
               variant={view === "chat" ? "secondary" : "ghost"}
               size="sm"
               className={cn(
                  "h-9 rounded-full px-6 text-sm font-medium transition-all",
                  view === "chat" ? "bg-white/10 text-white hover:bg-white/15" : "text-muted-foreground hover:text-foreground hover:bg-white/5"
               )}
               onClick={() => setView("chat")}
            >
               Chat
            </Button>
            <Button 
               variant={view === "train" ? "secondary" : "ghost"}
               size="sm"
               className={cn(
                  "h-9 rounded-full px-6 text-sm font-medium transition-all",
                  view === "train" ? "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20" : "text-muted-foreground hover:text-foreground hover:bg-white/5"
               )}
               onClick={() => setView("train")}
            >
               <Zap className="mr-1.5 h-3.5 w-3.5" />
               Train
            </Button>
            <div className="ml-2 mr-1 flex items-center gap-2 border-l border-white/10 pl-3">
               <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                  fz
               </div>
            </div>
         </div>
      </header>

      {/* Main Content Area */}
      <main className="container flex-1 pt-24 pb-10">
         {view === "chat" ? (
            <div className="grid h-[calc(100vh-8rem)] gap-6 lg:grid-cols-[1fr_320px]">
               {/* Left: Chat Area */}
               <div className="flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-white/[0.02]">
                  <ChatInterface 
                     messages={visibleMessages}
                     chatInput={chatInput}
                     isLoading={isChatLoading}
                     onClearChat={handleClearChat}
                     onChatInputChange={setChatInput}
                     onSubmit={handleSendMessage}
                  />
               </div>

               {/* Right: Brain State */}
               <div className="hidden lg:flex flex-col rounded-2xl border border-white/5 bg-white/[0.02] p-5">
                  <div className="mb-6 flex items-center gap-2">
                     <BrainCircuit className="h-5 w-5 text-pink-500" />
                     <h2 className="text-sm font-semibold tracking-wide">Brain State</h2>
                  </div>
                  <div className="space-y-6 overflow-y-auto custom-scrollbar pr-2">
                     <StateSection title="LEARNED SLANG" icon="💬" items={topEntries.slang} color="text-purple-400 border-purple-500/20 bg-purple-500/5" />
                     <StateSection title="HELD OPINIONS" icon="🍎" items={topEntries.opinion} color="text-orange-400 border-orange-500/20 bg-orange-500/5" />
                     <StateSection title="MEMORIES" icon="🧠" items={topEntries.meme} color="text-blue-400 border-blue-500/20 bg-blue-500/5" />
                  </div>
               </div>
            </div>
         ) : (
            <div className="space-y-8">
               {/* Header Section */}
               <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                     <h1 className="text-3xl font-bold tracking-tight mb-2">Train the Brain</h1>
                     <p className="text-muted-foreground">Submit ideas, vote on the best. Top voted gets absorbed every 3 minutes.</p>
                  </div>
                  
                  {/* Countdown Timer Card */}
                  <div className="relative flex items-center justify-between overflow-hidden rounded-xl border border-white/5 bg-white/[0.02] p-4 pr-6 min-w-[340px]">
                     <div className="flex items-center gap-4">
                        <div className="relative flex h-16 w-16 items-center justify-center">
                           <svg className="absolute h-full w-full -rotate-90">
                              <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-white/5" />
                              <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-emerald-500" strokeDasharray="175.9" strokeDashoffset="40" />
                           </svg>
                           <div className="text-center">
                              <div className="text-lg font-bold leading-none">2:55</div>
                              <div className="text-[9px] font-medium text-muted-foreground uppercase">Remaining</div>
                           </div>
                        </div>
                        <div>
                           <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 mb-1">Next Adoption</div>
                           <div className="text-sm text-muted-foreground">No submissions with votes yet</div>
                        </div>
                     </div>
                  </div>
               </div>

               <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
                  {/* Left: Submit Form */}
                  <div className="space-y-6">
                     <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-6">
                        <h2 className="text-lg font-semibold mb-1">Submit an idea</h2>
                        <p className="text-sm text-muted-foreground mb-6">What should the Brain learn next?</p>
                        
                        <form onSubmit={handleSubmitTraining} className="space-y-4">
                           <div className="flex gap-2">
                              {(["slang", "meme", "opinion"] as const).map((type) => (
                                 <button
                                    key={type}
                                    type="button"
                                    onClick={() => setTrainingType(type)}
                                    className={cn(
                                       "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium border transition-all",
                                       trainingType === type 
                                          ? typeTone[type]
                                          : "border-white/10 bg-white/5 text-muted-foreground hover:bg-white/10"
                                    )}
                                 >
                                    {typeIcon[type]}
                                    {type}
                                 </button>
                              ))}
                           </div>

                           <Textarea 
                              value={trainingInput}
                              onChange={(e) => setTrainingInput(e.target.value)}
                              className="min-h-[120px] resize-none border-white/10 bg-black/20 text-sm focus-visible:ring-1 focus-visible:ring-emerald-500/50"
                              placeholder={`e.g. "${trainingType === 'slang' ? 'absolutely cooked take ser' : 'Bitcoin is boomer tech'}"`}
                           />

                           <Button type="submit" className="w-full bg-white/10 hover:bg-white/20 text-foreground font-medium h-12" disabled={!trainingInput.trim()}>
                              Submit to the Brain
                           </Button>
                        </form>
                     </div>
                  </div>

                  {/* Right: Live Feed */}
                  <div className="space-y-6">
                     <div className="flex items-center justify-between border-b border-white/5 pb-4">
                        <h2 className="text-sm font-semibold tracking-wide">Live Voting • {visibleEntries.length} submissions</h2>
                        <span className="text-xs text-muted-foreground">top voted wins</span>
                     </div>

                     {visibleEntries.length === 0 ? (
                        <div className="flex h-64 items-center justify-center rounded-2xl border border-white/5 bg-white/[0.02]">
                           <p className="text-muted-foreground">No submissions yet — be the first!</p>
                        </div>
                     ) : (
                        <div className="grid gap-3">
                           {visibleEntries.map((entry) => (
                              <div key={entry.id} className="group flex items-start justify-between rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-colors hover:border-white/10 hover:bg-white/[0.04]">
                                 <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                       <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider", typeTone[entry.type])}>
                                          {entry.type}
                                       </span>
                                       <span className="text-xs text-muted-foreground">• {entry.upvotes} votes • {entry.author}</span>
                                    </div>
                                    <p className="text-sm">{entry.text}</p>
                                 </div>
                                 <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    onClick={() => handleUpvoteEntry(entry.id)}
                                    className="shrink-0 text-muted-foreground hover:text-emerald-400"
                                 >
                                    <ChevronUp className="h-5 w-5" />
                                 </Button>
                              </div>
                           ))}
                        </div>
                     )}
                     
                     {/* Absorbed History */}
                     <div className="pt-8">
                        <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4">
                           <h2 className="text-sm font-semibold tracking-wide text-emerald-500">Absorbed by the Brain</h2>
                           <span className="text-xs text-muted-foreground">6 total</span>
                        </div>
                        <div className="space-y-3 opacity-60">
                           {/* Dummy history data matching image style */}
                           <div className="rounded-xl border border-white/5 bg-white/[0.01] p-4">
                              <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                                 <Check className="h-3 w-3 text-emerald-500" />
                                 <span className="bg-purple-500/20 text-purple-300 px-1.5 rounded text-[10px] font-bold">SLANG</span>
                                 <span>12 votes • cryptodegen42</span>
                              </div>
                              <p className="text-sm pl-5">ngmi energy detected</p>
                           </div>
                           <div className="rounded-xl border border-white/5 bg-white/[0.01] p-4">
                              <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                                 <Check className="h-3 w-3 text-emerald-500" />
                                 <span className="bg-blue-500/20 text-blue-300 px-1.5 rounded text-[10px] font-bold">MEMORY</span>
                                 <span>31 votes • brainlord</span>
                              </div>
                              <p className="text-sm pl-5">Remember the great pump of epoch 3? We hit $50M mcap at 4am...</p>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
         )}
      </main>
    </div>
  );
}

// --- Sub-Components ---

function ChatInterface({
  messages,
  chatInput,
  isLoading,
  onClearChat,
  onChatInputChange,
  onSubmit
}: {
  messages: ChatMessage[];
  chatInput: string;
  isLoading: boolean;
  onClearChat: () => void;
  onChatInputChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
   const scrollRef = useRef<HTMLDivElement>(null);

   useEffect(() => {
     if (scrollRef.current) {
       scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
     }
   }, [messages, isLoading]);

   return (
      <>
         <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
            <div className="flex items-center gap-3">
               <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-pink-500/10 text-pink-500">
                  <BrainCircuit className="h-5 w-5" />
                  <span className="absolute right-0 top-0 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-black" />
               </div>
               <div>
                  <div className="font-semibold text-sm">The Brain</div>
                  <div className="text-xs text-muted-foreground">v5.0 • Transcendent</div>
               </div>
            </div>
            <div className="flex items-center gap-2">
               <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isLoading || messages.length === 0}
                  onClick={onClearChat}
                  className="h-8 gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-xs text-muted-foreground hover:text-foreground"
               >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
               </Button>
               {[1,2,3,4,5].map(i => (
                  <div key={i} className="h-4 w-1 rounded-full bg-emerald-500/20" style={{ height: `${(i % 3) * 4 + 8}px` }} />
               ))}
            </div>
         </div>

         <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
            {messages.map((message: ChatMessage) => (
               <div key={message.id} className={cn("flex flex-col gap-1 max-w-2xl", message.role === "user" ? "ml-auto items-end" : "items-start")}>
                  <div className={cn(
                     "text-xs font-medium mb-1 opacity-50",
                     message.role === "brain" ? "text-emerald-400" : "text-white"
                  )}>
                     {message.role === "brain" ? "The Brain" : "You"}
                  </div>
                  <div className={cn(
                     "rounded-2xl px-5 py-3 text-sm leading-relaxed",
                     message.role === "brain" 
                        ? "bg-emerald-500/10 text-emerald-100 border border-emerald-500/20" 
                        : "bg-white/10 text-white"
                  )}>
                     {message.content}
                  </div>
               </div>
            ))}
            {isLoading && (
               <div className="flex flex-col gap-1 max-w-2xl items-start">
                  <div className="text-xs font-medium mb-1 opacity-50 text-emerald-400">The Brain</div>
                  <div className="rounded-2xl px-5 py-3 bg-emerald-500/5 border border-emerald-500/10 text-emerald-100/50 text-sm animate-pulse">
                     Thinking...
                  </div>
               </div>
            )}
         </div>

         <div className="p-4 border-t border-white/5">
            <form onSubmit={onSubmit} className="relative">
               <Input 
                  value={chatInput}
                  onChange={(e) => onChatInputChange(e.target.value)}
                  placeholder="Message the Brain..."
                  className="h-14 rounded-xl border-white/5 bg-white/5 pl-5 pr-14 text-base focus-visible:ring-1 focus-visible:ring-emerald-500/50"
               />
               <Button 
                  type="submit" 
                  size="icon"
                  disabled={!chatInput.trim() || isLoading}
                  className="absolute right-2 top-2 h-10 w-10 rounded-lg bg-white/10 hover:bg-white/20 text-white"
               >
                  <Send className="h-4 w-4" />
               </Button>
            </form>
         </div>
      </>
   );
}

function StateSection({ title, icon, items, color }: { title: string, icon: string, items: string[] | undefined, color: string }) {
   if (!items?.length) return null;
   return (
      <div className="space-y-3">
         <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">
            <span>{icon}</span> {title}
         </div>
         <div className="space-y-2">
            {items.map((item, i) => (
               <div key={i} className={cn("rounded-lg border px-3 py-2 text-xs leading-relaxed", color)}>
                  {item}
               </div>
            ))}
         </div>
      </div>
   );
}

// --- Utils ---

function parseStorage<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function safeJson(response: Response) {
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function saveRemoteState(username: string, state: StudioState) {
  const response = await fetch("/api/state", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      polls: state.polls,
      entries: state.entries,
      messages: state.messages
    })
  });

  if (!response.ok) {
    const payload = (await safeJson(response)) as { error?: string };
    throw new Error(payload.error ?? "Failed to save remote state");
  }
}

function useDebouncedPersist<T>(key: string, value: T, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      window.localStorage.setItem(key, JSON.stringify(value));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [enabled, key, value]);
}
