import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageSquare, Send } from "lucide-react";
import toast from "react-hot-toast";

import {
  getOrderChatMessages,
  sendOrderChatMessage,
  type OrderChatMessage
} from "../../services/member.service";
import { getAppSocket } from "../../services/socket";
import { formatDateTime } from "../../utils/memberUi";

type TypingPayload = {
  orderId: string;
  isTyping: boolean;
  user: {
    id: string;
    name?: string;
    email?: string;
  };
};

export function OrderChatPanel({
  orderId,
  currentUserId
}: {
  orderId: string;
  currentUserId: string;
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});

  const chatQuery = useQuery({
    queryKey: ["member", "order", orderId, "chat"],
    queryFn: () => getOrderChatMessages(orderId)
  });

  const sendMutation = useMutation({
    mutationFn: (body: string) => sendOrderChatMessage(orderId, body),
    onSuccess: () => {
      setDraft("");
      getAppSocket().emit("chat:typing", { orderId, isTyping: false });
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string } } };
      toast.error(axiosError.response?.data?.message || "Could not send the message");
    }
  });

  useEffect(() => {
    const socket = getAppSocket();
    if (!socket.connected) {
      socket.connect();
    }

    const handleIncomingMessage = (message: OrderChatMessage) => {
      if (message.orderId !== orderId) {
        return;
      }

      queryClient.setQueryData<{ items: OrderChatMessage[] } | undefined>(
        ["member", "order", orderId, "chat"],
        (current) => {
          const items = current?.items ?? [];
          if (items.some((item) => item.id === message.id)) {
            return current;
          }

          return {
            items: [...items, message]
          };
        }
      );
    };

    const handleTyping = (payload: TypingPayload) => {
      if (payload.orderId !== orderId || payload.user.id === currentUserId) {
        return;
      }

      setTypingUsers((current) => {
        if (!payload.isTyping) {
          const next = { ...current };
          delete next[payload.user.id];
          return next;
        }

        return {
          ...current,
          [payload.user.id]: payload.user.name || payload.user.email || "Someone"
        };
      });
    };

    socket.on("chat:message", handleIncomingMessage);
    socket.on("chat:typing", handleTyping);

    return () => {
      socket.off("chat:message", handleIncomingMessage);
      socket.off("chat:typing", handleTyping);
    };
  }, [currentUserId, orderId, queryClient]);

  useEffect(() => {
    const socket = getAppSocket();
    if (!draft.trim()) {
      socket.emit("chat:typing", { orderId, isTyping: false });
      return;
    }

    socket.emit("chat:typing", { orderId, isTyping: true });
    const timeout = window.setTimeout(() => {
      socket.emit("chat:typing", { orderId, isTyping: false });
    }, 1200);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [draft, orderId]);

  const typingLabel = useMemo(() => {
    const names = Object.values(typingUsers);
    if (names.length === 0) {
      return null;
    }

    return `${names.join(", ")} ${names.length === 1 ? "is" : "are"} typing...`;
  }, [typingUsers]);

  const messages = chatQuery.data?.items ?? [];

  return (
    <article className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="rounded-2xl bg-primary/10 p-3 text-primary">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-slate-900">Order chat</h3>
          <p className="mt-1 text-sm text-slate-500">
            Coordinate schedule updates, handoffs, and issue details with the other party.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-[28px] border border-slate-200 bg-slate-50 p-4">
          {chatQuery.isPending ? (
            <div className="space-y-3">
              <div className="h-16 animate-pulse rounded-3xl bg-white" />
              <div className="h-16 animate-pulse rounded-3xl bg-white" />
            </div>
          ) : messages.length ? (
            messages.map((message) => {
              const isMine = message.sender.id === currentUserId;

              if (message.type === "SYSTEM") {
                return (
                  <div
                    key={message.id}
                    className="rounded-3xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-500"
                  >
                    <p className="font-medium text-slate-700">{message.body}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                      {formatDateTime(message.createdAt)}
                    </p>
                  </div>
                );
              }

              return (
                <div
                  key={message.id}
                  className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-[24px] px-4 py-3 text-sm shadow-sm ${
                      isMine ? "bg-primary text-white" : "border border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${isMine ? "text-white/80" : "text-slate-400"}`}>
                      {isMine ? "You" : message.sender.name}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap leading-6">{message.body}</p>
                    <p className={`mt-2 text-xs ${isMine ? "text-white/70" : "text-slate-400"}`}>
                      {formatDateTime(message.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
              No messages yet. Start the conversation if you need to coordinate this order.
            </div>
          )}
        </div>

        <div className="min-h-5 text-xs font-medium text-slate-400">
          {typingLabel ?? ""}
        </div>

        <form
          className="flex flex-col gap-3 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            const body = draft.trim();
            if (!body) {
              return;
            }
            sendMutation.mutate(body);
          }}
        >
          <textarea
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => getAppSocket().emit("chat:typing", { orderId, isTyping: false })}
            placeholder="Type a message for the renter/owner..."
            className="min-h-[108px] flex-1 rounded-[24px] border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sendMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-[24px] bg-primary px-5 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sendMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Send
          </button>
        </form>
      </div>
    </article>
  );
}
