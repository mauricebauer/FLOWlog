export interface TodayTask {
  id: string;
  title: string;
  projectName: string | null;
  jiraTicket: string | null;
  status: "open" | "done";
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderTaskRow(task: TodayTask, date: string): string {
  const id = escapeHtml(task.id);
  const isDone = task.status === "done";
  const chips = [
    task.projectName
      ? `<span class="chip">${escapeHtml(task.projectName)}</span>`
      : "",
    task.jiraTicket
      ? `<span class="chip chip-ticket">${escapeHtml(task.jiraTicket)}</span>`
      : "",
  ].join("");
  const removeButton = isDone ? "" : `
    <button type="button" class="ghost" data-action="unschedule" data-task-id="${id}" data-date="${
    escapeHtml(date)
  }">Remove from day</button>`;
  return `<li class="task${isDone ? " is-done" : ""}">
    <label class="task-main">
      <input type="checkbox" data-action="toggle" data-task-id="${id}"${
    isDone ? " checked" : ""
  }>
      <span class="task-title">${escapeHtml(task.title)}</span>
    </label>
    <span class="task-meta">${chips}</span>
    <button type="button" class="ghost" data-action="schedule" data-task-id="${id}">Schedule</button>${removeButton}
  </li>`;
}

export function renderTaskList(
  tasks: TodayTask[],
  date: string,
  emptyText: string,
): string {
  if (tasks.length === 0) {
    return `<li class="empty">${escapeHtml(emptyText)}</li>`;
  }
  return tasks.map((task) => renderTaskRow(task, date)).join("");
}
