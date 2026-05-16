import { useState, useRef, useEffect } from "react";
import { Send, Bot, User, Sparkles, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type MessageRole = "user" | "model";

interface Message {
  role: MessageRole;
  text: string;
}

const SUGGESTED_QUESTIONS = [
  "Which products are at risk of running out?",
  "What should I reorder this week?",
  "Which items are overstocked?",
  "How is my inventory health overall?",
  "Which product has the highest stock value?",
];

async function sendChatMessage(
  message: string,
  history: { role: MessageRole; parts: { text: string }[] }[]
): Promise<string> {
  const res = await fetch("/api/agent/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Failed to get response");
  }
  const data = await res.json();
  return data.response as string;
}

function formatMarkdown(text: string) {
  // Simple markdown-like rendering
  return text
    .split("\n")
    .map((line, i) => {
      if (line.startsWith("**") && line.endsWith("**"))
        return <p key={i} className="font-semibold">{line.slice(2, -2)}</p>;
      if (line.startsWith("- "))
        return <li key={i} className="ml-4 list-disc">{line.slice(2)}</li>;
      if (line.startsWith("# "))
        return <h3 key={i} className="font-bold text-base mt-2">{line.slice(2)}</h3>;
      if (line === "") return <br key={i} />;
      return <p key={i}>{line}</p>;
    });
}

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const buildHistory = (msgs: Message[]) =>
    msgs.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));

  const handleSend = async (text?: string) => {
    const messageText = (text ?? input).trim();
    if (!messageText || isLoading) return;

    const userMessage: Message = { role: "user", text: messageText };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);
    setError(null);

    try {
      const history = buildHistory(messages);
      const response = await sendChatMessage(messageText, history);
      setMessages([...newMessages, { role: "model", text: response }]);
    } catch (e: any) {
      setError(e.message ?? "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleReset = () => {
    setMessages([]);
    setError(null);
    setInput("");
    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="bg-primary text-primary-foreground p-2 rounded-lg">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              StockBot
            </h2>
            <p className="text-sm text-muted-foreground">Ask anything about your inventory</p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" /> New Chat
          </Button>
        )}
      </div>

      {/* Chat Area */}
      <Card className="flex-1 flex flex-col overflow-hidden p-0">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Welcome State */}
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center gap-6 py-8">
              <div className="bg-primary/10 text-primary p-4 rounded-full">
                <Bot className="h-10 w-10" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Hello! I'm StockBot 👋</h3>
                <p className="text-muted-foreground text-sm mt-1 max-w-md">
                  I have real-time access to your inventory data. Ask me anything about your stock levels, risks, or what to reorder.
                </p>
              </div>
              <div className="flex flex-col gap-2 w-full max-w-md">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Suggested questions</p>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSend(q)}
                    className="text-sm text-left px-4 py-2.5 rounded-lg border bg-card hover:bg-muted transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg, i) => (
            <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "model" && (
                <div className="bg-primary text-primary-foreground p-1.5 rounded-full h-7 w-7 flex items-center justify-center flex-shrink-0 mt-1">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "bg-muted rounded-bl-sm"
                }`}
              >
                {msg.role === "model" ? (
                  <div className="space-y-0.5">{formatMarkdown(msg.text)}</div>
                ) : (
                  msg.text
                )}
              </div>
              {msg.role === "user" && (
                <div className="bg-secondary text-secondary-foreground p-1.5 rounded-full h-7 w-7 flex items-center justify-center flex-shrink-0 mt-1">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {/* Loading */}
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="bg-primary text-primary-foreground p-1.5 rounded-full h-7 w-7 flex items-center justify-center flex-shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-3">
                <div className="flex gap-1 items-center h-4">
                  <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" />
                </div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="text-center text-sm text-destructive bg-destructive/10 rounded-lg px-4 py-2">
              ⚠️ {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Area */}
        <div className="border-t p-3 bg-card">
          <div className="flex gap-2 items-end">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your inventory... (Enter to send)"
              rows={1}
              className="flex-1 resize-none bg-muted rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary min-h-[42px] max-h-32"
            />
            <Button
              onClick={() => handleSend()}
              disabled={!input.trim() || isLoading}
              size="icon"
              className="h-[42px] w-[42px] rounded-xl flex-shrink-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2 text-center">
            StockBot has real-time access to your inventory data
          </p>
        </div>
      </Card>
    </div>
  );
}
