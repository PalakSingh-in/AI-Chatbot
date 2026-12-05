
import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const API = "http://127.0.0.1:5000/api";

const consultants = [
  { type: "education", name: "Education Consultant", icon: "🎓", description: "Courses, colleges and study planning" },
  { type: "finance", name: "Financial Consultant", icon: "💰", description: "Budgeting and financial planning" },
  { type: "medical", name: "Medical Consultant", icon: "🩺", description: "General health information" },
  { type: "technology", name: "Technology Consultant", icon: "💻", description: "Programming and technology" },
  { type: "career", name: "Career Consultant", icon: "💼", description: "Career guidance" },
  { type: "exam_preparation", name: "Exam Preparation Consultant", icon: "📝", description: "Exam strategies and revision" },
  { type: "scholarship", name: "Scholarship Consultant", icon: "🏅", description: "Scholarships and funding" },
  { type: "study_abroad", name: "Study Abroad Consultant", icon: "🌍", description: "International education" },
  { type: "research", name: "Research Consultant", icon: "🔬", description: "Research methodology" },
  { type: "language_learning", name: "Language Learning Consultant", icon: "🗣️", description: "Languages and vocabulary" },
  { type: "job_interview", name: "Job Interview Consultant", icon: "🤝", description: "Interview preparation" },
  { type: "business", name: "Business Consultant", icon: "🏢", description: "Business planning" },
  { type: "entrepreneurship", name: "Entrepreneurship Consultant", icon: "🚀", description: "Startup ideas" },
  { type: "digital_marketing", name: "Digital Marketing Consultant", icon: "📱", description: "SEO and marketing" },
  { type: "human_resources", name: "Human Resources Consultant", icon: "👥", description: "Recruitment and HR" },
  { type: "freelancing", name: "Freelancing Consultant", icon: "💻", description: "Freelance work and clients" },
  { type: "mental_wellness", name: "Mental Wellness Consultant", icon: "🌱", description: "Everyday wellbeing" },
  { type: "nutrition", name: "Nutrition Consultant", icon: "🥗", description: "Nutrition education" },
  { type: "legal_info", name: "Legal Information Consultant", icon: "⚖️", description: "General legal information" },
  { type: "travel", name: "Travel Consultant", icon: "✈️", description: "Travel planning" },
];

const quotes = [
  "Technology makes possibilities endless, while education gives us the knowledge to explore them.",
  "Every new skill is another opportunity waiting to be discovered.",
  "Innovation begins with curiosity and grows through learning.",
  "Education is the foundation. Technology is the tool. Innovation is the result.",
  "Small steps in learning can lead to remarkable achievements.",
  "The future belongs to those who keep learning.",
  "Knowledge gives you the confidence to turn ideas into reality.",
  "Creativity and knowledge are powerful tools for solving problems.",
  "Every question is an opportunity to understand something new.",
  "Learning today creates opportunities for tomorrow.",
];

async function apiRequest(path, token, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || `Request failed (${response.status})`
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

function initials(name = "User") {
  return name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]).join("").toUpperCase();
}

