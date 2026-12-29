/** Colour of a PostEx phase in the admin. */
export function phaseTone(phase) {
  if (phase === "delivered") return "green";
  if (["returning", "returned", "expired", "unassigned"].includes(phase)) return "rose";
  if (["attempted", "review"].includes(phase)) return "amber";
  if (["picked", "enroute", "warehouse", "out"].includes(phase)) return "indigo";
  return "slate";
}

/** PostEx papers (labels, load sheet) in a new tab. Call straight from a click, or the browser blocks the tab. */
export async function openPostexPdf(path, orderIds) {
  const tab = window.open("", "_blank");
  try {
    const response = await fetch(`/api${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderIds }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "PostEx did not send the PDF. Please try again.");
    }
    const url = URL.createObjectURL(await response.blob());
    if (tab) tab.location.href = url;
    else window.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  } catch (error) {
    tab?.close();
    throw error;
  }
}
