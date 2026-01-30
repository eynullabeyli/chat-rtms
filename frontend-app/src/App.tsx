import { useState, useRef, useEffect, FormEvent } from 'react';
import { useChatSocket, ConnectionStatus } from './hooks/useChatSocket';
import { IMessage, VALIDATION } from '@shared/types';
import './App.css';

// Font Awesome Imports
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faPaperPlane,
  faComments,
  faUser,
  faUsers,
  faCircle,
  faArrowRight,
  faExclamationCircle,
  faWifi
} from '@fortawesome/free-solid-svg-icons';

// WebSocket URL
const WS_URL = process.env.REACT_APP_WS_URL || 'ws://localhost:8080';

// Colors for avatars (Untitled UI Palette)
const AVATAR_COLORS = [
  '#7F56D9', // Primary
  '#06AED4', // Cyan
  '#F04438', // Error (Red)
  '#F79009', // Warning (Orange)
  '#12B76A', // Success (Green)
  '#EE46BC', // Pink
  '#6172F3', // Blue
  '#444CE7', // Indigo
];

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getInitials(name: string): string {
  return name.substring(0, 2).toUpperCase();
}

function getUserColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/* --- Components --- */

function StatusBadge({ status }: { status: ConnectionStatus }) {
  if (status === 'connected') {
    return (
      <div className="status-badge">
        <div className="status-dot"></div>
        <span>Connected</span>
      </div>
    );
  }

  const isError = status === 'disconnected' || status === 'reconnecting';
  return (
    <div className="status-badge" style={{
      background: isError ? 'var(--error-50)' : 'var(--gray-100)',
      color: isError ? 'var(--error-700)' : 'var(--gray-700)',
      borderColor: isError ? 'var(--error-200)' : 'var(--gray-200)'
    }}>
      <FontAwesomeIcon icon={status === 'reconnecting' ? faWifi : faExclamationCircle}
        pulse={status === 'reconnecting'} />
      <span style={{ marginLeft: 6 }}>
        {status === 'reconnecting' ? 'Reconnecting...' : 'Disconnected'}
      </span>
    </div>
  );
}

function MessageBubble({ message, isOwn }: { message: IMessage; isOwn: boolean }) {
  const userColor = getUserColor(message.user);

  return (
    <div className={`message-row ${isOwn ? 'is-own' : ''}`}>
      <div className="message-avatar" style={{ backgroundColor: userColor }}>
        {isOwn ? <FontAwesomeIcon icon={faUser} /> : getInitials(message.user)}
      </div>

      <div className="message-content">
        <div className="message-meta">
          {!isOwn && <span className="sender-name">{message.user}</span>}
          <span className="timestamp">{formatTime(message.timestamp)}</span>
        </div>
        <div className="message-bubble">
          {message.content}
        </div>
      </div>
    </div>
  );
}

interface VisualUser {
  name: string;
  status: 'stable' | 'entering' | 'exiting';
}

