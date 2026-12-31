import toast from "react-hot-toast";

export async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Copying isn’t allowed here. Select the text and copy it instead.");
  }
}

/** Opens the phone's share sheet, or copies the link where there is none. */
export async function shareLink(title: string, path: string) {
  const url = new URL(path, window.location.origin).href;
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    await navigator.share({ title, url }).catch(() => undefined);
    return;
  }
  await copyText(url, "Link copied");
}
