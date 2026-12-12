// ── BillSplitter React App — Django + DRF backend ────────────────────────────
const { useState, useEffect } = React;

// ── Helper ────────────────────────────────────────────────────────────────────
function fmt(n) { return "₹" + parseFloat(n).toFixed(2); }

// ── Root App ──────────────────────────────────────────────────────────────────
function App() {
    const [user, setUser]         = useState(null);
    const [checking, setChecking] = useState(true);

    useEffect(() => {
        const saved = localStorage.getItem("bs_user");
        const token = localStorage.getItem("bs_token");
        if (saved && token) {
            setUser(JSON.parse(saved));
        }
        setChecking(false);
    }, []);

    if (checking) return React.createElement("div", { className: "loading" }, "Loading…");

    if (!user) return React.createElement(AuthPage, {
        onLogin: (u, token) => {
            localStorage.setItem("bs_token", token);
            localStorage.setItem("bs_user", JSON.stringify(u));
            setUser(u);
        }
    });

    return React.createElement(Dashboard, {
        user,
        onLogout: () => { Auth.logout(); setUser(null); }
    });
}

// ── Auth Page ─────────────────────────────────────────────────────────────────
function AuthPage({ onLogin }) {
    const [tab, setTab]       = useState("login");
    const [form, setForm]     = useState({ name: "", mobile: "", password: "" });
    const [error, setError]   = useState("");
    const [loading, setLoading] = useState(false);

    const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

    async function submit(e) {
        e.preventDefault();
        setError(""); setLoading(true);
        try {
            if (tab === "login") {
                const res = await Auth.login(form.mobile, form.password);
                onLogin(res.user, res.token);
            } else {
                if (!form.name.trim()) { setError("Name is required."); setLoading(false); return; }
                await Auth.register(form.name, form.mobile, form.password);
                // After register → go to login tab, don't auto-login
                setTab("login");
                setForm({ name: "", mobile: form.mobile, password: "" });
                setError("");
                alert("Account created successfully! Please login now.");
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    return React.createElement("div", { className: "auth-page" },
        React.createElement("div", { className: "auth-card" },
            React.createElement("h1", null, "💸 BillSplitter"),
            React.createElement("p", null, "Split expenses with friends, settle easily."),

            React.createElement("div", { className: "auth-tabs" },
                React.createElement("button", { className: `auth-tab ${tab === "login" ? "active" : ""}`, onClick: () => { setTab("login"); setError(""); } }, "Login"),
                React.createElement("button", { className: `auth-tab ${tab === "register" ? "active" : ""}`, onClick: () => { setTab("register"); setError(""); } }, "Register"),
            ),

            React.createElement("form", { onSubmit: submit },
                tab === "register" && React.createElement("div", { className: "form-group" },
                    React.createElement("label", null, "Full Name"),
                    React.createElement("input", { placeholder: "Your name", value: form.name, onChange: e => set("name", e.target.value) })
                ),
                React.createElement("div", { className: "form-group" },
                    React.createElement("label", null, "Mobile Number"),
                    React.createElement("input", { placeholder: "10-digit mobile", value: form.mobile, onChange: e => set("mobile", e.target.value) })
                ),
                React.createElement("div", { className: "form-group" },
                    React.createElement("label", null, "Password"),
                    React.createElement("input", { type: "password", placeholder: "Password", value: form.password, onChange: e => set("password", e.target.value) })
                ),
                React.createElement("button", { className: "btn btn-primary", type: "submit", disabled: loading },
                    loading ? "Please wait…" : (tab === "login" ? "Login" : "Create Account")
                ),
                error && React.createElement("div", { className: "error-msg" }, error)
            )
        )
    );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function Dashboard({ user, onLogout }) {
    // Single state object prevents race condition between tab + activeGroup
    const [nav, setNav]             = useState({ tab: "dashboard", activeGroup: null });
    const [groups, setGroups]       = useState([]);
    const [showCreate, setShowCreate] = useState(false);
    const [showJoin, setShowJoin]   = useState(false);

    const setTab         = (tab)  => setNav(prev => ({ ...prev, tab }));
    const setActiveGroup = (g)    => setNav({ tab: "group", activeGroup: g });

    useEffect(() => { loadGroups(); }, []);

    async function loadGroups() {
        try { setGroups(await Groups.getAll()); } catch (e) {}
    }

    async function createGroup(name) {
        try {
            const g = await Groups.create(name);
            setGroups(prev => [...prev, g]);
            setActiveGroup(g);
            setShowCreate(false);
        } catch (e) { alert(e.message); }
    }

    async function deleteGroup(groupId) {
        if (!confirm("Delete this group and all its expenses?")) return;
        try {
            await Groups.delete(groupId);
            setGroups(prev => prev.filter(g => g.id !== groupId));
            setTab("dashboard");
        } catch (e) { alert(e.message); }
    }

    async function joinGroup(code) {
        try {
            const g = await Groups.join(code);
            setGroups(prev => [...prev, g]);
            setActiveGroup(g);
            setShowJoin(false);
        } catch (e) { alert(e.message); }
    }

    const { tab, activeGroup } = nav;

    return React.createElement("div", { className: "app-layout" },
        // Sidebar
        React.createElement("div", { className: "sidebar" },
            React.createElement("div", { className: "sidebar-logo" }, "💸 ", React.createElement("span", null, "BillSplitter")),
            React.createElement("nav", null,
                React.createElement("button", { className: `nav-btn ${tab === "dashboard" ? "active" : ""}`, onClick: () => setTab("dashboard") },
                    React.createElement("span", { className: "nav-icon" }, "🏠"), React.createElement("span", null, "Dashboard")
                ),
                React.createElement("button", { className: `nav-btn ${tab === "history" ? "active" : ""}`, onClick: () => setTab("history") },
                    React.createElement("span", { className: "nav-icon" }, "📜"), React.createElement("span", null, "History")
                ),
            ),
            React.createElement("div", { className: "sidebar-bottom" },
                React.createElement("div", { style: { fontSize: "0.8rem", color: "#64748b", marginBottom: "10px", paddingLeft: "4px" } }, "👤 ", user.name),
                React.createElement("button", { className: "logout-btn", onClick: onLogout }, "🚪 Logout")
            )
        ),

        // Main content
        React.createElement("div", { className: "main-content" },
            tab === "dashboard" && React.createElement(DashboardTab, { groups, user, onSelectGroup: setActiveGroup, onCreateGroup: () => setShowCreate(true), onJoinGroup: () => setShowJoin(true) }),
            tab === "history"   && React.createElement(HistoryTab),
            tab === "group" && activeGroup && React.createElement(GroupTab, {
                group: activeGroup, user,
                onBack: () => setTab("dashboard"),
                onDelete: deleteGroup
            }),
        ),

        showCreate && React.createElement(CreateGroupModal, { onCreate: createGroup, onClose: () => setShowCreate(false) }),
        showJoin   && React.createElement(JoinGroupModal,   { onJoin: joinGroup,     onClose: () => setShowJoin(false)   }),
    );
}

// ── Dashboard Tab ─────────────────────────────────────────────────────────────
function DashboardTab({ groups, user, onSelectGroup, onCreateGroup, onJoinGroup }) {
    return React.createElement("div", null,
        React.createElement("div", { className: "card-row", style: { marginBottom: "24px" } },
            React.createElement("h2", { className: "page-title", style: { marginBottom: 0 } }, "My Groups"),
            React.createElement("div", { style: { display: "flex", gap: "10px" } },
                React.createElement("button", { className: "btn btn-primary", style: { width: "auto", padding: "9px 18px" }, onClick: onJoinGroup }, "Join Group"),
                React.createElement("button", { className: "btn btn-primary", style: { width: "auto", padding: "9px 18px" }, onClick: onCreateGroup }, "+ New Group"),
            )
        ),
        groups.length === 0
            ? React.createElement("div", { className: "empty" },
                React.createElement("div", { className: "empty-icon" }, "👥"),
                React.createElement("div", null, "No groups yet. Create one or join with a code!")
              )
            : React.createElement("div", { className: "group-cards" },
                ...groups.map(g =>
                    React.createElement("div", { key: g.id, className: "group-card", onClick: () => onSelectGroup(g) },
                        React.createElement("h3", null, g.name),
                        React.createElement("div", { className: "group-code" }, "Code: ", g.code),
                        React.createElement("div", { className: "group-members" },
                            `${g.members.length} member${g.members.length !== 1 ? "s" : ""}`
                        )
                    )
                )
              )
    );
}

// ── Group Tab ─────────────────────────────────────────────────────────────────
function GroupTab({ group, user, onBack, onDelete }) {
    const [view, setView]           = useState("expenses"); // expenses | settle
    const [expenses, setExpenses]   = useState([]);
    const [settle, setSettle]       = useState([]);
    const [loading, setLoading]     = useState(true);
    const [showAdd, setShowAdd]     = useState(false);

    useEffect(() => { loadAll(); }, [group.id]);

    async function loadAll() {
        setLoading(true);
        try {
            const [exps, sett] = await Promise.all([
                Transactions.getGroupExpenses(group.id),
                Transactions.getSettle(group.id)
            ]);
            setExpenses(exps);
            setSettle(sett);
        } catch (e) {}
        setLoading(false);
    }

    async function addExpense(desc, amt, memberIds) {
        try {
            const txn = await Transactions.addExpense(group.id, desc, parseFloat(amt), memberIds);
            setExpenses(prev => [txn, ...prev]);
            setShowAdd(false);
            const s = await Transactions.getSettle(group.id);
            setSettle(s);
        } catch (e) { alert(e.message); }
    }

    return React.createElement("div", null,
        React.createElement("button", { className: "back-btn", onClick: onBack }, "← Back to Groups"),
        React.createElement("div", { className: "card-row", style: { marginBottom: "12px" } },
            React.createElement("h2", { className: "page-title", style: { marginBottom: 0 } }, group.name),
            React.createElement("button", { className: "btn btn-danger", style: { width: "auto", padding: "8px 16px", fontSize: "0.85rem" }, onClick: () => onDelete(group.id) }, "🗑 Delete Group"),
        ),
        React.createElement("div", { className: "code-badge" }, "🔑 Group Code: ", group.code),

        // Sub-tabs
        React.createElement("div", { className: "auth-tabs", style: { marginBottom: "20px" } },
            React.createElement("button", { className: `auth-tab ${view === "expenses" ? "active" : ""}`, onClick: () => setView("expenses") }, "Expenses"),
            React.createElement("button", { className: `auth-tab ${view === "settle" ? "active" : ""}`,   onClick: () => setView("settle")   }, "Settle Up"),
        ),

        view === "expenses" && React.createElement("div", null,
            React.createElement("button", { className: "btn btn-primary", style: { width: "auto", padding: "9px 20px", marginBottom: "16px" }, onClick: () => setShowAdd(true) }, "+ Add Expense"),

            loading
                ? React.createElement("div", { className: "loading" }, "Loading…")
                : expenses.length === 0
                    ? React.createElement("div", { className: "empty" }, React.createElement("div", { className: "empty-icon" }, "💳"), React.createElement("div", null, "No expenses yet."))
                    : React.createElement("div", { className: "card" },
                        ...expenses.map(e =>
                            React.createElement("div", { key: e.id, className: "expense-item" },
                                React.createElement("div", null,
                                    React.createElement("div", { className: "expense-desc" }, e.description),
                                    React.createElement("div", { className: "expense-meta" }, `Paid by ${e.paid_by.name} • ${new Date(e.created_at).toLocaleDateString()}`)
                                ),
                                React.createElement("div", { className: "expense-amt" }, fmt(e.amount))
                            )
                        )
                      )
        ),

        view === "settle" && React.createElement("div", null,
            loading
                ? React.createElement("div", { className: "loading" }, "Calculating…")
                : settle.length === 0
                    ? React.createElement("div", { className: "empty" }, React.createElement("div", { className: "empty-icon" }, "✅"), React.createElement("div", null, "All settled! No payments needed."))
                    : React.createElement("div", { className: "card" },
                        React.createElement("p", { style: { marginBottom: "12px", color: "#64748b", fontSize: "0.85rem" } }, "Minimum payments to settle all debts:"),
                        ...settle.map((s, i) =>
                            React.createElement("div", { key: i, className: "settle-item" },
                                React.createElement("span", { className: "settle-from" }, s.from_user.name),
                                React.createElement("span", { className: "settle-arrow" }, "→ pays →"),
                                React.createElement("span", { className: "settle-to" }, s.to_user.name),
                                React.createElement("span", { className: "settle-amt" }, fmt(s.amount))
                            )
                        )
                      )
        ),

        showAdd && React.createElement(AddExpenseModal, { onAdd: addExpense, onClose: () => setShowAdd(false), members: group.members }),
    );
}

// ── History Tab ───────────────────────────────────────────────────────────────
function HistoryTab() {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Transactions.getHistory().then(h => { setHistory(h); setLoading(false); }).catch(() => setLoading(false));
    }, []);

    if (loading) return React.createElement("div", { className: "loading" }, "Loading history…");

    return React.createElement("div", null,
        React.createElement("h2", { className: "page-title" }, "Transaction History"),
        history.length === 0
            ? React.createElement("div", { className: "empty" }, React.createElement("div", { className: "empty-icon" }, "📜"), React.createElement("div", null, "No transactions yet."))
            : React.createElement("div", { className: "card" },
                ...history.map(e =>
                    React.createElement("div", { key: e.id, className: "expense-item" },
                        React.createElement("div", null,
                            React.createElement("div", { className: "expense-desc" }, e.description),
                            React.createElement("div", { className: "expense-meta" }, `Paid by ${e.paid_by.name} • ${new Date(e.created_at).toLocaleDateString()}`)
                        ),
                        React.createElement("div", { className: "expense-amt" }, fmt(e.amount))
                    )
                )
              )
    );
}

// ── Modals ────────────────────────────────────────────────────────────────────
function CreateGroupModal({ onCreate, onClose }) {
    const [name, setName] = useState("");
    return React.createElement("div", { className: "modal-overlay" },
        React.createElement("div", { className: "modal" },
            React.createElement("h3", null, "Create New Group"),
            React.createElement("div", { className: "form-group" },
                React.createElement("label", null, "Group Name"),
                React.createElement("input", { placeholder: "e.g. Goa Trip, Flat Expenses", value: name, onChange: e => setName(e.target.value), autoFocus: true })
            ),
            React.createElement("div", { className: "modal-actions" },
                React.createElement("button", { className: "btn-secondary", onClick: onClose }, "Cancel"),
                React.createElement("button", { className: "btn btn-primary", onClick: () => name.trim() && onCreate(name.trim()) }, "Create"),
            )
        )
    );
}

function JoinGroupModal({ onJoin, onClose }) {
    const [code, setCode] = useState("");
    return React.createElement("div", { className: "modal-overlay" },
        React.createElement("div", { className: "modal" },
            React.createElement("h3", null, "Join a Group"),
            React.createElement("div", { className: "form-group" },
                React.createElement("label", null, "Enter Group Code"),
                React.createElement("input", {
                    placeholder: "6-character code (e.g. ABC123)",
                    value: code,
                    onChange: e => setCode(e.target.value.toUpperCase()),
                    style: { letterSpacing: "0.1em", textTransform: "uppercase" },
                    autoFocus: true
                })
            ),
            React.createElement("div", { className: "modal-actions" },
                React.createElement("button", { className: "btn-secondary", onClick: onClose }, "Cancel"),
                React.createElement("button", { className: "btn btn-primary", onClick: () => code.trim() && onJoin(code.trim()) }, "Join"),
            )
        )
    );
}

function AddExpenseModal({ onAdd, onClose, members }) {
    const [desc, setDesc]           = useState("");
    const [amt,  setAmt]            = useState("");
    // All members selected by default
    const [selected, setSelected]   = useState(() => new Set(members.map(m => m.user.id)));

    function toggleMember(id) {
        setSelected(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    }

    function selectAll()   { setSelected(new Set(members.map(m => m.user.id))); }
    function clearAll()    { setSelected(new Set()); }

    const perHead = selected.size > 0 && amt > 0
        ? "₹" + (parseFloat(amt) / selected.size).toFixed(2) + " each"
        : "";

    function submit() {
        if (!desc.trim()) { alert("Enter description"); return; }
        if (!amt || amt <= 0) { alert("Enter valid amount"); return; }
        if (selected.size === 0) { alert("Select at least one member"); return; }
        onAdd(desc.trim(), amt, Array.from(selected));
    }

    return React.createElement("div", { className: "modal-overlay" },
        React.createElement("div", { className: "modal", style: { maxWidth: "440px" } },
            React.createElement("h3", null, "Add Expense"),

            React.createElement("div", { className: "form-group" },
                React.createElement("label", null, "Description"),
                React.createElement("input", { placeholder: "e.g. Dinner at Dominos", value: desc, onChange: e => setDesc(e.target.value), autoFocus: true })
            ),

            React.createElement("div", { className: "form-group" },
                React.createElement("label", null, "Amount (₹)"),
                React.createElement("input", { type: "number", placeholder: "0.00", value: amt, onChange: e => setAmt(e.target.value) })
            ),

            // Member checkboxes
            React.createElement("div", { className: "form-group" },
                React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" } },
                    React.createElement("label", { style: { marginBottom: 0 } }, "Split Among"),
                    React.createElement("div", { style: { display: "flex", gap: "8px" } },
                        React.createElement("button", { onClick: selectAll, style: { fontSize: "0.75rem", color: "#4f46e5", background: "none", border: "none", cursor: "pointer", fontWeight: 600 } }, "All"),
                        React.createElement("button", { onClick: clearAll,  style: { fontSize: "0.75rem", color: "#ef4444", background: "none", border: "none", cursor: "pointer", fontWeight: 600 } }, "Clear"),
                    )
                ),
                React.createElement("div", { style: { background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px", padding: "8px", maxHeight: "180px", overflowY: "auto" } },
                    ...members.map(m =>
                        React.createElement("label", {
                            key: m.user.id,
                            style: { display: "flex", alignItems: "center", gap: "10px", padding: "7px 8px", cursor: "pointer", borderRadius: "6px", background: selected.has(m.user.id) ? "#eef2ff" : "transparent" }
                        },
                            React.createElement("input", {
                                type: "checkbox",
                                checked: selected.has(m.user.id),
                                onChange: () => toggleMember(m.user.id),
                                style: { width: "16px", height: "16px", accentColor: "#4f46e5" }
                            }),
                            React.createElement("span", { style: { fontWeight: selected.has(m.user.id) ? 600 : 400, fontSize: "0.9rem" } }, m.user.name)
                        )
                    )
                ),
                // Per head preview
                selected.size > 0 && React.createElement("div", { style: { marginTop: "8px", fontSize: "0.82rem", color: "#4f46e5", fontWeight: 600, textAlign: "right" } },
                    `${selected.size} member${selected.size !== 1 ? "s" : ""} selected${perHead ? " — " + perHead : ""}`
                )
            ),

            React.createElement("div", { className: "modal-actions" },
                React.createElement("button", { className: "btn-secondary", onClick: onClose }, "Cancel"),
                React.createElement("button", { className: "btn btn-primary", onClick: submit }, "Add Expense"),
            )
        )
    );
}

// ── Mount ─────────────────────────────────────────────────────────────────────
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(React.createElement(App));
