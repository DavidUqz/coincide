/** Saves a text as a file in the device. */
export function downloadText({ name, type, text }) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The download reads the address after this function ends. Until it is revoked, the file stays
  // in memory.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
