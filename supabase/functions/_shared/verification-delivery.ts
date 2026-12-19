export async function deliverClaimedNotification(
  claim: () => Promise<{ code?: string } | null>,
  send: () => Promise<void>,
): Promise<"accepted" | "already_claimed"> {
  const error = await claim();
  if (error?.code === "23505") return "already_claimed";
  if (error) throw new Error("Notification claim unavailable");
  await send();
  return "accepted";
}
