# Real-Time Chat Application

A modern, real-time chat application built with **TypeScript**, **React**, and **WebSockets**. This project demonstrates full-stack type safety, efficient state management, and a polished user experience.

![Chat Preview](https://via.placeholder.com/800x400/1a1a24/6366f1?text=Real-Time+Chat)

## 🚀 Features

- **Real-Time Messaging** - Instant message delivery via WebSocket connections
- **Full-Stack Type Safety** - Shared TypeScript interfaces across frontend and backend
- **Dynamic User Tracking** - Real-time sidebar list of active users with smooth entrance/exit animations
- **Connection Hydration** - New users receive the last 10 messages instantly
- **Connection Status** - Live feedback showing Connected/Disconnected/Reconnecting states
- **Auto-Reconnection** - Automatic reconnection attempts with configurable retry logic
- **Input Validation** - Server-side message validation with client feedback
- **Custom React Hook** - Clean abstraction of WebSocket logic via `useChatSocket`
- **Docker Support** - Full containerization with docker-compose
- **Modern UI** - Clean, minimal aesthetics with glassmorphism and custom branding

## 📋 Technical Decisions

### WebSocket Library Choice: `ws`

I chose the native `ws` library over alternatives like Socket.IO for the following reasons:

1. **Lightweight** - `ws` is a minimal, focused library without the overhead of Socket.IO's additional protocols
2. **Standard Compliance** - Uses the native WebSocket protocol, making it simpler to understand and debug
3. **Performance** - Lower memory footprint and faster connection times
4. **Learning Value** - Demonstrates fundamental WebSocket concepts without abstraction layers
5. **Control** - Full control over the connection lifecycle and message handling

For production applications requiring fallback transports (long-polling) or room management, Socket.IO would be more appropriate.

### State Synchronization: Last 10 Messages

The server maintains an in-memory array of messages with the following strategy:

1. **Append-only writes** - New messages are pushed to the array
2. **Automatic trimming** - After each push, if length exceeds 10, we slice to keep only the last 10:
   ```typescript
   if (messageHistory.length > 10) {
     messageHistory = messageHistory.slice(-10);
   }
   ```
3. **Connection hydration** - New clients receive the entire array immediately on connection
4. **Broadcast-first** - All clients (including sender) receive messages via broadcast for consistency

This approach ensures:
- O(1) writes with periodic O(n) trimming (where n is always ≤ 10)
- Consistent state across all clients
- No race conditions due to single-threaded nature of Node.js

## 🏗️ Project Structure

```
├── shared/                  # Shared TypeScript types
│   └── types.ts            # IMessage interface & WebSocket event types
├── backend-service/         # Node.js WebSocket server
│   ├── src/
│   │   └── index.ts        # Server implementation
│   ├── package.json
│   ├── tsconfig.json
│   └── Dockerfile
├── frontend-app/            # React application
│   ├── src/
│   │   ├── hooks/
│   │   │   └── useChatSocket.ts  # Custom WebSocket hook
│   │   ├── App.tsx         # Main component
│   │   ├── App.css
│   │   ├── index.css       # Design system
│   │   └── index.tsx
│   ├── package.json
│   ├── tsconfig.json
│   ├── craco.config.js
│   └── Dockerfile
├── docker-compose.yml       # Container orchestration
└── README.md
```

## 🛠️ Setup Instructions

### Prerequisites

- Node.js 18+ 
- pnpm 10+
- Docker & Docker Compose (optional, for containerized deployment)

### Option 1: Local Development

#### 1. Install Dependencies

```bash
# Install backend dependencies
cd backend-service
pnpm install

# Install frontend dependencies
cd ../frontend-app
pnpm install
```

#### 2. Start the Backend

```bash
cd backend-service
pnpm run dev
```

The WebSocket server will start on `ws://localhost:8080`

#### 3. Start the Frontend

In a new terminal:

```bash
cd frontend-app
pnpm start
```

The React app will start on `http://localhost:3000`

#### 4. Open the Application

Navigate to `http://localhost:3000` in your browser. Open multiple tabs to test real-time messaging!

### Option 2: Docker Deployment

Run the entire stack with a single command:

```bash
# Build and start all services
docker-compose up --build

# Or run in detached mode
docker-compose up --build -d
```

Access the application at `http://localhost:3000`

To stop the services:

```bash
docker-compose down
```

## 🎯 API Reference

### WebSocket Events

#### Server → Client

| Event | Payload | Description |
|-------|---------|-------------|
| `initial_messages` | `{ messages: IMessage[] }` | Sent on connection with last 10 messages |
| `new_message` | `{ message: IMessage }` | Broadcast when a new message is received |
| `user_count` | `{ count: number }` | Broadcast when user count changes |
| `error` | `{ code: string, message: string }` | Sent on validation errors |

#### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `send_message` | `{ user: string, content: string }` | Send a new message |

### Message Interface

```typescript
interface IMessage {
  id: string;        // UUID v4
  user: string;      // Display name
  content: string;   // Message content
  timestamp: number; // Unix timestamp (ms)
}
```

## 🎨 Design Features

- **Dark Theme** - Modern dark color palette with purple/violet accents
- **Glassmorphism** - Frosted glass effects with backdrop blur
- **Entrance/Exit Animations** - Targeted CSS animations for users joining or leaving the sidebar
- **Stable UI State** - Smart state diffing to prevent count flickering and unnecessary re-renders
- **Micro-animations** - Smooth transitions and hover effects on all interactive elements
- **Responsive Design** - Fully responsive from mobile to desktop
- **Custom Branding** - Integrated logo and custom favicon system
- **Accessibility** - Proper ARIA labels and keyboard navigation

## 🔧 Configuration

### Environment Variables

**Frontend** (`.env` or set at build time):
```
REACT_APP_WS_URL=ws://localhost:8080
```

**Backend**:
```
PORT=8080
```

### Validation Limits

Defined in `shared/types.ts`:
- Max message length: 500 characters
- Max username length: 50 characters
- Message history: 10 messages

## 🧩 Bonus Features Implemented

- ✅ **Docker Containerization** - Full docker-compose setup
- ✅ **Robust Error Handling** - Server validation with client feedback
- ✅ **Connection Status Display** - Real-time connection state indicator
- ✅ **Custom Hook Abstraction** - `useChatSocket` hook with full type safety
- ✅ **Auto-Reconnection** - Configurable reconnection with exponential attempts

## 📝 Development Notes

### Running Tests

```bash
# Type checking (backend)
cd backend-service && pnpm run typecheck

# Type checking (frontend)
cd frontend-app && pnpm run typecheck
```

### Building for Production

```bash
# Backend
cd backend-service && pnpm run build

# Frontend
cd frontend-app && pnpm run build
```

## 📄 License

MIT License - Feel free to use this code for learning and development.

---

Built with ❤️ using TypeScript, React, and WebSockets
