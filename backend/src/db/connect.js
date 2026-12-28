import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { models } from "./models.js";
import { makeStore } from "../store.js";
// WiredTiger retains the replica member address. Never switch a persisted member to a random port.
class LocalReplica extends MongoMemoryReplSet {
  getInstanceOpts(...args) {
    const opts = super.getInstanceOpts(...args);
    if (opts.dbPath) opts.portGeneration = false;
    return opts;
  }
}
export async function openDatabase({
  uri,
  folder,
  port = 27138,
  seed = true,
} = {}) {
  let replica;
  if (!uri) {
    if (folder) mkdirSync(folder, { recursive: true });
    replica = new LocalReplica({
      binary: { version: "7.0.24" },
      instanceOpts: folder ? [{ dbPath: resolve(folder), port }] : [],
      replSet: {
        args: process.platform === "win32" ? [] : ["--nounixsocket"],
        name: "veloop",
        count: 1,
        storageEngine: "wiredTiger",
        ip: "127.0.0.1",
      },
    });
    await replica.start();
    uri = replica.getUri("veloop");
  }
  const conn = mongoose.createConnection(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  const close = async () => {
    await conn.close();
    await replica?.stop();
  };
  try {
    await conn.asPromise();
    const hello = await conn.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== "isdbgrid")
      throw Error("A replica set is required");
    const db = models(conn);
    await Promise.all(Object.values(db).map((m) => m.init()));
    if (seed) await seedDemo(db);
    return { db, conn, close };
  } catch (err) {
    await close();
    throw err;
  }
}
async function seedDemo(db) {
  const fixtures = makeStore();
  await db.User.db.transaction(async (session) => {
    if (await db.User.exists({ _id: "member" }).session(session)) return;
    const { alias, wallet } = fixtures.accounts.get("member");
    await new db.User({
      _id: "member",
      alias,
      blocked: false,
      createdAt: Date.now(),
    }).save({ session });
    await new db.Wallet({ _id: "member", ...wallet }).save({ session });
    const seen = new Set();
    for (const { id, title, type, ...g } of fixtures.events.values()) {
      if (!seen.has(g.prizeId)) {
        await new db.Prize({ _id: g.prizeId, title, type }).save({ session });
        seen.add(g.prizeId);
      }
      const won = fixtures.draws.has(id);
      await new db.Event({
        _id: id,
        ...g,
        finalized: won,
        participants: won ? 1 : 0,
      }).save({ session });
      if (won) {
        await new db.Winner(fixtures.draws.get(id)[0]).save({ session });
        await new db.Entry({
          giveawayId: id,
          prizeId: g.prizeId,
          userId: "member",
          ...fixtures.entries.get(id).get("member"),
        }).save({ session });
      }
    }
  });
}
