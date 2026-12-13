import {
  addDays,
  type CalendarDate,
  calendarDateOf,
  parseCalendarDate,
} from "../../domain/calendar_date.ts";
import { type FocusKind, type KeyPress, keyToAction } from "./shortcuts.ts";
import { escapeHtml, renderTaskList, type TodayTask } from "./render.ts";

interface ProjectDto {
  id: string;
  name: string;
  description: string | null;
  jiraKey: string | null;
  status: "active" | "archived";
}

interface TodayDto {
  date: string;
  planned: TodayTask[];
  completed: TodayTask[];
}

interface DeletionImpact {
  tasks: number;
  occurrences: number;
}

interface ConfirmOptions {
  title: string;
  message: string;
  label: string;
  onConfirm: () => Promise<void>;
}

class ApiError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

const THEME_KEY = "flowlog.theme";
const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "number",
  "date",
  "time",
  "datetime-local",
  "month",
  "week",
]);

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return element as T;
}

const els = {
  planned: byId<HTMLUListElement>("planned"),
  completed: byId<HTMLUListElement>("completed"),
  dayInput: byId<HTMLInputElement>("day-input"),
  status: byId<HTMLParagraphElement>("status"),
  themeToggle: byId<HTMLButtonElement>("theme-toggle"),
  taskDialog: byId<HTMLDialogElement>("task-dialog"),
  taskForm: byId<HTMLFormElement>("task-form"),
  taskProject: byId<HTMLSelectElement>("task-project"),
  taskError: byId<HTMLParagraphElement>("task-error"),
  projectsDialog: byId<HTMLDialogElement>("projects-dialog"),
  projectList: byId<HTMLUListElement>("project-list"),
  showArchived: byId<HTMLInputElement>("show-archived"),
  projectFormDialog: byId<HTMLDialogElement>("project-form-dialog"),
  projectForm: byId<HTMLFormElement>("project-form"),
  projectFormTitle: byId<HTMLHeadingElement>("project-form-title"),
  projectError: byId<HTMLParagraphElement>("project-error"),
  confirmDialog: byId<HTMLDialogElement>("confirm-dialog"),
  confirmTitle: byId<HTMLHeadingElement>("confirm-title"),
  confirmMessage: byId<HTMLParagraphElement>("confirm-message"),
  confirmCancel: byId<HTMLButtonElement>("confirm-cancel"),
  confirmOk: byId<HTMLButtonElement>("confirm-ok"),
  scheduleDialog: byId<HTMLDialogElement>("schedule-dialog"),
  scheduleTitle: byId<HTMLHeadingElement>("schedule-title"),
  scheduleDates: byId<HTMLUListElement>("schedule-dates"),
  scheduleForm: byId<HTMLFormElement>("schedule-form"),
  scheduleError: byId<HTMLParagraphElement>("schedule-error"),
};

let selectedDate: CalendarDate = calendarDateOf(new Date());
let editingProjectId: string | null = null;
let pendingConfirm: (() => Promise<void>) | null = null;
let scheduleTaskId: string | null = null;

async function api<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined
      ? undefined
      : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) {
    return undefined as T;
  }
  const data = await response.json();
  if (!response.ok) {
    throw new ApiError(
      data.error?.message ?? `Request failed (${response.status})`,
      data.error?.code ?? "error",
    );
  }
  return data as T;
}

function reportError(error: unknown): void {
  els.status.textContent = error instanceof Error
    ? error.message
    : "Something went wrong.";
  els.status.hidden = false;
}

function clearStatus(): void {
  els.status.textContent = "";
  els.status.hidden = true;
}

function showFormError(target: HTMLElement, error: unknown): void {
  target.textContent = error instanceof Error
    ? error.message
    : "Something went wrong.";
  target.hidden = false;
}

function formText(form: HTMLFormElement, name: string): string {
  return (form.elements.namedItem(name) as
    | HTMLInputElement
    | HTMLTextAreaElement).value.trim();
}

function formOptional(form: HTMLFormElement, name: string): string | null {
  const value = formText(form, name);
  return value === "" ? null : value;
}

