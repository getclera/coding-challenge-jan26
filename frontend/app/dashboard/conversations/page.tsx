import { ConversationPanel, NewConversationButtons } from "../conversation";
import { getConversationHistory } from "../history";

export const dynamic = "force-dynamic";

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const [{ id }, { conversations, error }] = await Promise.all([searchParams, getConversationHistory()]);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Conversations</h1>
          <p className="mt-1 text-sm text-muted">
            A fruit arrives and describes itself. The matchmaker finds its best matches and tells both sides.
          </p>
        </div>
        <NewConversationButtons />
      </div>
      <ConversationPanel history={conversations} historyError={error} initialId={id} />
    </div>
  );
}
