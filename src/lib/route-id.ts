import "server-only";
import { notFound } from "next/navigation";

/** Parses an id from the URL like Flask's <int:...> converter: digits only, else 404. */
export function routeId(value: string): number {
  if (!/^[0-9]+$/.test(value)) notFound();
  const id = Number(value);
  // Ids are PostgreSQL integers.
  if (id > 2_147_483_647) notFound();
  return id;
}
