import { api } from "./api.js";
import { CampusEvent, CATEGORIES, NewEventInput } from "./types.js";
import { countdown, formatDateTime, isUrgent } from "./time.js";
import { initChat } from "./chat.js";

const now = new Date();

const CATEGORY_KEY = "ll-category";
const savedCategory = (() => {
  try { return localStorage.getItem(CATEGORY_KEY) || "All"; } catch { return "All"; }
})();

const state: {
  events: CampusEvent[];
  category: string;
  search: string;
  trackedOnly: boolean;
  organizerMode: boolean;
  selectedDate: string | null; // YYYY-MM-DD
  calYear: number;
  calMonth: number;
} = {
  events: [],
  category: savedCategory,
  search: "",
  trackedOnly: false,
  organizerMode: false,
  selectedDate: null,
  calYear: now.getFullYear(),
  calMonth: now.getMonth(),
};

const els = {
  list: document.getElementById("event-list") as HTMLDivElement,
  empty: document.getElementById("empty-state") as HTMLDivElement,
  search: document.getElementById("search-input") as HTMLInputElement,
  category: document.getElementById("category-select") as HTMLSelectElement,
  categoryTabs: document.getElementById("category-tabs") as HTMLDivElement,
  trackedOnly: document.getElementById("tracked-only") as HTMLInputElement,
  organizerToggle: document.getElementById("organizer-toggle") as HTMLButtonElement,
  addForm: document.getElementById("add-event-form") as HTMLFormElement,
  addPanel: document.getElementById("add-event-panel") as HTMLDivElement,
  addToggle: document.getElementById("add-event-toggle") as HTMLButtonElement,
  addCancel: document.getElementById("add-event-cancel") as HTMLButtonElement | null,
  status: document.getElementById("status-message") as HTMLDivElement,
  countPill: document.getElementById("event-count-pill") as HTMLSpanElement,
  statTotal: document.getElementById("stat-total") as HTMLSpanElement,
  statRsvps: document.getElementById("stat-rsvps") as HTMLSpanElement,
  calMonth: document.getElementById("calendar-month") as HTMLSpanElement,
  calGrid: document.getElementById("calendar-grid") as HTMLDivElement,
  calPrev: document.getElementById("cal-prev") as HTMLButtonElement,
  calNext: document.getElementById("cal-next") as HTMLButtonElement,
  clearDay: document.getElementById("clear-day-filter") as HTMLButtonElement,
  navEvents: document.getElementById("nav-events") as HTMLButtonElement,
  navCalendar: document.getElementById("nav-calendar") as HTMLButtonElement,
  navRsvps: document.getElementById("nav-rsvps") as HTMLButtonElement,
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function init(): void {
  for (const cat of CATEGORIES) {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    els.category.appendChild(opt);

    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "cat-tab";
    tab.dataset.category = cat;
    tab.textContent = cat;
    tab.addEventListener("click", () => selectCategory(cat));
    els.categoryTabs.appendChild(tab);
  }

  const allTab = els.categoryTabs.querySelector<HTMLButtonElement>('[data-category="All"]');
  allTab?.addEventListener("click", () => selectCategory("All"));

  // Sync saved category selection
  els.category.value = state.category;
  els.categoryTabs.querySelectorAll<HTMLButtonElement>(".cat-tab").forEach((t) => {
    const active = t.dataset.category === state.category;
    t.classList.toggle("active", active);
    t.setAttribute("aria-pressed", String(active));
  });

  els.search.addEventListener("input", debounce(() => {
    state.search = els.search.value.trim();
    refresh();
  }, 250));

  els.category.addEventListener("change", () => selectCategory(els.category.value));

  els.trackedOnly.addEventListener("change", () => {
    state.trackedOnly = els.trackedOnly.checked;
    updateNavState();
    render();
  });

  els.navEvents.addEventListener("click", () => {
    state.trackedOnly = false;
    els.trackedOnly.checked = false;
    state.selectedDate = null;
    updateNavState();
    render();
  });

  els.navRsvps.addEventListener("click", () => {
    state.trackedOnly = true;
    els.trackedOnly.checked = true;
    state.selectedDate = null;
    updateNavState();
    render();
  });

  els.navCalendar.addEventListener("click", () => {
    els.calGrid.scrollIntoView({ behavior: "smooth", block: "center" });
    updateNavState("calendar");
  });

  els.calPrev.addEventListener("click", () => {
    state.calMonth -= 1;
    if (state.calMonth < 0) {
      state.calMonth = 11;
      state.calYear -= 1;
    }
    renderCalendar();
  });

  els.calNext.addEventListener("click", () => {
    state.calMonth += 1;
    if (state.calMonth > 11) {
      state.calMonth = 0;
      state.calYear += 1;
    }
    renderCalendar();
  });

  els.clearDay.addEventListener("click", () => {
    state.selectedDate = null;
    render();
  });

  els.organizerToggle.addEventListener("click", () => {
    state.organizerMode = !state.organizerMode;
    els.organizerToggle.textContent = state.organizerMode ? "Exit organizer" : "Organizer";
    els.organizerToggle.classList.toggle("active", state.organizerMode);
    render();
  });

  els.addToggle.addEventListener("click", () => {
    els.addPanel.classList.toggle("hidden");
  });

  els.addCancel?.addEventListener("click", () => {
    els.addPanel.classList.add("hidden");
  });

  document.addEventListener("keydown", (e) => {
    const target = e.target as HTMLElement | null;
    const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
    if (e.key === "Escape" && !els.addPanel.classList.contains("hidden")) {
      els.addPanel.classList.add("hidden");
    } else if (e.key === "/" && !typing) {
      e.preventDefault();
      els.search.focus();
    }
  });

  els.addForm.addEventListener("submit", onCreateEvent);

  initChat(onChatFocusEvent);

  refresh();
  window.setInterval(render, 60_000);
}

function selectCategory(cat: string): void {
  state.category = cat;
  els.category.value = cat;
  try { localStorage.setItem(CATEGORY_KEY, cat); } catch {}
  els.categoryTabs.querySelectorAll<HTMLButtonElement>(".cat-tab").forEach((t) => {
    const active = t.dataset.category === cat;
    t.classList.toggle("active", active);
    t.setAttribute("aria-pressed", String(active));
  });
  refresh();
}

function updateNavState(override?: "calendar"): void {
  els.navEvents.classList.toggle("active", !state.trackedOnly && override !== "calendar");
  els.navRsvps.classList.toggle("active", state.trackedOnly && override !== "calendar");
  els.navCalendar.classList.toggle("active", override === "calendar");
}

function onChatFocusEvent(eventId: number): void {
  const event = state.events.find((e) => e.id === eventId);
  if (!event) return;
  state.search = event.title;
  state.category = "All";
  state.selectedDate = null;
  els.search.value = event.title;
  els.category.value = "All";
  refresh();
  els.list.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function refresh(): Promise<void> {
  try {
    setStatus("Loading events...");
    state.events = await api.listEvents({ category: state.category, search: state.search });
    setStatus("");
    render();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "Failed to load events.");
  }
}

function render(): void {
  const totalCount = state.events.length;
  const rsvpCount = state.events.filter((e) => e.trackedByMe).length;
  els.statTotal.textContent = String(totalCount);
  els.statRsvps.textContent = String(rsvpCount);

  let visible = state.trackedOnly ? state.events.filter((e) => e.trackedByMe) : state.events;
  if (state.selectedDate) {
    visible = visible.filter((e) => toDateKey(e.eventStart) === state.selectedDate);
  }

  els.countPill.textContent = `${visible.length} total`;
  els.clearDay.classList.toggle("hidden", !state.selectedDate);
  els.list.innerHTML = "";
  els.empty.classList.toggle("hidden", visible.length > 0);

  for (const event of visible) {
    els.list.appendChild(renderRow(event));
  }

  renderCalendar();
}

function renderRow(event: CampusEvent): HTMLElement {
  const row = document.createElement("article");
  row.className = "event-row";

  const d = new Date(event.eventStart);
  const validDate = !isNaN(d.getTime());
  const month = validDate ? MONTH_SHORT[d.getMonth()] : "TBA";
  const day = validDate ? String(d.getDate()).padStart(2, "0") : "--";
  const timeStr = validDate
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
    : "";
  const isPurple = event.category === "Academic" || event.category === "Career";
  const accentClass = isPurple ? "accent-purple" : "accent-gold";
  const deadlineUrgent = isUrgent(event.rsvpDeadline);

  row.innerHTML = `
    <div class="event-date-box ${accentClass}">
      <span class="event-date-month">${month}</span>
      <span class="event-date-day">${day}</span>
    </div>
    <div class="event-main">
      <h3 class="event-title">${escapeHtml(event.title)}</h3>
      <p class="event-meta">${escapeHtml(event.location)}${timeStr ? ` · ${timeStr}` : ""} · ${escapeHtml(event.category)}</p>
      ${event.description ? `<p class="event-desc">${escapeHtml(event.description)}</p>` : ""}
      ${event.rsvpDeadline ? `
        <p class="rsvp-deadline ${deadlineUrgent ? "urgent" : ""}">
          RSVP by ${escapeHtml(formatDateTime(event.rsvpDeadline))} (${escapeHtml(countdown(event.rsvpDeadline))})
        </p>` : ""}
    </div>
    <div class="event-actions"></div>
  `;

  const actions = row.querySelector(".event-actions") as HTMLDivElement;

  const rsvpBtn = document.createElement("button");
  rsvpBtn.className = "rsvp-btn" + (event.trackedByMe ? " tracked" : "");
  rsvpBtn.type = "button";
  rsvpBtn.textContent = event.trackedByMe ? "Going" : "RSVP";
  rsvpBtn.addEventListener("click", () => onToggleTrack(event));
  actions.appendChild(rsvpBtn);

  if (state.organizerMode) {
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.type = "button";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => onDeleteEvent(event));
    actions.appendChild(deleteBtn);
  }

  return row;
}

