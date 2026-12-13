import assert from "node:assert/strict";
import { TodayQuery } from "../../src/application/today_query.ts";
import { parseCalendarDate } from "../../src/domain/calendar_date.ts";
import { Project } from "../../src/domain/project.ts";
import {
  FixedClock,
  InMemoryOccurrenceRepository,
  InMemoryProjectRepository,
  InMemoryTaskRepository,
  seedTask,
} from "../support/in_memory.ts";

const date = parseCalendarDate("2026-12-14");

function setup() {
  const projects = new InMemoryProjectRepository();
  const tasks = new InMemoryTaskRepository();
  const occurrences = new InMemoryOccurrenceRepository();
  const clock = new FixedClock(date, new Date(2026, 11, 14, 10, 0));
  const query = new TodayQuery({ projects, tasks, occurrences, clock });
  return { projects, tasks, occurrences, query };
}

function storeProject(
  projects: InMemoryProjectRepository,
  name: string,
  archived = false,
): Project {
  const project = Project.create({ name });
  if (archived) {
    project.archive();
  }
  projects.save(project);
  return project;
}

Deno.test("planned lists open tasks with an occurrence on exactly the date, whatever their project status", () => {
  const { projects, tasks, occurrences, query } = setup();
  const portal = storeProject(projects, "Customer Portal");
  const archived = storeProject(projects, "Field Service", true);
  const inPortal = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    projectId: portal.id,
    dates: ["2026-12-14"],
  });
  const inArchived = seedTask({ tasks, occurrences }, {
    title: "Visit site",
    projectId: archived.id,
    dates: ["2026-12-14"],
  });
  const unassigned = seedTask({ tasks, occurrences }, {
    title: "Call supplier",
    dates: ["2026-12-14"],
  });

  const view = query.get(date);

  assert.deepEqual(
    view.planned.map((task) => task.id).sort(),
    [inPortal.id, inArchived.id, unassigned.id].sort(),
  );
  assert.equal(
    view.planned.find((task) => task.id === inArchived.id)?.projectStatus,
    "archived",
  );
});

Deno.test("open tasks are not carried over from earlier dates and done tasks are not planned", () => {
  const { tasks, occurrences, query } = setup();
  seedTask({ tasks, occurrences }, {
    title: "Yesterday's task",
    dates: ["2026-12-13"],
  });
  seedTask({ tasks, occurrences }, {
    title: "Finished before today",
    dates: ["2026-12-14"],
    completedAt: new Date(2026, 11, 14, 9, 0),
  });

  const view = query.get(date);

  assert.deepEqual(view.planned, []);
});

Deno.test("completed lists tasks completed on the local date, including tasks of archived projects", () => {
  const { projects, tasks, occurrences, query } = setup();
  const archived = storeProject(projects, "Field Service", true);
  const morning = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-13"],
    completedAt: new Date(2026, 11, 14, 8, 30),
  });
  const archivedDone = seedTask({ tasks, occurrences }, {
    title: "Visit site",
    projectId: archived.id,
    dates: ["2026-12-12"],
    completedAt: new Date(2026, 11, 14, 16, 0),
  });

  const view = query.get(date);

  assert.deepEqual(
    view.completed.map((task) => task.id).sort(),
    [morning.id, archivedDone.id].sort(),
  );
});

Deno.test("completion is matched on the local day boundaries", () => {
  const { tasks, occurrences, query } = setup();
  const lastSecond = seedTask({ tasks, occurrences }, {
    title: "Late evening",
    dates: ["2026-12-14"],
    completedAt: new Date(2026, 11, 14, 23, 59, 59),
  });
  seedTask({ tasks, occurrences }, {
    title: "Midnight next day",
    dates: ["2026-12-14"],
    completedAt: new Date(2026, 11, 15, 0, 0, 0),
  });
  seedTask({ tasks, occurrences }, {
    title: "Just before midnight",
    dates: ["2026-12-14"],
    completedAt: new Date(2026, 11, 13, 23, 59, 59),
  });

  const view = query.get(date);

  assert.deepEqual(view.completed.map((task) => task.id), [lastSecond.id]);
});

Deno.test("without a date the view shows the current local date", () => {
  const { tasks, occurrences, query } = setup();
  const task = seedTask({ tasks, occurrences }, {
    title: "Write API spec",
    dates: ["2026-12-14"],
  });
  assert.deepEqual(query.get().planned.map((planned) => planned.id), [task.id]);
});
