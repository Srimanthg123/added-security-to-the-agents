import { useEffect, useState } from "react";
import { streamChatMessage } from "./apiService";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Props {
  getAccessTokenSilently: () => Promise<string>;
}

export default function ChatComponent({ getAccessTokenSilently }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Create new session on load
  useEffect(() => {
    fetch("http://localhost:8000/new-session")
      .then((res) => res.json())
      .then((data) => {
        setSessionId(data.session_id);
        setMessages([
          {
            role: "assistant",
            content: "Hello! How can I help you plan your trip?",
          },
        ]);
      });
  }, []);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = input;
    setInput("");
    setIsLoading(true);

    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);

    const token = await getAccessTokenSilently();

    try {
      await streamChatMessage(
        userMessage,
        sessionId,
        token,
        (chunk) => {
          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];

            if (last?.role === "assistant") {
              last.content += chunk;
            } else {
              updated.push({ role: "assistant", content: chunk });
            }

            return updated;
          });
        }
      );
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "❌ Error receiving response." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 700, margin: "0 auto" }}>
      <div style={{ minHeight: 300 }}>
        {messages.map((m, i) => (
          <p key={i}>
            <strong>{m.role === "user" ? "You" : "Agent"}:</strong>{" "}
            {m.content}
          </p>
        ))}
      </div>

      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Ask about your trip..."
        style={{ width: "80%" }}
      />
      <button onClick={sendMessage} disabled={isLoading}>
        Send
      </button>
    </div>
  );
}
