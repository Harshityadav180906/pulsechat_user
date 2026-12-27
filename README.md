# PulseChat — Real-Time WhatsApp-Like MERN App

A focused, real-time messaging application inspired by WhatsApp Web, built with the MERN stack (**MongoDB, Express.js, React + Vite + Tailwind CSS, Node.js**), **Socket.io**, and **WebRTC**.

## Core Features (Strict Scope)

1. **Authentication (Sign Up & Sign In)**
   - Registration with Name, Username, Email, Password, and optional Profile Picture.
   - Sign in with JWT authentication and `bcryptjs` password hashing.
   - Protected routes redirecting unauthenticated users to `/signin`.

2. **People Discovery & Strict Follow Gate**
   - Search registered users by name or username in the **People** tab.
   - Follow / Following / Unfollow controls for every user.
   - **Mutual Follow Policy (default)**: Both users must follow each other to send messages, place voice/video calls, or view statuses.
   - Enforced on **both** the React UI and every backend REST endpoint / Socket.io event (including mid-call termination if a user is unfollowed during a call).
   - Switchable to one-way follow via `FOLLOW_POLICY=one-way` in `backend/.env`.

3. **Real-Time Messaging (Text, Photos, Videos)**
   - 1-on-1 chat over Socket.io with timestamps, online/last-seen status, typing indicators, and sent/delivered/read ticks.
   - Inline photo previews with fullscreen **Lightbox** view.
   - Inline HTML5 `<video>` player for uploaded videos.
   - Local `/uploads` storage via `multer`, abstracted inside `backend/utils/storage.js` for an easy swap to Cloudinary or AWS S3.

4. **Voice & Video Calls (WebRTC + Socket.io)**
   - 1-on-1 Voice and Video call buttons in the chat header (enabled only when the follow gate is satisfied).
   - Incoming call modal with Accept / Decline controls and synthesized Web Audio API ringtone.
   - Active call screen with Mute/Unmute microphone, Camera On/Off toggle, call duration timer, and End Call button.
   - ICE candidate queuing and automatic cleanup on hangup, disconnect, or unfollow.

5. **24-Hour Status Stories**
   - Upload text statuses (with background color picker), photos, or short videos (with optional caption).
   - Automatically expire after 24 hours via a MongoDB **TTL index** (`createdAt`, `expires: 86400`).
   - Fullscreen story viewer with progress bars, viewer count/list (for your own statuses), and delete option.
   - Strictly visible only to users satisfying the follow rule.

---

## Project Structure

```text
whatsapp-mern/
├── .env.example
├── README.md
├── backend/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── server.js
│   ├── config/
│   │   └── db.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── upload.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Message.js
│   │   └── Status.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── users.js
│   │   ├── messages.js
│   │   └── status.js
│   ├── socket/
│   │   └── index.js
│   ├── utils/
│   │   ├── followHelper.js
│   │   └── storage.js
│   └── uploads/
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── api/
        │   └── client.js
        ├── context/
        │   ├── AuthContext.jsx
        │   ├── SocketContext.jsx
        │   └── CallContext.jsx
        ├── utils/
        │   ├── format.js
        │   └── ringtone.js
        ├── components/
        │   ├── Avatar.jsx
        │   ├── CallModal.jsx
        │   ├── ChatList.jsx
        │   ├── ChatWindow.jsx
        │   ├── Lightbox.jsx
        │   ├── PeopleList.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── Sidebar.jsx
        │   ├── StatusList.jsx
        │   ├── StatusUploader.jsx
        │   └── StatusViewer.jsx
        └── pages/
            ├── Home.jsx
            ├── SignIn.jsx
            └── SignUp.jsx
```

---

## Step-by-Step Local Setup

### Prerequisites
- **Node.js** v18+ (tested on v24)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a free **MongoDB Atlas** cluster URI

### 1. Configure Environment Variables

Copy the example env files:

**PowerShell (Windows):**
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

**macOS / Linux:**
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit `backend/.env` and set a strong `JWT_SECRET` and your `MONGO_URI` (if using Atlas).

### 2. Install & Run the Backend

```bash
cd backend
npm install
npm run dev
```

The API and Socket.io server will start on `http://localhost:5000`.
Health check: `http://localhost:5000/api/health`

### 3. Install & Run the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Testing Real-Time Features (Chat, Mutual Follow, Calls, Status)

1. Open two browser windows (or one normal + one incognito window) at `http://localhost:5173`.
2. Register two accounts (e.g., `alice` and `bob`).
3. In both windows, go to the **People** tab and search for the other user.
4. Notice the Chat/Call buttons remain disabled until **both** users follow each other (`"Follow each other to send messages or call"`).
5. Once mutually followed, start chatting with text, photos, and videos, post a 24-hour status, or test a voice/video call.
6. Unfollow from either window to verify that messaging, active calls, and status visibility are immediately blocked.

---

## Swapping Local Uploads for Cloudinary or S3

All upload URL construction and file deletion go through `backend/utils/storage.js` and `backend/middleware/upload.js`. To move to Cloudinary or AWS S3 in production:

1. Switch Multer in `backend/middleware/upload.js` to `multer.memoryStorage()`.
2. Upload the buffer in your route or inside a helper in `backend/utils/storage.js` and store the returned HTTPS URL in `mediaUrl` / `avatar`.
3. Update `deleteStoredFile()` to remove the object from Cloudinary/S3 by its key or public ID.

## Production WebRTC Note

The client currently uses Google's public STUN servers (`stun.l.google.com:19302`). For users behind strict corporate NATs or symmetric firewalls, add a TURN server (e.g., coturn, Metered, or Twilio NTS) to `ICE_CONFIG` in `frontend/src/context/CallContext.jsx`.
