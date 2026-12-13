CREATE TABLE projects (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  description TEXT,
  jira_key TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'archived'))
);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  project_id TEXT REFERENCES projects (id) ON DELETE CASCADE,
  jira_ticket TEXT,
  status TEXT NOT NULL CHECK (status IN ('open', 'done')),
  completed_at TEXT,
  CHECK ((status = 'done') = (completed_at IS NOT NULL))
);

CREATE INDEX tasks_by_project ON tasks (project_id);
CREATE INDEX tasks_by_completed_at ON tasks (completed_at);

CREATE TABLE task_occurrences (
  task_id TEXT NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  date TEXT NOT NULL CHECK (date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  PRIMARY KEY (task_id, date)
);

CREATE INDEX task_occurrences_by_date ON task_occurrences (date);
