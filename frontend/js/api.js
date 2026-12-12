// ── BillSplitter API — Django + DRF backend ──────────────────────────────────
const API = "http://127.0.0.1:8000/api";

const getToken = () => localStorage.getItem("bs_token");

async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        const msg = data.error || data.detail || data.non_field_errors?.[0]
                    || Object.values(data)[0]?.[0] || "Something went wrong.";
        throw new Error(msg);
    }
    return data;
}

// ── Auth ─────────────────────────────────────────────────────────────────────
const Auth = {
    register: (name, mobile, password) =>
        apiFetch("/register/", { method: "POST", body: JSON.stringify({ name, mobile, password }) }),

    login: (mobile, password) =>
        apiFetch("/login/", { method: "POST", body: JSON.stringify({ mobile, password }) }),

    me: () => apiFetch("/me/"),

    logout: () => {
        localStorage.removeItem("bs_token");
        localStorage.removeItem("bs_user");
    }
};

// ── Groups ───────────────────────────────────────────────────────────────────
const Groups = {
    getAll: () => apiFetch("/groups/"),

    create: (name) =>
        apiFetch("/groups/", { method: "POST", body: JSON.stringify({ name }) }),

    delete: (groupId) =>
        apiFetch(`/groups/${groupId}/`, { method: "DELETE" }),

    join: (code) =>
        apiFetch("/groups/join/", { method: "POST", body: JSON.stringify({ code }) }),
};

// ── Transactions ─────────────────────────────────────────────────────────────
const Transactions = {
    addExpense: (group_id, description, amount, member_ids) =>
        apiFetch("/transactions/", { method: "POST", body: JSON.stringify({ group_id, description, amount, member_ids }) }),

    getGroupExpenses: (groupId) =>
        apiFetch(`/groups/${groupId}/expenses/`),

    getHistory: () => apiFetch("/history/"),

    getSettle: (groupId) => apiFetch(`/groups/${groupId}/settle/`),
};