function UserSidebar({ users, currentUser }: { users: string[]; currentUser: string }) {
  const [visualUsers, setVisualUsers] = useState<VisualUser[]>([]);
  const prevUsersRef = useRef<string[]>([]);

  useEffect(() => {
    const currentUsersSet = new Set(users);
    const prevUsersSet = new Set(prevUsersRef.current);

    // Determine Added and Removed
    const added = users.filter(u => !prevUsersSet.has(u));
    const removed = prevUsersRef.current.filter(u => !currentUsersSet.has(u));
    const stable = users.filter(u => prevUsersSet.has(u));

    setVisualUsers(currentList => {
      const nextList: VisualUser[] = [];
      const currentMap = new Map(currentList.map(u => [u.name, u]));

      // 1. Process users who are currently in the incoming list (users)
      users.forEach(user => {
        const existing = currentMap.get(user);
        if (existing) {
          // If it was exiting but now came back, make it stable immediately
          nextList.push({ name: user, status: 'stable' });
        } else {
          // It's a brand new user -> entering
          // But if it's the INITIAL load (prev was empty), maybe don't animate?
          // Using 'entering' for all ensures validation. 
          nextList.push({ name: user, status: 'entering' });
        }
      });

      // 2. Process users who were in the list but are now removed
      // We check the PREVIOUS visual list for items that are NOT in the new 'users' list
      currentList.forEach(item => {
        if (!currentUsersSet.has(item.name)) {
          // If it's already exiting, keep it. If stable/entering, mark exiting.
          nextList.push({ name: item.name, status: 'exiting' });
        }
      });

      // Sort: This is tricky if we append exiting users at end.
      // Ideally, we want to maintain order. 
      // Simplified: Exiting users go to the bottom or stick around?
      // For a chat list, appended is fine. Or we can just let them be.
      // To match 'users' order + exiting ones:
      // The map construct above rebuilds list in 'users' order.
      // Exiting ones are appended. This causes jumps? 
      // It's better to keep exiting ones in place? Too hard for now. 
      // Appending exiting users is acceptable for a simple sidebar.

      return nextList;
    });

    // Cleanup timers
    const timer = setTimeout(() => {
      setVisualUsers(current => {
        // Remove 'exiting' items
        // Change 'entering' to 'stable'
        return current.filter(u => u.status !== 'exiting').map(u => ({
          ...u,
          status: 'stable'
        }));
      });
    }, 450); // Slightly longer than 400ms CSS animation

    prevUsersRef.current = users;

    return () => clearTimeout(timer);
  }, [users]);

  // Initial sync to avoid empty flash on mount (if users already exist)
  if (visualUsers.length === 0 && users.length > 0 && prevUsersRef.current.length === 0) {
    // Direct pass for first render? No, let effect handle it with 'entering'.
  }

  return (
    <aside className="user-sidebar">
      <div className="sidebar-header">
        <h2 className="sidebar-title">
          <FontAwesomeIcon icon={faUsers} className="sidebar-icon" />
          Active Users ({visualUsers.length})
        </h2>
      </div>
      <div className="sidebar-list">
        {visualUsers.length === 0 ? (
          <div className="no-users">Waiting for users...</div>
        ) : (
          visualUsers.map((item) => (
            <div
              key={item.name}
              className={`sidebar-user ${item.status === 'entering' ? 'entering' : ''} ${item.status === 'exiting' ? 'exiting' : ''} ${item.name === currentUser ? 'current' : ''}`}
            >
              <div className="user-avatar-small" style={{ backgroundColor: getUserColor(item.name) }}>
                {getInitials(item.name)}
              </div>
              <span className="sidebar-username">
                {item.name} {item.name === currentUser && '(You)'}
              </span>
              <div className="online-dot" />
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

/* --- Main App --- */

function App() {
  const [username, setUsername] = useState<string>('');
  const [messageInput, setMessageInput] = useState<string>('');
  const [isJoined, setIsJoined] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { messages, status, connectedUsers, error, sendMessage, joinChat, clearError } = useChatSocket({ url: WS_URL });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    if (username.trim().length >= VALIDATION.MIN_USERNAME_LENGTH) {
      setIsJoined(true);
      joinChat(username.trim()); // Notify server
    }
  };

  const handleSendMessage = (e: FormEvent) => {
    e.preventDefault();
    if (messageInput.trim() && status === 'connected') {
      sendMessage(username, messageInput);
      setMessageInput('');
    }
  };

  /* --- Render: Join Screen --- */
  if (!isJoined) {
    return (
      <div className="join-container">
        <div className="join-card animate-fade-in">
          <div className="logo-container">
            <div className="logo-icon">
              <FontAwesomeIcon icon={faComments} />
            </div>
          </div>

          <div className="join-header">
            <h1 className="join-title">Welcome</h1>
            <p className="join-subtitle">Enter your name to join chat.</p>
          </div>

          <form onSubmit={handleJoin}>
            <div className="form-group">
              <label htmlFor="username" className="label">Display name</label>
              <input
                id="username"
                className="input-field"
                placeholder="John Ive"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={VALIDATION.MAX_USERNAME_LENGTH}
                autoFocus
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={username.trim().length < VALIDATION.MIN_USERNAME_LENGTH}
            >
              <span>Open chat</span>
              <FontAwesomeIcon icon={faArrowRight} />
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* --- Render: Chat App --- */
  return (
    <div className="app-container">
      {/* Header */}
      <header className="app-header">
        <div className="header-brand">
          <div className="logo-icon" style={{ width: 40, height: 40, fontSize: 18 }}>
            <FontAwesomeIcon icon={faComments} />
          </div>
          <StatusBadge status={status} />
        </div>

        <div className="user-profile">
          <div className="avatar" style={{ backgroundColor: getUserColor(username) }}>
            {getInitials(username)}
          </div>
        </div>
      </header>

      {/* Main Layout Area - Flex Row */}
      <div className="app-layout">
        {/* Sidebar */}
        <UserSidebar users={connectedUsers} currentUser={username} />

        {/* Chat Area */}
        <div className="chat-area-wrapper">
          <main className="chat-main">
            {messages.length === 0 ? (
              <div className="empty-state animate-fade-in">
                <div className="empty-icon">
                  <FontAwesomeIcon icon={faComments} />
                </div>
                <h3>No messages yet</h3>
                <p>Start the conversation by sending a message.</p>
              </div>
            ) : (
              <div className="message-list">
                {messages.map(msg => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    isOwn={msg.user === username}
                  />
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </main>

          {/* Input Area */}
          <footer className="input-footer">
            <div className="input-container">
              <form onSubmit={handleSendMessage} className="message-input-wrapper">
                <input
                  className="message-input"
                  placeholder="SendMessage..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  disabled={status !== 'connected'}
                  maxLength={VALIDATION.MAX_MESSAGE_LENGTH}
                />

                <div className="input-actions">
                  <span className="char-count">
                    {messageInput.length}/{VALIDATION.MAX_MESSAGE_LENGTH}
                  </span>
                  <button
                    type="submit"
                    className="send-btn-icon"
                    disabled={!messageInput.trim() || status !== 'connected'}
                  >
                    <FontAwesomeIcon icon={faPaperPlane} />
                  </button>
                </div>
              </form>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

export default App;
