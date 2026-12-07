// Keep the stored stage ID so existing cards and transitions remain compatible.
export const cancellationStageLabel = (status: string) =>
  status === "Follow up" ? "Envio de backup" : status;
