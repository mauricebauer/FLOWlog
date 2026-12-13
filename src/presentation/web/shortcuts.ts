export type FocusKind = "text-input" | "multiline-input" | "other";

export interface KeyPress {
  key: string;
  focus: FocusKind;
  dialogOpen: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export type ShortcutAction = "new-task" | "submit" | "cancel" | "none";

export function keyToAction(press: KeyPress): ShortcutAction {
  const modified = Boolean(press.ctrlKey || press.metaKey || press.altKey);
  if (press.key === "Escape") {
    return press.dialogOpen ? "cancel" : "none";
  }
  if (press.key === "Enter") {
    return press.dialogOpen && press.focus === "text-input" ? "submit" : "none";
  }
  if (press.key === "n") {
    return !modified && !press.dialogOpen && press.focus === "other"
      ? "new-task"
      : "none";
  }
  return "none";
}
