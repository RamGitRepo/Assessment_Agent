// src/App.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import duotoneDark from "react-syntax-highlighter/dist/cjs/styles/prism/duotone-dark";
import duotoneLight from "react-syntax-highlighter/dist/cjs/styles/prism/duotone-light";
import {
  MessageSquare,
  Send,
  Copy,
  Check,
  Trash2,
  Moon,
  Sun,
  ArrowDown,
} from "lucide-react";

const cn = (...classes) => classes.filter(Boolean).join(" ");

function Markdown({ children, theme }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code({ inline, className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || "");
          if (!inline) {
            return (
              <SyntaxHighlighter
                style={theme === "dark" ? duotoneDark : duotoneLight}
                language={match?.[1] || "bash"}
                PreTag="div"
                customStyle={{ margin: 0, borderRadius: 12, padding: 16, fontSize: 14 }}
                {...props}
              >
                {String(children).replace(/\n$/, "")}
              </SyntaxHighlighter>
            );
          }
          return (
            <code
              className={cn(
                "px-1.5 py-0.5 rounded-md text-sm",
                theme === "dark"
                  ? "bg-neutral-800 text-neutral-100"
                  : "bg-neutral-100 text-neutral-900"
              )}
              {...props}
            >
              {children}
            </code>
          );
        },
        a: ({ node, ...props }) => (
          <a 
            className="underline decoration-dashed underline-offset-4 focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-sm"
            target="_blank"
            rel="noopener noreferrer"
            {...props}
          />
        ),
        p: ({ node, ...props }) => <p className="leading-relaxed whitespace-pre-wrap" {...props} />,
        ul: ({ node, ...props }) => <ul className="list-disc list-inside space-y-1" {...props} />,
        ol: ({ node, ...props }) => <ol className="list-decimal list-inside space-y-1" {...props} />,
        li: ({ node, ...props }) => <li className="leading-relaxed" {...props} />,
        strong: ({ node, ...props }) => <strong className="font-semibold" {...props} />,
        blockquote: ({ node, ...props }) => (
          <blockquote
            className={cn(
              "border-l-4 pl-4 italic my-3",
              theme === "dark" ? "border-neutral-700" : "border-neutral-200"
            )}
            {...props}
          />
        ),
        table: ({ node, ...props }) => (
          <div className="w-full overflow-auto my-3">
            <table className="min-w-full text-sm" {...props} />
          </div>
        ),
        th: ({ node, ...props }) => <th className="text-left font-semibold p-2 border-b" {...props} />,
        td: ({ node, ...props }) => <td className="p-2 align-top" {...props} />,
      }}
    >
      {children}
    </ReactMarkdown>
  );
}

