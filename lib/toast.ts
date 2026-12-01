export type ToastKind = "success" | "error";
export type ToastEvent = { id: number; message: string; kind: ToastKind };
let sequence = 0;
function notify(message: unknown, kind: ToastKind) {
  if (typeof window === "undefined" || !message) return;
  const text = message instanceof Error ? message.message : String(message);
  window.dispatchEvent(
    new CustomEvent<ToastEvent>("newsroom:toast", {
      detail: { id: ++sequence, message: text, kind },
    }),
  );
}
export const toast = {
  success: (message: unknown) => notify(message, "success"),
  error: (message: unknown) => notify(message, "error"),
};
