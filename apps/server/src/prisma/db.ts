import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./contract.d.js";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

export type DB = ReturnType<typeof postgres<Contract>>;

// takes the url instead of reading env.ts, so tests can point it at the test db
export const makeDb = (url: string): DB => postgres({ contract, url });
