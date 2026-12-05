import { readFlash } from "@/lib/flash";
import { FlashList } from "./flash-list";

/** The waiting flash messages for this page. Render it once near the top. */
export async function Flash() {
  const { items, key } = await readFlash();
  return <FlashList key={key} items={items} />;
}