function dateText(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Home() {
  const [page, setPage] = useState("login");
  const [authRestoring, setAuthRestoring] = useState(true);
  const [authMode, setAuthMode] = useState("login");

  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [theme, setTheme] = useState("light");
  const [quote, setQuote] = useState("");

  const [sessions, setSessions] = useState([]);
  const [expanded, setExpanded] = useState({ education: true });

  const [selectedConsultant, setSelectedConsultant] = useState(null);
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");

  const [adminTab, setAdminTab] = useState("overview");
  const [adminStats, setAdminStats] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminActivity, setAdminActivity] = useState([]);
  const [consultantUsage, setConsultantUsage] = useState([]);

  const [profileForm, setProfileForm] = useState({
    name: "",
    age: "",
    phone: "",
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);

  // Restore the user's selected theme.
  useEffect(() => {
    const savedTheme = localStorage.getItem("ai-chatbot-theme");

    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
    }

    const today = new Date();
    const day = Math.floor(
      (today - new Date(today.getFullYear(), 0, 0)) / 86400000
    );

    setQuote(quotes[day % quotes.length]);
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("ai-chatbot-theme", next);
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // Fetch saved consultant sessions.
  async function refreshHistory(authToken = token) {
    if (!authToken) return;

    setHistoryLoading(true);

    try {
      const data = await apiRequest("/chat/sessions", authToken);
      const list = Array.isArray(data.sessions) ? data.sessions : [];

      setSessions(
        list.map((item) => ({
          id: String(item.session_id || item._id || item.id || ""),
          consultant_type: String(item.consultant_type || "")
            .toLowerCase().replace(/[- ]/g, "_"),
          title: item.session_title || item.title || "Conversation",
          created_at: item.created_at,
        })).filter((item) => item.id)
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  // Load data for the admin dashboard.
  async function loadAdminDetails(authToken = token) {
    setAdminLoading(true);

    try {
      const [overview, users, activity] = await Promise.all([
        apiRequest("/admin/overview", authToken),
        apiRequest("/admin/users?limit=100&page=1", authToken),
        apiRequest("/admin/activity?limit=100", authToken),
      ]);

      setAdminStats(overview.statistics || {});
      setConsultantUsage(overview.consultant_usage || []);
      setAdminUsers(users.users || []);
      setAdminActivity(activity.activity || []);
    } catch (err) {
      setError(`Could not load admin information: ${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  }

  // Determine account type using protected backend access.
  async function routeAfterLogin(authToken, profile) {
    setToken(authToken);
    setUser(profile);
    setError("");
    setSuccess("");

    try {
      const overview = await apiRequest("/admin/overview", authToken);

      setIsAdmin(true);
      setAdminStats(overview.statistics || {});
      setConsultantUsage(overview.consultant_usage || []);
      setPage("admin");

      await loadAdminDetails(authToken);
    } catch (err) {
      setIsAdmin(false);
      setPage("dashboard");
      await refreshHistory(authToken);

      if (err.status !== 403) {
        setError(
          "Could not verify administrator access. " + err.message
        );
      }
    }
  }

  // Restore an existing login.
  useEffect(() => {
    let active = true;

    async function restoreLogin() {
      const savedToken =
        localStorage.getItem("token") ||
        localStorage.getItem("access_token");

      if (!savedToken) return;

      try {
        const data = await apiRequest("/auth/profile", savedToken);

        if (!active) return;

        await routeAfterLogin(savedToken, data.user);
      } catch {
        if (!active) return;

        localStorage.removeItem("token");
        localStorage.removeItem("access_token");
        setPage("login");
      }
    }

    restoreLogin();

    return () => {
      active = false;
    };
  }, []);

  // Login.
  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest("/auth/login", "", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      if (!data.access_token || !data.user) {
        throw new Error("Login response is incomplete.");
      }

      localStorage.setItem("token", data.access_token);
      localStorage.setItem("access_token", data.access_token);

      setPassword("");

      await routeAfterLogin(data.access_token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Registration.
  async function handleRegister(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await apiRequest("/auth/register", "", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });

      setPassword("");
      setAuthMode("login");
      setPage("login");
      setSuccess("Registration successful. Please sign in.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Admin navigation.
  async function changeAdminTab(tab) {
    setAdminTab(tab);
    setError("");
    await loadAdminDetails(token);
  }

  // Profile page.
  async function openProfile() {
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest("/auth/profile", token);
      setUser(data.user);

      setProfileForm({
        name: data.user.name || "",
        age: data.user.age ?? "",
        phone: data.user.phone || "",
      });

      setEditingProfile(false);
      setPage("profile");
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    setError("");

    const cleanName = profileForm.name.trim();

    if (!cleanName) {
      setError("Name cannot be empty.");
      return;
    }

    if (
      profileForm.age !== "" &&
      (!Number.isInteger(Number(profileForm.age)) ||
        Number(profileForm.age) < 1 ||
        Number(profileForm.age) > 120)
    ) {
      setError("Please enter a valid age between 1 and 120.");
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest("/auth/profile", token, {
        method: "PATCH",
        body: JSON.stringify({
          name: cleanName,
          age: profileForm.age === "" ? null : Number(profileForm.age),
          phone: profileForm.phone.trim() || null,
        }),
      });

      setUser(data.user);
      setEditingProfile(false);
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Start consultant session.
  async function openConsultant(consultant) {
    setError("");
    setLoading(true);

    try {
      const data = await apiRequest("/chat/sessions", token, {
        method: "POST",
        body: JSON.stringify({
          consultant_type: consultant.type,
          session_title: `${consultant.name} Chat`,
        }),
      });

      if (!data.session_id) {
        throw new Error("Flask did not return a session ID.");
      }

      setSelectedConsultant(consultant);
      setSessionId(data.session_id);
      setMessages([]);
      setMessageInput("");
      setPage("chat");

      await refreshHistory(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Open saved conversation.
  async function openHistorySession(session) {
    setLoading(true);
    setError("");

    try {
      const consultant = consultants.find(
        (item) => item.type === session.consultant_type
      );

      if (!consultant) {
        throw new Error("Consultant type not recognized.");
      }

      const data = await apiRequest(
        `/chat/sessions/${session.id}/messages`,
        token
      );

      const oldMessages = Array.isArray(data.messages)
        ? data.messages
        : [];

      setSelectedConsultant(consultant);
      setSessionId(session.id);

      setMessages(oldMessages.map((message, index) => ({
        id: String(message._id || message.id || index),
        role: message.role || "assistant",
        content: message.content || "",
      })));

      setPage("chat");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Send message using Socket.IO.
  function sendMessage(event) {
    event.preventDefault();

    const content = messageInput.trim();

    if (!content || !sessionId || sending) return;

    const socket = socketRef.current;

    if (!socket || !socket.connected) {
      setError("Real-time connection is not ready. Please try again.");
      return;
    }

    const temporaryId = `user-${Date.now()}`;

    setMessageInput("");
    setSending(true);
    setError("");

    setMessages((old) => [
      ...old,
      {
        id: temporaryId,
        role: "user",
        content,
      },
    ]);

    socket.timeout(240000).emit(
      "send_message",
      {
        session_id: sessionId,
        content,
      },
      async (timeoutError, response) => {
        if (timeoutError) {
          setError(
            "The server took too long to respond. Please try again."
          );
          setSending(false);
          return;
        }

        if (
          !response ||
          !response.success ||
          !response.user_message ||
          !response.assistant_message
        ) {
          setError(
            response?.message || "Unable to send message."
          );
          setSending(false);
          return;
        }

        setMessages((old) => [
          ...old.map((message) =>
            message.id === temporaryId
              ? {
                  ...message,
                  id: String(response.user_message.id),
                }
              : message
          ),
          {
            id: String(response.assistant_message.id),
            role: "assistant",
            content: response.assistant_message.content || "",
          },
        ]);

        try {
          await refreshHistory(token);
        } finally {
          setSending(false);
        }
      }
    );
  }

  // Delete history.
  async function deleteHistory() {
    if (!deleteTarget) return;

    setLoading(true);
    setError("");

    try {
      await apiRequest(
        `/chat/sessions/${deleteTarget.id}`,
        token,
        { method: "DELETE" }
      );

      setSessions((old) =>
        old.filter((item) => item.id !== deleteTarget.id)
      );

      if (sessionId === deleteTarget.id) {
        setSessionId("");
        setMessages([]);
        setSelectedConsultant(null);
        setPage("dashboard");
      }

      setDeleteTarget(null);
      setSuccess("Conversation deleted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("access_token");

    setToken("");
    setUser(null);
    setIsAdmin(false);
    setSessions([]);
    setMessages([]);
    setSessionId("");
    setSelectedConsultant(null);
    setAdminStats(null);
    setAdminUsers([]);
    setAdminActivity([]);
    setConsultantUsage([]);
    setPage("login");
    setAuthMode("login");
    setError("");
    setSuccess("");
  }

  function backToDashboard() {
    setPage("dashboard");
    setSelectedConsultant(null);
    setSessionId("");
    setMessages([]);
    setError("");
    refreshHistory(token);
  }

  function backFromProfile() {
    setPage(isAdmin ? "admin" : "dashboard");
    setError("");
    setSuccess("");
  }

  
  // Connect to the backend using the logged-in user's JWT.
  useEffect(() => {
    if (!token) return;

    const socket = io("http://127.0.0.1:5000", {
      auth: { token },
      transports: ["polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 20000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("Socket.IO connected:", socket.id);
    });

    socket.on("connect_error", (err) => {
      console.error("Socket.IO connection error:", err.message);
    });

    socket.on("disconnect", (reason) => {
      console.log("Socket.IO disconnected:", reason);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);


  function toggleHistory(type) {
    setExpanded((old) => ({
      ...old,
      [type]: !old[type],
    }));
  }

  // Open Rename Chat dialog.
function startRename(session) {
  setRenameTarget(session);
  setRenameTitle(session.title);
  setError("");
  setSuccess("");
}

// Save renamed chat title.
async function saveRename(event) {
  event.preventDefault();

  const newTitle = renameTitle.trim();

  if (!newTitle) {
    setError("Chat title cannot be empty.");
    return;
  }

  if (newTitle.length > 100) {
    setError("Chat title cannot exceed 100 characters.");
    return;
  }

  setRenaming(true);
  setError("");

  try {
    await apiRequest(
      `/chat/sessions/${renameTarget.id}`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({
          session_title: newTitle,
        }),
      }
    );

    setSessions((old) =>
      old.map((item) =>
        item.id === renameTarget.id
          ? { ...item, title: newTitle }
          : item
      )
    );

    setRenameTarget(null);
    setRenameTitle("");
    setSuccess("Chat renamed successfully.");
  } catch (err) {
    setError(err.message);
  } finally {
    setRenaming(false);
  }
}

  const historyGroups = consultants.map((consultant) => ({
    consultant,
    sessions: sessions.filter(
      (item) => item.consultant_type === consultant.type
    ),
  }));

  return (
    <>
      <Head>
        <title>AI Chatbot</title>
        <meta name="description" content="AI multi-consultant chatbot" />
      </Head>

      <div className={`app ${theme}`}>

        {/* AUTHENTICATION */}

        {(page === "login" || page === "register") && (
          <section className="auth-page">
            <div className="auth-top">
              <strong>🤖 AI Chatbot</strong>
              <button className="theme-button" onClick={toggleTheme}>
                {theme === "light" ? "☾ Dark" : "☀ Light"}
              </button>
            </div>

            <div className="auth-card">
              <div className="logo">🤖</div>
              <h1>AI Chatbot</h1>
              <p className="muted">Your personal multi-consultant assistant</p>

              {error && <div className="alert error">{error}</div>}
              {success && <div className="alert success">{success}</div>}

              {authMode === "login" ? (
                <>
                  <h2>Welcome Back</h2>
                  <form onSubmit={handleLogin}>
                    <input
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    <input
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button className="primary" disabled={loading}>
                      {loading ? "Please wait..." : "Sign In"}
                    </button>
                  </form>
                  <p className="switch-text">
                    Don't have an account?{" "}
                    <button onClick={() => {
                      setAuthMode("register");
                      setPage("register");
                      setError("");
                    }}>Register</button>
                  </p>
                </>
              ) : (
                <>
                  <h2>Create Account</h2>
                  <form onSubmit={handleRegister}>
                    <input
                      placeholder="Full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                    <input
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    <input
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button className="primary" disabled={loading}>
                      {loading ? "Please wait..." : "Register"}
                    </button>
                  </form>
                  <p className="switch-text">
                    Already registered?{" "}
                    <button onClick={() => {
                      setAuthMode("login");
                      setPage("login");
                      setError("");
                    }}>Sign In</button>
                  </p>
                </>
              )}

              <p className="privacy-note">
                Messages may be reviewed by authorized administrators
                for platform administration and support.
              </p>
            </div>
          </section>
        )}

        {/* ADMIN DASHBOARD */}

        {page === "admin" && (
          <section className="main-page">
            <header className="topbar">
              <div>
                <div className="brand">
                  🤖 AI Chatbot <span className="admin-badge">ADMIN</span>
                </div>
                <div className="welcome">
                  Welcome, {user?.name || "Administrator"}
                </div>
              </div>

              <div className="top-actions">
                <button className="theme-button" onClick={toggleTheme}>
                  {theme === "light" ? "☾ Dark" : "☀ Light"}
                </button>
                <button className="profile-button" onClick={openProfile}>
                  <span className="avatar">{initials(user?.name)}</span>
                  Profile
                </button>
                <button className="secondary-button" onClick={logout}>
                  Logout
                </button>
              </div>
            </header>

            {error && <div className="alert error">{error}</div>}

            <div className="admin-layout">
              <aside className="admin-sidebar">
                <div className="sidebar-label">ADMINISTRATION</div>

                {[
                  ["overview", "▦", "Overview"],
                  ["users", "♙", "Registered Users"],
                  ["activity", "☷", "User Questions"],
                ].map(([key, icon, label]) => (
                  <button
                    key={key}
                    className={`admin-nav ${adminTab === key ? "active" : ""}`}
                    onClick={() => changeAdminTab(key)}
                  >
                    <span>{icon}</span>{label}
                  </button>
                ))}

                <div className="sidebar-divider" />

                <button
                  className="admin-nav"
                  onClick={() => {
                    setPage("dashboard");
                    refreshHistory(token);
                  }}
                >
                  <span>🤖</span> Open Chatbot
                </button>

                <button className="admin-nav" onClick={openProfile}>
                  <span>👤</span> My Profile
                </button>
              </aside>

              <section className="admin-content">
                <div className="section-top">
                  <div>
                    <h1>
                      {adminTab === "overview"
                        ? "Overview"
                        : adminTab === "users"
                        ? "Registered Users"
                        : "User Questions"}
                    </h1>
                    <p className="muted">
                      Monitor your AI Chatbot platform.
                    </p>
                  </div>

                  <button
                    className="secondary-button"
                    onClick={() => loadAdminDetails(token)}
                  >
                    ↻ Refresh
                  </button>
                </div>

                {adminLoading && (
                  <p className="muted">Loading admin information...</p>
                )}

                {adminTab === "overview" && (
                  <>
                    <div className="stat-grid">
                      <div className="stat-card">
                        <span>Registered Users</span>
                        <strong>{adminStats?.total_users ?? "—"}</strong>
                        <small>All registered accounts</small>
                      </div>

                      <div className="stat-card">
                        <span>Chat Sessions</span>
                        <strong>{adminStats?.total_sessions ?? "—"}</strong>
                        <small>Total conversations</small>
                      </div>

                      <div className="stat-card">
                        <span>Chat Messages</span>
                        <strong>{adminStats?.total_messages ?? "—"}</strong>
                        <small>User and assistant messages</small>
                      </div>
                    </div>

                    <div className="panel">
                      <h2>Consultant Usage</h2>

                      {consultantUsage.length === 0 ? (
                        <p className="muted">No activity yet.</p>
                      ) : (
                        <div className="table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>Consultant</th>
                                <th>Total Sessions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {consultantUsage.map((item) => (
                                <tr key={item.consultant}>
                                  <td>
                                    {consultants.find(
                                      (c) => c.type === item.consultant
                                    )?.name || item.consultant}
                                  </td>
                                  <td>{item.total_sessions}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {adminTab === "users" && (
                  <div className="panel">
                    <div className="panel-heading">
                      <h2>Registered Users</h2>
                      <span>{adminUsers.length} displayed</span>
                    </div>

                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Age</th>
                            <th>Phone</th>
                            <th>Registered</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminUsers.map((person) => (
                            <tr key={person.id}>
                              <td>{person.name}</td>
                              <td>{person.email}</td>
                              <td>{person.age ?? "—"}</td>
                              <td>{person.phone || "—"}</td>
                              <td>{dateText(person.registered_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {adminUsers.length === 0 && (
                      <p className="muted">No registered users found.</p>
                    )}
                  </div>
                )}

                {adminTab === "activity" && (
                  <div className="panel">
                    <div className="panel-heading">
                      <h2>Recent User Questions</h2>
                      <span>{adminActivity.length} displayed</span>
                    </div>

                    <p className="privacy-note">
                      Authorized administrator view. Use submitted messages
                      only for legitimate platform administration.
                    </p>

                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>User</th>
                            <th>Consultant</th>
                            <th>Question</th>
                            <th>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminActivity.map((item, index) => (
                            <tr key={`${item.submitted_at}-${index}`}>
                              <td>
                                <strong>{item.user_name}</strong>
                                <small className="table-subtext">
                                  {item.user_email}
                                </small>
                              </td>
                              <td>{item.consultant_type?.replace(/_/g, " ")}</td>
                              <td className="question-cell">{item.question}</td>
                              <td>{dateText(item.submitted_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {adminActivity.length === 0 && (
                      <p className="muted">No questions found.</p>
                    )}
                  </div>
                )}
              </section>
            </div>
          </section>
        )}

        {/* NORMAL USER DASHBOARD */}

        {page === "dashboard" && (
          <section className="main-page">
            <header className="topbar">
              <div>
                <div className="brand">🤖 AI Chatbot</div>
                <div className="welcome">
                  Welcome, {user?.name || "User"}!
                </div>
              </div>

              <div className="top-actions">
                <button className="theme-button" onClick={toggleTheme}>
                  {theme === "light" ? "☾ Dark" : "☀ Light"}
                </button>
                <button className="profile-button" onClick={openProfile}>
                  <span className="avatar">{initials(user?.name)}</span>
                  Profile
                </button>
                <button className="secondary-button" onClick={logout}>
                  Logout
                </button>
              </div>
            </header>

            {error && <div className="alert error">{error}</div>}
            {success && <div className="alert success">{success}</div>}

            <div className="user-layout">
              <aside className="history-sidebar">
                <div className="history-heading">
                  <h2>History</h2>
                  <button
                    className="refresh-button"
                    onClick={() => refreshHistory(token)}
                  >
                    ↻
                  </button>
                </div>

                {historyLoading && (
                  <p className="muted">Loading history...</p>
                )}

                {historyGroups.map(({ consultant, sessions: items }) => (
                  <div className="history-group" key={consultant.type}>
                    <button
                      className="history-group-button"
                      onClick={() => toggleHistory(consultant.type)}
                    >
                      <span>{consultant.icon}</span>
                      <span className="history-group-name">
                        {consultant.name}
                      </span>
                      <span className="history-count">{items.length}</span>
                      <span>{expanded[consultant.type] ? "⌄" : "›"}</span>
                    </button>

                    {expanded[consultant.type] && (
                      <div className="history-items">
                        {items.length === 0 ? (
                          <p className="empty-history">No conversations yet</p>
                        ) : (
                          items.map((item) => (
                            <div className="history-item" key={item.id}>
                              <button
                                className="history-open"
                                onClick={() => openHistorySession(item)}
                                disabled={loading}
                              >
                                <span>💬</span>
                                <span className="history-details">
                                  <strong>{item.title}</strong>
                                  <small>{dateText(item.created_at)}</small>
                                </span>
                              </button>

                              <div className="history-actions">
                                <button
                                  className="rename-icon"
                                  title="Rename conversation"
                                  onClick={() => startRename(item)}
                                  disabled={loading}
                                >
                                  ⋮
                                </button>

                                <button
                                  className="delete-icon"
                                  title="Delete conversation"
                                  onClick={() => setDeleteTarget(item)}
                                  disabled={loading}
                                >
                                  🗑
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </aside>

              <section className="user-content">
                <div className="daily-quote">
                  <span>✦ A THOUGHT FOR TODAY ✦</span>
                  <p>{quote}</p>
                  <small>Learn something new. Grow every day.</small>
                </div>

                <div className="section-top">
                  <div>
                    <h1>Choose Your Consultant</h1>
                    <p className="muted">
                      Select a specialist to start chatting.
                    </p>
                  </div>
                </div>

                <div className="consultant-grid">
                  {consultants.map((consultant) => (
                    <button
                      className="consultant-card"
                      key={consultant.type}
                      onClick={() => openConsultant(consultant)}
                      disabled={loading}
                    >
                      <span className="consultant-icon">
                        {consultant.icon}
                      </span>
                      <strong>{consultant.name}</strong>
                      <small>{consultant.description}</small>
                      <span className="card-action">Chat now →</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </section>
        )}

        {/* PROFILE PAGE */}

        {page === "profile" && (
          <section className="main-page">
            <header className="topbar">
              <div>
                <div className="brand">🤖 AI Chatbot</div>
                <div className="welcome">My Profile</div>
              </div>

              <div className="top-actions">
                <button className="theme-button" onClick={toggleTheme}>
                  {theme === "light" ? "☾ Dark" : "☀ Light"}
                </button>
                <button className="secondary-button" onClick={backFromProfile}>
                  Back
                </button>
              </div>
            </header>

            <div className="profile-card">
              <div className="large-avatar">{initials(user?.name)}</div>
              <h1>My Profile</h1>
              <p className="muted">View and manage your personal details.</p>

              {error && <div className="alert error">{error}</div>}
              {success && <div className="alert success">{success}</div>}

              {!editingProfile ? (
                <>
                  <div className="profile-fields">
                    <div>
                      <label>Full name</label>
                      <p>{user?.name}</p>
                    </div>
                    <div>
                      <label>Email</label>
                      <p>{user?.email}</p>
                    </div>
                    <div>
                      <label>Age</label>
                      <p>{user?.age ?? "Not added"}</p>
                    </div>
                    <div>
                      <label>Phone</label>
                      <p>{user?.phone || "Not added"}</p>
                    </div>
                  </div>
                  <button
                    className="primary"
                    onClick={() => {
                      setProfileForm({
                        name: user?.name || "",
                        age: user?.age ?? "",
                        phone: user?.phone || "",
                      });
                      setEditingProfile(true);
                    }}
                  >
                    Edit Profile
                  </button>
                </>
              ) : (
                <form onSubmit={saveProfile} className="profile-form">
                  <label>Full name</label>
                  <input
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({
                      ...profileForm,
                      name: e.target.value,
                    })}
                    required
                  />

                  <label>Email</label>
                  <input value={user?.email || ""} disabled />

                  <label>Age (optional)</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={profileForm.age}
                    onChange={(e) => setProfileForm({
                      ...profileForm,
                      age: e.target.value,
                    })}
                  />

                  <label>Phone (optional)</label>
                  <input
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({
                      ...profileForm,
                      phone: e.target.value,
                    })}
                  />

                  <button className="primary" disabled={loading}>
                    {loading ? "Saving..." : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setEditingProfile(false)}
                  >
                    Cancel
                  </button>
                </form>
              )}
            </div>
          </section>
        )}

        {/* CHAT PAGE */}

        {page === "chat" && selectedConsultant && (
          <section className="chat-page">
            <header className="chat-header">
              <button className="secondary-button" onClick={backToDashboard}>
                ← Dashboard
              </button>

              <div className="chat-title">
                <span>{selectedConsultant.icon}</span>
                <div>
                  <strong>{selectedConsultant.name}</strong>
                  <small>AI Chatbot</small>
                </div>
              </div>

              <div className="top-actions">
                <button className="theme-button" onClick={toggleTheme}>
                  {theme === "light" ? "☾" : "☀"}
                </button>
                <button className="secondary-button" onClick={logout}>
                  Logout
                </button>
              </div>
            </header>

            <div className="messages-area">
              {messages.length === 0 && (
                <div className="chat-welcome">
                  <span>{selectedConsultant.icon}</span>
                  <h2>Welcome to {selectedConsultant.name}</h2>
                  <p>Ask a question to get started.</p>
                </div>
              )}

              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`message-row ${
                    message.role === "user" ? "user-row" : "assistant-row"
                  }`}
                >
                  <div className="message-bubble">
                    <strong>
                      {message.role === "user"
                        ? "You"
                        : selectedConsultant.name}
                    </strong>
                    <p>{message.content}</p>
                  </div>
                </div>
              ))}

              {sending && (
                <div className="muted">Consultant is thinking...</div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="chat-bottom">
              {error && <div className="alert error">{error}</div>}

              <form className="message-form" onSubmit={sendMessage}>
                <input
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Ask ${selectedConsultant.name}...`}
                  disabled={sending}
                />
                <button
                  className="primary"
                  disabled={sending || !messageInput.trim()}
                >
                  {sending ? "..." : "Send"}
                </button>
              </form>

              <p className="privacy-note">
                Messages may be reviewed by authorized administrators
                for platform administration.
              </p>
            </div>
          </section>
        )}

        {/* DELETE CONFIRMATION */}

        {deleteTarget && (
          <div className="modal-overlay">
            <div className="delete-modal">
              <h2>Delete Conversation?</h2>
              <p>
                Delete <strong>{deleteTarget.title}</strong> and its messages?
                This action cannot be undone.
              </p>
              <div className="modal-actions">
                <button
                  className="secondary-button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  className="danger-button"
                  onClick={deleteHistory}
                  disabled={loading}
                >
                  {loading ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

          {renameTarget && (
    <div className="modal-overlay">
      <div className="delete-modal">
        <h2>Rename Conversation</h2>

        <form onSubmit={saveRename}>
          <input
            type="text"
            value={renameTitle}
            onChange={(e) => setRenameTitle(e.target.value)}
            maxLength={100}
            autoFocus
            required
            placeholder="Enter new chat title"
          />

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setRenameTarget(null);
                setRenameTitle("");
              }}
              disabled={renaming}
            >
              Cancel
            </button>

            <button type="submit" disabled={renaming}>
              {renaming ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )}
      </div>

      {/* COMPLETE APPLICATION STYLING */}

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 13px;
        }

        button, input {
          font: inherit;
        }

        button {
          cursor: pointer;
        }

        button:disabled {
          cursor: not-allowed;
          opacity: .6;
        }

        .app {
          --bg: #f4f6fb;
          --surface: #ffffff;
          --surface-soft: #f7f8fc;
          --text: #202b42;
          --muted: #7b8699;
          --border: #e3e8f0;
          --accent: #435ed8;
          --accent-soft: #edf0ff;
          --shadow: 0 7px 24px rgba(30,45,85,.06);
          min-height: 100vh;
          background: var(--bg);
          color: var(--text);
          font-size: 13px;
          transition: background .2s, color .2s;
        }

        .app.dark {
          --bg: #111827;
          --surface: #1c2638;
          --surface-soft: #253147;
          --text: #edf2fa;
          --muted: #a6b2c5;
          --border: #354156;
          --accent: #91a5ff;
          --accent-soft: #303b59;
          --shadow: 0 7px 24px rgba(0,0,0,.18);
        }

        .muted { color: var(--muted); }

        .auth-page {
          min-height: 100vh;
          background: var(--bg);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          padding: 24px;
        }

        .auth-top {
          width: min(420px, 100%);
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
          color: var(--text);
          font-size: 16px;
        }

        .auth-card {
          width: 100%;
          max-width: 420px;
          padding: 32px;
          text-align: center;
          border-radius: 18px;
          background: var(--surface);
          border: 1px solid var(--border);
          box-shadow: var(--shadow);
        }

        .auth-card .logo {
          font-size: 38px;
          margin-bottom: 7px;
        }

        .auth-card h1 {
          margin: 5px 0;
          font-size: 22px;
        }

        .auth-card h2 {
          margin: 23px 0 16px;
          font-size: 17px;
        }

        .auth-card p {
          font-size: 12px;
        }

        .auth-card form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .history-actions {
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .rename-icon {
          border: none;
          background: transparent;
          cursor: pointer;
          font-size: 22px;
          padding: 5px 8px;
          border-radius: 6px;
        }

        .rename-icon:hover {
          background: rgba(128, 128, 128, 0.15);
        }

        .rename-icon:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .auth-card input,
        .profile-form input,
        .message-form input {
          background: var(--surface);
          color: var(--text);
          width: 100%;
          padding: 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          outline: none;
        }

        input:focus {
          border-color: var(--accent);
        }

        .primary {
          background: #435ed8;
          border: none;
          color: white;
          border-radius: 9px;
          padding: 11px 17px;
          font-size: 12px;
          font-weight: 700;
        }

        .primary:hover { background: #344fc5; }

        .switch-text {
          margin-top: 20px;
          color: var(--muted);
        }

        .switch-text button {
          border: none;
          background: transparent;
          color: var(--accent);
          font-weight: 700;
        }

        .theme-button {
          background: var(--surface-soft);
          border: 1px solid var(--border);
          color: var(--text);
          border-radius: 8px;
          padding: 9px 12px;
          font-size: 12px;
          font-weight: 600;
        }

        .privacy-note {
          display: block;
          margin-top: 15px;
          color: var(--muted);
          font-size: 10px;
          line-height: 1.5;
          text-align: center;
        }

        .alert {
          border-radius: 8px;
          padding: 10px 12px;
          margin: 12px 0;
          font-size: 12px;
        }

        .error {
          background: #fff0f0;
          color: #b82f2f;
        }

        .success {
          background: #e8f8ee;
          color: #187645;
        }

        /* MAIN HEADER */

        .main-page {
          min-height: 100vh;
          max-width: 1550px;
          padding: 0 25px 30px;
          margin: auto;
        }

        .topbar {
          min-height: 76px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          border-bottom: 1px solid var(--border);
        }

        .brand {
          font-size: 19px;
          font-weight: 800;
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .welcome {
          color: var(--muted);
          font-size: 12px;
          margin-top: 5px;
        }

        .top-actions {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .admin-badge {
          font-size: 9px;
          color: white;
          background: #435ed8;
          padding: 4px 7px;
          border-radius: 5px;
          letter-spacing: .6px;
        }

        .profile-button {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--surface);
          border: 1px solid var(--border);
          color: var(--text);
          border-radius: 9px;
          padding: 6px 10px;
          font-size: 12px;
          font-weight: 600;
        }

        .avatar, .large-avatar {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: inline-flex;
          justify-content: center;
          align-items: center;
          background: #e6ebff;
          color: #435ed8;
          font-weight: 800;
          font-size: 12px;
        }

        .secondary-button {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 9px 12px;
          color: var(--text);
          font-size: 12px;
          font-weight: 600;
        }

        .secondary-button:hover {
          background: var(--surface-soft);
        }

        /* ADMIN DASHBOARD */

        .admin-layout {
          display: grid;
          grid-template-columns: 220px minmax(0, 1fr);
          gap: 20px;
          margin-top: 23px;
        }

        .admin-sidebar {
          display: flex;
          flex-direction: column;
          min-height: 520px;
          padding: 15px 10px;
          border: 1px solid var(--border);
          border-radius: 13px;
          background: var(--surface);
        }

        .sidebar-label {
          color: var(--muted);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.1px;
          padding: 10px 9px 13px;
        }

        .admin-nav {
          display: flex;
          align-items: center;
          gap: 10px;
          border: none;
          background: transparent;
          color: var(--text);
          padding: 12px 10px;
          border-radius: 8px;
          text-align: left;
          font-size: 12px;
          margin-bottom: 4px;
        }

        .admin-nav:hover,
        .admin-nav.active {
          background: var(--accent-soft);
          color: var(--accent);
          font-weight: 700;
        }

        .admin-nav span { width: 18px; text-align: center; }

        .sidebar-divider {
          height: 1px;
          background: var(--border);
          margin: 12px 5px;
        }

        .admin-content { min-width: 0; }

        .section-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 19px;
        }

        .section-top h1 {
          margin: 0;
          font-size: 21px;
        }

        .section-top p {
          margin: 5px 0 0;
          font-size: 12px;
        }

        .stat-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0,1fr));
          gap: 13px;
          margin-bottom: 18px;
        }

        .stat-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 17px;
          box-shadow: var(--shadow);
        }

        .stat-card span {
          display: block;
          color: var(--muted);
          font-size: 11px;
        }

        .stat-card strong {
          display: block;
          font-size: 27px;
          margin: 10px 0 5px;
        }

        .stat-card small {
          color: var(--muted);
          font-size: 10px;
        }

        .panel {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 13px;
          padding: 18px;
          margin-bottom: 18px;
          box-shadow: var(--shadow);
        }

        .panel h2 {
          font-size: 15px;
          margin: 0 0 15px;
        }

        .panel-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 14px;
        }

        .panel-heading h2 {
          margin: 0;
        }

        .panel-heading span {
          color: var(--muted);
          font-size: 11px;
        }

        .table-scroll { width: 100%; overflow-x: auto; }

        table {
          border-collapse: collapse;
          width: 100%;
          font-size: 11px;
          text-align: left;
        }

        th, td {
          border-bottom: 1px solid var(--border);
          padding: 12px 10px;
          vertical-align: top;
        }

        th {
          color: var(--muted);
          font-weight: 700;
          background: var(--surface-soft);
        }

        td { color: var(--text); }

        .table-subtext {
          display: block;
          color: var(--muted);
          margin-top: 4px;
          font-size: 10px;
        }

        .question-cell {
          min-width: 200px;
          max-width: 350px;
          overflow-wrap: anywhere;
          line-height: 1.5;
        }

        /* USER DASHBOARD */

        .user-layout {
          display: grid;
          grid-template-columns: 260px minmax(0,1fr);
          gap: 19px;
          margin-top: 22px;
          align-items: start;
        }

        .history-sidebar {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 13px;
          max-height: calc(100vh - 105px);
          overflow-y: auto;
          position: sticky;
          top: 13px;
        }

        .history-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0 3px 12px;
          border-bottom: 1px solid var(--border);
          margin-bottom: 7px;
        }

        .history-heading h2 {
          font-size: 16px;
          margin: 0;
        }

        .refresh-button {
          border: none;
          background: var(--accent-soft);
          color: var(--accent);
          border-radius: 7px;
          width: 29px;
          height: 29px;
          font-size: 19px;
        }

        .history-group {
          border-bottom: 1px solid var(--border);
        }

        .history-group-button {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 10px 3px;
          border: none;
          background: transparent;
          color: var(--text);
          text-align: left;
          font-size: 11px;
        }

        .history-group-name {
          flex: 1;
          font-weight: 700;
        }

        .history-count {
          background: var(--accent-soft);
          color: var(--accent);
          border-radius: 12px;
          padding: 3px 6px;
          font-size: 10px;
        }

        .history-items { padding: 0 0 8px 13px; }

        .history-item {
          display: flex;
          align-items: center;
          gap: 2px;
          background: var(--surface-soft);
          border-radius: 7px;
          padding: 4px;
          margin: 5px 0;
        }

        .history-open {
          display: flex;
          align-items: center;
          gap: 7px;
          text-align: left;
          min-width: 0;
          flex: 1;
          background: transparent;
          border: none;
          color: var(--text);
          padding: 6px;
        }

        .history-details {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .history-details strong {
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .history-details small,
        .empty-history {
          color: var(--muted);
          font-size: 10px;
        }

        .delete-icon {
          border: none;
          background: transparent;
          border-radius: 6px;
          padding: 7px;
          color: #d34d4d;
          font-size: 13px;
        }

        .delete-icon:hover { background: #ffe7e7; }

        .user-content { min-width: 0; }

        .daily-quote {
          text-align: center;
          padding: 23px;
          border-radius: 13px;
          border: 1px solid var(--border);
          background: var(--accent-soft);
        }

        .daily-quote span {
          font-size: 10px;
          letter-spacing: 1.5px;
          font-weight: 800;
          color: var(--accent);
        }

        .daily-quote p {
          max-width: 650px;
          margin: 12px auto;
          font-size: 15px;
          line-height: 1.6;
          font-weight: 600;
        }

        .daily-quote small {
          color: var(--muted);
          font-size: 10px;
        }

        .consultant-grid {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 12px;
        }

        .consultant-card {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
          min-height: 165px;
          padding: 16px;
          border: 1px solid var(--border);
          border-radius: 11px;
          background: var(--surface);
          color: var(--text);
          transition: .2s ease;
        }

        .consultant-card:hover {
          transform: translateY(-3px);
          border-color: var(--accent);
          box-shadow: var(--shadow);
        }

        .consultant-icon {
          font-size: 26px;
          margin-bottom: 11px;
        }

        .consultant-card strong {
          font-size: 12px;
          line-height: 1.5;
        }

        .consultant-card small {
          font-size: 10px;
          color: var(--muted);
          line-height: 1.5;
          margin-top: 6px;
        }

        .card-action {
          margin-top: auto;
          padding-top: 12px;
          color: var(--accent);
          font-size: 11px;
          font-weight: 700;
        }

        /* PROFILE */

        .profile-card {
          max-width: 570px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 27px;
          text-align: center;
          margin: 35px auto;
          box-shadow: var(--shadow);
        }

        .large-avatar {
          width: 60px;
          height: 60px;
          font-size: 20px;
          margin: auto;
        }

        .profile-card h1 { font-size: 20px; margin: 13px 0 5px; }
        .profile-card > p { font-size: 12px; }

        .profile-fields {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
          margin: 22px 0;
          text-align: left;
        }

        .profile-fields > div {
          background: var(--surface-soft);
          border: 1px solid var(--border);
          padding: 12px;
          border-radius: 8px;
        }

        .profile-fields label,
        .profile-form label {
          display: block;
          color: var(--muted);
          font-size: 11px;
          font-weight: 700;
          margin-bottom: 7px;
        }

        .profile-fields p {
          font-size: 12px;
          margin: 0;
          overflow-wrap: anywhere;
        }

        .profile-form {
          display: flex;
          flex-direction: column;
          gap: 9px;
          text-align: left;
        }

        .profile-form input {
          margin-bottom: 8px;
        }

        .profile-form input:disabled {
          opacity: .65;
        }

        /* CHAT */

        .chat-page {
          width: min(1000px, 100%);
          height: 100vh;
          margin: auto;
          display: flex;
          flex-direction: column;
          background: var(--surface);
          border-left: 1px solid var(--border);
          border-right: 1px solid var(--border);
        }

        .chat-header {
          min-height: 70px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 17px;
          border-bottom: 1px solid var(--border);
        }

        .chat-title {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .chat-title > span { font-size: 24px; }
        .chat-title strong { display: block; font-size: 12px; }
        .chat-title small { display: block; color: var(--muted); font-size: 10px; margin-top: 4px; }

        .messages-area {
          flex: 1;
          overflow-y: auto;
          padding: 23px;
        }

        .chat-welcome {
          text-align: center;
          margin: 65px auto;
        }

        .chat-welcome > span { font-size: 38px; }
        .chat-welcome h2 { font-size: 17px; }
        .chat-welcome p { color: var(--muted); font-size: 12px; }

        .message-row {
          display: flex;
          margin: 14px 0;
        }

        .user-row { justify-content: flex-end; }
        .assistant-row { justify-content: flex-start; }

        .message-bubble {
          max-width: 78%;
          padding: 12px 15px;
          border-radius: 12px;
          background: var(--surface-soft);
          line-height: 1.65;
          overflow-wrap: anywhere;
          font-size: 12px;
        }

        .user-row .message-bubble {
          background: #435ed8;
          color: white;
        }

        .message-bubble strong {
          display: block;
          font-size: 10px;
          margin-bottom: 5px;
        }

        .message-bubble p {
          margin: 0;
          white-space: pre-wrap;
        }

        .chat-bottom {
          padding: 13px 17px;
          border-top: 1px solid var(--border);
        }

        .message-form {
          display: flex;
          gap: 9px;
        }

        .message-form input {
          flex: 1;
          min-width: 0;
        }

        /* DELETE CONFIRMATION */

        .modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(10,20,40,.55);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 17px;
        }

        .delete-modal {
          background: var(--surface);
          color: var(--text);
          width: min(400px,100%);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 25px;
          box-shadow: var(--shadow);
          text-align: center;
        }

        .delete-modal h2 { font-size: 17px; }
        .delete-modal p { font-size: 12px; color: var(--muted); line-height: 1.6; }

        .modal-actions {
          display: flex;
          justify-content: center;
          gap: 10px;
          margin-top: 20px;
        }

        .danger-button {
          padding: 10px 17px;
          border: none;
          border-radius: 8px;
          background: #c73e3e;
          color: white;
          font-size: 12px;
          font-weight: 700;
        }

        /* RESPONSIVE */

        @media (max-width: 1000px) {
          .consultant-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }

          .admin-layout {
            grid-template-columns: 185px minmax(0,1fr);
          }
        }

        @media (max-width: 750px) {
          .main-page { padding: 0 13px 22px; }

          .user-layout,
          .admin-layout {
            grid-template-columns: 1fr;
          }

          .history-sidebar {
            position: static;
            max-height: 300px;
          }

          .admin-sidebar {
            min-height: auto;
          }

          .topbar {
            min-height: 68px;
          }

          .brand { font-size: 16px; }
          .top-actions { gap: 5px; }
          .top-actions button { font-size: 10px; padding: 8px; }

          .consultant-card {
            min-height: 145px;
            padding: 12px;
          }

          .stat-grid { grid-template-columns: 1fr; }
          .profile-fields { grid-template-columns: 1fr; }
          .profile-card { padding: 18px; }

          .chat-header { padding: 8px; gap: 5px; }
          .chat-title strong { font-size: 10px; }
          .messages-area { padding: 13px; }
          .message-bubble { max-width: 90%; }
        }

        @media (max-width: 420px) {
          .consultant-grid { grid-template-columns: 1fr; }
          .profile-button { gap: 3px; }
          .brand { font-size: 14px; }
        }
      `}</style>
    </>
  );
}
