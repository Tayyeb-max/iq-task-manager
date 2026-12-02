import "dotenv/config";
import { getDb } from "../src/lib/db";

const sampleTasks = [
  { title: "Set up the project repository", completed: true },
  { title: "Design the tasks table", description: "id, title, description, completed, timestamps", completed: true },
  { title: "Write the REST API for tasks" },
  { title: "Build a responsive task list UI", description: "Add, edit, delete and complete tasks" },
];

async function main() {
  const db = getDb();
  const existing = await db.task.count();
  if (existing > 0) {
    console.log(`Skipping seed: ${existing} tasks already exist.`);
    return;
  }
  await db.task.createMany({ data: sampleTasks });
  console.log(`Inserted ${sampleTasks.length} sample tasks.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => getDb().$disconnect());