export default function App() {
  const prefersDark = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const [theme, setTheme] = useState(prefersDark ? "dark" : "light");
  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const listRef = useRef(null);
  const textareaRef = useRef(null);
  const bottomRef = useRef(null);

  const api = useMemo(
    () => axios.create({ baseURL: import.meta?.env?.VITE_API_BASE_URL || "http://localhost:8000", timeout: 60000 }),
    []
  );

  useEffect(() => {
    const storedCid = localStorage.getItem("cid") || uuidv4();
    localStorage.setItem("cid", storedCid);
    setConversationId(storedCid);
    const persisted = localStorage.getItem(`conv:${storedCid}`);
    if (persisted) {
      try { setMessages(JSON.parse(persisted)); } catch {}
    }
  }, []);

  useEffect(() => {
    if (!conversationId) return;
    localStorage.setItem(`conv:${conversationId}`, JSON.stringify(messages));
  }, [messages, conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, [question]);

  const addMessage = (role, content) => setMessages((prev) => [...prev, { id: crypto.randomUUID ? crypto.randomUUID() : uuidv4(), role, content, ts: Date.now() }]);

  const handleSend = async () => {
    const trimmed = question.trim();
    if (!trimmed || isLoading) return;
    addMessage("user", trimmed);
    setQuestion("");
    setIsLoading(true);
    try {
      const resData = await api.get("/plan/C-1007-A1/investigate", { Question: trimmed, conversation_id: conversationId });
      const { plan, cadence, expected_per_period, invoice } = resData;

  // Convert object to a string suitable for Markdown
  const assistantText = `
**Plan ID:** ${plan.plan_id}
**Customer:** ${plan.customer_name}
**Total Value:** ${plan.total_value} ${plan.currency}
**Cadence:** ${cadence}
**Expected per Period:** ${expected_per_period} ${plan.currency}
**Notes:** ${plan.notes}

**Invoices:**
${invoice.map(inv => `- ${inv.invoice_id}: ${inv.amount_invoiced} ${inv.currency} (${inv.status})`).join("\n")}
  `;

  addMessage("assistant", assistantText);
    } catch (e) {
      console.error(e);
      addMessage("assistant", "❌ Sorry—something went wrong calling the API. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearConversation = () => {
    setMessages([]);
    localStorage.removeItem(`conv:${conversationId}`);
    setQuestion("");
    setShowConfirm(false);
  };

  const copyToClipboard = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {}
  };

  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    setShowScrollBtn(!nearBottom);
  };

  return (
    <div
      className={cn(
        "min-h-screen w-full font-sans",
        theme === "dark"
          ? "bg-neutral-950 text-neutral-100"
          : "bg-gradient-to-br from-gray-50 via-purple-50 to-indigo-50 text-neutral-900"
      )}
    >
      <header
        className={cn(
          "sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-white/60",
          theme === "dark" ? "bg-neutral-900/60" : "bg-white/60",
          "border-b",
          theme === "dark" ? "border-neutral-800" : "border-neutral-200"
        )} 
      >
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "size-8 rounded-xl grid place-items-center",
                theme === "dark" ? "bg-gradient-to-br from-indigo-600 to-fuchsia-600" : "bg-gradient-to-br from-indigo-500 to-pink-500"
              )}
            >
              <MessageSquare className="size-4 text-white" />
            </div>
            <div className="leading-tight">
              <h1 className="text-base font-semibold">Cyber Advisor Assistant</h1>
              <p className="text-xs opacity-70">Conversation ID: {conversationId.slice(0, 8)}…</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowConfirm(true)}
              className={cn("inline-flex items-center gap-2 h-9 px-3 rounded-xl border text-sm", theme === "dark" ? "bg-neutral-900 border-neutral-800 hover:bg-neutral-800" : "bg-white border-neutral-200 hover:bg-neutral-100")}
            >
              <Trash2 className="size-4" />
              Clear
            </button>
            <button
              onClick={toggleTheme}
              className={cn("inline-flex items-center justify-center h-9 w-9 rounded-xl border", theme === "dark" ? "bg-neutral-900 border-neutral-800 hover:bg-neutral-800" : "bg-white border-neutral-200 hover:bg-neutral-100")}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4">
        <div
          ref={listRef}
          onScroll={onScroll}
          className={cn("mt-4 mb-24 overflow-y-auto","h-[calc(100vh-14rem)] md:h-[calc(100vh-12rem)]", theme === "dark" ? "scrollbar-thin scrollbar-thumb-neutral-800" : "scrollbar-thin scrollbar-thumb-neutral-300")}
        >
          {messages.length === 0 && !isLoading ? (
            <div className={cn("mt-20 p-6 rounded-2xl border text-center", theme === "dark" ? "border-neutral-800" : "border-neutral-200")}>              
              <h2 className="text-lg font-semibold">Welcome 👋</h2>
              <p className="mt-1 text-sm opacity-80">Ask security questions, get architecture advice, or paste error logs.</p>
              <div className="grid sm:grid-cols-3 gap-3 mt-6 text-left">
                {["Summarise this vulnerability report","Explain this SIEM rule like I'm five","Help me harden an S3 bucket"].map((ex, i) => (
                  <button key={i} onClick={() => setQuestion(ex)} className={cn("rounded-2xl p-4 border text-sm hover:shadow-sm transition", theme === "dark" ? "border-neutral-800 hover:bg-neutral-900" : "border-neutral-200 hover:bg-white")}>{ex}</button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="space-y-4 mt-4">
            {messages.map((m) => (
              <MessageBubble key={m.id} msg={m} theme={theme} onCopy={() => copyToClipboard(m.id, m.content)} copied={copiedId === m.id} />
            ))}
            {isLoading && (<AssistantTyping theme={theme} />)}
            <div ref={bottomRef} />
          </div>
        </div>
        {showScrollBtn && (
          <button
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
            className={cn("fixed bottom-28 right-6 md:right-[calc(50%-32rem)] h-10 w-10 rounded-full shadow-lg inline-flex items-center justify-center border", theme === "dark" ? "bg-neutral-900 border-neutral-800 hover:bg-neutral-800" : "bg-white border-neutral-200 hover:bg-neutral-100")}
          >
            <ArrowDown className="size-4" />
          </button>
        )}
      </main>

      {showConfirm && (
        <div className="fixed inset-0 z-20 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowConfirm(false)} />
          <div className={cn("relative z-30 w-full max-w-sm rounded-2xl p-6 shadow-xl border", theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200")}
            role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title" className="text-lg font-semibold">Clear conversation?</h3>
            <p className="text-sm opacity-80 mt-2">This will permanently remove all messages from this session.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setShowConfirm(false)} className={cn("px-4 py-2 rounded-xl border", theme === "dark" ? "border-neutral-700 hover:bg-neutral-900" : "border-neutral-300 hover:bg-neutral-100")}>Cancel</button>
              <button onClick={clearConversation} className="px-4 py-2 rounded-xl bg-red-600 text-white hover:bg-red-500">Clear</button>
            </div>
          </div>
        </div>
      )}

      <footer className="fixed inset-x-0 bottom-0">
        <div className="max-w-4xl mx-auto px-4 pb-4">
          <div className={cn("rounded-2xl border p-2 shadow-sm", theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200")}>            
            <div className="flex items-end gap-2">
              <textarea ref={textareaRef} rows={1} value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={handleKeyDown} placeholder="Ask me anything…" className={cn("flex-1 resize-none bg-transparent outline-none text-base leading-6 placeholder:opacity-60 p-3", theme === "dark" ? "text-neutral-100" : "text-neutral-900")} />
              <button onClick={handleSend} disabled={!question.trim()} className={cn("inline-flex items-center gap-2 h-11 px-4 rounded-xl font-medium transition focus:outline-none focus:ring-2 focus:ring-offset-2", theme === "dark" ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-500 focus:ring-offset-neutral-950 disabled:opacity-50" : "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-500 focus:ring-offset-white disabled:opacity-50")}><><Send className="size-4" /> Send</></button>
            </div>
            <div className="flex items-center justify-between px-2 pt-1">
              <p className="text-xs opacity-70">Press <kbd className="px-1 py-0.5 rounded border">Enter</kbd> to send • <kbd className="px-1 py-0.5 rounded border">Shift</kbd> + <kbd className="px-1 py-0.5 rounded border">Enter</kbd> for a new line</p>
              <p className="text-[11px] opacity-60">Demo build · {new Date().toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Avatar({ role, theme }) {
  const isUser = role === "user";
  return (
    <div
      className={cn(
        "size-9 rounded-xl grid place-items-center flex-none select-none",
        isUser
          ? "bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white"
          : theme === "dark"
          ? "bg-neutral-800 text-neutral-200"
          : "bg-neutral-100 text-neutral-700"
      )}
    >
      {isUser ? "You" : "AI"}
    </div>
  );
}

function MessageBubble({ msg, theme, onCopy, copied }) {
  const isUser = msg.role === "user";
  return (
    <div className={cn("flex gap-3", isUser ? "justify-end" : "justify-start")}>      
      {!isUser && <Avatar role={msg.role} theme={theme} />}

      <div className="max-w-[80%]">
        <div
          className={cn(
            "rounded-2xl p-3 md:p-4 border",
            isUser
              ? "bg-gradient-to-br from-indigo-600 to-fuchsia-600 text-white border-transparent"
              : theme === "dark"
              ? "bg-neutral-900 border-neutral-800"
              : "bg-white border-neutral-200"
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
          ) : (
            <Markdown theme={theme}>{msg.content}</Markdown>
          )}
        </div>

        <div className="flex items-center gap-2 mt-1">
          <span className="text-[11px] opacity-60">
            {new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>

          {!isUser && (
            <button
              onClick={onCopy}
              className={cn(
                "inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-md border",
                theme === "dark"
                  ? "border-neutral-800 hover:bg-neutral-900"
                  : "border-neutral-200 hover:bg-neutral-100"
              )}
              aria-label="Copy message"
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
      </div>

      {isUser && <Avatar role={msg.role} theme={theme} />}
    </div>
  );
}

function AssistantTyping({ theme }) {
  const dotClass = theme === "dark" ? "bg-neutral-500" : "bg-neutral-400";
  return (
    <div className="flex gap-3">
      <Avatar role="assistant" theme={theme} />
      <div
        className={cn(
          "rounded-2xl p-3 md:p-4 border w-[220px]",
          theme === "dark" ? "bg-neutral-900 border-neutral-800" : "bg-white border-neutral-200"
        )}
      >
        <div className="flex items-center gap-2">
          <span className="text-sm opacity-80">Thinking</span>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={cn("inline-block w-2 h-2 rounded-full animate-bounce", dotClass)}
              style={{ animationDelay: `${i * 140}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