async function loadToday(): Promise<void> {
  const view = await api<TodayDto>("GET", `/api/today?date=${selectedDate}`);
  els.planned.innerHTML = renderTaskList(
    view.planned,
    selectedDate,
    "Nothing planned for this day.",
  );
  els.completed.innerHTML = renderTaskList(
    view.completed,
    selectedDate,
    "Nothing completed on this day.",
  );
  els.dayInput.value = selectedDate;
}

function setDate(date: CalendarDate): void {
  selectedDate = date;
  loadToday().catch(reportError);
}

async function openTaskDialog(): Promise<void> {
  const projects = await api<ProjectDto[]>("GET", "/api/projects");
  els.taskForm.reset();
  els.taskProject.replaceChildren(
    new Option("No project", ""),
    ...projects.map((project) => new Option(project.name, project.id)),
  );
  els.taskError.hidden = true;
  els.taskDialog.showModal();
  (els.taskForm.elements.namedItem("title") as HTMLInputElement | null)
    ?.focus();
}

async function saveTask(): Promise<void> {
  const form = els.taskForm;
  try {
    await api("POST", "/api/tasks", {
      title: formText(form, "title"),
      description: formOptional(form, "description"),
      projectId: formOptional(form, "projectId"),
      jiraTicket: formOptional(form, "jiraTicket"),
      date: selectedDate,
    });
    els.taskDialog.close();
    await loadToday();
  } catch (error) {
    showFormError(els.taskError, error);
  }
}

function projectRow(project: ProjectDto): string {
  const id = escapeHtml(project.id);
  const ticket = project.jiraKey
    ? ` <span class="chip chip-ticket">${escapeHtml(project.jiraKey)}</span>`
    : "";
  const archived = project.status === "archived"
    ? ' <span class="archived-label">archived</span>'
    : "";
  const toggleLabel = project.status === "archived" ? "Reactivate" : "Archive";
  return `<li class="project-row">
    <span class="project-name">${
    escapeHtml(project.name)
  }${ticket}${archived}</span>
    <button type="button" data-action="edit-project" data-project-id="${id}">Edit</button>
    <button type="button" data-action="toggle-project" data-project-id="${id}" data-status="${project.status}">${toggleLabel}</button>
    <button type="button" class="danger" data-action="delete-project" data-project-id="${id}">Delete</button>
  </li>`;
}

async function renderProjects(): Promise<void> {
  const showArchived = els.showArchived.checked;
  const active = await api<ProjectDto[]>("GET", "/api/projects");
  const archived = showArchived
    ? await api<ProjectDto[]>("GET", "/api/projects?status=archived")
    : [];
  const projects = [...active, ...archived];
  els.projectList.innerHTML = projects.length === 0
    ? '<li class="empty">No projects yet.</li>'
    : projects.map(projectRow).join("");
}

async function openProjects(): Promise<void> {
  await renderProjects();
  els.projectsDialog.showModal();
}

function openProjectForm(project?: ProjectDto): void {
  editingProjectId = project?.id ?? null;
  els.projectFormTitle.textContent = project ? "Edit project" : "New project";
  els.projectForm.reset();
  if (project) {
    (els.projectForm.elements.namedItem("name") as HTMLInputElement).value =
      project.name;
    (els.projectForm.elements.namedItem("jiraKey") as HTMLInputElement).value =
      project.jiraKey ?? "";
    (els.projectForm.elements.namedItem("description") as HTMLTextAreaElement)
      .value = project.description ?? "";
  }
  els.projectError.hidden = true;
  els.projectFormDialog.showModal();
  (els.projectForm.elements.namedItem("name") as HTMLInputElement | null)
    ?.focus();
}

async function saveProject(): Promise<void> {
  const form = els.projectForm;
  const body = {
    name: formText(form, "name"),
    jiraKey: formOptional(form, "jiraKey"),
    description: formOptional(form, "description"),
  };
  try {
    if (editingProjectId) {
      await api("PATCH", `/api/projects/${editingProjectId}`, body);
    } else {
      await api("POST", "/api/projects", body);
    }
    els.projectFormDialog.close();
    await renderProjects();
    await loadToday();
  } catch (error) {
    showFormError(els.projectError, error);
  }
}

function openConfirm(options: ConfirmOptions): void {
  els.confirmTitle.textContent = options.title;
  els.confirmMessage.textContent = options.message;
  els.confirmOk.textContent = options.label;
  pendingConfirm = options.onConfirm;
  els.confirmDialog.showModal();
  els.confirmCancel.focus();
}

