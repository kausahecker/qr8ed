"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { MessageCircle, Send, ArrowLeft, User, Users, Plus, Search, X } from "lucide-react";
import AppShell from "@/components/app-shell";

type UserInfo = { id: string; name: string | null; image: string | null };
type MessageData = { id: string; content: string; createdAt: string; sender: UserInfo; senderId: string };
type ConversationData = {
  id: string; isGroup: boolean; name: string; image: string | null;
  members: UserInfo[];
  lastMessage: { content: string; senderName: string | null; createdAt: string; senderId: string } | null;
  unread: boolean;
};

export default function ChatPage() {
  const [conversations, setConversations] = useState<ConversationData[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageData[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [friends, setFriends] = useState<UserInfo[]>([]);
  const [friendSearch, setFriendSearch] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const activeConvRef = useRef<string | null>(null);

  useEffect(() => { activeConvRef.current = activeConv; }, [activeConv]);

  const loadConversations = useCallback(() => {
    fetch("/api/chat").then((r) => r.json()).then((d) => {
      setConversations(d.conversations ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadConversations();
    const interval = setInterval(loadConversations, 5000);
    return () => clearInterval(interval);
  }, [loadConversations]);

  const loadMessages = useCallback((convId: string) => {
    setLoadingMessages(true);
    fetch(`/api/chat/${convId}/messages`).then((r) => r.json()).then((d) => {
      setMessages(d.messages ?? []);
      setLoadingMessages(false);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }).catch(() => setLoadingMessages(false));
  }, []);

  const pollNewMessages = useCallback(() => {
    const convId = activeConvRef.current;
    if (!convId) return;
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last) {
        fetch(`/api/chat/${convId}/messages?after=${encodeURIComponent(last.createdAt)}`).then((r) => r.json()).then((d) => {
          if (d.messages?.length) {
            setMessages((p) => {
              const ids = new Set(p.map((m) => m.id));
              const newMsgs = (d.messages as MessageData[]).filter((m) => !ids.has(m.id));
              if (newMsgs.length) {
                setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
                return [...p, ...newMsgs];
              }
              return p;
            });
          }
        }).catch(() => {});
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (activeConv) {
      loadMessages(activeConv);
      pollRef.current = setInterval(pollNewMessages, 3000);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [activeConv, loadMessages, pollNewMessages]);

  function openConversation(convId: string) {
    setActiveConv(convId);
    setShowNewChat(false);
  }

  async function startChat(userId: string) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds: [userId] }),
    });
    const d = await res.json();
    if (d.conversation) {
      loadConversations();
      setActiveConv(d.conversation.id);
      setShowNewChat(false);
      setFriendSearch("");
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !activeConv || sending) return;
    setSending(true);
    const content = input.trim();
    setInput("");
    try {
      const res = await fetch(`/api/chat/${activeConv}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const d = await res.json();
      if (d.message) {
        setMessages((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          return ids.has(d.message.id) ? prev : [...prev, d.message];
        });
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        loadConversations();
      }
    } catch {}
    setSending(false);
  }

  function openNewChat() {
    setShowNewChat(true);
    setActiveConv(null);
    fetch("/api/friends").then((r) => r.json()).then((d) => setFriends(d.friends ?? [])).catch(() => {});
  }

  const filteredFriends = friends.filter((f) =>
    !friendSearch || f.name?.toLowerCase().includes(friendSearch.toLowerCase())
  );

  const activeConversation = conversations.find((c) => c.id === activeConv);

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 60000) return "now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    if (diff < 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  return (
    <AppShell>
      <div className="flex h-full">
        {/* Conversation list */}
        <div className={`w-full sm:w-80 shrink-0 border-r border-border flex flex-col ${activeConv || showNewChat ? "hidden sm:flex" : "flex"}`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h2 className="text-lg font-bold tracking-tight">Chat</h2>
            <button
              onClick={openNewChat}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-16">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center px-4">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface ring-1 ring-border">
                  <MessageCircle className="h-8 w-8 text-muted" />
                </div>
                <p className="text-sm font-medium">No conversations yet</p>
                <p className="mt-1.5 text-xs text-muted-foreground">Start a chat with one of your friends</p>
                <button
                  onClick={openNewChat}
                  className="mt-4 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
                >
                  New chat
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => openConversation(conv.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-hover ${activeConv === conv.id ? "bg-surface-hover" : ""}`}
                  >
                    <div className="relative shrink-0">
                      {conv.image ? (
                        <img src={conv.image} alt="" className="h-11 w-11 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted">
                          {conv.isGroup ? <Users className="h-5 w-5" /> : <User className="h-5 w-5" />}
                        </div>
                      )}
                      {conv.unread && (
                        <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-accent border-2 border-background" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className={`text-sm truncate ${conv.unread ? "font-semibold" : "font-medium"}`}>{conv.name}</p>
                        {conv.lastMessage && (
                          <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{formatTime(conv.lastMessage.createdAt)}</span>
                        )}
                      </div>
                      {conv.lastMessage ? (
                        <p className={`truncate text-xs mt-0.5 ${conv.unread ? "text-foreground" : "text-muted-foreground"}`}>
                          {conv.lastMessage.content}
                        </p>
                      ) : (
                        <p className="text-xs text-muted mt-0.5">No messages yet</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Chat area / New chat picker */}
        <div className={`flex-1 flex flex-col ${!activeConv && !showNewChat ? "hidden sm:flex" : "flex"}`}>
          {showNewChat ? (
            <>
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
                <button onClick={() => setShowNewChat(false)} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground transition-colors sm:hidden">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h3 className="text-sm font-semibold">New chat</h3>
              </div>
              <div className="px-4 pt-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search friends..."
                    value={friendSearch}
                    onChange={(e) => setFriendSearch(e.target.value)}
                    className="w-full rounded-xl ring-1 ring-border bg-surface py-2 pl-9 pr-9 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
                  />
                  {friendSearch && (
                    <button onClick={() => setFriendSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-border mt-2">
                {filteredFriends.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center px-4">
                    <p className="text-sm text-muted-foreground">{friends.length === 0 ? "Add friends first to start chatting" : "No friends match your search"}</p>
                  </div>
                ) : (
                  filteredFriends.map((f) => (
                    <button key={f.id} onClick={() => startChat(f.id)} className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover">
                      {f.image ? (
                        <img src={f.image} alt="" className="h-10 w-10 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
                          <User className="h-5 w-5" />
                        </div>
                      )}
                      <p className="text-sm font-medium">{f.name ?? "Unknown"}</p>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : activeConv && activeConversation ? (
            <>
              {/* Chat header */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0">
                <button onClick={() => setActiveConv(null)} className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground transition-colors sm:hidden">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                {activeConversation.image ? (
                  <img src={activeConversation.image} alt="" className="h-9 w-9 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface ring-1 ring-border text-muted">
                    {activeConversation.isGroup ? <Users className="h-4 w-4" /> : <User className="h-4 w-4" />}
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold">{activeConversation.name}</p>
                  {activeConversation.isGroup && (
                    <p className="text-[10px] text-muted-foreground">{activeConversation.members.length + 1} members</p>
                  )}
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4">
                {loadingMessages ? (
                  <div className="flex justify-center py-16">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-accent" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <p className="text-sm text-muted-foreground">No messages yet. Say hi!</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {messages.map((msg, i) => {
                      const isMe = msg.sender.id === undefined; // will check below
                      const prevMsg = messages[i - 1];
                      const showSender = !prevMsg || prevMsg.senderId !== msg.senderId ||
                        new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 300000;
                      const showDate = !prevMsg || new Date(msg.createdAt).toDateString() !== new Date(prevMsg.createdAt).toDateString();

                      return (
                        <div key={msg.id}>
                          {showDate && (
                            <div className="flex justify-center my-4">
                              <span className="text-[10px] text-muted-foreground bg-surface px-3 py-1 rounded-full">
                                {new Date(msg.createdAt).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                              </span>
                            </div>
                          )}
                          <MessageBubble msg={msg} showSender={showSender} />
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Input */}
              <form onSubmit={sendMessage} className="shrink-0 border-t border-border px-4 py-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 rounded-xl ring-1 ring-border bg-surface py-2.5 px-4 text-sm text-foreground placeholder:text-muted outline-none transition-all focus:ring-accent"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || sending}
                    className="rounded-xl bg-accent p-2.5 text-white transition-opacity hover:opacity-90 disabled:opacity-30"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface ring-1 ring-border">
                <MessageCircle className="h-8 w-8 text-muted" />
              </div>
              <p className="text-sm font-medium">Select a conversation</p>
              <p className="mt-1.5 text-xs text-muted-foreground">Choose a chat from the sidebar or start a new one</p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function MessageBubble({ msg, showSender }: { msg: MessageData; showSender: boolean }) {
  return (
    <div className={`flex gap-2.5 ${showSender ? "mt-3" : "mt-0.5"}`}>
      <div className="w-7 shrink-0">
        {showSender && (
          msg.sender.image ? (
            <img src={msg.sender.image} alt="" className="h-7 w-7 rounded-full ring-1 ring-border" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-hover ring-1 ring-border text-muted">
              <User className="h-3.5 w-3.5" />
            </div>
          )
        )}
      </div>
      <div className="min-w-0 flex-1">
        {showSender && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-xs font-semibold">{msg.sender.name ?? "Unknown"}</span>
            <span className="text-[10px] text-muted-foreground">
              {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
        )}
        <p className="text-sm text-foreground/90 leading-relaxed break-words">{msg.content}</p>
      </div>
    </div>
  );
}
