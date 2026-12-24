type Link = { key: string; label: string; href: string; plain?: boolean };

/** Both receipt formats lead with the playable example. Keep the 11 large parts in the account. */
export function receiptFiles(files: Link[], accountUrl: string) {
  if (!files.some(f => f.key === "pack")) return files;
  const priority = ["pack", "psalms", "swing", "oracle", "exodus", "revelation", "top-hits-2", "box-address"];
  const links = priority.flatMap(key => files.filter(f => f.key === key));
  links.push({ key: "account", label: "All files, Vault and MP3 previews", href: accountUrl, plain: true });
  return links;
}
