interface ContentJoins {
  clientId: string;
  clientName: string;
  assigneeId: string | null;
  assigneeName: string | null;
}

export function toContentResponse<T extends ContentJoins>(row: T) {
  const { clientId, clientName, assigneeId, assigneeName, ...content } = row;
  return {
    ...content,
    client: { id: clientId, name: clientName },
    assignee: assigneeId && assigneeName ? { id: assigneeId, name: assigneeName } : null,
  };
}
