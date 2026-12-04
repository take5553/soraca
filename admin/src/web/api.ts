import { hc } from "hono/client";
import type { AdminApi } from "../server/app";

export const client = hc<AdminApi>("/").api;