async function unschedule(taskId: string, date: string): Promise<void> {
  try {
    await api("DELETE", `/api/tasks/${taskId}/occurrences/${date}`);
    await loadToday();
    if (els.scheduleDialog.open) {
      await renderScheduleDates();
    }
  } catch (error) {
    if (error instanceof ApiError && error.code === "last_occurrence") {
      openConfirm({
        title: "Delete task?",
        message:
          "This is the task's only scheduled day. Deleting the task removes it permanently.",
        label: "Delete task",
        onConfirm: async () => {
          await api("DELETE", `/api/tasks/${taskId}`);
          await loadToday();
          if (els.scheduleDialog.open) {
            els.scheduleDialog.close();
          }
        },
      });
    } else {
      reportError(error);
    }
  }
}

async function renderScheduleDates(): Promise<void> {
  const { dates } = await api<{ dates: string[] }>(
    "GET",
    `/api/tasks/${scheduleTaskId}/occurrences`,
  );
  els.scheduleDates.innerHTML = dates.length === 0
    ? '<li class="empty">Not scheduled on any date.</li>'
    : dates.map((date) =>
      `<li class="project-row">
        <span class="project-name">${escapeHtml(date)}</span>
        <button type="button" data-action="unschedule-date" data-date="${
        escapeHtml(date)
      }">Remove</button>
      </li>`
    ).join("");
}

async function openSchedule(taskId: string, title: string): Promise<void> {
  scheduleTaskId = taskId;
  els.scheduleTitle.textContent = `Schedule "${title}"`;
  els.scheduleForm.reset();
  els.scheduleError.hidden = true;
  await renderScheduleDates();
  els.scheduleDialog.showModal();
  (els.scheduleForm.elements.namedItem("date") as HTMLInputElement | null)
    ?.focus();
}

async function addScheduleDate(): Promise<void> {
  try {
    await api("POST", `/api/tasks/${scheduleTaskId}/occurrences`, {
      date: formText(els.scheduleForm, "date"),
    });
    els.scheduleForm.reset();
    els.scheduleError.hidden = true;
    await renderScheduleDates();
    await loadToday();
  } catch (error) {
    showFormError(els.scheduleError, error);
  }
}

async function handleProjectAction(target: HTMLButtonElement): Promise<void> {
  const id = target.dataset.projectId ?? "";
  const action = target.dataset.action;
  if (action === "edit-project") {
    const project = await api<ProjectDto>("GET", `/api/projects/${id}`);
    openProjectForm(project);
    return;
  }
  if (action === "toggle-project") {
    const verb = target.dataset.status === "archived"
      ? "reactivate"
      : "archive";
    await api("POST", `/api/projects/${id}/${verb}`);
    await renderProjects();
    await loadToday();
    return;
  }
  if (action === "delete-project") {
    const project = await api<ProjectDto>("GET", `/api/projects/${id}`);
    const impact = await api<DeletionImpact>(
      "GET",
      `/api/projects/${id}/deletion-impact`,
    );
    openConfirm({
      title: "Delete project?",
      message:
        `Deleting "${project.name}" also deletes ${impact.tasks} tasks and ${impact.occurrences} occurrences. This cannot be undone.`,
      label: "Delete project",
      onConfirm: async () => {
        await api("DELETE", `/api/projects/${id}`);
        await renderProjects();
        await loadToday();
      },
    });
  }
}

function focusKind(): FocusKind {
  const element = document.activeElement;
  if (element instanceof HTMLTextAreaElement) {
    return "multiline-input";
  }
  if (
    element instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(element.type)
  ) {
    return "text-input";
  }
  return "other";
}

function effectiveTheme(): "light" | "dark" {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "light" || explicit === "dark") {
    return explicit;
  }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function renderThemeToggle(): void {
  els.themeToggle.textContent = effectiveTheme() === "dark"
    ? "Light mode"
    : "Dark mode";
}

function toggleTheme(): void {
  const next = effectiveTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_KEY, next);
  renderThemeToggle();
}

function applyStoredTheme(): void {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") {
    document.documentElement.dataset.theme = stored;
  }
  renderThemeToggle();
}

