import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Group } from "@/lib/data/types";
import { Field } from "./field";

/** _group_picker.html: groups the bot is in, plus a box for any other chat id. */
export function GroupPicker({
  fieldId,
  groups,
  selected,
  botUsername,
}: {
  fieldId: string;
  groups: Group[];
  selected: string;
  botUsername: string;
}) {
  const command = <span className="font-mono text-[0.88em]">/groupid@{botUsername}</span>;
  return (
    <>
      {groups.length ? (
        <Field
          label="Group"
          htmlFor={fieldId}
          help={
            <>
              These are the groups the bot has been added to. If one is missing, add the bot as an admin, or send {command}{" "}
              in that group. Telegram does not return groups from before the bot noticed them.
            </>
          }
        >
          <NativeSelect id={fieldId} name="known_group" defaultValue={groups.some((group) => String(group.chatId) === selected) ? selected : ""} className="w-full">
            <NativeSelectOption value="">Choose a group the bot is in</NativeSelectOption>
            {groups.map((group) => (
              <NativeSelectOption key={group.id} value={String(group.chatId)}>
                {group.title || "Untitled group"} · {group.chatId}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      ) : (
        <Field label="Group">
          <p className="text-[0.9rem] text-muted-foreground">
            No groups yet. Add the bot to the group as an admin. If it is already there, send {command} once so it shows up
            here.
          </p>
        </Field>
      )}
      <Field
        label="Chat id, if the group is not listed"
        htmlFor={`${fieldId}-manual`}
        help="Leave this blank when you choose a group above. The bot must be an admin there and be allowed to invite users. One plan uses one group."
      >
        <Input id={`${fieldId}-manual`} name="group_chat_id" defaultValue={selected} placeholder="-1001234567890" className="font-mono" />
      </Field>
    </>
  );
}
