import { useEffect, useMemo, useState } from "react";

const API_BASE = "http://localhost:5000";

const PRIORITY_PILL = {
  High: { bg: "#ffe4e6", color: "#be123c", border: "#fecdd3" },
  Medium: { bg: "#fef3c7", color: "#b45309", border: "#fde68a" },
  Low: { bg: "#e0f2fe", color: "#0369a1", border: "#bae6fd" },
};

export default function App() {
  const [activeTab, setActiveTab] = useState("admin");
  const [employees, setEmployees] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Search & filter in Admin
  const [searchQuery, setSearchQuery] = useState("");
  const [adminStatusFilter, setAdminStatusFilter] = useState("All");

  // Add employee form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");

  // Assign task form
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [deadline, setDeadline] = useState("");

  // Employee portal state
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(null), 2800);
  };

  const fetchAll = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [empRes, taskRes] = await Promise.all([
        fetch(`${API_BASE}/employees`),
        fetch(`${API_BASE}/tasks`),
      ]);
      const [empData, taskData] = await Promise.all([empRes.json(), taskRes.json()]);
      const safeEmp = Array.isArray(empData) ? empData : [];
      const safeTasks = Array.isArray(taskData) ? taskData : [];
      setEmployees(safeEmp);
      setTasks(safeTasks);

      if (safeEmp.length > 0) {
        setAssignedTo((prev) => (safeEmp.some((e) => e._id === prev) ? prev : safeEmp[0]._id));
        setSelectedEmployeeId((prev) =>
          safeEmp.some((e) => e._id === prev) ? prev : safeEmp[0]._id
        );
      } else {
        setAssignedTo("");
        setSelectedEmployeeId("");
      }
    } catch {
      showToast("Unable to connect to backend.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const getAssigneeId = (assigned) =>
    typeof assigned === "object" && assigned !== null ? assigned._id : assigned;

  const getAssigneeName = (assigned) => {
    if (typeof assigned === "object" && assigned !== null && assigned.name) return assigned.name;
    return employees.find((e) => e._id === assigned)?.name || "Unassigned";
  };

  const stats = useMemo(() => {
    const totalEmployees = employees.length;
    const completed = tasks.filter((t) => t.status === "Completed").length;
    const pending = tasks.length - completed;
    const rate = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
    return { totalEmployees, pending, completed, rate };
  }, [employees, tasks]);

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !role.trim()) {
      showToast("Please enter Name, Email, and Role.", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/employees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), role: role.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add employee.");
      setName("");
      setEmail("");
      setRole("");
      await fetchAll(true);
      setSelectedEmployeeId(data._id);
      setAssignedTo(data._id);
      showToast("Employee added successfully!");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAssignTask = async (e) => {
    e.preventDefault();
    if (!title.trim() || !assignedTo || !deadline) {
      showToast("Please enter Title, Employee, and Deadline.", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          desc: desc.trim(),
          assignedTo,
          priority,
          deadline,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to assign task.");
      setTitle("");
      setDesc("");
      setDeadline("");
      await fetchAll(true);
      showToast("Task assigned successfully!");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (taskId, nextStatus) => {
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status.");
      await fetchAll(true);
      showToast(`Status: ${nextStatus}`);
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const handleDeleteEmployee = async (emp) => {
    const ok = window.confirm(`Are you sure you want to delete ${emp.name}?`);
    if (!ok) return;
    try {
      const res = await fetch(`${API_BASE}/employees/${emp._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete employee.");
      await fetchAll(true);
      showToast("Employee deleted successfully.");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesStatus = adminStatusFilter === "All" || t.status === adminStatusFilter;
      const assignee = getAssigneeName(t.assignedTo).toLowerCase();
      const matchesQuery =
        !q ||
        (t.title || "").toLowerCase().includes(q) ||
        assignee.includes(q) ||
        (t.priority || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [tasks, searchQuery, adminStatusFilter, employees]);

  const selectedEmployee = employees.find((e) => e._id === selectedEmployeeId);
  const myTasks = useMemo(() => {
    const filtered = tasks.filter((t) => getAssigneeId(t.assignedTo) === selectedEmployeeId);
    if (statusFilter === "All") return filtered;
    return filtered.filter((t) => t.status === statusFilter);
  }, [tasks, selectedEmployeeId, statusFilter]);

  const myAllTasksCount = tasks.filter((t) => getAssigneeId(t.assignedTo) === selectedEmployeeId).length;
  const myDoneCount = tasks.filter(
    (t) => getAssigneeId(t.assignedTo) === selectedEmployeeId && t.status === "Completed"
  ).length;
  const myProgress = myAllTasksCount ? Math.round((myDoneCount / myAllTasksCount) * 100) : 0;

  return (
    <div style={{ minHeight: "100vh" }}>
      {/* Top Navbar */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "rgba(255,255,255,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #e5e7eb",
        }}
      >
        <div
          style={{
            maxWidth: 1140,
            margin: "0 auto",
            padding: "13px 18px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: "linear-gradient(135deg, #4f46e5, #0ea5e9)",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: 15,
              }}
            >
              ET
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
                TaskFlow
              </h1>
              <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
                Simple Employee Task Manager
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div
              style={{
                display: "flex",
                padding: 4,
                borderRadius: 12,
                background: "#f1f5f9",
                border: "1px solid #e2e8f0",
              }}
            >
              {[
                { id: "admin", label: "Admin" },
                { id: "employee", label: "My Tasks" },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      border: "none",
                      borderRadius: 9,
                      padding: "8px 16px",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      background: active ? "#4f46e5" : "transparent",
                      color: active ? "#ffffff" : "#475569",
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => fetchAll()}
              style={{
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#334155",
                borderRadius: 10,
                padding: "8px 12px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              ↻ Sync
            </button>
          </div>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          style={{
            position: "fixed",
            right: 20,
            bottom: 20,
            zIndex: 60,
            padding: "11px 16px",
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 600,
            color: "#ffffff",
            background: toast.type === "error" ? "#dc2626" : "#0f172a",
            boxShadow: "0 12px 28px rgba(15,23,42,0.22)",
          }}
        >
          {toast.message}
        </div>
      )}

      <main className="ui-container" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {/* KPI Strip */}
        <section className="ui-grid-4">
          {[
            { label: "Team Members", value: stats.totalEmployees, color: "#4f46e5" },
            { label: "Pending", value: stats.pending, color: "#d97706" },
            { label: "Completed", value: stats.completed, color: "#059669" },
            { label: "Progress", value: `${stats.rate}%`, color: "#0284c7" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="ui-card"
              style={{ padding: 18, borderTop: `3px solid ${kpi.color}` }}
            >
              <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b" }}>{kpi.label}</div>
              <div
                className="tabular-nums"
                style={{ fontSize: 28, fontWeight: 800, color: "#0f172a", marginTop: 4 }}
              >
                {kpi.value}
              </div>
            </div>
          ))}
        </section>

        {loading ? (
          <div className="ui-card" style={{ padding: 36, textAlign: "center", color: "#64748b" }}>
            Loading...
          </div>
        ) : activeTab === "admin" ? (
          <>
            {/* Quick Create Forms */}
            <section className="ui-grid-2">
              <form onSubmit={handleAddEmployee} className="ui-card" style={{ padding: 22 }}>
                <h2 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700 }}>Add Employee</h2>
                <p style={{ margin: "0 0 14px", fontSize: 12, color: "#64748b" }}>
                  Add a new member to the directory.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                  <input
                    className="ui-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name (e.g. Akanksha Bagal)"
                  />
                  <input
                    className="ui-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (e.g. akanksha@company.com)"
                  />
                  <input
                    className="ui-input"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Role (e.g. UI/UX Designer)"
                  />
                  <button
                    disabled={saving}
                    style={{
                      marginTop: 4,
                      border: "none",
                      borderRadius: 11,
                      padding: "11px 16px",
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#fff",
                      background: "#4f46e5",
                      cursor: "pointer",
                    }}
                  >
                    + Add Member
                  </button>
                </div>
              </form>

              <form onSubmit={handleAssignTask} className="ui-card" style={{ padding: 22 }}>
                <h2 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700 }}>Assign Task</h2>
                <p style={{ margin: "0 0 14px", fontSize: 12, color: "#64748b" }}>
                  Assign task with priority and deadline.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                  <input
                    className="ui-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Task title (e.g. Design landing page)"
                  />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <select
                      className="ui-select"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                    >
                      <option value="">Select member</option>
                      {employees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                    <select
                      className="ui-select"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <input
                      className="ui-input"
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                    <input
                      className="ui-input"
                      value={desc}
                      onChange={(e) => setDesc(e.target.value)}
                      placeholder="Short note (optional)"
                    />
                  </div>
                  <button
                    disabled={saving}
                    style={{
                      marginTop: 4,
                      border: "none",
                      borderRadius: 11,
                      padding: "11px 16px",
                      fontSize: 14,
                      fontWeight: 700,
                      color: "#fff",
                      background: "#059669",
                      cursor: "pointer",
                    }}
                  >
                    Assign Task
                  </button>
                </div>
              </form>
            </section>

            {/* Tasks Table with Search + Status Filter */}
            <section className="ui-card" style={{ overflow: "hidden" }}>
              <div
                style={{
                  padding: "15px 20px",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Tasks</h2>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      padding: "3px 9px",
                      borderRadius: 999,
                      background: "#eef2ff",
                      color: "#4338ca",
                    }}
                  >
                    {filteredTasks.length}
                  </span>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <input
                    className="ui-input"
                    style={{ width: 210, padding: "7px 12px", fontSize: 13 }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search task or member..."
                  />
                  <div
                    style={{
                      display: "flex",
                      padding: 3,
                      borderRadius: 10,
                      background: "#f1f5f9",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    {["All", "Pending", "Completed"].map((f) => (
                      <button
                        key={f}
                        onClick={() => setAdminStatusFilter(f)}
                        style={{
                          border: "none",
                          borderRadius: 7,
                          padding: "5px 10px",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                          background: adminStatusFilter === f ? "#fff" : "transparent",
                          color: adminStatusFilter === f ? "#0f172a" : "#64748b",
                        }}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Assignee</th>
                      <th>Priority</th>
                      <th>Deadline</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTasks.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: "center", color: "#94a3b8", padding: 28 }}>
                          No matching tasks.
                        </td>
                      </tr>
                    ) : (
                      filteredTasks.map((task) => {
                        const done = task.status === "Completed";
                        const p = PRIORITY_PILL[task.priority] || PRIORITY_PILL.Medium;
                        return (
                          <tr key={task._id}>
                            <td>
                              <div style={{ fontWeight: 600, color: "#0f172a" }}>{task.title}</div>
                              {task.desc && (
                                <div style={{ fontSize: 12, color: "#64748b" }}>{task.desc}</div>
                              )}
                            </td>
                            <td>{getAssigneeName(task.assignedTo)}</td>
                            <td>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  whiteSpace: "nowrap",
                                  padding: "3px 10px",
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: p.bg,
                                  color: p.color,
                                  border: `1px solid ${p.border}`,
                                }}
                              >
                                {task.priority || "Medium"}
                              </span>
                            </td>
                            <td className="tabular-nums" style={{ color: "#475569" }}>
                              {task.deadline}
                            </td>
                            <td>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  whiteSpace: "nowrap",
                                  padding: "3px 10px",
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: done ? "#dcfce7" : "#fef3c7",
                                  color: done ? "#15803d" : "#b45309",
                                }}
                              >
                                {done ? "✓ Completed" : "Pending"}
                              </span>
                            </td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                              <button
                                onClick={() =>
                                  handleUpdateStatus(task._id, done ? "Pending" : "Completed")
                                }
                                style={{
                                  border: done ? "1px solid #cbd5e1" : "none",
                                  background: done ? "#ffffff" : "#059669",
                                  color: done ? "#334155" : "#ffffff",
                                  borderRadius: 8,
                                  padding: "5px 10px",
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                {done ? "Reopen" : "Mark Completed"}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Team Directory */}
            <section className="ui-card" style={{ overflow: "hidden" }}>
              <div
                style={{
                  padding: "15px 20px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Team Directory</h2>
                <span style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}>
                  {employees.length} members
                </span>
              </div>
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Email</th>
                      <th>Workload</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: "center", color: "#94a3b8", padding: 28 }}>
                          Add your first team member above.
                        </td>
                      </tr>
                    ) : (
                      employees.map((emp) => {
                        const empTasks = tasks.filter((t) => getAssigneeId(t.assignedTo) === emp._id);
                        const doneCount = empTasks.filter((t) => t.status === "Completed").length;
                        return (
                          <tr key={emp._id}>
                            <td style={{ fontWeight: 600, color: "#0f172a" }}>{emp.name}</td>
                            <td>{emp.role}</td>
                            <td style={{ color: "#64748b" }}>{emp.email}</td>
                            <td className="tabular-nums">
                              {doneCount}/{empTasks.length} done
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                onClick={() => handleDeleteEmployee(emp)}
                                style={{
                                  border: "1px solid #fecdd3",
                                  background: "#fff1f2",
                                  color: "#be123c",
                                  borderRadius: 8,
                                  padding: "5px 11px",
                                  fontSize: 12,
                                  fontWeight: 600,
                                  cursor: "pointer",
                                }}
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          /* Employee View */
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="ui-card" style={{ padding: 20 }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>My Assigned Tasks</h2>
                  <p style={{ margin: "3px 0 0", fontSize: 12, color: "#64748b" }}>
                    Select a profile and update task status as you progress.
                  </p>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <select
                    className="ui-select"
                    style={{ width: "auto", minWidth: 190 }}
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  >
                    {employees.length === 0 ? (
                      <option value="">No members</option>
                    ) : (
                      employees.map((emp) => (
                        <option key={emp._id} value={emp._id}>
                          {emp.name} ({emp.role})
                        </option>
                      ))
                    )}
                  </select>

                  <div
                    style={{
                      display: "flex",
                      padding: 3,
                      borderRadius: 10,
                      background: "#f1f5f9",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    {["All", "Pending", "Completed"].map((f) => (
                      <button
                        key={f}
                        onClick={() => setStatusFilter(f)}
                        style={{
                          border: "none",
                          borderRadius: 7,
                          padding: "6px 12px",
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: "pointer",
                          background: statusFilter === f ? "#fff" : "transparent",
                          color: statusFilter === f ? "#0f172a" : "#64748b",
                        }}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {selectedEmployee && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>{selectedEmployee.name}</span>
                    <span className="tabular-nums" style={{ color: "#059669", fontWeight: 700 }}>
                      {myDoneCount}/{myAllTasksCount} ({myProgress}%)
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 8,
                      height: 8,
                      borderRadius: 999,
                      overflow: "hidden",
                      background: "#e2e8f0",
                    }}
                  >
                    <div
                      style={{
                        width: `${myProgress}%`,
                        height: "100%",
                        background: "linear-gradient(90deg, #4f46e5, #10b981)",
                        transition: "width 0.25s ease",
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {myTasks.length === 0 ? (
              <div className="ui-card" style={{ padding: 36, textAlign: "center", color: "#64748b" }}>
                No tasks available for the selected filter.
              </div>
            ) : (
              <div className="ui-grid-2">
                {myTasks.map((task) => {
                  const isDone = task.status === "Completed";
                  const p = PRIORITY_PILL[task.priority] || PRIORITY_PILL.Medium;
                  return (
                    <div
                      key={task._id}
                      className="ui-card"
                      style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{task.title}</h3>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            whiteSpace: "nowrap",
                            padding: "3px 10px",
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 600,
                            background: isDone ? "#dcfce7" : "#fef3c7",
                            color: isDone ? "#15803d" : "#b45309",
                          }}
                        >
                          {isDone ? "✓ Completed" : "Pending"}
                        </span>
                      </div>
                      {task.desc && (
                        <p style={{ margin: 0, fontSize: 13, color: "#475569" }}>{task.desc}</p>
                      )}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              whiteSpace: "nowrap",
                              padding: "3px 10px",
                              borderRadius: 999,
                              fontWeight: 600,
                              background: p.bg,
                              color: p.color,
                              border: `1px solid ${p.border}`,
                            }}
                          >
                            {task.priority || "Medium"}
                          </span>
                          <span className="tabular-nums" style={{ color: "#64748b" }}>
                            Due: {task.deadline}
                          </span>
                        </div>

                        <button
                          onClick={() =>
                            handleUpdateStatus(task._id, isDone ? "Pending" : "Completed")
                          }
                          style={{
                            border: isDone ? "1px solid #cbd5e1" : "none",
                            background: isDone ? "#ffffff" : "#059669",
                            color: isDone ? "#334155" : "#ffffff",
                            borderRadius: 10,
                            padding: "8px 15px",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          {isDone ? "Reopen" : "Mark Completed"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
