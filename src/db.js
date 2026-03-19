import mongoose from "mongoose";
import { config } from "./config.js";

let dbMode = "file";

export async function connectDatabase() {
  if (!config.mongoUri) {
    dbMode = "file";
    return dbMode;
  }

  try {
    await mongoose.connect(config.mongoUri);
    dbMode = "mongo";
  } catch (error) {
    console.warn("Mongo connection failed, falling back to file storage.", error.message);
    dbMode = "file";
  }

  return dbMode;
}

export function getDbMode() {
  return dbMode;
}
