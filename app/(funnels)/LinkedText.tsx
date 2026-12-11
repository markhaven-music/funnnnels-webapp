// A message from the server with a web address in it (the "already yours" one,
// lib/alreadyOwned.ts): the address becomes a link the buyer can tap.
const URL_RE = /(https:\/\/[^\s]+)/g;

export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_RE).map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} style={{ color: "inherit", textDecoration: "underline", fontWeight: 700 }}>
            {part.replace(/^https:\/\//, "")}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
