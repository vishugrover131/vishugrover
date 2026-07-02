import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Chat() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    api
      .getMessages(matchId)
      .then(({ messages }) => setMessages(messages))
      .catch((err) => setError(err.message));
  }, [matchId]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('match:join', matchId);
    const handler = (message) => {
      if (message.match === matchId) setMessages((m) => [...m, message]);
    };
    socket.on('message:new', handler);
    return () => socket.off('message:new', handler);
  }, [socket, matchId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const draft = text;
    setText('');
    try {
      await api.sendMessage(matchId, draft);
    } catch (err) {
      setError(err.message);
      setText(draft);
    }
  }

  return (
    <div className="page chat-page">
      <h1>Chat</h1>
      {error && <div className="error">{error}</div>}
      <div className="chat-window">
        {messages.map((m) => (
          <div
            key={m._id}
            className={`chat-bubble ${m.sender === user.id ? 'mine' : 'theirs'}`}
          >
            {m.text}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <form className="chat-input" onSubmit={handleSend}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say hi..."
          maxLength={2000}
        />
        <button className="btn-primary" type="submit">
          Send
        </button>
      </form>
    </div>
  );
}