function renderCalendar(): void {
  els.calMonth.textContent = `${MONTH_NAMES[state.calMonth]} ${state.calYear}`;
  els.calGrid.innerHTML = "";

  const firstDay = new Date(state.calYear, state.calMonth, 1);
  const daysInMonth = new Date(state.calYear, state.calMonth + 1, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0

  const eventsByDate = new Map<string, CampusEvent>();
  for (const ev of state.events) {
    const key = toDateKey(ev.eventStart);
    if (key && !eventsByDate.has(key)) eventsByDate.set(key, ev);
  }

  for (let i = 0; i < startOffset; i++) {
    const spacer = document.createElement("span");
    spacer.className = "cal-day empty";
    els.calGrid.appendChild(spacer);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${state.calYear}-${String(state.calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const ev = eventsByDate.get(key);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cal-day";
    if (ev) btn.classList.add("has-event");
    if (state.selectedDate === key) btn.classList.add("selected");
    btn.textContent = String(day);

    if (ev) {
      const dot = document.createElement("span");
      dot.className = "cal-dot" + (ev.category === "Academic" || ev.category === "Career" ? " purple" : "");
      btn.appendChild(dot);
    }

    btn.addEventListener("click", () => {
      state.selectedDate = state.selectedDate === key ? null : key;
      render();
    });
    els.calGrid.appendChild(btn);
  }
}

function toDateKey(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function onToggleTrack(event: CampusEvent): Promise<void> {
  try {
    if (event.trackedByMe) {
      await api.untrack(event.id);
    } else {
      await api.track(event.id);
    }
    await refresh();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "Couldn't update tracking.");
  }
}

async function onDeleteEvent(event: CampusEvent): Promise<void> {
  if (!confirm(`Delete "${event.title}"?`)) return;
  try {
    await api.deleteEvent(event.id);
    await refresh();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "Couldn't delete event.");
  }
}

async function onCreateEvent(e: Event): Promise<void> {
  e.preventDefault();
  const form = new FormData(els.addForm);
  const input: NewEventInput = {
    title: String(form.get("title") || ""),
    category: String(form.get("category") || ""),
    description: String(form.get("description") || ""),
    location: String(form.get("location") || ""),
    organizer: String(form.get("organizer") || ""),
    eventStart: String(form.get("eventStart") || ""),
    eventEnd: String(form.get("eventEnd") || ""),
    rsvpDeadline: String(form.get("rsvpDeadline") || ""),
  };
  try {
    await api.createEvent(input);
    els.addForm.reset();
    els.addPanel.classList.add("hidden");
    await refresh();
  } catch (err) {
    setStatus(err instanceof Error ? err.message : "Couldn't create event.");
  }
}

function setStatus(message: string): void {
  els.status.textContent = message;
  els.status.classList.toggle("hidden", message.length === 0);
}

function escapeHtml(s: string): string {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

function debounce<T extends (...args: never[]) => void>(fn: T, ms: number): T {
  let timer: number | undefined;
  return ((...args: never[]) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  }) as T;
}

init();
