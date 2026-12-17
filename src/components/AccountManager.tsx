"use client";

import { createAccount, deleteAccount, updateAccount } from "@/lib/actions";
import { TagManager } from "@/components/TagManager";
import type { PlainAccount } from "@/lib/serialize";

export function AccountManager({ accounts }: { accounts: PlainAccount[] }) {
  return (
    <TagManager
      items={accounts}
      singular="account"
      emptyLabel="No accounts yet."
      placeholder="New account name, e.g. Home, My Bills"
      onCreate={createAccount}
      onUpdate={updateAccount}
      onDelete={deleteAccount}
    />
  );
}
