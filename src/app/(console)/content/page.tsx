import Link from "next/link";
import { sql } from "drizzle-orm";
import { Flash } from "@/components/flash";
import { PageHead, Panel, CardHead } from "@/components/page-head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { gate } from "@/lib/auth/gate";
import { archiveGroups, isMainAdmin, type Post, type Job } from "@/lib/archive";
import { db } from "@/lib/db/client";
import { deletePost, restore, retry, savePost } from "./actions";
import { resetAll } from "./reset";

function Editor({ group, post }: { group: number; post?: Post }) {
  return (
    <form action={savePost.bind(null, group, post?.id ?? null)} className="grid gap-3">
      <label>
        Text or caption
        <Textarea name="caption" defaultValue={post?.caption} />
      </label>
      <label>
        {post ? "Replace attachment" : "Attachment"} (up to 7 MiB)
        <Input type="file" name="file" />
      </label>
      <Button type="submit" className="justify-self-start">
        {post ? "Save changes" : "Add post"}
      </Button>
    </form>
  );
}

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string; page?: string }>;
}) {
  const staff = await gate("console");
  const main = isMainAdmin(staff.id);
  const groups = await archiveGroups();
  const query = await searchParams;
  const group = groups.find((g) => g.id === Number(query.group)) ?? groups.find((g) => !g.retired);
  const page = Math.min(100000000, Math.max(1, Math.floor(Number(query.page)) || 1));
  const posts = group
    ? (
        await db().execute<Post>(sql`SELECT id,kind,caption,filename,posted_at FROM archive_posts
    WHERE group_id=${group.id} AND NOT deleted ORDER BY posted_at,source_message,id LIMIT 26 OFFSET ${(page - 1) * 25}`)
      ).rows
    : [];
  const jobs = group
    ? (
        await db()
          .execute<Job>(sql`SELECT r.*, count(d.id) AS total,count(d.id) FILTER (WHERE d.sent) AS delivered
    FROM archive_restores r LEFT JOIN archive_deliveries d ON d.job=r.id WHERE source=${group.id}
    OR destination=${group.id} GROUP BY r.id ORDER BY r.id DESC LIMIT 10`)
      ).rows
    : [];
  const editable = group && !group.retired && !jobs.some((j) => j.status !== "complete");
  return (
    <>
      <Flash />
      <PageHead
        title="Content archive"
        help="Manage the saved posts used for full group restores. Changes apply to the archive."
      />
      <div className="grid gap-5">
        <Panel>
          <CardHead title="Groups" />
          <form className="flex flex-wrap gap-3">
            <select
              aria-label="Group"
              className="rounded border bg-card p-2"
              name="group"
              defaultValue={group?.id}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title || g.chat_id} ({g.chat_id})
                </option>
              ))}
            </select>
            <Button disabled={!groups.length}>View group</Button>
          </form>
          {group?.plans && <p className="mt-3 text-sm">Linked plans: {group.plans}</p>}
          <p className="mt-3 text-sm">
            {group
              ? group.retired
                ? "Restored to a replacement group"
                : group.scanned
                  ? "Initial history scan complete"
                  : "Waiting for initial history scan"
              : "Add the bot and archive account to a group to begin."}
          </p>
        </Panel>
        {group && (
          <>
            <Panel>
              <CardHead title="Archived posts" />
              {posts.length === 0 && <p>No archived posts on this page.</p>}
              {posts.slice(0, 25).map((post) => (
                <article key={post.id} className="space-y-2 border-b py-4">
                  <p className="text-sm text-muted-foreground">
                    {new Date(post.posted_at).toISOString()} · {post.kind}
                  </p>
                  <p className="whitespace-pre-wrap break-words">{post.caption}</p>
                  {post.filename && (
                    <a
                      className="underline"
                      href={"/media/archive/" + post.id}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {post.filename}
                    </a>
                  )}
                  {editable && (
                    <>
                      <details>
                        <summary>Edit post</summary>
                        <Editor group={group.id} post={post} />
                      </details>
                      <form action={deletePost.bind(null, group.id, post.id)}>
                        <ConfirmSubmit size="sm" variant="destructive" question="Delete this archived post?">
                          Delete
                        </ConfirmSubmit>
                      </form>
                    </>
                  )}
                </article>
              ))}
              <nav className="mt-3 flex gap-4">
                {page > 1 && <Link href={`?group=${group.id}&page=${page - 1}`}>Previous</Link>}
                {posts.length > 25 && <Link href={`?group=${group.id}&page=${page + 1}`}>Next</Link>}
              </nav>
            </Panel>
            {editable && (
              <Panel>
                <CardHead title="Add a post" />
                <Editor group={group.id} />
              </Panel>
            )}
            {main && (
              <Panel>
                <CardHead title="Full restore" />
                {jobs.map((j) => (
                  <div key={j.id} className="my-2">
                    Restore #{j.id} to {groups.find((g) => g.id === j.destination)?.title || j.destination} ·{" "}
                    {j.status} ({j.delivered}/{j.total} posts) {j.error}
                    {j.status === "failed" && (
                      <form action={retry.bind(null, j.source, j.id)}>
                        <Button>Retry full restore</Button>
                      </form>
                    )}
                  </div>
                ))}
                {editable && group.scanned && (
                  <form action={restore.bind(null, group.id)} className="flex flex-wrap gap-3">
                    <select
                      aria-label="Replacement group"
                      className="rounded border bg-card p-2"
                      required
                      name="destination"
                      defaultValue=""
                    >
                      <option disabled value="">
                        Select empty replacement group
                      </option>
                      {groups
                        .filter((g) => g.id !== group.id && g.scanned && !g.retired)
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.title || g.chat_id} ({g.chat_id})
                          </option>
                        ))}
                    </select>
                    <ConfirmSubmit
                      question="Restore every archived post into this group?"
                      confirmLabel="Restore all"
                    >
                      Restore all posts
                    </ConfirmSubmit>
                  </form>
                )}
              </Panel>
            )}
          </>
        )}
        {main && (
          <Panel className="border-red-800">
            <CardHead title="Danger Zone" />
            <p>
              This permanently deletes all shop records, staff accounts, support history and stored media. The
              panel returns to first-time setup.
            </p>
            <form action={resetAll} className="mt-4 grid max-w-md gap-3">
              <label>
                Current password
                <Input type="password" name="password" required autoComplete="current-password" />
              </label>
              <label>
                Type RESET ALL DATA
                <Input name="confirmation" required pattern="RESET ALL DATA" />
              </label>
              <ConfirmSubmit
                variant="destructive"
                question="Permanently wipe all application data?"
                confirmLabel="Wipe all data"
              >
                Reset all data
              </ConfirmSubmit>
            </form>
          </Panel>
        )}
      </div>
    </>
  );
}