els.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void saveTask();
});

els.projectForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void saveProject();
});

els.confirmOk.addEventListener("click", () => {
  const action = pendingConfirm;
  pendingConfirm = null;
  els.confirmDialog.close();
  action?.().catch(reportError);
});

els.confirmCancel.addEventListener("click", () => {
  pendingConfirm = null;
  els.confirmDialog.close();
});

els.confirmDialog.addEventListener("close", () => {
  pendingConfirm = null;
});

for (const list of [els.planned, els.completed]) {
  list.addEventListener("change", (event) => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement && target.dataset.action === "toggle"
    ) {
      const verb = target.checked ? "complete" : "reopen";
      api("POST", `/api/tasks/${target.dataset.taskId}/${verb}`).then(loadToday)
        .catch(reportError);
    }
  });
  list.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    if (button?.dataset.action === "unschedule") {
      void unschedule(button.dataset.taskId ?? "", button.dataset.date ?? "");
    } else if (button?.dataset.action === "schedule") {
      const title = button.closest("li")?.querySelector(".task-title")
        ?.textContent ?? "";
      openSchedule(button.dataset.taskId ?? "", title).catch(reportError);
    }
  });
}

els.scheduleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void addScheduleDate();
});

els.scheduleDates.addEventListener("click", (event) => {
  const target = event.target;
  if (target instanceof Element) {
    const button = target.closest<HTMLButtonElement>(
      "button[data-action='unschedule-date']",
    );
    if (button) {
      void unschedule(scheduleTaskId ?? "", button.dataset.date ?? "");
    }
  }
});

els.scheduleDialog.addEventListener("close", () => {
  scheduleTaskId = null;
});

els.projectList.addEventListener("click", (event) => {
  const target = event.target;
  if (target instanceof Element) {
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    if (button) {
      handleProjectAction(button).catch(reportError);
    }
  }
});

els.showArchived.addEventListener("change", () => {
  renderProjects().catch(reportError);
});

byId<HTMLButtonElement>("new-task").addEventListener("click", () => {
  openTaskDialog().catch(reportError);
});

byId<HTMLButtonElement>("new-project").addEventListener("click", () => {
  openProjectForm();
});

byId<HTMLButtonElement>("projects-open").addEventListener("click", () => {
  openProjects().catch(reportError);
});

byId<HTMLButtonElement>("prev-day").addEventListener("click", () => {
  setDate(addDays(selectedDate, -1));
});

byId<HTMLButtonElement>("next-day").addEventListener("click", () => {
  setDate(addDays(selectedDate, 1));
});

byId<HTMLButtonElement>("today-btn").addEventListener("click", () => {
  setDate(calendarDateOf(new Date()));
});

els.dayInput.addEventListener("change", () => {
  try {
    setDate(parseCalendarDate(els.dayInput.value));
  } catch (error) {
    reportError(error);
  }
});

els.themeToggle.addEventListener("click", toggleTheme);

for (
  const button of document.querySelectorAll<HTMLButtonElement>("[data-close]")
) {
  button.addEventListener("click", () => {
    byId<HTMLDialogElement>(button.dataset.close ?? "").close();
  });
}

function topmostOpenDialog(): HTMLDialogElement | null {
  const stack = [
    els.confirmDialog,
    els.projectFormDialog,
    els.scheduleDialog,
    els.taskDialog,
    els.projectsDialog,
  ];
  return stack.find((dialog) => dialog.open) ?? null;
}

document.addEventListener("keydown", (event) => {
  const openDialog = topmostOpenDialog();
  const press: KeyPress = {
    key: event.key,
    focus: focusKind(),
    dialogOpen: openDialog !== null,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
  };
  switch (keyToAction(press)) {
    case "new-task":
      event.preventDefault();
      openTaskDialog().catch(reportError);
      break;
    case "cancel":
      event.preventDefault();
      openDialog?.close();
      break;
    case "submit": {
      const form = (document.activeElement as HTMLInputElement | null)?.form;
      if (form) {
        event.preventDefault();
        form.requestSubmit();
      }
      break;
    }
    default:
      break;
  }
});

applyStoredTheme();
clearStatus();
loadToday().catch(reportError);
