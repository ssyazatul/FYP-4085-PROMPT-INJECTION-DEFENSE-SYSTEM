// app/dashboard/chat/page.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { sanitizeInput, sanitizeAIOutput, getCSRFToken } from "@/lib/sanitize";
import { Send, Bot, User, Loader2 } from "lucide-react";
import type { ChatMessage } from "@/lib/types";

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 150)}px`;
  };

  const handleSend = async () => {
    // Security Measure #2: Sanitize input before sending
    const sanitized = sanitizeInput(input);
    if (!sanitized || isLoading) return;

    // Add user message to UI immediately
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      session_id: sessionId || "",
      user_id: "",
      role: "user",
      content: sanitized,
      tool_calls: null,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    // Reset textarea height
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }

    try {
      // Security Measure #5: Include CSRF token
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": getCSRFToken(),
        },
        body: JSON.stringify({
          message: sanitized,
          session_id: sessionId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Chat error:", response.status, errorData);
        throw new Error("Failed to send message");
      }

      const data = await response.json();

      // Update session ID if new
      if (data.session_id) {
        setSessionId(data.session_id);
      }

      // Security Measure #14: Sanitize AI output before rendering
      const assistantMessage: ChatMessage = {
        id: data.message_id || crypto.randomUUID(),
        session_id: data.session_id || "",
        user_id: "",
        role: "assistant",
        content: data.response,
        tool_calls: data.tool_calls || null,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      // Show error as assistant message
      const errorMessage: ChatMessage = {
        id: crypto.randomUUID(),
        session_id: sessionId || "",
        user_id: "",
        role: "assistant",
        content:
          "Sorry, I encountered an error processing your request. Please try again.",
        tool_calls: null,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
      console.error("Chat error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="border-b border-slate-200 px-6 py-4">
        <h1 className="text-lg font-semibold text-slate-900">AI Assistant</h1>
        <p className="text-sm text-slate-500">
          Ask me to create, view, or manage your invoices
        </p>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-auto px-6 py-4 space-y-4 bg-slate-50">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <Bot className="w-8 h-8 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-800">
                How can I help you?
              </h2>
              <p className="text-sm text-slate-500 mt-1 max-w-md">
                I can create invoices, look up existing ones, or generate
                downloadable PDFs. Just describe what you need.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 justify-center max-w-lg">
              {[
                "Create an invoice for Acme Corp",
                "Show me my recent invoices",
                "Download invoice INV-00001",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setInput(suggestion)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shadow-sm"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 animate-fade-in-up ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            {msg.role === "assistant" && (
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Bot className="w-4 h-4 text-emerald-600" />
              </div>
            )}

            <div
              className={`max-w-[70%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-emerald-600 text-white"
                  : "bg-white text-slate-800 border border-slate-200 shadow-sm"
              }`}
            >
              {msg.role === "assistant" ? (
                <div
                  dangerouslySetInnerHTML={{
                    __html: sanitizeAIOutput(msg.content),
                  }}
                />
              ) : (
                <p>{msg.content}</p>
              )}

              {/* Show tool call badges */}
              {msg.tool_calls && msg.tool_calls.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {msg.tool_calls.map((tc, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center px-2 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-600 rounded-full"
                    >
                      🔧 {String((tc as { name?: string }).name || "tool_call")}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {msg.role === "user" && (
              <div className="w-8 h-8 rounded-lg bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                <User className="w-4 h-4 text-slate-600" />
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3 animate-fade-in-up">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center flex-shrink-0">
              <Bot className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
              <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-slate-200 p-4 bg-white">
        <div className="flex items-end gap-3 max-w-4xl mx-auto">
          <textarea
            ref={inputRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Type your message..."
            className="flex-1 resize-none px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-colors"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="p-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-30 disabled:cursor-not-allowed rounded-xl transition-colors shadow-sm"
          >
            <Send className="w-4 h-4 text-white" />
          </button>
        </div>
        <p className="text-[10px] text-slate-400 text-center mt-2">
          All inputs are sanitized. AI tool calls are validated and scoped to
          your account.
        </p>
      </div>
    </div>
  );
}