import { hc } from "hono/client";
import type { Api } from "../server/app";

export const client = hc<Api>("/");
