import Surreal from "npm:surrealdb@^1.0.0";

let dbInstance: Surreal | null = null;

export async function getDb(): Promise<Surreal> {
  if (dbInstance) return dbInstance;

  dbInstance = new Surreal();
  await dbInstance.connect("http://host.docker.internal:8000/rpc");
  await dbInstance.signin({ username: "root", password: "root" });
  await dbInstance.use({ namespace: "matchmaking", database: "fruits" });

  return dbInstance;
}
